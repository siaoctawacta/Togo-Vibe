import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import { randomUUID } from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { AuthError, type AuthBackend, type AuthUser, type CodeChannel } from './backend';
import { sha256 } from './cryptoPolyfill';

/** The signed-in person as last seen, so an offline launch still knows them. */
const USER_KEY = 'togopulse:auth-user:v1';
/** How long a slow network may hold up the launch screen or a sign-in. */
const PATIENCE_MS = 5000;

/** Turns anything supabase-js returns or throws into an AuthError. */
export function mapAuthError(error: unknown, verifying = false): AuthError {
  if (error instanceof AuthError) return error;
  const { code, status, name, message } = (error ?? {}) as {
    code?: string;
    status?: number;
    name?: string;
    message?: string;
  };
  // GoTrue gives this code for a wrong token as well as for an expired one.
  if (code === 'otp_expired') return new AuthError('invalid_code');
  if (status === 429 || /^over_(request|sms_send|email_send)_rate_limit$/.test(code ?? '')) {
    return new AuthError('too_many_requests');
  }
  if (
    name === 'AuthRetryableFetchError' ||
    name === 'FunctionsFetchError' ||
    /Network request failed|Failed to fetch/.test(message ?? '')
  ) {
    return new AuthError('network');
  }
  if (verifying && status === 403) return new AuthError('invalid_code');
  return new AuthError('unknown');
}

async function guard<T>(run: () => Promise<T>, verifying = false): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw mapAuthError(error, verifying);
  }
}

/** supabase-js mostly returns errors instead of throwing them. */
function check<T extends { error: unknown }>(result: T): T {
  if (result.error) throw result.error;
  return result;
}

/** `work`, or `fallback` if it takes too long. */
function within<T>(work: PromiseLike<T>, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<T>((resolve) => (timer = setTimeout(() => resolve(fallback), PATIENCE_MS)));
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

const readUser = async (): Promise<AuthUser | null> => {
  try {
    return JSON.parse((await AsyncStorage.getItem(USER_KEY)) ?? 'null');
  } catch {
    return null;
  }
};
// The copy is a convenience: failing to write it must not fail a sign-in.
const storeUser = (user: AuthUser) => AsyncStorage.setItem(USER_KEY, JSON.stringify(user)).catch(() => {});

export function supabaseBackend(client: SupabaseClient): AuthBackend {
  /** The profile name of the current session, read once. Null when the read failed. */
  let profile: { id: string; name: Promise<string | null> } | undefined;
  /** Set while Apple sign-in is still saving the name, to hold back session changes. */
  let settling: Promise<void> | undefined;
  /** Bumped at sign-out, so work started before it cannot write the person back to the device. */
  let generation = 0;

  const readName = async (id: string): Promise<string | null> => {
    try {
      const { data } = check(await client.from('profiles').select('display_name').eq('id', id).maybeSingle());
      return (data as { display_name: string | null } | null)?.display_name ?? '';
    } catch {
      return null;
    }
  };

  const toUser = async (user: User, born = generation): Promise<AuthUser> => {
    if (profile?.id !== user.id) profile = { id: user.id, name: within(readName(user.id), null) };
    const entry = profile;
    let name = await entry.name;
    // setName ran in the meantime.
    if (profile !== entry && profile?.id === user.id) return toUser(user, born);
    if (name === null) {
      if (profile === entry) profile = undefined; // try again at the next session change
      const last = await readUser();
      if (last?.id === user.id) name = last.name;
    }
    const metadata = user.user_metadata ?? {};
    const provider = user.app_metadata?.provider;
    const result: AuthUser = {
      id: user.id,
      method: provider === 'google' || provider === 'apple' || provider === 'phone' ? provider : 'email',
      // Supabase stores phone numbers without the '+'.
      ...(user.phone ? { phone: `+${user.phone.replace(/^\+/, '')}` } : null),
      ...(user.email ? { email: user.email } : null),
      name: name || metadata.full_name || metadata.name || '',
    };
    if (born === generation) await storeUser(result);
    return result;
  };

  const forget = async () => {
    generation += 1;
    profile = undefined;
    await AsyncStorage.removeItem(USER_KEY).catch(() => {});
  };

  const saveName = async (id: string, name: string) => {
    const born = generation;
    // An update that reaches no row (missing, or refused by RLS) is not an error to PostgREST.
    const { data } = check(await client.from('profiles').update({ display_name: name }).eq('id', id).select('id'));
    if (data?.length !== 1) throw new AuthError('unknown');
    profile = { id, name: Promise.resolve(name) };
    const last = await readUser();
    if (last?.id === id && born === generation) await storeUser({ ...last, name });
  };

  // 'local' signs this device out even when the server cannot be reached: the session is
  // removed before the revoke request, so a request that never answers is not waited for.
  const signOut = async () => {
    generation += 1;
    await within(client.auth.signOut({ scope: 'local' }), null);
    await forget();
  };

  return {
    remote: client,

    async current() {
      const last = await readUser();
      const born = generation;
      const load = async () => {
        const { data, error } = await client.auth.getSession();
        if (data.session) return toUser(data.session.user, born);
        // Offline with an expired token: the session is still stored and refreshes later.
        if (error && mapAuthError(error).code === 'network') return last;
        await forget();
        return null;
      };
      const work = load().catch(() => last);
      return last ? within(work, last) : work;
    },

    onChange(cb) {
      let latest = 0;
      let active = true;
      const { data } = client.auth.onAuthStateChange((event, session) => {
        if (event === 'INITIAL_SESSION') return; // current() answers this
        const turn = ++latest;
        // Taken now: a sign-out may happen before the timer below runs.
        const born = generation;
        // auth-js may hold its lock during this callback: calling back into it here can deadlock.
        setTimeout(async () => {
          await settling;
          const user = session ? await toUser(session.user, born) : null;
          if (!user) await forget();
          if (active && turn === latest) cb(user);
        }, 0);
      });
      return () => {
        active = false;
        data.subscription.unsubscribe();
      };
    },

    sendCode: (channel: CodeChannel, target: string) =>
      guard(async () => {
        check(
          await client.auth.signInWithOtp(
            channel === 'email'
              ? { email: target, options: { shouldCreateUser: true } }
              : { phone: target, options: { channel } },
          ),
        );
      }),

    verifyCode: (channel, target, code) =>
      guard(async () => {
        const { data } = check(
          await client.auth.verifyOtp(
            channel === 'email'
              ? { email: target, token: code, type: 'email' }
              : { phone: target, token: code, type: 'sms' },
          ),
        );
        if (!data.user) throw new AuthError('unknown');
        return toUser(data.user);
      }, true),

    signInWithGoogle: () =>
      guard(async () => {
        if (Platform.OS === 'web') {
          // The page leaves for Google; detectSessionInUrl picks the session up on return.
          check(
            await client.auth.signInWithOAuth({
              provider: 'google',
              options: { redirectTo: window.location.origin },
            }),
          );
          return null;
        }
        const redirectTo = Linking.createURL('auth/callback');
        const { data } = check(
          await client.auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo, skipBrowserRedirect: true },
          }),
        );
        if (!data.url) throw new AuthError('unknown');
        const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
        if (result.type !== 'success') return null;
        const params = new URL(result.url).searchParams;
        // The person said no on Google's consent page.
        if (params.get('error') === 'access_denied') return null;
        const code = params.get('code');
        if (!code || params.get('error_description')) throw new AuthError('unknown');
        const exchanged = check(await client.auth.exchangeCodeForSession(code));
        if (!exchanged.data.user) throw new AuthError('unknown');
        return toUser(exchanged.data.user);
      }),

    signInWithApple: () =>
      guard(async () => {
        if (Platform.OS !== 'ios') throw new AuthError('unknown');
        // Apple signs the hash into the token; Supabase checks it against the raw value.
        const nonce = randomUUID();
        const hash = new Uint8Array(await sha256(new TextEncoder().encode(nonce)));
        let credential;
        try {
          credential = await AppleAuthentication.signInAsync({
            requestedScopes: [
              AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
              AppleAuthentication.AppleAuthenticationScope.EMAIL,
            ],
            nonce: Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join(''),
          });
        } catch (error) {
          if ((error as { code?: string }).code === 'ERR_REQUEST_CANCELED') return null;
          throw error;
        }
        if (!credential.identityToken) throw new AuthError('unknown');

        let done = () => {};
        settling = new Promise<void>((resolve) => (done = resolve));
        try {
          const { data } = check(
            await client.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken, nonce }),
          );
          if (!data.user) throw new AuthError('unknown');
          const user = await toUser(data.user);
          // Apple gives the name only the first time, and never in the token.
          const { givenName, familyName } = credential.fullName ?? {};
          const name = [givenName, familyName].filter(Boolean).join(' ');
          if (user.name || !name) return user;
          try {
            await saveName(user.id, name);
          } catch {
            return user; // signed in all the same; the name screen asks for it
          }
          return toUser(data.user);
        } finally {
          done();
        }
      }),

    setName: (name) =>
      guard(async () => {
        const { data, error } = await client.auth.getSession();
        if (!data.session) throw error ?? new AuthError('unknown');
        await saveName(data.session.user.id, name);
      }),

    signOut: () => guard(signOut),

    deleteAccount: () =>
      guard(async () => {
        check(await client.functions.invoke('delete-account'));
        await signOut();
      }),
  };
}
