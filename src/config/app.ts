import Constants from 'expo-constants';

// Launch settings in one place. Contact details come from the environment
// (.env.local or EAS environment variables), so none are hard-coded: a row
// whose value is empty is hidden in Help & support.
//
// Store links are NOT set here: expo-store-review reads `android.playStoreUrl`
// and `ios.appStoreUrl` from app.json. Add them when the app is live, e.g.
//   "playStoreUrl": "https://play.google.com/store/apps/details?id=com.togopulse.app"

export const APP_NAME = 'TogoPulse';
export const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';

/** Support inbox, e.g. support@yourdomain. */
export const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? '';
/** Support WhatsApp number in international format, e.g. 22890000000. */
export const SUPPORT_WHATSAPP = (process.env.EXPO_PUBLIC_SUPPORT_WHATSAPP ?? '').replace(/\D/g, '');
/** Where businesses ask about sponsored listings; falls back to support. */
export const PARTNERS_EMAIL = process.env.EXPO_PUBLIC_PARTNERS_EMAIL || SUPPORT_EMAIL;
/** Public privacy policy page, if you host one (the app also shows its own summary). */
export const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL ?? '';
