import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import './cryptoPolyfill';

// Expo inlines these at build time only when written exactly like this.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

const missing = [!url && 'EXPO_PUBLIC_SUPABASE_URL', !key && 'EXPO_PUBLIC_SUPABASE_KEY']
  .filter(Boolean)
  .join(' and ');
if (__DEV__ && missing) console.warn(`Supabase is off: ${missing} not set.`);

/** Null when no Supabase project is configured. */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: {
          storage: AsyncStorage,
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: Platform.OS === 'web',
          flowType: 'pkce',
        },
      })
    : null;

// Native apps have no tab visibility events, so refresh tokens only while in the foreground.
if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
