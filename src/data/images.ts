import type { ImageSource } from 'expo-image';
import { localImages } from './localImages';

/**
 * Resolves an image reference from the dataset.
 * "local:<name>" -> photo bundled in assets/photos (available offline)
 * "https://…"    -> remote photo
 */
export function resolveImage(ref?: string): ImageSource | number | undefined {
  if (!ref) return undefined;
  if (ref.startsWith('local:')) return localImages[ref.slice(6)];
  return { uri: ref };
}
