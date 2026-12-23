import type { Review } from '../data/types';
import { newestFirst } from '../state/ReviewsProvider';
import { DEFAULT_SETTINGS, type Profile } from '../state/SettingsProvider';
import { SECTIONS, type Section } from './dirty';
import type { AccountData } from './remote';

// How the device's data joins an account the first time it signs in on this phone.

/** JSON with object keys sorted, so two equal values compare equal whatever their key order. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
}

const same = (a: unknown, b: unknown) => canonical(a) === canonical(b);

const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);

/** The parts of a review the person writes (status and author come from the server). */
const written = ({ id, targetType, targetId, rating, comment, lang, date }: Review) => ({
  id,
  targetType,
  targetId,
  rating,
  comment,
  lang,
  date,
});

/** The parts of a profile that are sent (the name belongs to auth; the account keeps dates only). */
const sent = (p: Profile) => ({ since: p.since || null, appRating: p.appRating ?? null, ratedAt: p.ratedAt?.slice(0, 10) ?? null });

/**
 * Device data merged into the account: saved places and reviews are unions; the account's
 * settings and language are taken only where the device still has the defaults.
 */
export function mergeAccount(device: AccountData, account: AccountData): AccountData {
  const reviews = new Map(device.reviews.map((r) => [r.id, r]));
  for (const r of account.reviews) reviews.set(r.id, r);
  const sinces = [device.profile.since, account.profile.since].filter(Boolean).sort();
  const rated = device.profile.appRating != null ? device.profile : account.profile;
  return {
    favorites: [...device.favorites, ...account.favorites.filter((k) => !device.favorites.includes(k))],
    reviews: [...reviews.values()].sort(newestFirst),
    settings: same(device.settings, DEFAULT_SETTINGS) ? account.settings : device.settings,
    profile: {
      name: device.profile.name,
      since: sinces[0] ?? '',
      ...(rated.appRating != null ? { appRating: rated.appRating } : null),
      ...(rated.ratedAt ? { ratedAt: rated.ratedAt } : null),
    },
    lang: device.lang === 'device' ? account.lang : device.lang,
  };
}

/** Sections where `next` holds something the account does not have yet. */
export function changedSections(next: AccountData, account: AccountData): Section[] {
  const changed: Record<Section, boolean> = {
    favorites: !same([...next.favorites].sort(), [...account.favorites].sort()),
    reviews: !same(next.reviews.map(written).sort(byId), account.reviews.map(written).sort(byId)),
    profile:
      !same(next.settings, account.settings) || next.lang !== account.lang || !same(sent(next.profile), sent(account.profile)),
  };
  return SECTIONS.filter((s) => changed[s]);
}

/** Sections where the device holds something of its own (not empty, not the defaults). */
export function deviceSections(device: AccountData): Section[] {
  const has: Record<Section, boolean> = {
    favorites: device.favorites.length > 0,
    reviews: device.reviews.length > 0,
    profile: !same(device.settings, DEFAULT_SETTINGS) || device.lang !== 'device' || device.profile.appRating != null,
  };
  return SECTIONS.filter((s) => has[s]);
}
