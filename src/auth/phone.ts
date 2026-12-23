export interface Country {
  iso: string;
  dial: string;
  flag: string;
  name: { en: string; fr: string };
}

/** Togo first: it is the default in the phone form. */
export const COUNTRIES: Country[] = [
  { iso: 'TG', dial: '228', flag: '🇹🇬', name: { en: 'Togo', fr: 'Togo' } },
  { iso: 'GH', dial: '233', flag: '🇬🇭', name: { en: 'Ghana', fr: 'Ghana' } },
  { iso: 'BJ', dial: '229', flag: '🇧🇯', name: { en: 'Benin', fr: 'Bénin' } },
  { iso: 'BF', dial: '226', flag: '🇧🇫', name: { en: 'Burkina Faso', fr: 'Burkina Faso' } },
  { iso: 'CI', dial: '225', flag: '🇨🇮', name: { en: "Côte d'Ivoire", fr: "Côte d'Ivoire" } },
  { iso: 'NG', dial: '234', flag: '🇳🇬', name: { en: 'Nigeria', fr: 'Nigéria' } },
  { iso: 'FR', dial: '33', flag: '🇫🇷', name: { en: 'France', fr: 'France' } },
  { iso: 'BE', dial: '32', flag: '🇧🇪', name: { en: 'Belgium', fr: 'Belgique' } },
  { iso: 'US', dial: '1', flag: '🇺🇸', name: { en: 'United States', fr: 'États-Unis' } },
  { iso: 'GB', dial: '44', flag: '🇬🇧', name: { en: 'United Kingdom', fr: 'Royaume-Uni' } },
  { iso: 'DE', dial: '49', flag: '🇩🇪', name: { en: 'Germany', fr: 'Allemagne' } },
  { iso: 'CA', dial: '1', flag: '🇨🇦', name: { en: 'Canada', fr: 'Canada' } },
];

// Côte d'Ivoire and Bénin have 10-digit numbers whose leading 0 is also dialled from abroad.
const ZERO_IS_PART_OF_NUMBER = ['225', '229'];

/**
 * Turns what a user typed into an E.164 number for the chosen dial code,
 * or null when it cannot be a phone number there.
 */
export function toE164(dial: string, input: string): string | null {
  let national = input.replace(/[\s.()-]/g, '');
  let international = true;
  if (national.startsWith(`+${dial}`)) national = national.slice(dial.length + 1);
  else if (national.startsWith(`00${dial}`)) national = national.slice(dial.length + 2);
  // Another country's international prefix is not a national number.
  else if (national.startsWith('00')) return null;
  else international = false;
  const keepsZero = ZERO_IS_PART_OF_NUMBER.includes(dial);
  const fixedLength = dial === '228' || keepsZero;
  const valid = dial === '228' ? /^\d{8}$/ : keepsZero ? /^\d{10}$/ : /^\d{6,12}$/;
  const trim = (digits: string) => (keepsZero ? digits : digits.replace(/^0/, ''));
  let result = trim(national);
  // The dial code typed without its '+' (233241234567 for Ghana): drop it when what is left
  // is a valid number and the whole would be too long (or any length is allowed).
  if (!international && national.startsWith(dial)) {
    const rest = trim(national.slice(dial.length));
    if (valid.test(rest) && (!fixedLength || !valid.test(result))) result = rest;
  }
  return valid.test(result) ? `+${dial}${result}` : null;
}

/** Readable form of an E.164 number; unknown dial codes are returned unchanged. */
export function formatPhone(e164: string): string {
  const country = COUNTRIES.find((c) => e164.startsWith(`+${c.dial}`));
  if (!country) return e164;
  const rest = e164.slice(country.dial.length + 1);
  const grouped = country.dial === '228' ? rest.replace(/(\d{2})(?=\d)/g, '$1 ') : rest;
  return `+${country.dial} ${grouped}`;
}
