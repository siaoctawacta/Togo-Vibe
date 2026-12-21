import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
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

const newProfile = (): Profile => ({ name: '', since: new Date().toISOString().slice(0, 10) });

interface SettingsValue {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  profile: Profile;
  updateProfile: (patch: Partial<Profile>) => void;
  resetSettings: () => void;
  /** Forget everything held in memory (after the stored data was erased). */
  resetAll: () => void;
}

const SettingsContext = createContext<SettingsValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [profile, setProfile] = useState<Profile>(newProfile);

  // Load what was stored; a first launch stores the profile's start date.
  useEffect(() => {
    let cancelled = false;
    Promise.all([loadJSON<Partial<Settings>>(KEYS.settings, {}), loadJSON<Profile | null>(KEYS.profile, null)]).then(([s, p]) => {
      if (cancelled) return;
      setSettings((cur) => ({ ...cur, ...s, notifications: { ...cur.notifications, ...s.notifications } }));
      const loaded = p ?? newProfile();
      setProfile(loaded);
      if (!p) saveJSON(KEYS.profile, loaded);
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
  }, []);

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    setProfile((cur) => {
      const next = { ...cur, ...patch };
      saveJSON(KEYS.profile, next);
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    saveJSON(KEYS.settings, DEFAULT_SETTINGS);
  }, []);

  const resetAll = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    setProfile(newProfile());
  }, []);

  const value = useMemo<SettingsValue>(
    () => ({ settings, update, profile, updateProfile, resetSettings, resetAll }),
    [settings, update, profile, updateProfile, resetSettings, resetAll],
  );
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>');
  return ctx;
}
