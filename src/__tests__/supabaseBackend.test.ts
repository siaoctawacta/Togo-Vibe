import AsyncStorage from '@react-native-async-storage/async-storage';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import type { SupabaseClient } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import type { AuthUser } from '../auth/backend';
import { mapAuthError, supabaseBackend } from '../auth/supabaseBackend';

jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));
jest.mock('expo-linking', () => ({ createURL: (path: string) => `togopulse://${path}` }));
jest.mock('expo-apple-authentication', () => ({
  signInAsync: jest.fn(),
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
}));

// A stand-in "hash" (every byte flipped) is enough to see which side gets which nonce.
jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  randomUUID: () => 'raw-nonce',
  getRandomValues: jest.fn(),
  digest: async (_: string, data: Uint8Array) => Uint8Array.from(data, (byte) => byte ^ 0xff).buffer,
}));

const browser = jest.mocked(WebBrowser.openAuthSessionAsync);
const apple = jest.mocked(AppleAuthentication.signInAsync);
const realOS = Platform.OS;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});
afterEach(() => {
  Platform.OS = realOS;
  jest.useRealTimers();
});

type Row = { display_name: string } | null;
type Result = { data: Row; error: unknown };

const sbUser = (provider = 'phone', metadata: object = {}) => ({
  id: 'u1',
  phone: provider === 'phone' ? '22890123456' : '',
  email: provider === 'phone' ? '' : 'ama@example.com',
  app_metadata: { provider },
  user_metadata: metadata,
});

/** Only what supabaseBackend calls. */
function fakeClient(user = sbUser()) {
  let session: { user: typeof user } | null = null;
  let listener: (event: string, s: typeof session) => void = () => {};
  const profile = {
    row: { display_name: '' } as Row,
    error: null as unknown,
    /** Rows the update reaches: 0 when the row is missing or RLS refuses it. */
    updated: 1,
    /** While set, profile reads wait for it. */
    gate: undefined as Promise<void> | undefined,
  };
  const calls: unknown[][] = [];
  const ok = async (..._: unknown[]) => ({ data: {}, error: null as unknown });
  const signIn = async (..._: unknown[]) => {
    session = { user };
    listener('SIGNED_IN', session);
    return { data: { user, session }, error: null as unknown };
  };
  const auth = {
    getSession: jest.fn(async () => ({ data: { session }, error: null as unknown })),
    onAuthStateChange: jest.fn((cb: typeof listener) => {
      listener = cb;
      return { data: { subscription: { unsubscribe: () => calls.push(['unsubscribe']) } } };
    }),
    signInWithOtp: jest.fn(ok),
    verifyOtp: jest.fn(signIn),
    signInWithOAuth: jest.fn(async (..._: unknown[]) => ({ data: { url: 'https://auth.example/google' }, error: null as unknown })),
    exchangeCodeForSession: jest.fn(signIn),
    signInWithIdToken: jest.fn(signIn),
    signOut: jest.fn(async (..._: unknown[]) => {
      session = null;
      listener('SIGNED_OUT', null);
      return { error: null as unknown };
    }),
  };
  const from = jest.fn((table: string) => ({
    select: (columns: string) => ({
      eq: (column: string, value: string) => ({
        maybeSingle: jest.fn(async (): Promise<Result> => {
          calls.push(['select', table, columns, column, value]);
          await profile.gate;
          return { data: profile.error ? null : profile.row, error: profile.error };
        }),
      }),
    }),
    update: (values: { display_name: string }) => ({
      eq: (column: string, value: string) => ({
        select: async (columns: string) => {
          calls.push(['update', table, values, column, value, columns]);
          if (profile.error) return { data: null, error: profile.error };
          if (profile.updated) profile.row = values;
          return { data: Array.from({ length: profile.updated }, () => ({ id: value })), error: null };
        },
      }),
    }),
  }));
  const functions = { invoke: jest.fn(ok) };
  const client = { auth, from, functions } as unknown as SupabaseClient;
  return {
    client,
    auth,
    functions,
    profile,
    calls,
    fire: (event: string) => listener(event, session),
    setSession: () => (session = { user }),
  };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

test('phone codes go out on the chosen channel and verify as sms', async () => {
  const fake = fakeClient();
  const backend = supabaseBackend(fake.client);
  await backend.sendCode('whatsapp', '+22890123456');
  expect(fake.auth.signInWithOtp).toHaveBeenCalledWith({ phone: '+22890123456', options: { channel: 'whatsapp' } });
  const user = await backend.verifyCode('whatsapp', '+22890123456', '123456');
  expect(fake.auth.verifyOtp).toHaveBeenCalledWith({ phone: '+22890123456', token: '123456', type: 'sms' });
  expect(user).toEqual({ id: 'u1', method: 'phone', phone: '+22890123456', name: '' });
  expect(backend.remote).toBe(fake.client);
});

test('e-mail codes may create the account and verify as email', async () => {
  const fake = fakeClient(sbUser('email'));
  const backend = supabaseBackend(fake.client);
  await backend.sendCode('email', 'ama@example.com');
  expect(fake.auth.signInWithOtp).toHaveBeenCalledWith({
    email: 'ama@example.com',
    options: { shouldCreateUser: true },
  });
  await backend.verifyCode('email', 'ama@example.com', '123456');
  expect(fake.auth.verifyOtp).toHaveBeenCalledWith({ email: 'ama@example.com', token: '123456', type: 'email' });
});

test.each([
  // GoTrue gives this one answer for a wrong code and for an expired one.
  [{ code: 'otp_expired', status: 403 }, 'invalid_code'],
  [{ status: 429 }, 'too_many_requests'],
  [{ code: 'over_request_rate_limit' }, 'too_many_requests'],
  [{ code: 'over_sms_send_rate_limit' }, 'too_many_requests'],
  [{ code: 'over_email_send_rate_limit' }, 'too_many_requests'],
  [{ name: 'AuthRetryableFetchError', status: 0 }, 'network'],
  [{ name: 'FunctionsFetchError' }, 'network'],
  [new TypeError('Network request failed'), 'network'],
  [{ message: 'TypeError: Network request failed', code: '' }, 'network'],
  [{ status: 500 }, 'unknown'],
  [{ status: 403 }, 'unknown'],
  [undefined, 'unknown'],
])('maps %p to %s', (error, code) => {
  expect(mapAuthError(error).code).toBe(code);
});

test('a 403 while verifying is a wrong code', async () => {
  expect(mapAuthError({ status: 403 }, true).code).toBe('invalid_code');
  const fake = fakeClient();
  fake.auth.verifyOtp.mockResolvedValueOnce({ data: {}, error: { status: 403 } } as never);
  await expect(supabaseBackend(fake.client).verifyCode('sms', '+22890123456', '000000')).rejects.toMatchObject({
    name: 'AuthError',
    code: 'invalid_code',
  });
});

test('returned and thrown errors both become AuthError', async () => {
  const fake = fakeClient();
  const backend = supabaseBackend(fake.client);
  fake.auth.signInWithOtp.mockResolvedValueOnce({ data: {}, error: { status: 429 } });
  await expect(backend.sendCode('sms', '+22890123456')).rejects.toMatchObject({ code: 'too_many_requests' });
  fake.auth.signInWithOtp.mockRejectedValueOnce(new TypeError('Network request failed'));
  await expect(backend.sendCode('sms', '+22890123456')).rejects.toMatchObject({ code: 'network' });
});

test('setName updates the own profile row', async () => {
  const fake = fakeClient();
  fake.setSession();
  const backend = supabaseBackend(fake.client);
  await backend.setName('Ama');
  expect(fake.calls).toContainEqual(['update', 'profiles', { display_name: 'Ama' }, 'id', 'u1', 'id']);
  await expect(backend.current()).resolves.toMatchObject({ name: 'Ama' });
});

test('setName without a session, or refused by the server, throws', async () => {
  const fake = fakeClient();
  const backend = supabaseBackend(fake.client);
  await expect(backend.setName('Ama')).rejects.toMatchObject({ code: 'unknown' });
  fake.setSession();
  fake.profile.error = { message: 'TypeError: Network request failed', code: '' };
  await expect(backend.setName('Ama')).rejects.toMatchObject({ code: 'network' });
});

test('setName that reaches no profile row throws', async () => {
  const fake = fakeClient();
  fake.setSession();
  fake.profile.updated = 0;
  await expect(supabaseBackend(fake.client).setName('Ama')).rejects.toMatchObject({ code: 'unknown' });
});

test.each([
  [{ display_name: 'Ama' }, { full_name: 'Other' }, 'Ama'],
  [{ display_name: '' }, { full_name: 'Ama K' }, 'Ama K'],
  [null, { name: 'Ama N' }, 'Ama N'],
  [{ display_name: '' }, {}, ''],
])('name comes from profile %p then metadata %p', async (row, metadata, name) => {
  const fake = fakeClient(sbUser('google', metadata));
  fake.profile.row = row;
  fake.setSession();
  await expect(supabaseBackend(fake.client).current()).resolves.toEqual({
    id: 'u1',
    method: 'google',
    email: 'ama@example.com',
    name,
  });
});

test('the profile is read once per session, and again after sign-out', async () => {
  const fake = fakeClient();
  fake.profile.row = { display_name: 'Ama' };
  const backend = supabaseBackend(fake.client);
  const seen: (AuthUser | null)[] = [];
  const stop = backend.onChange((u) => seen.push(u));
  await backend.verifyCode('sms', '+22890123456', '123456');
  fake.fire('TOKEN_REFRESHED');
  await tick();
  await backend.current();
  expect(fake.calls.filter((c) => c[0] === 'select')).toHaveLength(1);
  await backend.signOut();
  await tick();
  expect(seen.at(-1)).toBeNull();
  await backend.verifyCode('sms', '+22890123456', '123456');
  expect(fake.calls.filter((c) => c[0] === 'select')).toHaveLength(2);
  stop();
  expect(fake.calls).toContainEqual(['unsubscribe']);
});

test('a sign-out is not overtaken by an earlier, slower session change', async () => {
  const fake = fakeClient();
  const backend = supabaseBackend(fake.client);
  const seen: (AuthUser | null)[] = [];
  backend.onChange((u) => seen.push(u));
  fake.setSession();
  fake.fire('SIGNED_IN');
  await backend.signOut();
  await tick();
  expect(seen).toEqual([null]);
});

test.each(['already reading the profile', 'not yet started'])(
  'a session change %s at sign-out leaves nothing on the device',
  async (moment) => {
    const fake = fakeClient();
    fake.profile.row = { display_name: 'Ama' };
    let release = () => {};
    fake.profile.gate = new Promise<void>((resolve) => (release = resolve));
    const backend = supabaseBackend(fake.client);
    backend.onChange(() => {});
    fake.setSession();
    fake.fire('TOKEN_REFRESHED');
    if (moment === 'already reading the profile') await tick();
    await backend.signOut();
    await tick();
    release();
    await tick();
    await expect(AsyncStorage.getItem('togopulse:auth-user:v1')).resolves.toBeNull();
  },
);

test('a failing profile read does not block sign-in and keeps the last known name', async () => {
  const fake = fakeClient();
  fake.profile.row = { display_name: 'Ama' };
  fake.setSession();
  await supabaseBackend(fake.client).current();
  fake.profile.error = { message: 'TypeError: Network request failed' };
  // A new backend is a restarted app.
  await expect(supabaseBackend(fake.client).current()).resolves.toMatchObject({ name: 'Ama' });
});

test('stays signed in offline when the expired session cannot be refreshed', async () => {
  const fake = fakeClient();
  fake.profile.row = { display_name: 'Ama' };
  fake.setSession();
  const user = await supabaseBackend(fake.client).current();
  const offline = { data: { session: null }, error: { name: 'AuthRetryableFetchError' } };
  fake.auth.getSession.mockResolvedValueOnce(offline);
  await expect(supabaseBackend(fake.client).current()).resolves.toEqual(user);

  // A refresh that keeps retrying must not hold the launch screen either.
  jest.useFakeTimers();
  fake.auth.getSession.mockReturnValueOnce(new Promise(() => {}));
  const slow = supabaseBackend(fake.client).current();
  await jest.advanceTimersByTimeAsync(5000);
  await expect(slow).resolves.toEqual(user);
});

test('no session and no error means signed out, and forgets the user', async () => {
  const fake = fakeClient();
  fake.setSession();
  await supabaseBackend(fake.client).current();
  const fresh = fakeClient();
  await expect(supabaseBackend(fresh.client).current()).resolves.toBeNull();
  fresh.auth.getSession.mockResolvedValueOnce({
    data: { session: null },
    error: { name: 'AuthRetryableFetchError' },
  });
  await expect(supabaseBackend(fresh.client).current()).resolves.toBeNull();
});

test('deleteAccount calls the function then signs out this device', async () => {
  const fake = fakeClient();
  const backend = supabaseBackend(fake.client);
  await backend.deleteAccount();
  expect(fake.functions.invoke).toHaveBeenCalledWith('delete-account');
  expect(fake.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
});

test('a failed deletion keeps the person signed in', async () => {
  const fake = fakeClient();
  fake.functions.invoke.mockResolvedValueOnce({ data: {}, error: { name: 'FunctionsFetchError' } });
  await expect(supabaseBackend(fake.client).deleteAccount()).rejects.toMatchObject({ code: 'network' });
  expect(fake.auth.signOut).not.toHaveBeenCalled();
});

test('Google on a phone exchanges the code from the returned URL', async () => {
  Platform.OS = 'android';
  const fake = fakeClient(sbUser('google'));
  browser.mockResolvedValueOnce({ type: 'success', url: 'togopulse://auth/callback?code=abc' });
  await expect(supabaseBackend(fake.client).signInWithGoogle()).resolves.toMatchObject({ method: 'google' });
  expect(fake.auth.signInWithOAuth).toHaveBeenCalledWith({
    provider: 'google',
    options: { redirectTo: 'togopulse://auth/callback', skipBrowserRedirect: true },
  });
  expect(browser).toHaveBeenCalledWith('https://auth.example/google', 'togopulse://auth/callback');
  expect(fake.auth.exchangeCodeForSession).toHaveBeenCalledWith('abc');
});

test('closing the Google sheet is not an error', async () => {
  Platform.OS = 'android';
  const fake = fakeClient();
  browser.mockResolvedValueOnce({ type: 'dismiss' } as WebBrowser.WebBrowserAuthSessionResult);
  await expect(supabaseBackend(fake.client).signInWithGoogle()).resolves.toBeNull();
  expect(fake.auth.exchangeCodeForSession).not.toHaveBeenCalled();
});

test('a Google error in the returned URL is thrown', async () => {
  Platform.OS = 'android';
  const fake = fakeClient();
  browser.mockResolvedValueOnce({ type: 'success', url: 'togopulse://auth/callback?error_description=nope' });
  await expect(supabaseBackend(fake.client).signInWithGoogle()).rejects.toMatchObject({ code: 'unknown' });
  expect(fake.auth.exchangeCodeForSession).not.toHaveBeenCalled();
});

test('declining Google consent is a cancel', async () => {
  Platform.OS = 'android';
  const fake = fakeClient();
  browser.mockResolvedValueOnce({
    type: 'success',
    url: 'togopulse://auth/callback?error=access_denied&error_description=The+user+denied+access',
  });
  await expect(supabaseBackend(fake.client).signInWithGoogle()).resolves.toBeNull();
  expect(fake.auth.exchangeCodeForSession).not.toHaveBeenCalled();
});

test('Google on web is a plain redirect', async () => {
  Platform.OS = 'web';
  const original = window.location;
  Object.defineProperty(window, 'location', { value: { origin: 'https://togo.example' }, configurable: true });
  try {
    const fake = fakeClient();
    await expect(supabaseBackend(fake.client).signInWithGoogle()).resolves.toBeNull();
    expect(fake.auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'https://togo.example' },
    });
    expect(browser).not.toHaveBeenCalled();
  } finally {
    Object.defineProperty(window, 'location', { value: original, configurable: true });
  }
});

const credential = {
  identityToken: 'apple-token',
  fullName: { givenName: 'Ama', familyName: 'Koffi' },
} as unknown as AppleAuthentication.AppleAuthenticationCredential;

test('Apple sends the hashed nonce to Apple, the raw one to Supabase, and saves the name', async () => {
  Platform.OS = 'ios';
  const fake = fakeClient(sbUser('apple'));
  apple.mockResolvedValueOnce(credential);
  const backend = supabaseBackend(fake.client);
  const seen: (AuthUser | null)[] = [];
  backend.onChange((u) => seen.push(u));
  await expect(backend.signInWithApple()).resolves.toMatchObject({ method: 'apple', name: 'Ama Koffi' });
  await tick();
  // The session change must not show a nameless user while the name is being saved.
  expect(seen.map((u) => u?.name)).toEqual(['Ama Koffi']);
  const { nonce: hashed, requestedScopes } = apple.mock.calls[0][0]!;
  const sent = (fake.auth.signInWithIdToken.mock.calls[0] as unknown as [{ nonce: string; token: string }])[0];
  expect(sent.token).toBe('apple-token');
  expect(requestedScopes).toEqual([0, 1]);
  expect(sent.nonce).toBe('raw-nonce');
  const flipped = Array.from('raw-nonce', (c) => (c.charCodeAt(0) ^ 0xff).toString(16).padStart(2, '0'));
  expect(hashed).toBe(flipped.join(''));
  expect(fake.calls).toContainEqual(['update', 'profiles', { display_name: 'Ama Koffi' }, 'id', 'u1', 'id']);
});

test('Apple does not overwrite a name the profile already has', async () => {
  Platform.OS = 'ios';
  const fake = fakeClient(sbUser('apple'));
  fake.profile.row = { display_name: 'Afi' };
  apple.mockResolvedValueOnce(credential);
  await expect(supabaseBackend(fake.client).signInWithApple()).resolves.toMatchObject({ name: 'Afi' });
  expect(fake.calls.filter((c) => c[0] === 'update')).toHaveLength(0);
});

test('cancelling Apple returns null; Apple is refused off iOS', async () => {
  Platform.OS = 'ios';
  const fake = fakeClient();
  apple.mockRejectedValueOnce(Object.assign(new Error('canceled'), { code: 'ERR_REQUEST_CANCELED' }));
  await expect(supabaseBackend(fake.client).signInWithApple()).resolves.toBeNull();
  Platform.OS = 'android';
  await expect(supabaseBackend(fake.client).signInWithApple()).rejects.toMatchObject({ code: 'unknown' });
  expect(fake.auth.signInWithIdToken).not.toHaveBeenCalled();
});

test('sign-out does not hang when the server never answers', async () => {
  const fake = fakeClient();
  fake.setSession();
  const backend = supabaseBackend(fake.client);
  await backend.current();
  // The local session is gone before the request; only the revoke request hangs.
  fake.auth.signOut.mockReturnValueOnce(new Promise(() => {}));
  jest.useFakeTimers();
  let done = false;
  const signingOut = backend.signOut().then(() => (done = true));
  await jest.advanceTimersByTimeAsync(4999);
  expect(done).toBe(false);
  await jest.advanceTimersByTimeAsync(1);
  await signingOut;
  expect(done).toBe(true);
  await expect(AsyncStorage.getItem('togopulse:auth-user:v1')).resolves.toBeNull();
});
