import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Lang, Localized } from '../data/types';
import { KEYS, loadJSON, saveJSON } from '../state/storage';
import { markDirty } from '../sync/dirty';
import { strings, type Strings } from './strings';

/** 'device' follows the phone's language. */
export type LangPref = 'device' | Lang;

interface I18nValue {
  lang: Lang;
  /** Switches the language and remembers the choice. */
  setLang: (lang: Lang) => void;
  langPref: LangPref;
  /** The person's choice; it is sent to their account. */
  setLangPref: (pref: LangPref) => void;
  /** Sets the language from the account (not an edit: nothing to send back). */
  replaceLangPref: (pref: LangPref) => void;
  /** False until the stored choice has been read. */
  hydrated: boolean;
  t: Strings;
  /** Pick the right side of a { en, fr } field from the dataset. */
  l: (value: Localized) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

/** Spec 3.9: follow the phone's language, default to French for Togo-first audiences. */
export function detectLang(): Lang {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale ?? '';
    return locale.toLowerCase().startsWith('en') ? 'en' : 'fr';
  } catch {
    return 'fr';
  }
}

export function I18nProvider({ children, initialLang }: { children: ReactNode; initialLang?: Lang }) {
  const [langPref, setPref] = useState<LangPref>(initialLang ?? 'device');
  const [hydrated, setHydrated] = useState(!!initialLang);
  /** Set once the language was chosen or replaced: a late load must not undo it. */
  const chosen = useRef(false);

  useEffect(() => {
    if (initialLang) return;
    let cancelled = false;
    loadJSON<LangPref>(KEYS.lang, 'device').then((p) => {
      if (cancelled) return;
      if (!chosen.current) setPref(p);
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, [initialLang]);

  const replaceLangPref = useCallback((pref: LangPref) => {
    chosen.current = true;
    setPref(pref);
    saveJSON(KEYS.lang, pref);
  }, []);

  const setLangPref = useCallback(
    (pref: LangPref) => {
      replaceLangPref(pref);
      markDirty('profile');
    },
    [replaceLangPref],
  );

  const lang: Lang = langPref === 'device' ? detectLang() : langPref;
  const value = useMemo<I18nValue>(
    () => ({
      lang,
      setLang: setLangPref,
      langPref,
      setLangPref,
      replaceLangPref,
      hydrated,
      t: strings[lang],
      l: (v) => v[lang],
    }),
    [lang, langPref, setLangPref, replaceLangPref, hydrated],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}
