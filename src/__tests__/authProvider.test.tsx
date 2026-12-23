import AsyncStorage from '@react-native-async-storage/async-storage';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AuthProvider, useAuth } from '../auth/AuthProvider';
import type { AuthBackend, AuthUser } from '../auth/backend';
import { devBackend } from '../auth/devBackend';
import { CODE, fakeBackend, phoneUser } from './fakeBackend';

// No Supabase project in tests; this also keeps its "Supabase is off" warning out of the output.
jest.mock('../auth/supabaseClient', () => ({ supabase: null }));

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
beforeEach(() => AsyncStorage.clear());
afterEach(() => {
  if (url === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  else process.env.EXPO_PUBLIC_SUPABASE_URL = url;
});

const setup = (backend?: AuthBackend) =>
  renderHook(() => useAuth(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <AuthProvider backend={backend} methods={['phone', 'email']}>
        {children}
      </AuthProvider>
    ),
  });

test('is loading until the backend knows the current user', async () => {
  const { backend } = fakeBackend();
  let resolve: (u: AuthUser | null) => void = () => {};
  backend.current = () => new Promise((r) => (resolve = r));
  const { result } = await setup(backend);
  expect(result.current.status).toBe('loading');
  expect(result.current.needsName).toBe(false);
  await act(async () => resolve(null));
  expect(result.current.status).toBe('signedOut');
  expect(result.current.methods).toEqual(['phone', 'email']);
  expect(result.current.backend).toBe(backend);
});

test('starts signedOut, verifies a code, then needs a name', async () => {
  const { backend, calls } = fakeBackend();
  const { result } = await setup(backend);
  expect(result.current.status).toBe('signedOut');

  await act(() => result.current.sendCode('sms', '+22890123456'));
  await act(async () => {
    await result.current.verifyCode('sms', '+22890123456', CODE);
  });
  expect(result.current.status).toBe('signedIn');
  expect(result.current.needsName).toBe(true);

  await act(() => result.current.setName('  Ama '));
  expect(result.current.needsName).toBe(false);
  expect(result.current.user?.name).toBe('Ama');
  expect(calls).toEqual([
    ['sendCode', 'sms', '+22890123456'],
    ['verifyCode', 'sms', '+22890123456', CODE],
    ['setName', 'Ama'],
  ]);
});

test('a failed setName leaves the name as it was', async () => {
  const { backend } = fakeBackend(phoneUser);
  backend.setName = async () => {
    throw new Error('offline');
  };
  const { result } = await setup(backend);
  await act(async () => {
    await expect(result.current.setName('Ama')).rejects.toThrow('offline');
  });
  expect(result.current.needsName).toBe(true);
});

test('wrong code surfaces invalid_code and stays signedOut', async () => {
  const { result } = await setup(fakeBackend().backend);
  await act(async () => {
    await expect(result.current.verifyCode('sms', '+22890123456', '999999')).rejects.toMatchObject({
      code: 'invalid_code',
    });
  });
  expect(result.current.status).toBe('signedOut');
  expect(result.current.user).toBeNull();
});

test('needsName survives restart', async () => {
  const { result } = await setup(fakeBackend(phoneUser).backend);
  expect(result.current.status).toBe('signedIn');
  expect(result.current.needsName).toBe(true);
});

test('cancelled Google sign-in leaves status signedOut without error', async () => {
  const { result } = await setup(fakeBackend().backend);
  await act(async () => {
    await expect(result.current.signInWithGoogle()).resolves.toBeNull();
    await expect(result.current.signInWithApple()).resolves.toBeNull();
  });
  expect(result.current.status).toBe('signedOut');
});

test('follows session changes, signs out and unsubscribes on unmount', async () => {
  const fake = fakeBackend();
  const { result, unmount } = await setup(fake.backend);
  await act(async () => fake.emit({ ...phoneUser, name: 'Ama' }));
  expect(result.current.status).toBe('signedIn');
  await act(() => result.current.signOut());
  expect(result.current.status).toBe('signedOut');
  await act(async () => fake.emit(phoneUser));
  await act(() => result.current.deleteAccount());
  expect(result.current.status).toBe('signedOut');
  await unmount();
  expect(fake.listeners.size).toBe(0);
});

test('a session change during loading is not overwritten by an older current()', async () => {
  const fake = fakeBackend();
  let resolve: (u: AuthUser | null) => void = () => {};
  fake.backend.current = () => new Promise((r) => (resolve = r));
  const { result } = await setup(fake.backend);
  await act(async () => fake.emit({ ...phoneUser, name: 'Ama' }));
  await act(async () => resolve(null));
  expect(result.current.status).toBe('signedIn');
});

test('dev backend accepts only 000000', async () => {
  const backend = devBackend();
  await backend.sendCode('email', 'ama@example.com');
  await expect(backend.verifyCode('email', 'ama@example.com', '123456')).rejects.toMatchObject({
    code: 'invalid_code',
  });
  await expect(backend.current()).resolves.toBeNull();
  const user = await backend.verifyCode('email', 'ama@example.com', '000000');
  expect(user).toMatchObject({ method: 'email', email: 'ama@example.com', name: '' });
  expect(backend.remote).toBeNull();
});

test('dev backend keeps the session and name across restarts until sign-out', async () => {
  const first = devBackend();
  const seen: (AuthUser | null)[] = [];
  const stop = first.onChange((u) => seen.push(u));
  await first.verifyCode('whatsapp', '+22890123456', '000000');
  await first.setName('Ama');
  expect(await AsyncStorage.getItem('togopulse:dev-session:v1')).toContain('Ama');
  await expect(devBackend().current()).resolves.toMatchObject({ method: 'phone', phone: '+22890123456', name: 'Ama' });
  await first.signOut();
  await expect(devBackend().current()).resolves.toBeNull();
  stop();
  expect(seen.map((u) => u?.name ?? null)).toEqual(['', 'Ama', null]);
  await expect(first.signInWithGoogle()).resolves.toMatchObject({ method: 'google' });
  await expect(first.signInWithApple()).resolves.toMatchObject({ method: 'apple' });
  await first.deleteAccount();
  await expect(first.current()).resolves.toBeNull();
});

test('without a backend prop, a local run with no Supabase URL uses the dev backend', async () => {
  delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  const { result } = await setup();
  await act(async () => {
    await result.current.verifyCode('email', 'ama@example.com', '000000');
  });
  expect(result.current.status).toBe('signedIn');
});

test('a URL without a key gives a backend that refuses, never the dev fake', async () => {
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  await devBackend().verifyCode('email', 'ama@example.com', '000000');
  const { result } = await setup();
  expect(result.current.status).toBe('signedOut');
  await expect(result.current.sendCode('email', 'ama@example.com')).rejects.toMatchObject({ code: 'unknown' });
  await expect(result.current.verifyCode('email', 'ama@example.com', '000000')).rejects.toMatchObject({
    code: 'unknown',
  });
});
