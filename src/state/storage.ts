import AsyncStorage from '@react-native-async-storage/async-storage';

// Small JSON helpers over AsyncStorage (localStorage on web). Everything the
// user creates in the app (saved places, reviews, settings, profile) is kept
// here first, then sent to their account by src/sync (offline-first).

export const KEYS = {
  settings: 'togopulse:settings:v1',
  profile: 'togopulse:profile:v1',
  favorites: 'togopulse:favorites:v1',
  reviews: 'togopulse:reviews:v1',
  lang: 'togopulse:lang:v1',
  reviewPrompt: 'togopulse:review-prompt:v1',
  /** Id of the account the data above belongs to; absent for data from before sign-in. */
  owner: 'togopulse:owner:v1',
  /** Sections with changes not yet sent to the account. */
  dirty: 'togopulse:dirty:v1',
  /** Id of the account the unowned data was merged with, while that merge is not yet sent. */
  claim: 'togopulse:claim:v1',
  /** Saved places and reviews last known to be in the account, and whose account that is. */
  baseline: 'togopulse:baseline:v1',
  /** Set while signing out, until the phone is wiped: a launch that finds it finishes the job. */
  signingOut: 'togopulse:signing-out:v1',
} as const;

export async function loadJSON<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveJSON(key: string, value: unknown) {
  AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});
}

/** Wipes everything TogoPulse stored on this device, except the sign-in session (signOut handles that). */
export async function eraseAll() {
  await AsyncStorage.multiRemove(Object.values(KEYS)).catch(() => {});
}
