import Anthropic from '@anthropic-ai/sdk';
import { AFIWA_LIMITS, SYSTEM_PROMPT, TOOL_SPECS } from '../../src/afiwa/spec.ts';

type MessageParam = Anthropic.Beta.Messages.BetaMessageParam;
type ContentBlock = Anthropic.Beta.Messages.BetaContentBlock;

/** One line of the NDJSON stream the app reads (src/afiwa/remote.ts). */
export type RelayEvent =
  | { type: 'text'; text: string }
  | { type: 'tool'; name: string }
  /** The upstream stream broke and the turn restarts: drop the text received since the last `done`. */
  | { type: 'reset' }
  /** Keeps the line alive while the model thinks; carries nothing. */
  | { type: 'ping' }
  | { type: 'done'; stop_reason: string | null; content: unknown[] }
  | { type: 'error'; code: ErrorCode };

export type ErrorCode = 'bad_request' | 'rate_limited' | 'overloaded' | 'config' | 'unreachable' | 'refusal' | 'truncated' | 'upstream';

export const MODEL = process.env.AFIWA_MODEL || 'claude-opus-5-5';
// Chat answers do well at low effort and come back faster on a phone; raise it if
// itineraries need more care (low | medium | high | xhigh | max).
const EFFORT = (process.env.AFIWA_EFFORT || 'low') as 'low' | 'medium' | 'high' | 'xhigh' | 'max';

// Built once so the tools + system prefix is byte-identical on every request (prompt cache).
const TOOLS = TOOL_SPECS.map((t) => ({
  name: t.name,
  description: t.description,
  input_schema: t.input_schema as Anthropic.Beta.Messages.BetaTool.InputSchema,
  // Stream tool inputs as they are generated. The app validates every input before running a tool.
  eager_input_streaming: true,
}));

// ---------------------------------------------------------------------------
// Request validation. The app sends the whole conversation (it runs the tools),
// so the backend checks its shape and size and fixes everything else itself:
// model, system prompt, tools and limits are not the client's to choose.
// ---------------------------------------------------------------------------

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function validUserBlock(b: unknown) {
  if (!isObj(b)) return false;
  if (b.type === 'text') return typeof b.text === 'string' && b.text.length <= 4000;
  if (b.type === 'tool_result') {
    return (
      typeof b.tool_use_id === 'string' &&
      (typeof b.content === 'string' ? b.content.length <= 24_000 : b.content === undefined) &&
      (b.is_error === undefined || typeof b.is_error === 'boolean')
    );
  }
  return false;
}

/** Returns the messages ready for the API, or null when the body is not a conversation the app could have sent. */
export function parseConversation(body: unknown): MessageParam[] | null {
  if (!isObj(body) || !Array.isArray(body.messages)) return null;
  const messages = body.messages as unknown[];
  if (messages.length === 0 || messages.length > AFIWA_LIMITS.maxMessages) return null;

  for (const [i, m] of messages.entries()) {
    if (!isObj(m) || !Array.isArray(m.content) || m.content.length === 0) return null;
    // Turns alternate, starting and ending with the traveler (or tool results).
    const expected = i % 2 === 0 ? 'user' : 'assistant';
    if (m.role !== expected) return null;
    if (m.role === 'user' && !m.content.every(validUserBlock)) return null;
    // Assistant turns are echoed back exactly as the API produced them (thinking
    // blocks and their signatures included), so only their outline is checked.
    if (m.role === 'assistant' && !m.content.every((b) => isObj(b) && typeof b.type === 'string')) return null;
  }
  if (messages.length % 2 === 0) return null;
  return messages as MessageParam[];
}

/**
 * After a mid-answer fallback to another model, the blocks before the last
 * `fallback` marker must not be echoed back except text: thinking and tool calls
 * from the model that declined are dropped (and those tool calls are not run).
 */
export function echoableContent(content: ContentBlock[]) {
  const boundary = content.map((b) => b.type).lastIndexOf('fallback');
  if (boundary < 0) return content;
  return content.filter((b, i) => i >= boundary || b.type === 'text');
}

function errorCode(err: InstanceType<typeof Anthropic.APIError>): ErrorCode {
  if (err instanceof Anthropic.RateLimitError) return 'rate_limited';
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) return 'config';
  if (err instanceof Anthropic.BadRequestError) return 'bad_request';
  if (err instanceof Anthropic.APIConnectionError) return 'unreachable';
  if (err.status === 529 || err instanceof Anthropic.InternalServerError) return 'overloaded';
  return 'upstream';
}

/**
 * Runs one model turn and reports it through `emit`: text as it streams, a
 * `tool` event when the model starts a tool call, then `done` with the
 * assistant content the app appends to its copy of the conversation.
 */
export async function relayTurn(
  client: Anthropic,
  messages: MessageParam[],
  emit: (e: RelayEvent) => void,
  signal: AbortSignal,
) {
  for (let attempt = 0; ; attempt++) {
    try {
      const stream = client.beta.messages.stream(
        {
          model: MODEL,
          max_tokens: 64000,
          system: SYSTEM_PROMPT,
          tools: TOOLS,
          messages,
          output_config: { effort: EFFORT },
          // Caches the tools, system prompt and conversation so far; each turn reads the previous one.
          cache_control: { type: 'ephemeral' },
          // If the model declines, the API retries the same request on a fallback model it picks.
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
        },
        { signal },
      );

      for await (const event of stream) {
        if (event.type === 'content_block_start' && event.content_block.type === 'tool_use') {
          emit({ type: 'tool', name: event.content_block.name });
        } else if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          emit({ type: 'text', text: event.delta.text });
        }
      }
      const message = await stream.finalMessage();

      if (message.stop_reason === 'refusal') return emit({ type: 'error', code: 'refusal' });
      const content = echoableContent(message.content);
      // A tool call cut off by max_tokens can look complete; never let the app run it.
      if (message.stop_reason === 'max_tokens' && content.some((b) => b.type === 'tool_use')) {
        return emit({ type: 'error', code: 'truncated' });
      }
      return emit({ type: 'done', stop_reason: message.stop_reason, content });
    } catch (err) {
      if (signal.aborted) return;
      if (err instanceof Anthropic.APIError) {
        console.error(`[afiwa] API error ${err.status ?? ''} ${err.message}`);
        return emit({ type: 'error', code: errorCode(err) });
      }
      // A tool input that could not be parsed, or a connection dropped mid-stream:
      // restart the turn (the conversation sent is unchanged), at most twice.
      console.error(`[afiwa] stream failed (attempt ${attempt + 1}):`, err instanceof Error ? err.message : err);
      if (attempt >= 2) return emit({ type: 'error', code: 'upstream' });
      emit({ type: 'reset' });
    }
  }
}
