// The CFA franc (XOF) is pegged to the euro at a fixed rate, so EUR is exact.
// The USD rate floats: this is an approximate rate, shown with "≈".
// Replace it with a live rate from the backend before launch.
export const XOF_PER_EUR = 655.957;
export const XOF_PER_USD_APPROX = 570;

const money = (value: number, currency: 'EUR' | 'USD', locale: string) =>
  new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: value < 10 ? 2 : 0,
    maximumFractionDigits: value < 10 ? 2 : 0,
  }).format(value);

/** 2000 XOF -> { eur: "€3.05", usd: "$3.51" } (locale-aware). */
export function convertXof(xof: number, locale = 'en') {
  return {
    eur: money(xof / XOF_PER_EUR, 'EUR', locale),
    usd: money(xof / XOF_PER_USD_APPROX, 'USD', locale),
  };
}
