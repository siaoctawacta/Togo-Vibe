import type { SupabaseClient } from '@supabase/supabase-js';

export type CodeChannel = 'whatsapp' | 'sms' | 'email';

export interface AuthUser {
  id: string;
  method: 'google' | 'apple' | 'phone' | 'email';
  /** E.164. */
  phone?: string;
  email?: string;
  /** From the profile or Google/Apple; '' until the person gives one. */
  name: string;
}

export interface AuthBackend {
  current(): Promise<AuthUser | null>;
  onChange(cb: (user: AuthUser | null) => void): () => void;
  sendCode(channel: CodeChannel, target: string): Promise<void>;
  verifyCode(channel: CodeChannel, target: string, code: string): Promise<AuthUser>;
  /** Null when the person cancelled (on web: the page is leaving for Google). */
  signInWithGoogle(): Promise<AuthUser | null>;
  /** Null when the person cancelled. */
  signInWithApple(): Promise<AuthUser | null>;
  setName(name: string): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;
  /** The database to sync with; null for fakes. */
  remote: SupabaseClient | null;
}

export type AuthErrorCode = 'invalid_code' | 'expired_code' | 'too_many_requests' | 'network' | 'unknown';

export class AuthError extends Error {
  constructor(readonly code: AuthErrorCode) {
    super(code);
    this.name = 'AuthError';
  }
}

const refuse = async (): Promise<never> => {
  throw new AuthError('unknown');
};

/** For a build without a complete Supabase configuration: nobody can sign in. */
export const unconfiguredBackend: AuthBackend = {
  current: async () => null,
  onChange: () => () => {},
  sendCode: refuse,
  verifyCode: refuse,
  signInWithGoogle: refuse,
  signInWithApple: refuse,
  setName: refuse,
  signOut: refuse,
  deleteAccount: refuse,
  remote: null,
};
