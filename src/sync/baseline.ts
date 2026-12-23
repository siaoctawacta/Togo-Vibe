import AsyncStorage from '@react-native-async-storage/async-storage';
import { KEYS, loadJSON } from '../state/storage';
import type { Baseline } from './remote';

// The saved places and reviews this phone last knew to be in the account: set by a pull,
// then by each push. A push deletes only what is here and no longer on the phone, so
// rows another phone added are never deleted by this one.

interface Stored extends Partial<Baseline> {
  uid: string;
}

const NONE: Baseline = { favorites: [], reviews: [] };

export async function readBaseline(uid: string): Promise<Baseline> {
  const stored = await loadJSON<Stored | null>(KEYS.baseline, null);
  if (stored?.uid !== uid) return NONE;
  return { favorites: stored.favorites ?? [], reviews: stored.reviews ?? [] };
}

/** Replaces the given parts; another person's baseline is dropped. */
export async function writeBaseline(uid: string, patch: Partial<Baseline>): Promise<void> {
  const stored = await loadJSON<Stored | null>(KEYS.baseline, null);
  const base = stored?.uid === uid ? stored : { uid };
  await AsyncStorage.setItem(KEYS.baseline, JSON.stringify({ ...base, ...patch, uid }));
}
