import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { markDirty } from '../sync/dirty';
import { KEYS, loadJSON, saveJSON } from './storage';

/** Second currency shown next to FCFA prices. */
export type SecondCurrency = 'EUR' | 'USD' | 'none';
export type SpeechRate = 'slow' | 'normal' | 'fast';

export interface Settings {
  currency: SecondCurrency;
  /** Voice speed for Afiwa and the audio guides. */
  speechRate: SpeechRate;
  /** Afiwa reads each new answer aloud. */
  autoRead: boolean;
  /** Notification topics. Stored now, used when the push service launches. */
  notifications: { enabled: boolean; events: boolean; nearby: boolean; offers: boolean };
}

export interface Profile {
  /** A copy of the account's name (auth owns it: useAuth().setName). */
  name: string;
  /** First launch (ISO date). */
  since: string;
  /** The user's own rating of the app, 1–5, and when they gave it. */
  appRating?: number;
  ratedAt?: string;
}

export const DEFAULT_SETTINGS: Settings = {
  currency: 'EUR',
  speechRate: 'normal',
  autoRead: false,
  notifications: { enabled: false, events: true, nearby: true, offers: false },
};

export const SPEECH_RATES: Record<SpeechRate, number> = { slow: 0.8, normal: 0.95, fast: 1.15 };

export const newProfile = (): Profile => ({ name: '', since: new Date().toISOString().slice(0, 10) });

interface SettingsValue {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  profile: Profile;
  updateProfile: (patch: Partial<Profile>) => void;
  resetSettings: () => void;
  /** Forget everything held in memory (after the stored data was erased). */
  resetAll: () => void;
  /** Sets both from the account (not an edit: nothing to send back). */
  replaceAll: (settings: Settings, profile: Profile) => void;
  /** False until what was stored on the device has been read. */
  hydrated: boolean;
}

const SettingsContext = createContext<SettingsValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [profile, setProfile] = useState<Profile>(newProfile);
  const [hydrated, setHydrated] = useState(false);
  /** Set once replaceAll() ran: a late load must not bring back what it replaced. */
  const replaced = useRef(false);

  // Load what was stored; a first launch stores the profile's start date.
  useEffect(() => {
    let cancelled = false;
    Promise.all([loadJSON<Partial<Settings>>(KEYS.settings, {}), loadJSON<Profile | null>(KEYS.profile, null)]).then(([s, p]) => {
      if (cancelled) return;
      if (!replaced.current) {
        setSettings((cur) => ({ ...cur, ...s, notifications: { ...cur.notifications, ...s.notifications } }));
        const loaded = p ?? newProfile();
        setProfile(loaded);
        if (!p) saveJSON(KEYS.profile, loaded);
      }
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((cur) => {
      const next = { ...cur, ...patch };
      saveJSON(KEYS.settings, next);
      return next;
    });
    markDirty('profile');
  }, []);

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    setProfile((cur) => {
      const next = { ...cur, ...patch };
      saveJSON(KEYS.profile, next);
      return next;
    });
    // The name is not part of what sync sends (auth saves it), so it alone is not a change to push.
    if (Object.keys(patch).some((k) => k !== 'name')) markDirty('profile');
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    saveJSON(KEYS.settings, DEFAULT_SETTINGS);
    markDirty('profile');
  }, []);

  const replaceAll = useCallback((nextSettings: Settings, nextProfile: Profile) => {
    replaced.current = true;
    setSettings(nextSettings);
    setProfile(nextProfile);
    saveJSON(KEYS.settings, nextSettings);
    saveJSON(KEYS.profile, nextProfile);
  }, []);

  const resetAll = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    setProfile(newProfile());
  }, []);

  const value = useMemo<SettingsValue>(
    () => ({ settings, update, profile, updateProfile, resetSettings, resetAll, replaceAll, hydrated }),
    [settings, update, profile, updateProfile, resetSettings, resetAll, replaceAll, hydrated],
  );
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>');
  return ctx;
}
