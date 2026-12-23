import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { unconfiguredBackend, type AuthBackend, type AuthUser } from './backend';
import { authMethods, shouldUseDevBackend, type AuthMethod } from './config';
import { devBackend } from './devBackend';
import { supabase } from './supabaseClient';
import { supabaseBackend } from './supabaseBackend';

interface AuthValue {
  status: 'loading' | 'signedOut' | 'signedIn';
  user: AuthUser | null;
  /** Signed in, but we do not know what to call them yet. */
  needsName: boolean;
  methods: AuthMethod[];
  backend: AuthBackend;
  sendCode: AuthBackend['sendCode'];
  verifyCode: AuthBackend['verifyCode'];
  signInWithGoogle: AuthBackend['signInWithGoogle'];
  signInWithApple: AuthBackend['signInWithApple'];
  setName: AuthBackend['setName'];
  signOut: AuthBackend['signOut'];
  deleteAccount: AuthBackend['deleteAccount'];
}

const AuthContext = createContext<AuthValue | null>(null);

function defaultBackend(): AuthBackend {
  if (shouldUseDevBackend()) return devBackend();
  return supabase ? supabaseBackend(supabase) : unconfiguredBackend;
}

export function AuthProvider({
  children,
  backend: given,
  methods: givenMethods,
}: {
  children: ReactNode;
  backend?: AuthBackend;
  methods?: AuthMethod[];
}) {
  // Both are fixed for the life of the app.
  const [backend] = useState(() => given ?? defaultBackend());
  const [methods] = useState(
    () => givenMethods ?? authMethods(process.env.EXPO_PUBLIC_AUTH_METHODS, Platform.OS),
  );
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  /** True once a session change has told us more than current() can. */
  const changed = useRef(false);

  useEffect(() => {
    let mounted = true;
    const unsubscribe = backend.onChange((next) => {
      changed.current = true;
      setUser(next);
    });
    backend
      .current()
      .catch(() => null)
      .then((found) => {
        if (!mounted) return;
        if (!changed.current) setUser(found);
        setLoading(false);
      });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [backend]);

  const actions = useMemo(() => {
    const apply = (next: AuthUser | null) => {
      changed.current = true;
      setUser(next);
    };
    const signedIn = <T extends AuthUser | null>(next: T) => {
      if (next) apply(next);
      return next;
    };
    return {
      sendCode: ((channel, target) => backend.sendCode(channel, target)) as AuthBackend['sendCode'],
      verifyCode: (async (channel, target, code) =>
        signedIn(await backend.verifyCode(channel, target, code))) as AuthBackend['verifyCode'],
      signInWithGoogle: async () => signedIn(await backend.signInWithGoogle()),
      signInWithApple: async () => signedIn(await backend.signInWithApple()),
      setName: async (name: string) => {
        const trimmed = name.trim();
        await backend.setName(trimmed);
        setUser((u) => u && { ...u, name: trimmed });
      },
      signOut: async () => {
        await backend.signOut();
        apply(null);
      },
      deleteAccount: async () => {
        await backend.deleteAccount();
        apply(null);
      },
    };
  }, [backend]);

  const value = useMemo<AuthValue>(
    () => ({
      status: loading ? 'loading' : user ? 'signedIn' : 'signedOut',
      user,
      needsName: !loading && user !== null && user.name.trim() === '',
      methods,
      backend,
      ...actions,
    }),
    [loading, user, methods, backend, actions],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
