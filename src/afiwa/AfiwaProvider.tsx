import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { useLocation } from '../state/LocationProvider';
import { nearbyEntries, runTool, type Session } from './catalog';
import { localReply } from './offline';
import { AfiwaError, onlineConfigured, streamTurn, type ApiBlock, type ApiMessage } from './remote';
import { AFIWA_LIMITS, type ToolName } from './spec';

export type Notice = 'fellBack' | 'refusal' | 'rateLimited' | 'error' | 'cutShort' | 'freshMemory';

export interface ChatMessage {
  id: string;
  role: 'user' | 'afiwa';
  text: string;
  /** Listings shown as cards under the message. */
  refs: string[];
  suggestions: string[];
  status: 'thinking' | 'streaming' | 'done' | 'stopped';
  /** Who answered: the AI model, or the offline guide. */
  source?: 'ai' | 'offline';
  /** The tool Afiwa is running right now (status line). */
  tool?: ToolName;
  notice?: Notice;
}

interface AfiwaValue {
  messages: ChatMessage[];
  busy: boolean;
  /** 'ai' when a backend is configured; the offline guide answers otherwise (and when it can't be reached). */
  mode: 'ai' | 'offline';
  /** The last attempt to reach the backend failed; the next message retries. */
  unreachable: boolean;
  send: (text: string) => void;
  stop: () => void;
  reset: () => void;
}

const AfiwaContext = createContext<AfiwaValue | null>(null);

const WEEKDAYS = {
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  fr: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
};

/** The app context block that opens every traveler message sent to the model (see the system prompt). */
function contextBlock(s: Session) {
  const d = s.now;
  const time = `${WEEKDAYS.en[d.getUTCDay()]} ${d.toISOString().slice(0, 10)}, ${d.toISOString().slice(11, 16)} GMT`;
  const town = s.located ? nearbyEntries(s.origin, { radiusKm: 40, limit: 1 })[0]?.e.city : undefined;
  const where = s.located
    ? `shared, ${s.origin.lat.toFixed(3)}, ${s.origin.lng.toFixed(3)}${town ? ` (near ${town})` : ''}`
    : 'not shared (distances are from central Lomé)';
  return `[App context, not typed by the traveler] Language: ${s.lang === 'fr' ? 'French' : 'English'}. Togo time: ${time}. Traveler location: ${where}.`;
}

const joinParts = (a: string, b: string) => (a && b ? `${a.trimEnd()}\n\n${b.trimStart()}` : a || b);

export function AfiwaProvider({ children }: { children: ReactNode }) {
  const { lang } = useI18n();
  const { origin, isUserLocation } = useLocation();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [unreachable, setUnreachable] = useState(false);

  // The conversation in the API's shape (only exchanges the model took part in).
  const history = useRef<ApiMessage[]>([]);
  const abort = useRef<AbortController | null>(null);
  const nextId = useRef(0);

  const patch = useCallback((id: string, change: Partial<ChatMessage> | ((m: ChatMessage) => Partial<ChatMessage>)) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...(typeof change === 'function' ? change(m) : change) } : m)));
  }, []);

  /** Types the offline guide's answer out quickly, so both engines feel the same. */
  const answerOffline = useCallback(
    async (id: string, text: string, s: Session, signal: AbortSignal, notice?: Notice) => {
      const reply = localReply(text, s);
      patch(id, { status: 'streaming', source: 'offline', notice, tool: undefined });
      const step = Math.max(6, Math.ceil(reply.text.length / 40));
      for (let i = step; i < reply.text.length && !signal.aborted; i += step) {
        const shown = reply.text.slice(0, i);
        patch(id, { text: shown });
        await new Promise((r) => setTimeout(r, 16));
      }
      if (signal.aborted) return patch(id, { status: 'stopped' });
      patch(id, { text: reply.text, refs: reply.refs, suggestions: reply.suggestions, status: 'done' });
    },
    [patch],
  );

  const answerOnline = useCallback(
    async (id: string, text: string, s: Session, signal: AbortSignal) => {
      const h = history.current;
      let notice: Notice | undefined;
      // A very long conversation starts a fresh memory rather than failing.
      if (h.length + AFIWA_LIMITS.maxSteps * 2 + 1 > AFIWA_LIMITS.maxMessages) {
        h.length = 0;
        notice = 'freshMemory';
      }
      const start = h.length;
      const turn: ApiBlock[] = [
        { type: 'text', text: contextBlock(s) },
        { type: 'text', text },
      ];
      // If the previous answer stopped right after tool results, the new words join that turn.
      const last = h[h.length - 1];
      if (last?.role === 'user') last.content = [...last.content, ...turn];
      else h.push({ role: 'user', content: turn });
      const lastBefore = last?.role === 'user' ? last.content.length - turn.length : -1;

      let shown = '';
      let partial = '';
      let refs: string[] = [];
      const rollback = () => {
        h.length = start;
        if (lastBefore >= 0) h[h.length - 1].content = h[h.length - 1].content.slice(0, lastBefore);
      };

      try {
        for (let step = 0; step < AFIWA_LIMITS.maxSteps; step++) {
          let stepText = '';
          partial = '';
          const result = await streamTurn(
            h,
            (e) => {
              if (e.type === 'text') {
                stepText += e.text;
                partial = stepText;
                patch(id, { text: joinParts(shown, stepText), status: 'streaming', tool: undefined });
              } else if (e.type === 'tool') {
                patch(id, { tool: e.name as ToolName, status: shown || stepText ? 'streaming' : 'thinking' });
              } else {
                stepText = '';
                partial = '';
                patch(id, { text: shown });
              }
            },
            signal,
          );
          h.push({ role: 'assistant', content: result.content });
          shown = joinParts(shown, stepText);

          const calls = result.content.filter((b) => b.type === 'tool_use') as unknown as { id: string; name: string; input: unknown }[];
          if (result.stopReason !== 'tool_use' || calls.length === 0) break;

          const session = { ...s, now: new Date() };
          const results = calls.map((call) => {
            const out = runTool(call.name, call.input, session);
            if (out.show) refs = [...new Set([...refs, ...out.show])];
            return { type: 'tool_result', tool_use_id: call.id, content: out.content, ...(out.isError ? { is_error: true } : {}) };
          });
          h.push({ role: 'user', content: results });
          patch(id, { refs, text: shown });
        }
        setUnreachable(false);
        patch(id, { text: shown, refs, status: 'done', tool: undefined, source: 'ai', notice });
      } catch (err) {
        // Stopped by the traveler: keep the steps that finished, so a follow-up question
        // still has its context (a trailing tool_result turn joins the next question).
        if (signal.aborted) return patch(id, { status: 'stopped', tool: undefined, text: joinParts(shown, partial), refs });
        rollback();
        const code = err instanceof AfiwaError ? err.code : 'upstream';
        if (code === 'refusal') return patch(id, { status: 'done', tool: undefined, source: 'ai', notice: 'refusal', text: shown });
        if (code === 'offline' || code === 'unreachable') setUnreachable(true);
        const fallbackNotice: Notice = code === 'rate_limited' ? 'rateLimited' : code === 'offline' || code === 'unreachable' ? 'fellBack' : 'error';
        // Nothing useful arrived: answer from the offline guide instead of leaving the traveler with an error.
        if (!shown) return answerOffline(id, text, s, signal, fallbackNotice);
        patch(id, { status: 'done', tool: undefined, source: 'ai', notice: 'cutShort', text: shown, refs });
      }
    },
    [answerOffline, patch],
  );

  const send = useCallback(
    (raw: string) => {
      const text = raw.trim().slice(0, AFIWA_LIMITS.maxInput);
      if (!text || abort.current) return;
      const n = nextId.current;
      nextId.current += 2;
      const userId = `m${n}`;
      const replyId = `m${n + 1}`;
      setMessages((prev) => [
        ...prev,
        { id: userId, role: 'user', text, refs: [], suggestions: [], status: 'done' },
        { id: replyId, role: 'afiwa', text: '', refs: [], suggestions: [], status: 'thinking' },
      ]);
      setBusy(true);
      const controller = new AbortController();
      abort.current = controller;
      const session: Session = { lang, origin, located: isUserLocation, now: new Date() };
      const run = onlineConfigured ? answerOnline(replyId, text, session, controller.signal) : answerOffline(replyId, text, session, controller.signal);
      run.finally(() => {
        abort.current = null;
        setBusy(false);
      });
    },
    [answerOffline, answerOnline, lang, origin, isUserLocation],
  );

  const stop = useCallback(() => abort.current?.abort(), []);

  const reset = useCallback(() => {
    abort.current?.abort();
    history.current = [];
    setMessages([]);
  }, []);

  // A conversation belongs to the person who had it: it ends when they sign out, however the
  // session ends, and the next person starts a new one.
  const uid = useAuth().user?.id ?? null;
  const owner = useRef(uid);
  useEffect(() => {
    if (owner.current === uid) return;
    owner.current = uid;
    reset();
  }, [uid, reset]);

  const value = useMemo<AfiwaValue>(
    () => ({ messages, busy, mode: onlineConfigured ? 'ai' : 'offline', unreachable, send, stop, reset }),
    [messages, busy, unreachable, send, stop, reset],
  );
  return <AfiwaContext.Provider value={value}>{children}</AfiwaContext.Provider>;
}

export function useAfiwa() {
  const ctx = useContext(AfiwaContext);
  if (!ctx) throw new Error('useAfiwa must be used inside <AfiwaProvider>');
  return ctx;
}
