import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';

const saved = { ...process.env };
let warn: ReturnType<typeof jest.spyOn>;

beforeEach(() => {
  jest.resetModules();
  delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  delete process.env.EXPO_PUBLIC_SUPABASE_KEY;
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  process.env.EXPO_PUBLIC_SUPABASE_URL = saved.EXPO_PUBLIC_SUPABASE_URL ?? '';
  process.env.EXPO_PUBLIC_SUPABASE_KEY = saved.EXPO_PUBLIC_SUPABASE_KEY ?? '';
  warn.mockRestore();
});

// A fresh require after resetModules is the point: the client is built at import time.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const load = () => (require('../auth/supabaseClient') as typeof import('../auth/supabaseClient')).supabase;

test('no client and one warning when the key is missing', () => {
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  expect(load()).toBeNull();
  expect(warn).toHaveBeenCalledTimes(1);
  expect(warn.mock.calls[0][0]).toContain('EXPO_PUBLIC_SUPABASE_KEY');
  expect(warn.mock.calls[0][0]).not.toContain('EXPO_PUBLIC_SUPABASE_URL');
});

test('no client when the URL is missing, without printing the key', () => {
  process.env.EXPO_PUBLIC_SUPABASE_KEY = 'secret-looking-value';
  expect(load()).toBeNull();
  expect(warn).toHaveBeenCalledTimes(1);
  expect(warn.mock.calls[0][0]).toContain('EXPO_PUBLIC_SUPABASE_URL');
  expect(String(warn.mock.calls[0])).not.toContain('secret-looking-value');
});
