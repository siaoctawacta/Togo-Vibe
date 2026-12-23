import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Review } from '../data/types';
import { DEFAULT_SETTINGS } from '../state/SettingsProvider';
import { fetchAccount, pushAccount, type AccountData } from '../sync/remote';

type Result = { data?: unknown; error?: unknown };

/**
 * A stand-in for supabase-js covering only the calls remote.ts makes. Every query is recorded
 * as [table, [method, ...args], ...]; awaiting it gives the next queued result for its table.
 */
function fakeClient(results: Record<string, Result[]> = {}) {
  const queries: unknown[][] = [];
  const from = (table: string) => {
    const query: unknown[] = [table];
    queries.push(query);
    const builder: Record<string, unknown> = {};
    for (const method of ['select', 'eq', 'order', 'maybeSingle', 'upsert', 'update', 'delete', 'filter']) {
      builder[method] = (...args: unknown[]) => {
        query.push([method, ...args]);
        return builder;
      };
    }
    builder.then = (onFulfilled: (r: Result) => unknown, onRejected: (e: unknown) => unknown) => {
      const next = results[table]?.shift() ?? { data: null, error: null };
      return Promise.resolve({ data: null, error: null, ...next }).then(onFulfilled, onRejected);
    };
    return builder;
  };
  return { client: { from } as unknown as SupabaseClient, queries };
}

const review: Review = {
  id: 'mine-1',
  targetType: 'place',
  targetId: 'koutammakou',
  author: '',
  rating: 4,
  comment: 'Très beau "site"',
  lang: 'fr',
  date: '2026-12-01',
  status: 'pending',
};

const data: AccountData = {
  favorites: ['place:koutammakou', 'spot:a,b"c'],
  reviews: [review],
  settings: { ...DEFAULT_SETTINGS, currency: 'USD' },
  profile: { name: 'Ama', since: '2025-03-01', appRating: 5, ratedAt: '2026-06-01T10:20:30.000Z' },
  lang: 'device',
};

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-23T12:00:00.000Z') });
});
afterEach(() => {
  jest.useRealTimers();
});

test('fetchAccount reads the three tables and maps rows to app data', async () => {
  const { client, queries } = fakeClient({
    profiles: [
      {
        data: {
          display_name: 'Ama',
          lang: 'en',
          settings: { speechRate: 'fast', notifications: { enabled: true } },
          member_since: '2025-03-01',
          app_rating: 4,
          rated_at: '2026-06-01',
        },
      },
    ],
    favorites: [{ data: [{ key: 'place:koutammakou' }, { key: 'hotel:sarakawa' }] }],
    reviews: [
      {
        data: [
          {
            id: 'mine-1',
            target_type: 'place',
            target_id: 'koutammakou',
            rating: 4,
            comment: 'Très beau',
            lang: 'fr',
            date: '2026-12-01',
            status: 'approved',
          },
        ],
      },
    ],
  });

  const account = await fetchAccount(client, 'u1');

  expect(queries).toEqual([
    ['profiles', ['select', 'lang, settings, member_since, app_rating, rated_at'], ['eq', 'id', 'u1'], ['maybeSingle']],
    ['favorites', ['select', 'key'], ['eq', 'user_id', 'u1'], ['order', 'created_at', { ascending: false }]],
    [
      'reviews',
      ['select', 'id, target_type, target_id, rating, comment, lang, date, status'],
      ['eq', 'user_id', 'u1'],
      ['order', 'date', { ascending: false }],
    ],
  ]);
  expect(account).toEqual({
    favorites: ['place:koutammakou', 'hotel:sarakawa'],
    reviews: [{ ...review, comment: 'Très beau', status: 'approved' }],
    settings: {
      ...DEFAULT_SETTINGS,
      speechRate: 'fast',
      notifications: { ...DEFAULT_SETTINGS.notifications, enabled: true },
    },
    profile: { name: '', since: '2025-03-01', appRating: 4, ratedAt: '2026-06-01' },
    lang: 'en',
  });
});

test('fetchAccount fills in a new account with defaults', async () => {
  const { client } = fakeClient({
    profiles: [{ data: { lang: null, settings: {}, member_since: null, app_rating: null, rated_at: null } }],
    favorites: [{ data: [] }],
    reviews: [{ data: [] }],
  });
  expect(await fetchAccount(client, 'u1')).toEqual({
    favorites: [],
    reviews: [],
    settings: DEFAULT_SETTINGS,
    profile: { name: '', since: '' },
    lang: 'device',
  });
});

test('fetchAccount throws when a query fails', async () => {
  const error = { message: 'Failed to fetch', code: '' };
  const { client } = fakeClient({ favorites: [{ error }] });
  await expect(fetchAccount(client, 'u1')).rejects.toBe(error);
});

test('pushAccount upserts the device’s rows, deletes only what the baseline knew, and updates the profile', async () => {
  const { client, queries } = fakeClient({ profiles: [{ data: [{ id: 'u1' }] }] });
  const baseline = { favorites: ['place:koutammakou', 'place:gone', 'spot:x"y\\z'], reviews: ['mine-1', 'mine-old'] };

  await pushAccount(client, 'u1', data, ['favorites', 'reviews', 'profile'], baseline);

  expect(queries).toEqual([
    [
      'favorites',
      [
        'upsert',
        [
          { user_id: 'u1', key: 'place:koutammakou', created_at: '2026-12-23T12:00:00.000Z' },
          { user_id: 'u1', key: 'spot:a,b"c', created_at: '2026-12-23T11:59:59.999Z' },
        ],
        { onConflict: 'user_id,key', ignoreDuplicates: true },
      ],
    ],
    ['favorites', ['delete'], ['eq', 'user_id', 'u1'], ['filter', 'key', 'in', '("place:gone","spot:x\\"y\\\\z")']],
    [
      'reviews',
      [
        'upsert',
        [
          {
            user_id: 'u1',
            id: 'mine-1',
            target_type: 'place',
            target_id: 'koutammakou',
            rating: 4,
            comment: 'Très beau "site"',
            lang: 'fr',
            date: '2026-12-01',
          },
        ],
        { onConflict: 'user_id,id' },
      ],
    ],
    ['reviews', ['delete'], ['eq', 'user_id', 'u1'], ['filter', 'id', 'in', '("mine-old")']],
    [
      'profiles',
      [
        'update',
        {
          lang: null,
          settings: { ...DEFAULT_SETTINGS, currency: 'USD' },
          member_since: '2025-03-01',
          app_rating: 5,
          rated_at: '2026-06-01',
          updated_at: '2026-12-23T12:00:00.000Z',
        },
      ],
      ['eq', 'id', 'u1'],
      ['select', 'id'],
    ],
  ]);
});

test('pushAccount without a baseline deletes nothing', async () => {
  const { client, queries } = fakeClient();
  await pushAccount(client, 'u1', data, ['favorites', 'reviews']);
  expect(queries.map((q) => q[1])).toEqual([expect.arrayContaining(['upsert']), expect.arrayContaining(['upsert'])]);
  expect(queries).toHaveLength(2);
});

test('pushAccount with an empty device set deletes every row the baseline knew', async () => {
  const { client, queries } = fakeClient();
  await pushAccount(client, 'u1', { ...data, favorites: [], reviews: [] }, ['favorites', 'reviews'], {
    favorites: ['place:a', 'place:b'],
    reviews: ['r1'],
  });
  expect(queries).toEqual([
    ['favorites', ['delete'], ['eq', 'user_id', 'u1'], ['filter', 'key', 'in', '("place:a","place:b")']],
    ['reviews', ['delete'], ['eq', 'user_id', 'u1'], ['filter', 'id', 'in', '("r1")']],
  ]);
});

test('pushAccount sends only the sections asked for, and never the name', async () => {
  const { client, queries } = fakeClient({ profiles: [{ data: [{ id: 'u1' }] }] });
  await pushAccount(client, 'u1', { ...data, lang: 'en', profile: { name: 'Ama', since: '' } }, ['profile']);
  expect(queries).toEqual([
    [
      'profiles',
      [
        'update',
        {
          lang: 'en',
          settings: { ...DEFAULT_SETTINGS, currency: 'USD' },
          member_since: null,
          app_rating: null,
          rated_at: null,
          updated_at: '2026-12-23T12:00:00.000Z',
        },
      ],
      ['eq', 'id', 'u1'],
      ['select', 'id'],
    ],
  ]);
});

test('pushAccount throws on an error and stops there', async () => {
  const error = { message: 'permission denied', code: '42501' };
  const { client, queries } = fakeClient({ favorites: [{ error }] });
  await expect(pushAccount(client, 'u1', data, ['favorites', 'reviews'])).rejects.toBe(error);
  expect(queries).toHaveLength(1);
});

test('pushAccount throws when the profile row was not updated', async () => {
  const { client } = fakeClient({ profiles: [{ data: [] }] });
  await expect(pushAccount(client, 'u1', data, ['profile'])).rejects.toThrow('profile');
});
