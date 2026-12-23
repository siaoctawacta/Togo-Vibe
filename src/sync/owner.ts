import AsyncStorage from '@react-native-async-storage/async-storage';
import { KEYS, loadJSON } from '../state/storage';

// Whose data is on this phone. Null: data from before anyone signed in, which is
// merged into the first account that signs in here.

export function readOwner(): Promise<string | null> {
  return loadJSON<string | null>(KEYS.owner, null);
}

export async function setOwner(id: string | null): Promise<void> {
  if (id === null) await AsyncStorage.removeItem(KEYS.owner);
  else await AsyncStorage.setItem(KEYS.owner, JSON.stringify(id));
}

// Set when someone's account data was merged into unowned data on this phone, before the
// merge reached the account. The phone is then that person's to finish sending, and
// anyone else signing in gets it wiped, never merged.

export function readClaim(): Promise<string | null> {
  return loadJSON<string | null>(KEYS.claim, null);
}

export async function setClaim(id: string | null): Promise<void> {
  if (id === null) await AsyncStorage.removeItem(KEYS.claim);
  else await AsyncStorage.setItem(KEYS.claim, JSON.stringify(id));
}
