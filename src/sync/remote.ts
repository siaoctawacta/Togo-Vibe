import type { SupabaseClient } from '@supabase/supabase-js';
import type { EntityKind, Lang, Review } from '../data/types';
import type { LangPref } from '../i18n/I18nProvider';
import type { FavoriteKey } from '../state/FavoritesProvider';
import { DEFAULT_SETTINGS, type Profile, type Settings } from '../state/SettingsProvider';
import type { Section } from './dirty';

// The person's data in their Supabase account (tables in supabase/migrations).
// Row-level security limits every query to their own rows. The display name is not
// handled here: it belongs to auth (setName / user.name).

export interface AccountData {
  favorites: FavoriteKey[];
  reviews: Review[];
  settings: Settings;
  /** `name` is never sent; `since` is '' when the account has no date yet. */
  profile: Profile;
  lang: LangPref;
}

/** What SyncProvider needs from the account; tests pass an in-memory one. */
export interface Remote {
  fetchAccount(userId: string): Promise<AccountData>;
  pushAccount(userId: string, data: AccountData, sections: readonly Section[]): Promise<void>;
}

export function bindRemote(client: SupabaseClient): Remote {
  return {
    fetchAccount: (userId) => fetchAccount(client, userId),
    pushAccount: (userId, data, sections) => pushAccount(client, userId, data, sections),
  };
}

/** supabase-js returns errors instead of throwing them. */
function check<T extends { error: unknown }>(result: T): T {
  if (result.error) throw result.error;
  return result;
}

interface ProfileRow {
  lang: string | null;
  settings: Partial<Settings> | null;
  member_since: string | null;
  app_rating: number | null;
  rated_at: string | null;
}

interface ReviewRow {
  id: string;
  target_type: EntityKind;
  target_id: string;
  rating: Review['rating'];
  comment: string | null;
  lang: Lang;
  date: string;
  status: string | null;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function toSettings(stored: unknown): Settings {
  const s = isObject(stored) ? (stored as Partial<Settings>) : {};
  return {
    ...DEFAULT_SETTINGS,
    ...s,
    notifications: { ...DEFAULT_SETTINGS.notifications, ...(isObject(s.notifications) ? s.notifications : {}) },
  };
}

const toReview = (row: ReviewRow): Review => ({
  id: row.id,
  targetType: row.target_type,
  targetId: row.target_id,
  author: '',
  rating: row.rating,
  comment: row.comment ?? '',
  lang: row.lang,
  date: row.date,
  status: row.status === 'approved' ? 'approved' : 'pending',
});

/** Columns the person may write. `status` is left to moderation (insert default 'pending'). */
const toReviewRow = (userId: string, r: Review) => ({
  user_id: userId,
  id: r.id,
  target_type: r.targetType,
  target_id: r.targetId,
  rating: r.rating,
  comment: r.comment,
  lang: r.lang,
  date: r.date,
});

/** A PostgREST `in` list, every value quoted so commas, brackets and quotes are safe. */
export function inList(values: readonly string[]): string {
  return `(${values.map((v) => `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`).join(',')})`;
}

export async function fetchAccount(client: SupabaseClient, userId: string): Promise<AccountData> {
  const [profile, favorites, reviews] = await Promise.all([
    client.from('profiles').select('lang, settings, member_since, app_rating, rated_at').eq('id', userId).maybeSingle(),
    client.from('favorites').select('key').eq('user_id', userId).order('created_at', { ascending: false }),
    client
      .from('reviews')
      .select('id, target_type, target_id, rating, comment, lang, date, status')
      .eq('user_id', userId)
      .order('date', { ascending: false }),
  ]);
  const p = (check(profile).data ?? null) as ProfileRow | null;
  const keys = (check(favorites).data ?? []) as { key: FavoriteKey }[];
  const rows = (check(reviews).data ?? []) as ReviewRow[];
  return {
    favorites: keys.map((row) => row.key),
    reviews: rows.map(toReview),
    settings: toSettings(p?.settings),
    profile: {
      name: '',
      since: p?.member_since ?? '',
      ...(p?.app_rating != null ? { appRating: p.app_rating } : null),
      ...(p?.rated_at ? { ratedAt: p.rated_at } : null),
    },
    lang: p?.lang === 'en' || p?.lang === 'fr' ? p.lang : 'device',
  };
}

/**
 * Sends the given sections. Saved places and reviews are replaced as sets: present rows
 * are upserted, then the person's other rows deleted. Upserts on the primary keys make a
 * retried push harmless.
 */
export async function pushAccount(
  client: SupabaseClient,
  userId: string,
  data: AccountData,
  sections: readonly Section[],
): Promise<void> {
  if (sections.includes('favorites')) {
    const base = Date.now();
    if (data.favorites.length) {
      // Most recent first locally; the dates keep that order for the next pull. Rows
      // already there keep theirs.
      const rows = data.favorites.map((key, i) => ({ user_id: userId, key, created_at: new Date(base - i).toISOString() }));
      check(await client.from('favorites').upsert(rows, { onConflict: 'user_id,key', ignoreDuplicates: true }));
    }
    let gone = client.from('favorites').delete().eq('user_id', userId);
    if (data.favorites.length) gone = gone.not('key', 'in', inList(data.favorites));
    check(await gone);
  }

  if (sections.includes('reviews')) {
    if (data.reviews.length) {
      const rows = data.reviews.map((r) => toReviewRow(userId, r));
      check(await client.from('reviews').upsert(rows, { onConflict: 'user_id,id' }));
    }
    let gone = client.from('reviews').delete().eq('user_id', userId);
    if (data.reviews.length) gone = gone.not('id', 'in', inList(data.reviews.map((r) => r.id)));
    check(await gone);
  }

  if (sections.includes('profile')) {
    const { profile } = data;
    // The row is created at sign-up; an update that reaches no row is not an error to PostgREST.
    const { data: updated } = check(
      await client
        .from('profiles')
        .update({
          lang: data.lang === 'device' ? null : data.lang,
          settings: data.settings,
          member_since: profile.since || null,
          app_rating: profile.appRating ?? null,
          rated_at: profile.ratedAt ? profile.ratedAt.slice(0, 10) : null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId)
        .select('id'),
    );
    if (updated?.length !== 1) throw new Error('profile not updated');
  }
}
