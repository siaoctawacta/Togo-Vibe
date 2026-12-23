import { afterEach, expect, jest, test } from '@jest/globals';

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  getRandomValues: <T extends Uint8Array>(array: T) => array.fill(7),
  digest: async (algorithm: string, data: Uint8Array) => new TextEncoder().encode(`${algorithm}:${data.join(',')}`).buffer,
}));

const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto')!;
afterEach(() => {
  Object.defineProperty(globalThis, 'crypto', original);
});

const setCrypto = (value: unknown) =>
  Object.defineProperty(globalThis, 'crypto', { value, configurable: true, writable: true });

/** Loads the polyfill afresh, as it would run on the given platform. */
const install = (os: string) =>
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('react-native') as { Platform: { OS: string } }).Platform.OS = os;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('../auth/cryptoPolyfill');
  });

test('adds what auth-js needs for S256 PKCE when the runtime has no crypto', async () => {
  setCrypto(undefined);
  install('android');
  expect(Array.from(crypto.getRandomValues(new Uint8Array(3)))).toEqual([7, 7, 7]);
  const hash = await crypto.subtle.digest('SHA-256', new Uint8Array([1, 2]));
  expect(new TextDecoder().decode(hash)).toBe('SHA-256:1,2');
  await expect(crypto.subtle.digest('SHA-1', new Uint8Array())).rejects.toThrow('SHA-1');
});

test('keeps what the runtime already has', () => {
  const getRandomValues = () => 1;
  const subtle = { digest: () => 2 };
  setCrypto({ getRandomValues, subtle });
  install('android');
  expect(crypto.getRandomValues).toBe(getRandomValues);
  expect(crypto.subtle).toBe(subtle);
});

test('does nothing on web, where expo-crypto itself relies on the browser', () => {
  setCrypto(undefined);
  install('web');
  expect(globalThis.crypto).toBeUndefined();
});
