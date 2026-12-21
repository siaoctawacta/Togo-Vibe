import Anthropic from '@anthropic-ai/sdk';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { AFIWA_LIMITS } from '../../src/afiwa/spec.ts';
import { MODEL, parseConversation, relayTurn, type RelayEvent } from './relay.ts';

/**
 * Afiwa backend. One job: keep the Anthropic API key off the phone.
 *
 *   POST /chat    { messages } -> NDJSON stream of RelayEvent lines
 *   GET  /health  -> { ok, model }
 *
 * Environment:
 *   ANTHROPIC_API_KEY       required on a host (read by the SDK; locally, `ant auth login` works too)
 *   PORT                    default 8787
 *   AFIWA_APP_KEY           optional; when set, requests must send it as x-afiwa-key
 *   AFIWA_ALLOWED_ORIGINS   comma-separated origins for the web build (default *)
 *   AFIWA_RATE_PER_MIN      model calls per minute per client IP (default 12)
 *   AFIWA_RATE_BURST        short burst allowance per client IP (default 30)
 *   AFIWA_TRUST_PROXY       set to 1 behind a proxy (Render, Fly, Cloud Run) to read X-Forwarded-For
 *   AFIWA_MODEL, AFIWA_EFFORT  see relay.ts
 */

const PORT = Number(process.env.PORT || 8787);
const APP_KEY = process.env.AFIWA_APP_KEY || '';
const HEARTBEAT_MS = 15_000;
/** Longest the model may go without sending anything (thinking included) before the turn fails. */
const UPSTREAM_SILENCE_MS = 150_000;
const ORIGINS = (process.env.AFIWA_ALLOWED_ORIGINS || '*').split(',').map((s) => s.trim());
const RATE_PER_MIN = Number(process.env.AFIWA_RATE_PER_MIN || 12);
const RATE_BURST = Number(process.env.AFIWA_RATE_BURST || 30);
const TRUST_PROXY = process.env.AFIWA_TRUST_PROXY === '1';

const client = new Anthropic();

// --- Rate limit: a token bucket per client IP, in memory (one instance). ----
const buckets = new Map<string, { tokens: number; at: number }>();

function allow(ip: string) {
  const now = Date.now();
  const b = buckets.get(ip) ?? { tokens: RATE_BURST, at: now };
  b.tokens = Math.min(RATE_BURST, b.tokens + ((now - b.at) / 60_000) * RATE_PER_MIN);
  b.at = now;
  const ok = b.tokens >= 1;
  if (ok) b.tokens -= 1;
  buckets.set(ip, b);
  if (buckets.size > 50_000) {
    for (const [k, v] of buckets) if (now - v.at > 3_600_000) buckets.delete(k);
  }
  return ok;
}

function clientIp(req: IncomingMessage) {
  const fwd = req.headers['x-forwarded-for'];
  if (TRUST_PROXY && typeof fwd === 'string') return fwd.split(',')[0].trim();
  return req.socket.remoteAddress ?? 'unknown';
}

function cors(req: IncomingMessage, res: ServerResponse) {
  const origin = req.headers.origin;
  if (!origin) return; // native apps send no Origin
  if (ORIGINS.includes('*')) res.setHeader('Access-Control-Allow-Origin', '*');
  else if (ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type, x-afiwa-key');
}

function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > AFIWA_LIMITS.maxBodyBytes) throw new Error('too_large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function chat(req: IncomingMessage, res: ServerResponse) {
  if (APP_KEY && req.headers['x-afiwa-key'] !== APP_KEY) return json(res, 401, { error: 'unauthorized' });
  if (!allow(clientIp(req))) return json(res, 429, { error: 'rate_limited' });

  let messages;
  try {
    messages = parseConversation(await readBody(req));
  } catch {
    messages = null;
  }
  if (!messages) return json(res, 400, { error: 'bad_request' });

  res.writeHead(200, {
    'content-type': 'application/x-ndjson; charset=utf-8',
    'cache-control': 'no-cache, no-transform',
    'x-accel-buffering': 'no',
  });
  res.flushHeaders();
  // Stop the model when the traveler taps Stop or leaves.
  const abort = new AbortController();
  res.on('close', () => abort.abort());
  let lastEvent = Date.now();
  const emit = (e: RelayEvent) => {
    if (e.type !== 'ping') lastEvent = Date.now();
    if (!res.writableEnded) res.write(`${JSON.stringify(e)}\n`);
  };
  // A heartbeat while the model thinks, so proxies and the app don't take silence for a dead line;
  // and a watchdog, so a stalled upstream stream ends with an error instead of hanging.
  const heartbeat = setInterval(() => {
    if (Date.now() - lastEvent > UPSTREAM_SILENCE_MS) {
      emit({ type: 'error', code: 'unreachable' });
      abort.abort();
    } else emit({ type: 'ping' });
  }, HEARTBEAT_MS);
  try {
    await relayTurn(client, messages, emit, abort.signal);
  } finally {
    clearInterval(heartbeat);
  }
  res.end();
}

export const server = createServer((req, res) => {
  cors(req, res);
  const path = (req.url ?? '/').split('?')[0];
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }
  if (req.method === 'GET' && path === '/health') return json(res, 200, { ok: true, model: MODEL });
  if (req.method === 'POST' && path === '/chat') {
    chat(req, res).catch((err) => {
      console.error('[afiwa] request failed:', err);
      if (!res.headersSent) json(res, 500, { error: 'upstream' });
      else res.end();
    });
    return;
  }
  json(res, 404, { error: 'not_found' });
});

if (process.env.NODE_ENV !== 'test') {
  server.listen(PORT, () => console.log(`[afiwa] listening on :${PORT} (model ${MODEL})`));
}
