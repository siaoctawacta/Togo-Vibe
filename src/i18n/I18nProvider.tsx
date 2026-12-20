import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Lang, Localized } from '../data/types';
import { strings, type Strings } from './strings';

interface I18nValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: Strings;
  /** Pick the right side of a { en, fr } field from the dataset. */
  l: (value: Localized) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

/** Spec 3.9: follow the phone's language, default to French for Togo-first audiences. */
function detectLang(): Lang {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale ?? '';
    return locale.toLowerCase().startsWith('en') ? 'en' : 'fr';
  } catch {
    return 'fr';
  }
}

export function I18nProvider({ children, initialLang }: { children: ReactNode; initialLang?: Lang }) {
  const [lang, setLang] = useState<Lang>(initialLang ?? detectLang);
  const value = useMemo<I18nValue>(
    () => ({ lang, setLang, t: strings[lang], l: (v) => v[lang] }),
    [lang],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}
