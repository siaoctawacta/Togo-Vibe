import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthError, type AuthBackend, type AuthUser } from './backend';

const SESSION_KEY = 'togopulse:dev-session:v1';
const DEV_CODE = '000000';

/**
 * Local stand-in while no Supabase project is configured: nothing is sent and
 * the code is always 000000. Only chosen in development (shouldUseDevBackend).
 */
export function devBackend(): AuthBackend {
  const listeners = new Set<(user: AuthUser | null) => void>();

  const current = async (): Promise<AuthUser | null> => {
    try {
      return JSON.parse((await AsyncStorage.getItem(SESSION_KEY)) ?? 'null');
    } catch {
      return null;
    }
  };

  const save = async (user: AuthUser | null) => {
    if (user) await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(user));
    else await AsyncStorage.removeItem(SESSION_KEY);
    listeners.forEach((cb) => cb(user));
  };

  const signIn = async (user: AuthUser) => {
    await save(user);
    return user;
  };

  return {
    remote: null,
    current,
    onChange: (cb) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    sendCode: async () => {},
    verifyCode: async (channel, target, code) => {
      if (code !== DEV_CODE) throw new AuthError('invalid_code');
      return signIn({
        id: `dev-${target}`,
        ...(channel === 'email' ? { method: 'email', email: target } : { method: 'phone', phone: target }),
        name: '',
      });
    },
    signInWithGoogle: () =>
      signIn({ id: 'dev-google', method: 'google', email: 'dev@example.com', name: 'Dev Google' }),
    signInWithApple: () =>
      signIn({ id: 'dev-apple', method: 'apple', email: 'dev@example.com', name: 'Dev Apple' }),
    setName: async (name) => {
      const user = await current();
      if (!user) throw new AuthError('unknown');
      await save({ ...user, name });
    },
    signOut: () => save(null),
    deleteAccount: () => save(null),
  };
}
