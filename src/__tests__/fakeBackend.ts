import { AuthError, type AuthBackend, type AuthUser } from '../auth/backend';

export const CODE = '123456';

export const phoneUser: AuthUser = { id: 'u1', method: 'phone', phone: '+22890123456', name: '' };

/** In-memory AuthBackend that records every call. `emit` plays a session change. */
export function fakeBackend(initial: AuthUser | null = null) {
  let user = initial;
  const listeners = new Set<(u: AuthUser | null) => void>();
  const calls: unknown[][] = [];
  const emit = (next: AuthUser | null) => {
    user = next;
    listeners.forEach((cb) => cb(next));
  };
  const backend: AuthBackend = {
    current: async () => user,
    onChange: (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    sendCode: async (channel, target) => {
      calls.push(['sendCode', channel, target]);
    },
    verifyCode: async (channel, target, code) => {
      calls.push(['verifyCode', channel, target, code]);
      if (code !== CODE) throw new AuthError('invalid_code');
      emit(phoneUser);
      return phoneUser;
    },
    signInWithGoogle: async () => null,
    signInWithApple: async () => null,
    setName: async (name) => {
      calls.push(['setName', name]);
    },
    signOut: async () => {
      calls.push(['signOut']);
      emit(null);
    },
    deleteAccount: async () => {
      calls.push(['deleteAccount']);
      emit(null);
    },
    remote: null,
  };
  return { backend, calls, emit, listeners };
}
