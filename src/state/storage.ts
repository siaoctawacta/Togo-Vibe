import AsyncStorage from '@react-native-async-storage/async-storage';

// Small JSON helpers over AsyncStorage (localStorage on web). Everything the
// user creates in the app (saved places, reviews, settings, profile) lives on
// the device only until accounts and sync arrive with the backend.

export const KEYS = {
  settings: 'togopulse:settings:v1',
  profile: 'togopulse:profile:v1',
  favorites: 'togopulse:favorites:v1',
  reviews: 'togopulse:reviews:v1',
  lang: 'togopulse:lang:v1',
  reviewPrompt: 'togopulse:review-prompt:v1',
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

/** Wipes everything TogoPulse stored on this device. */
export async function eraseAll() {
  await AsyncStorage.multiRemove(Object.values(KEYS)).catch(() => {});
}
