import type { CodeChannel } from './backend';

export type AuthMethod = 'google' | 'apple' | 'phone' | 'email';
export type PhoneChannel = Exclude<CodeChannel, 'email'>;

/** `sms` and `whatsapp` turn on one phone channel each; `phone` turns on both. */
const TOKENS: Record<string, AuthMethod> = {
  google: 'google',
  apple: 'apple',
  phone: 'phone',
  sms: 'phone',
  whatsapp: 'phone',
  email: 'email',
};

const tokens = (raw: string | undefined) =>
  (raw ?? '').split(',').map((part) => part.trim().toLowerCase()).filter((token) => token in TOKENS);

/**
 * Sign-in buttons to show, from the comma list in EXPO_PUBLIC_AUTH_METHODS.
 * The listed order is kept; Apple only shows on iOS. Sign-in is mandatory, so
 * a list with nothing usable falls back to e-mail.
 */
export function authMethods(raw: string | undefined, os: string): AuthMethod[] {
  const listed = tokens(raw).map((token) => TOKENS[token]);
  const shown = [...new Set(listed)].filter((method) => method !== 'apple' || os === 'ios');
  return shown.length ? shown : ['email'];
}

/**
 * Channels the phone form offers, WhatsApp first: only those listed (`sms`, `whatsapp`, or
 * `phone` for both), so a channel the project cannot send on yet never shows.
 */
export function phoneChannels(raw: string | undefined): PhoneChannel[] {
  const listed = tokens(raw);
  const all = listed.includes('phone');
  return (['whatsapp', 'sms'] as const).filter((channel) => all || listed.includes(channel));
}

/** True in local development while no Supabase project is configured. */
export function shouldUseDevBackend(): boolean {
  return __DEV__ && !process.env.EXPO_PUBLIC_SUPABASE_URL;
}
