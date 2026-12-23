import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AfiwaProvider, useAfiwa } from '../afiwa/AfiwaProvider';
import { AuthProvider } from '../auth/AuthProvider';
import type { AuthUser } from '../auth/backend';
import { I18nProvider } from '../i18n/I18nProvider';
import { LocationProvider } from '../state/LocationProvider';
import { fakeBackend } from './fakeBackend';

// No Supabase project in tests; this also keeps its "Supabase is off" warning out of the output.
jest.mock('../auth/supabaseClient', () => ({ supabase: null }));

const ama: AuthUser = { id: 'u1', method: 'phone', phone: '+22890123456', name: 'Ama' };
const kofi: AuthUser = { id: 'u2', method: 'email', email: 'kofi@example.com', name: 'Kofi' };

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

const settle = () =>
  act(async () => {
    for (let i = 0; i < 40; i++) await jest.advanceTimersByTimeAsync(50);
  });

async function renderChat() {
  const fake = fakeBackend(ama);
  const { result } = await renderHook(useAfiwa, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <I18nProvider initialLang="en">
        <AuthProvider backend={fake.backend} methods={['email']}>
          <LocationProvider>
            <AfiwaProvider>{children}</AfiwaProvider>
          </LocationProvider>
        </AuthProvider>
      </I18nProvider>
    ),
  });
  await settle();
  const ask = async () => {
    await act(async () => result.current.send('Where can I eat in Lomé?'));
    await settle();
    expect(result.current.messages).toHaveLength(2);
  };
  return { ...fake, result, ask };
}

test.each([
  ['signed out (the server ended the session)', null],
  ['another person signed in', kofi],
] as const)('the conversation is reset when %s', async (_when, next) => {
  const { result, emit, ask } = await renderChat();
  await ask();
  await act(async () => emit(next));
  expect(result.current.messages).toEqual([]);
});

test('the conversation stays while the same person is signed in', async () => {
  const { result, emit, ask } = await renderChat();
  await ask();
  await act(async () => emit({ ...ama, name: 'Ama K.' }));
  expect(result.current.messages).toHaveLength(2);
});
