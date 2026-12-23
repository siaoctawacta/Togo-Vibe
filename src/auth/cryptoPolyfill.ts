import { CryptoDigestAlgorithm, digest, getRandomValues } from 'expo-crypto';
import { Platform } from 'react-native';

// sha256 lives here to be shared with the Apple nonce; importing it also installs the polyfill below.
export const sha256 = (data: BufferSource) => digest(CryptoDigestAlgorithm.SHA256, data);

// React Native has no `crypto.subtle`, and auth-js then silently downgrades PKCE to `plain`.
// Not on web: there expo-crypto calls the browser's `crypto`, so this would call itself.
if (Platform.OS !== 'web') {
  const scope = globalThis as { crypto?: object };
  if (!scope.crypto) Object.defineProperty(scope, 'crypto', { value: {}, configurable: true, writable: true });
  const target = scope.crypto!;
  if (!('getRandomValues' in target)) {
    Object.defineProperty(target, 'getRandomValues', { value: getRandomValues, configurable: true });
  }
  if (!('subtle' in target)) {
    const subtle = {
      digest: async (algorithm: string | { name: string }, data: BufferSource) => {
        const name = typeof algorithm === 'string' ? algorithm : algorithm.name;
        if (name !== 'SHA-256') throw new Error(`Unsupported digest: ${name}`);
        return sha256(data);
      },
    };
    Object.defineProperty(target, 'subtle', { value: subtle, configurable: true });
  }
}
