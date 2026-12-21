// End-to-end check of the relay against a fake Anthropic API (no network, no key):
// a tool-use turn, then a text turn, as the app's loop drives them.
import assert from 'node:assert/strict';
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';

const sse = (events: [string, unknown][]) => events.map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`).join('');
const start = { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } };

const toolTurn = sse([
  ['message_start', { type: 'message_start', message: start }],
  ['content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '', signature: '' } }],
  ['content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 'sig-abc' } }],
  ['content_block_stop', { type: 'content_block_stop', index: 0 }],
  ['content_block_start', { type: 'content_block_start', index: 1, content_block: { type: 'text', text: '' } }],
  ['content_block_delta', { type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text: 'Let me check ' } }],
  ['content_block_delta', { type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text: 'the catalogue.' } }],
  ['content_block_stop', { type: 'content_block_stop', index: 1 }],
  ['content_block_start', { type: 'content_block_start', index: 2, content_block: { type: 'tool_use', id: 'toolu_1', name: 'search_listings', input: {} } }],
  ['content_block_delta', { type: 'content_block_delta', index: 2, delta: { type: 'input_json_delta', partial_json: '{"query":' } }],
  ['content_block_delta', { type: 'content_block_delta', index: 2, delta: { type: 'input_json_delta', partial_json: ' "fufu"}' } }],
  ['content_block_stop', { type: 'content_block_stop', index: 2 }],
  ['message_delta', { type: 'message_delta', delta: { stop_reason: 'tool_use', stop_sequence: null }, usage: { output_tokens: 30 } }],
  ['message_stop', { type: 'message_stop' }],
]);
const textTurn = sse([
  ['message_start', { type: 'message_start', message: { ...start, id: 'msg_2' } }],
  ['content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }],
  ['content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Try **Chez Tantie Adémé**.' } }],
  ['content_block_stop', { type: 'content_block_stop', index: 0 }],
  ['message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 9 } }],
  ['message_stop', { type: 'message_stop' }],
]);

const received: { headers: IncomingMessage['headers']; body: any }[] = [];
const upstream = createServer(async (req, res) => {
  let raw = '';
  for await (const c of req) raw += c;
  const body = JSON.parse(raw);
  received.push({ headers: req.headers, body });
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  res.end(body.messages.length === 1 ? toolTurn : textTurn);
});

let base = '';
let close: () => void;
before(async () => {
  await new Promise<void>((r) => upstream.listen(0, r));
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`;
  process.env.ANTHROPIC_API_KEY = 'test-key';
  const { server } = await import('../src/index.ts');
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  close = () => {
    server.close();
    upstream.close();
  };
});
after(() => close());

async function post(messages: unknown[]) {
  const res = await fetch(`${base}/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages }) });
  const text = await res.text();
  return { status: res.status, events: text.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) };
}

const user = { role: 'user', content: [{ type: 'text', text: '[App context] Language: English.' }, { type: 'text', text: 'Where can I eat fufu?' }] };

test('relays a tool-use turn and then a text turn', async () => {
  const first = await post([user]);
  assert.equal(first.status, 200);
  assert.deepEqual(first.events.filter((e) => e.type === 'text').map((e) => e.text).join(''), 'Let me check the catalogue.');
  assert.deepEqual(first.events.find((e) => e.type === 'tool'), { type: 'tool', name: 'search_listings' });
  const done = first.events.at(-1);
  assert.equal(done.type, 'done');
  assert.equal(done.stop_reason, 'tool_use');
  // The thinking block and its signature come back intact for the next request.
  assert.equal(done.content[0].type, 'thinking');
  assert.equal(done.content[0].signature, 'sig-abc');
  assert.deepEqual(done.content[2].input, { query: 'fufu' });

  // The request the backend made: fixed model, tools, fallbacks and caching.
  const sent = received[0];
  assert.equal(sent.body.model, 'claude-opus-5-5');
  assert.equal(sent.body.fallbacks, 'default');
  assert.deepEqual(sent.body.cache_control, { type: 'ephemeral' });
  assert.equal(sent.body.output_config.effort, 'low');
  assert.ok(sent.body.tools.every((t: any) => t.eager_input_streaming === true));
  assert.match(String(sent.headers['anthropic-beta']), /server-side-fallback-2026-07-01/);
  assert.ok(!('thinking' in sent.body) || sent.body.thinking.type === 'adaptive');

  const second = await post([
    user,
    { role: 'assistant', content: done.content },
    { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_1', content: '{"results":[]}' }] },
  ]);
  assert.equal(second.events.at(-1).stop_reason, 'end_turn');
  assert.equal(second.events.filter((e) => e.type === 'text').map((e) => e.text).join(''), 'Try **Chez Tantie Adémé**.');
  // The assistant turn was echoed upstream unchanged.
  assert.deepEqual(received[1].body.messages[1].content, done.content);
});

test('rejects conversations the app could not have sent', async () => {
  assert.equal((await post([])).status, 400);
  assert.equal((await post([{ role: 'assistant', content: [{ type: 'text', text: 'hi' }] }])).status, 400);
  assert.equal((await post([{ role: 'user', content: [{ type: 'image', source: {} }] }])).status, 400);
  assert.equal((await post([{ role: 'user', content: [{ type: 'text', text: 'x'.repeat(5000) }] }])).status, 400);
  assert.equal((await post([user, { role: 'assistant', content: [{ type: 'text', text: 'a' }] }])).status, 400);
});

test('drops what a declining model produced before a fallback', async () => {
  const { echoableContent } = await import('../src/relay.ts');
  const content: any[] = [
    { type: 'thinking', thinking: '', signature: 'a' },
    { type: 'text', text: 'Partial ' },
    { type: 'tool_use', id: 't1', name: 'nearby', input: {} },
    { type: 'fallback', from: { model: 'x' }, to: { model: 'y' } },
    { type: 'thinking', thinking: '', signature: 'b' },
    { type: 'text', text: 'answer' },
  ];
  assert.deepEqual(echoableContent(content).map((b: any) => b.type), ['text', 'fallback', 'thinking', 'text']);
});
