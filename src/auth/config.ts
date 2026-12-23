export type AuthMethod = 'google' | 'apple' | 'phone' | 'email';

const KNOWN_METHODS: AuthMethod[] = ['google', 'apple', 'phone', 'email'];

const isAuthMethod = (value: string): value is AuthMethod =>
  (KNOWN_METHODS as string[]).includes(value);

/**
 * Sign-in buttons to show, from the comma list in EXPO_PUBLIC_AUTH_METHODS.
 * The listed order is kept; Apple only shows on iOS. Sign-in is mandatory, so
 * a list with nothing usable falls back to e-mail.
 */
export function authMethods(raw: string | undefined, os: string): AuthMethod[] {
  const listed = (raw ?? '').split(',').map((part) => part.trim().toLowerCase()).filter(isAuthMethod);
  const shown = [...new Set(listed)].filter((method) => method !== 'apple' || os === 'ios');
  return shown.length ? shown : ['email'];
}

/** True in local development while no Supabase project is configured. */
export function shouldUseDevBackend(): boolean {
  return __DEV__ && !process.env.EXPO_PUBLIC_SUPABASE_URL;
}
