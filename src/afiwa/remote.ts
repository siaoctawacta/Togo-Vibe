import { fetch } from 'expo/fetch';

/**
 * Link to the Afiwa backend (server/). It holds the API key and streams the
 * model's reply as NDJSON lines; the app keeps the conversation and runs the tools.
 *
 * EXPO_PUBLIC_AFIWA_URL: the backend's base URL, e.g. https://afiwa.example.com.
 * Without it Afiwa runs on the offline guide only.
 * EXPO_PUBLIC_AFIWA_KEY: optional shared app key (x-afiwa-key). It ships inside
 * the app, so it only deters casual use of the backend; it is not a secret.
 */
const BASE = (process.env.EXPO_PUBLIC_AFIWA_URL ?? '').replace(/\/+$/, '');
const APP_KEY = process.env.EXPO_PUBLIC_AFIWA_KEY ?? '';

export const onlineConfigured = BASE.length > 0;

/** Conversation in the API's shape. Assistant content is kept exactly as received. */
export type ApiBlock = { type: string; [key: string]: unknown };
export type ApiMessage = { role: 'user' | 'assistant'; content: ApiBlock[] };

export type RemoteEvent = { type: 'text'; text: string } | { type: 'tool'; name: string } | { type: 'reset' };

export interface TurnResult {
  stopReason: string | null;
  content: ApiBlock[];
}

/** Why a turn failed. `offline`: the backend could not be reached at all. */
export class AfiwaError extends Error {
  constructor(
    readonly code: 'offline' | 'bad_request' | 'rate_limited' | 'overloaded' | 'config' | 'unreachable' | 'refusal' | 'truncated' | 'upstream',
  ) {
    super(code);
  }
}

const KNOWN = new Set(['bad_request', 'rate_limited', 'overloaded', 'config', 'unreachable', 'refusal', 'truncated', 'upstream']);
const asError = (code: unknown) => new AfiwaError(KNOWN.has(code as string) ? (code as AfiwaError['code']) : 'upstream');

/**
 * How long the line may stay silent. The backend sends a heartbeat every 15 s while
 * the model thinks, and a host waking from sleep can take a while to answer at all.
 */
const SILENCE_MS = 60_000;

/** One model turn: streams text through `onEvent` and resolves with the assistant content. */
export async function streamTurn(messages: ApiMessage[], onEvent: (e: RemoteEvent) => void, signal: AbortSignal): Promise<TurnResult> {
  // Our own controller, so silence can end the request as well as the traveler's Stop.
  const local = new AbortController();
  let silent = false;
  const onStop = () => local.abort();
  signal.addEventListener('abort', onStop);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const watch = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      silent = true;
      local.abort();
    }, SILENCE_MS);
  };
  watch();
  try {
    return await readTurn(messages, onEvent, local.signal, watch);
  } catch (err) {
    if (signal.aborted) throw err;
    if (silent) throw new AfiwaError('unreachable');
    throw err;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', onStop);
  }
}

async function readTurn(messages: ApiMessage[], onEvent: (e: RemoteEvent) => void, signal: AbortSignal, alive: () => void): Promise<TurnResult> {
  let res;
  try {
    res = await fetch(`${BASE}/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(APP_KEY ? { 'x-afiwa-key': APP_KEY } : {}) },
      body: JSON.stringify({ messages }),
      signal,
    });
  } catch (err) {
    if (signal.aborted) throw err;
    throw new AfiwaError('offline');
  }
  alive();

  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => ({}));
    throw asError(res.status === 401 ? 'config' : (body as { error?: string }).error);
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    let chunk;
    try {
      chunk = await reader.read();
    } catch (err) {
      if (signal.aborted) throw err;
      throw new AfiwaError('unreachable');
    }
    if (chunk.done) break;
    alive();
    buffer += chunk.value;
    let nl;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line) continue;
      const event = JSON.parse(line) as { type: string; text?: string; name?: string; code?: string; stop_reason?: string | null; content?: ApiBlock[] };
      if (event.type === 'done') return { stopReason: event.stop_reason ?? null, content: event.content ?? [] };
      if (event.type === 'error') throw asError(event.code);
      if (event.type === 'text' && event.text) onEvent({ type: 'text', text: event.text });
      else if (event.type === 'tool' && event.name) onEvent({ type: 'tool', name: event.name });
      else if (event.type === 'reset') onEvent({ type: 'reset' });
    }
  }
  // The stream ended without a result: the connection dropped.
  throw new AfiwaError('unreachable');
}
