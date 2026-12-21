import * as StoreReview from 'expo-store-review';
import { Linking } from 'react-native';
import { KEYS, loadJSON, saveJSON } from './storage';

// Store reviews, following Google Play and App Store rules: the store's own
// review sheet is only shown at a natural moment (never right after asking how
// much the user likes the app), and every user who rates in the app gets the
// same link to the store, whatever their score.

/** The Play Store / App Store page from app.json; null until the app is live (and on web). */
export const storeUrl = () => StoreReview.storeUrl();

/** Opens the store listing. Returns false when no store link is configured yet. */
export async function openStorePage() {
  const url = storeUrl();
  if (!url) return false;
  await Linking.openURL(url);
  return true;
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * Called when the user saves a place. On the 5th and 15th save, shows the
 * store's native review sheet, at most once every 120 days. The store decides
 * whether the sheet actually appears (it has its own quota).
 */
export async function maybeAskForReview(savedCount: number) {
  if (savedCount !== 5 && savedCount !== 15) return;
  try {
    const last = await loadJSON<string | null>(KEYS.reviewPrompt, null);
    if (last && Date.now() - Date.parse(last) < 120 * DAY) return;
    if (!(await StoreReview.isAvailableAsync())) return;
    saveJSON(KEYS.reviewPrompt, new Date().toISOString());
    await StoreReview.requestReview();
  } catch {
    // A review prompt must never break saving.
  }
}
