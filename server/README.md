# Afiwa backend

A small Node server that keeps the Anthropic API key off the phone. The app sends the conversation to `POST /chat`; the server adds the key, the model, Afiwa's system prompt and her tool definitions, calls Claude with streaming, and streams the reply back as one JSON object per line. The tools themselves run in the app, over its own catalogue, so this server holds no data and no state.

It uses Node's built-in TypeScript support (no build step) and one dependency, `@anthropic-ai/sdk`. It imports `../src/afiwa/spec.ts` (tool schemas, system prompt, limits) from the app, so the app and the server can't drift apart. **Run and deploy it from a full checkout of the repository**, not from this folder alone.

## Run it locally

Requires Node 22.18 or later.

```bash
cd server
```

```bash
npm install
```

Sign in once with the Anthropic CLI (`ant auth login`, which the SDK picks up), or set an API key from the Claude Console:

```bash
export ANTHROPIC_API_KEY=sk-ant-...
```

```bash
npm start
```

It listens on port 8787. Check it with `curl localhost:8787/health`. Then, in the repository root, put the server's address in `.env.local` and restart Expo:

```bash
EXPO_PUBLIC_AFIWA_URL=http://localhost:8787
```

A phone running Expo Go can't reach your computer's `localhost`. Use your computer's LAN address (for example `http://192.168.1.20:8787`), or deploy the server.

Checks:

```bash
npm test
```

```bash
npm run typecheck
```

The tests run the relay against a fake Claude API, so they need no key and no network.

## Settings

| Variable | Default | Purpose |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | none | Required on a host. Keep it in the host's secret settings, never in the app |
| `PORT` | `8787` | Most hosts set this for you |
| `AFIWA_TRUST_PROXY` | off | Set to `1` behind a proxy or load balancer (Render, Fly.io, Cloud Run, Railway) so rate limits use the traveller's IP |
| `AFIWA_RATE_PER_MIN` | `12` | Model calls per minute per IP. One question can take up to 6 calls when Afiwa uses tools |
| `AFIWA_RATE_BURST` | `30` | Short burst allowance per IP |
| `AFIWA_APP_KEY` | none | When set, requests must send it as `x-afiwa-key`. Set the same value as `EXPO_PUBLIC_AFIWA_KEY` in the app. It ships inside the app, so treat it as a filter, not a secret |
| `AFIWA_ALLOWED_ORIGINS` | `*` | Comma-separated origins allowed to call from a browser (the web build). Phones send no origin |
| `AFIWA_MODEL` | `claude-opus-5-5` | The Claude model |
| `AFIWA_EFFORT` | `low` | Thinking effort: `low`, `medium`, `high`, `xhigh` or `max`. Higher is slower and costs more per answer |

The rate limit is kept in memory, so it is per server instance.

## Deploy

Any host that runs Node 22.18+ works. On Render, for example:

1. New **Web Service** from this repository. Leave **Root Directory** empty, because the server reads `src/afiwa/spec.ts` from the app.
2. Build command: `cd server && npm ci`
3. Start command: `cd server && npm start`
4. Environment: `ANTHROPIC_API_KEY` (as a secret), `AFIWA_TRUST_PROXY=1`, and optionally `AFIWA_APP_KEY`.
5. Health check path: `/health`.

Then set `EXPO_PUBLIC_AFIWA_URL` to the service's URL in the app (`.env.local` for development, an EAS environment variable for builds) and rebuild or publish an update.

On free plans that put the server to sleep, the first question after a quiet spell can take a while. The app waits up to 60 seconds, then answers from the offline guide and tries the AI again on the next question.

## What it guards

- The API key, model, system prompt, tool list, `max_tokens` and effort are fixed here, not by the app.
- Conversations are checked before they reach Claude: alternating turns, only text and tool results from the traveller's side, length limits from `AFIWA_LIMITS` (80 messages, 400 KB per request).
- Requests are aborted when the app disconnects or the traveller taps Stop, so a stopped answer stops costing tokens.
- While the model thinks, the server sends a heartbeat line every 15 seconds so proxies keep the stream open. If Claude sends nothing for 150 seconds, the turn ends with an error and the app falls back to the offline guide.
- Requests Claude declines come back as a `refusal` error, and the app shows a polite notice. Server-side fallbacks are on (`fallbacks: "default"`), so some declined requests are retried on another model automatically.

## Stream format

Each line of the `/chat` response is one of:

| Line | Meaning |
| --- | --- |
| `{"type":"text","text":"…"}` | Words of the answer as they arrive |
| `{"type":"tool","name":"search_listings"}` | Afiwa started a tool call (the app shows a status line) |
| `{"type":"reset"}` | The upstream stream broke and is being retried: drop the text since the last result |
| `{"type":"ping"}` | Heartbeat, ignore |
| `{"type":"done","stop_reason":"…","content":[…]}` | The finished turn. The app appends `content` unchanged to the conversation, runs any tool calls and sends the results back |
| `{"type":"error","code":"…"}` | `bad_request`, `rate_limited`, `overloaded`, `config`, `unreachable`, `refusal`, `truncated` or `upstream` |
