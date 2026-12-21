import { useCallback } from 'react';
import { convertXof } from '../data/currency';
import { useI18n } from '../i18n/I18nProvider';
import { useSettings } from './SettingsProvider';

/** XOF -> the traveller's second currency ("€38" or "$44"), or null when they chose FCFA only. */
export function useSecondPrice() {
  const { settings } = useSettings();
  const { lang } = useI18n();
  const locale = lang === 'fr' ? 'fr-FR' : 'en-GB';
  return useCallback(
    (xof: number) => {
      if (settings.currency === 'none') return null;
      const c = convertXof(xof, locale);
      return settings.currency === 'EUR' ? c.eur : c.usd;
    },
    [settings.currency, locale],
  );
}
