import AsyncStorage from '@react-native-async-storage/async-storage';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { AuthProvider } from '../auth/AuthProvider';
import type { AuthUser } from '../auth/backend';
import type { Review } from '../data/types';
import { I18nProvider, useI18n } from '../i18n/I18nProvider';
import { FavoritesProvider, useFavorites, type FavoriteKey } from '../state/FavoritesProvider';
import { ReviewsProvider, useReviews } from '../state/ReviewsProvider';
import { DEFAULT_SETTINGS, SettingsProvider, useSettings, type Profile } from '../state/SettingsProvider';
import { KEYS } from '../state/storage';
import { clearDirty, readDirty, SECTIONS, type Section } from '../sync/dirty';
import { readOwner } from '../sync/owner';
import type { AccountData, Remote } from '../sync/remote';
import { SyncProvider, useSync } from '../sync/SyncProvider';
import { fakeBackend } from './fakeBackend';

// No Supabase project in tests; this also keeps its "Supabase is off" warning out of the output.
jest.mock('../auth/supabaseClient', () => ({ supabase: null }));
// Saving a 5th place may ask for a store review; nothing to show in Jest.
jest.mock('expo-store-review', () => ({ isAvailableAsync: async () => false, requestReview: async () => {} }));

const ama: AuthUser = { id: 'u1', method: 'phone', phone: '+22890123456', name: 'Ama' };
const kofi: AuthUser = { id: 'u2', method: 'email', email: 'kofi@example.com', name: 'Kofi' };

const review = (id: string, date: string, extra: Partial<Review> = {}): Review => ({
  id,
  targetType: 'place',
  targetId: 'koutammakou',
  author: '',
  rating: 5,
  comment: `Review ${id}`,
  lang: 'fr',
  date,
  status: 'pending',
  ...extra,
});

const account = (patch: Partial<AccountData> = {}): AccountData => ({
  favorites: [],
  reviews: [],
  settings: DEFAULT_SETTINGS,
  profile: { name: '', since: '2026-01-01' },
  lang: 'device',
  ...patch,
});

/** A promise the test settles by hand, to hold a request "in flight". */
function deferred<T = void>() {
  let resolve: (value: T) => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** In-memory accounts. `offline` makes every call fail; `hold` keeps the next call of a kind waiting. */
function fakeRemote(accounts: Record<string, AccountData> = {}) {
  const calls: unknown[][] = [];
  const state = { offline: false };
  const holds: { fetch?: Promise<void>; push?: Promise<void> } = {};
  const remote: Remote = {
    fetchAccount: async (userId) => {
      calls.push(['fetch', userId]);
      const hold = holds.fetch;
      holds.fetch = undefined;
      if (hold) await hold;
      if (state.offline) throw new Error('offline');
      return structuredClone(accounts[userId] ?? account());
    },
    pushAccount: async (userId, data, sections) => {
      calls.push(['push', userId, [...sections]]);
      const hold = holds.push;
      holds.push = undefined;
      if (hold) await hold;
      if (state.offline) throw new Error('offline');
      const acc = (accounts[userId] ??= account());
      const copy = structuredClone(data);
      if (sections.includes('favorites')) acc.favorites = copy.favorites;
      if (sections.includes('reviews')) acc.reviews = copy.reviews;
      if (sections.includes('profile')) {
        acc.settings = copy.settings;
        acc.lang = copy.lang;
        acc.profile = { ...copy.profile, name: '' };
      }
    },
  };
  const hold = (kind: 'fetch' | 'push') => {
    const gate = deferred();
    holds[kind] = gate.promise;
    return gate.resolve;
  };
  const pushes = () => calls.filter((c) => c[0] === 'push');
  return { remote, accounts, calls, state, hold, pushes };
}

const useHooks = () => ({
  favorites: useFavorites(),
  reviews: useReviews(),
  settings: useSettings(),
  i18n: useI18n(),
  sync: useSync(),
});
type Hooks = ReturnType<typeof useHooks>;

function DataProviders({ children }: { children: ReactNode }) {
  return (
    <SettingsProvider>
      <FavoritesProvider>
        <ReviewsProvider>{children}</ReviewsProvider>
      </FavoritesProvider>
    </SettingsProvider>
  );
}

/** Lets timers, storage and the fake network run until nothing is left to do. */
const settle = (ms = 0) => act(() => jest.advanceTimersByTimeAsync(ms));

async function renderApp({ user = ama as AuthUser | null, remote }: { user?: AuthUser | null; remote?: Remote } = {}) {
  const fake = fakeBackend(user);
  const { result } = await renderHook(useHooks, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <I18nProvider>
        <AuthProvider backend={fake.backend} methods={['phone', 'email']}>
          <DataProviders>
            <SyncProvider remote={remote}>{children}</SyncProvider>
          </DataProviders>
        </AuthProvider>
      </I18nProvider>
    ),
  });
  await settle();
  // Always the latest render.
  const h = new Proxy({} as Hooks, { get: (_target, key: keyof Hooks) => result.current[key] });
  return { ...fake, h };
}

async function seed(values: Partial<Record<keyof typeof KEYS, unknown>>) {
  await AsyncStorage.multiSet(Object.entries(values).map(([k, v]) => [KEYS[k as keyof typeof KEYS], JSON.stringify(v)]));
}

const stored = async (key: keyof typeof KEYS) => JSON.parse((await AsyncStorage.getItem(KEYS[key])) ?? 'null');

// Some tests slow down storage reads; the mock's getItem is a jest.fn whose implementation they wrap.
const getItem = jest.mocked(AsyncStorage.getItem);
const readStored = getItem.getMockImplementation()!;

beforeEach(async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
  await clearDirty(SECTIONS);
});
afterEach(() => {
  getItem.mockImplementation(readStored);
  jest.useRealTimers();
});

test('unowned device data merges into the first account', async () => {
  await seed({
    favorites: ['place:fazao', 'spot:lome-market'],
    reviews: [review('mine-1', '2026-11-02')],
    lang: 'device',
    profile: { name: 'Old name', since: '2025-03-01' } satisfies Profile,
  });
  const server = fakeRemote({
    u1: account({
      favorites: ['place:koutammakou', 'place:fazao'],
      reviews: [review('mine-0', '2026-10-01', { status: 'approved' })],
      settings: { ...DEFAULT_SETTINGS, currency: 'USD', autoRead: true },
      profile: { name: '', since: '2026-12-20' },
      lang: 'en',
    }),
  });
  const { h } = await renderApp({ remote: server.remote });

  // Union of saved places and of reviews; the device still had default settings and
  // followed the phone's language, so the account's ones are taken.
  expect([...h.favorites.keys].sort()).toEqual(['place:fazao', 'place:koutammakou', 'spot:lome-market']);
  expect(h.reviews.mine.map((r) => r.id)).toEqual(['mine-1', 'mine-0']);
  expect(h.reviews.mine[1].status).toBe('approved');
  expect(h.settings.settings).toEqual({ ...DEFAULT_SETTINGS, currency: 'USD', autoRead: true });
  expect(h.i18n.langPref).toBe('en');
  // The name belongs to the account; the earliest "member since" wins.
  expect(h.settings.profile).toEqual({ name: 'Ama', since: '2025-03-01' });

  // Only what the account lacked is sent, then the device is tagged.
  expect(server.pushes()).toEqual([['push', 'u1', ['favorites', 'reviews', 'profile']]]);
  expect([...server.accounts.u1.favorites].sort()).toEqual(['place:fazao', 'place:koutammakou', 'spot:lome-market']);
  expect(server.accounts.u1.reviews.map((r) => r.id).sort()).toEqual(['mine-0', 'mine-1']);
  expect(server.accounts.u1.profile.since).toBe('2025-03-01');
  expect(await readOwner()).toBe('u1');
  expect(h.sync.pending).toBe(0);
  expect(await readDirty()).toEqual([]);
});

test('device settings and language win over the account when the person changed them', async () => {
  await seed({ settings: { ...DEFAULT_SETTINGS, currency: 'none' }, lang: 'fr' });
  const server = fakeRemote({ u1: account({ settings: { ...DEFAULT_SETTINGS, currency: 'USD' }, lang: 'en' }) });
  const { h } = await renderApp({ remote: server.remote });

  expect(h.settings.settings.currency).toBe('none');
  expect(h.i18n.langPref).toBe('fr');
  expect(server.pushes()).toEqual([['push', 'u1', ['profile']]]);
  expect(server.accounts.u1.settings.currency).toBe('none');
  expect(server.accounts.u1.lang).toBe('fr');
});

test('another account’s data is never merged', async () => {
  await seed({
    owner: 'u2',
    favorites: ['place:kofi-only'],
    reviews: [review('mine-kofi', '2026-12-01')],
    settings: { ...DEFAULT_SETTINGS, currency: 'none' },
    lang: 'en',
    dirty: ['favorites', 'profile'],
  });
  const server = fakeRemote({
    u1: account({ favorites: ['place:koutammakou'], reviews: [review('mine-ama', '2026-12-02')], lang: 'fr' }),
  });
  const { h } = await renderApp({ remote: server.remote });

  expect(h.favorites.keys).toEqual(['place:koutammakou']);
  expect(h.reviews.mine.map((r) => r.id)).toEqual(['mine-ama']);
  expect(h.settings.settings).toEqual(DEFAULT_SETTINGS);
  expect(h.i18n.langPref).toBe('fr');
  // Nothing of Kofi's was ever sent to Ama's account.
  expect(JSON.stringify(server.pushes())).not.toContain('kofi');
  expect(server.pushes()).toEqual([]);
  expect(server.accounts.u1.favorites).toEqual(['place:koutammakou']);
  expect(await readOwner()).toBe('u1');
  expect(h.sync.pending).toBe(0);
});

test('edits mark sections dirty and push after 2 s', async () => {
  await seed({ owner: 'u1' });
  const server = fakeRemote({ u1: account() });
  const { h } = await renderApp({ remote: server.remote });
  expect(server.pushes()).toEqual([]);

  await act(async () => h.favorites.toggle('place', 'fazao'));
  await act(async () => h.settings.update({ currency: 'USD' }));
  expect(h.sync.pending).toBe(2);
  expect(await readDirty()).toEqual(['favorites', 'profile']);

  // Each edit restarts the wait; the push goes 2 s after the last one.
  await settle(1500);
  await act(async () => h.i18n.setLangPref('en'));
  await settle(1999);
  expect(server.pushes()).toEqual([]);
  await settle(1);
  expect(server.pushes()).toEqual([['push', 'u1', ['favorites', 'profile']]]);
  expect(server.accounts.u1.favorites).toEqual(['place:fazao']);
  expect(server.accounts.u1.settings.currency).toBe('USD');
  expect(server.accounts.u1.lang).toBe('en');
  expect(h.sync.pending).toBe(0);
  expect(await stored('dirty')).toEqual([]);
});

test('offline push keeps sections dirty and pending > 0', async () => {
  await seed({ owner: 'u1' });
  const server = fakeRemote({ u1: account() });
  const { h } = await renderApp({ remote: server.remote });

  server.state.offline = true;
  await act(async () => h.favorites.toggle('place', 'fazao'));
  await settle(2000);
  expect(server.pushes()).toHaveLength(1);
  expect(h.sync.pending).toBe(1);
  expect(await readDirty()).toEqual(['favorites']);
  // Pending changes survive the app being killed.
  expect(await stored('dirty')).toEqual(['favorites']);

  let ok: boolean | undefined;
  await act(async () => {
    ok = await h.sync.flush();
  });
  expect(ok).toBe(false);

  server.state.offline = false;
  await act(async () => {
    ok = await h.sync.flush();
  });
  expect(ok).toBe(true);
  expect(server.accounts.u1.favorites).toEqual(['place:fazao']);
  expect(h.sync.pending).toBe(0);
});

test('pull replaces local data with the account’s data', async () => {
  await seed({
    owner: 'u1',
    favorites: ['place:old'],
    reviews: [review('mine-old', '2026-01-01')],
    settings: { ...DEFAULT_SETTINGS, currency: 'none' },
    lang: 'en',
  });
  const server = fakeRemote({
    u1: account({
      favorites: ['place:new', 'hotel:sarakawa'],
      reviews: [review('mine-new', '2026-12-01', { status: 'approved' })],
      settings: { ...DEFAULT_SETTINGS, speechRate: 'fast' },
      profile: { name: '', since: '2026-02-02', appRating: 4, ratedAt: '2026-06-01' },
      lang: 'fr',
    }),
  });
  const { h } = await renderApp({ remote: server.remote });

  expect(h.favorites.keys).toEqual(['place:new', 'hotel:sarakawa']);
  expect(h.reviews.mine.map((r) => r.id)).toEqual(['mine-new']);
  expect(h.settings.settings).toEqual({ ...DEFAULT_SETTINGS, speechRate: 'fast' });
  expect(h.settings.profile).toEqual({ name: 'Ama', since: '2026-02-02', appRating: 4, ratedAt: '2026-06-01' });
  expect(h.i18n.langPref).toBe('fr');
  expect(server.pushes()).toEqual([]);
  // Pulled data is the device's copy too.
  expect(await stored('favorites')).toEqual(['place:new', 'hotel:sarakawa']);
});

test('the owner is set only after the merge push succeeds', async () => {
  await seed({ favorites: ['place:fazao'] });
  const server = fakeRemote({ u1: account({ favorites: ['place:koutammakou'] }) });
  const resume = server.hold('push');
  const { h } = await renderApp({ remote: server.remote });

  // The account's data is shown at once, but the device is not tagged before the push lands.
  expect([...h.favorites.keys].sort()).toEqual(['place:fazao', 'place:koutammakou']);
  expect(await readOwner()).toBeNull();
  expect(h.sync.pending).toBe(1);

  server.state.offline = true;
  await act(async () => resume());
  await settle();
  expect(await readOwner()).toBeNull();
  expect(await readDirty()).toEqual(['favorites']);
  expect(server.accounts.u1.favorites).toEqual(['place:koutammakou']);

  // Back online: the merge runs again and nothing pulled earlier is lost.
  server.state.offline = false;
  let ok: boolean | undefined;
  await act(async () => {
    ok = await h.sync.flush();
  });
  expect(ok).toBe(true);
  expect(await readOwner()).toBe('u1');
  expect([...server.accounts.u1.favorites].sort()).toEqual(['place:fazao', 'place:koutammakou']);
  expect([...h.favorites.keys].sort()).toEqual(['place:fazao', 'place:koutammakou']);
  expect(h.sync.pending).toBe(0);
});

test('an edit made during a push stays dirty and goes out next', async () => {
  await seed({ owner: 'u1' });
  const server = fakeRemote({ u1: account() });
  const { h } = await renderApp({ remote: server.remote });

  await act(async () => h.favorites.toggle('place', 'fazao'));
  const resume = server.hold('push');
  await settle(2000);
  expect(server.pushes()).toEqual([['push', 'u1', ['favorites']]]);

  // Saved while the first push is still on its way.
  await act(async () => h.favorites.toggle('place', 'koutammakou'));
  await act(async () => resume());
  await settle();
  expect(h.sync.pending).toBe(1);
  expect(await readDirty()).toEqual(['favorites']);

  await settle(2000);
  expect(server.pushes()).toHaveLength(2);
  expect(server.accounts.u1.favorites).toEqual(['place:koutammakou', 'place:fazao']);
  expect(h.sync.pending).toBe(0);
});

test('coming back to the foreground sends what a failed push left', async () => {
  await seed({ owner: 'u1' });
  const server = fakeRemote({ u1: account() });
  const { h } = await renderApp({ remote: server.remote });
  server.state.offline = true;
  await act(async () => h.favorites.toggle('place', 'fazao'));
  await settle(2000);
  expect(h.sync.pending).toBe(1);

  server.state.offline = false;
  const calls = jest.mocked(AppState.addEventListener).mock.calls;
  const onChange = calls.filter(([type]) => type === 'change').at(-1)![1] as (state: AppStateStatus) => void;
  await act(async () => onChange('background'));
  expect(server.pushes()).toHaveLength(1);
  await act(async () => onChange('active'));
  await settle();
  expect(server.pushes()).toHaveLength(2);
  expect(server.accounts.u1.favorites).toEqual(['place:fazao']);
  expect(h.sync.pending).toBe(0);
});

test('a user switch mid-pull does not apply the stale pull', async () => {
  await seed({ owner: 'u1', favorites: ['place:ama-local'] });
  const server = fakeRemote({
    u1: account({ favorites: ['place:ama-account'], lang: 'en' }),
    u2: account({ favorites: ['place:kofi-account'] }),
  });
  const resume = server.hold('fetch');
  const { h, emit } = await renderApp({ remote: server.remote });
  expect(server.calls).toEqual([['fetch', 'u1']]);

  // Ama's pull is still on its way when Kofi takes over the phone.
  await act(async () => emit(kofi));
  await act(async () => resume());
  await settle();

  expect(h.favorites.keys).toEqual(['place:kofi-account']);
  expect(h.i18n.langPref).toBe('device');
  expect(h.settings.profile.name).toBe('Kofi');
  expect(await readOwner()).toBe('u2');
  expect(JSON.stringify(server.pushes())).not.toContain('ama');
});

test('replace before the stored data has loaded wins over the late load', async () => {
  await seed({
    favorites: ['place:stored'],
    reviews: [review('mine-stored', '2026-01-01')],
    settings: { ...DEFAULT_SETTINGS, currency: 'none' },
    profile: { name: 'Stored', since: '2020-01-01' },
    lang: 'en',
  });
  // Reads see what was stored when they started, but only answer once the gate opens.
  const gate = deferred();
  getItem.mockImplementation(async (...args) => {
    const value = await readStored(...args);
    await gate.promise;
    return value;
  });
  const { result } = await renderHook(
    () => ({ favorites: useFavorites(), reviews: useReviews(), settings: useSettings(), i18n: useI18n() }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <I18nProvider>
          <DataProviders>{children}</DataProviders>
        </I18nProvider>
      ),
    },
  );
  type Loaded = Omit<Hooks, 'sync'>;
  const h = new Proxy({} as Loaded, { get: (_target, key: keyof Loaded) => result.current[key] });
  expect(h.favorites.hydrated).toBe(false);
  expect(h.reviews.hydrated).toBe(false);
  expect(h.settings.hydrated).toBe(false);
  expect(h.i18n.hydrated).toBe(false);

  const pulledProfile: Profile = { name: 'Ama', since: '2026-02-02' };
  await act(async () => {
    h.favorites.replace(['place:pulled' as FavoriteKey]);
    h.reviews.replace([review('mine-pulled', '2026-12-01')]);
    h.settings.replaceAll({ ...DEFAULT_SETTINGS, speechRate: 'slow' }, pulledProfile);
    h.i18n.replaceLangPref('fr');
  });
  await act(async () => gate.resolve());
  await settle();

  expect(h.favorites.hydrated).toBe(true);
  expect(h.reviews.hydrated).toBe(true);
  expect(h.settings.hydrated).toBe(true);
  expect(h.i18n.hydrated).toBe(true);
  expect(h.favorites.keys).toEqual(['place:pulled']);
  expect(h.reviews.mine.map((r) => r.id)).toEqual(['mine-pulled']);
  expect(h.settings.settings).toEqual({ ...DEFAULT_SETTINGS, speechRate: 'slow' });
  expect(h.settings.profile).toEqual(pulledProfile);
  expect(h.i18n.langPref).toBe('fr');
  expect(await stored('favorites')).toEqual(['place:pulled']);
  // Replacing is not an edit: nothing to send.
  expect(await readDirty()).toEqual([]);
});

test('nothing is reconciled before the device’s data has loaded', async () => {
  await seed({ favorites: ['place:fazao'] });
  const server = fakeRemote({ u1: account({ favorites: ['place:koutammakou'] }) });
  // Only the saved places are slow to load.
  const gate = deferred();
  getItem.mockImplementation(async (key, ...rest) => {
    const value = await readStored(key, ...rest);
    if (key === KEYS.favorites) await gate.promise;
    return value;
  });
  const { h } = await renderApp({ remote: server.remote });
  expect(h.favorites.hydrated).toBe(false);
  let flushed: Promise<boolean> | undefined;
  await act(async () => {
    flushed = h.sync.flush();
  });
  await settle();
  expect(server.calls).toEqual([]);

  await act(async () => gate.resolve());
  await settle();
  expect(await flushed).toBe(true);
  expect([...h.favorites.keys].sort()).toEqual(['place:fazao', 'place:koutammakou']);
  expect([...server.accounts.u1.favorites].sort()).toEqual(['place:fazao', 'place:koutammakou']);
});

test('signOutAndWipe returns unsaved offline, and wipes with force', async () => {
  await seed({ owner: 'u1' });
  const server = fakeRemote({ u1: account({ favorites: ['place:koutammakou'], lang: 'en' }) });
  const { h, calls } = await renderApp({ remote: server.remote });
  await act(async () => h.reviews.add({ targetType: 'place', targetId: 'fazao', rating: 4, comment: 'Superbe', lang: 'fr' }));

  server.state.offline = true;
  let result: string | undefined;
  await act(async () => {
    result = await h.sync.signOutAndWipe();
  });
  expect(result).toBe('unsaved');
  expect(calls).toEqual([]);
  expect(h.reviews.mine).toHaveLength(1);
  expect(h.favorites.keys).toEqual(['place:koutammakou']);
  expect(await readOwner()).toBe('u1');

  await act(async () => {
    result = await h.sync.signOutAndWipe(true);
  });
  await settle();
  expect(result).toBe('done');
  expect(calls).toEqual([['signOut']]);
  expect(h.favorites.keys).toEqual([]);
  expect(h.reviews.mine).toEqual([]);
  expect(h.settings.settings).toEqual(DEFAULT_SETTINGS);
  expect(h.settings.profile.name).toBe('');
  expect(h.i18n.langPref).toBe('device');
  expect(h.sync.pending).toBe(0);
  expect(await readOwner()).toBeNull();
  expect(await readDirty()).toEqual([]);
  expect(await stored('favorites')).toEqual([]);
  expect(await stored('reviews')).toEqual([]);
});

test('signOutAndWipe sends pending changes first when online', async () => {
  await seed({ owner: 'u1' });
  const server = fakeRemote({ u1: account() });
  const { h, calls } = await renderApp({ remote: server.remote });
  await act(async () => h.favorites.toggle('place', 'fazao'));

  let result: string | undefined;
  await act(async () => {
    result = await h.sync.signOutAndWipe();
  });
  expect(result).toBe('done');
  expect(server.accounts.u1.favorites).toEqual(['place:fazao']);
  expect(calls).toEqual([['signOut']]);
  expect(h.favorites.keys).toEqual([]);
});

test('signOutAndWipe does not wait forever on a stalled push', async () => {
  await seed({ owner: 'u1' });
  const server = fakeRemote({ u1: account() });
  const { h, calls } = await renderApp({ remote: server.remote });
  await act(async () => h.favorites.toggle('place', 'fazao'));
  const resume = server.hold('push');

  let result: Promise<string> | undefined;
  await act(async () => {
    result = h.sync.signOutAndWipe();
  });
  await settle(14_999);
  expect(calls).toEqual([]);
  await settle(1);
  expect(await result).toBe('unsaved');
  expect(calls).toEqual([]);
  expect(h.favorites.keys).toEqual(['place:fazao']);

  await act(async () => resume());
  await settle();
  expect(h.sync.pending).toBe(0);
});

test('without a database, sync does nothing but sign-out still wipes', async () => {
  await seed({ owner: 'u1', favorites: ['place:fazao'] });
  const { h, calls } = await renderApp();
  await act(async () => h.favorites.toggle('place', 'koutammakou'));
  await settle(5000);
  expect(h.sync.pending).toBe(0);

  let ok: boolean | undefined;
  await act(async () => {
    ok = await h.sync.flush();
  });
  expect(ok).toBe(true);

  let result: string | undefined;
  await act(async () => {
    result = await h.sync.signOutAndWipe();
  });
  expect(result).toBe('done');
  expect(calls).toEqual([['signOut']]);
  expect(h.favorites.keys).toEqual([]);
  expect(await readOwner()).toBeNull();
});

test('a section is not pushed before the sign-in merge, and dirty sections survive a restart', async () => {
  await seed({ owner: 'u1', favorites: ['place:fazao'], dirty: ['favorites'] as Section[] });
  const server = fakeRemote({ u1: account({ favorites: ['place:koutammakou'] }) });
  const { h } = await renderApp({ remote: server.remote });

  // The unsent change from the last run goes out first, then the pull keeps it.
  expect(server.pushes()).toEqual([['push', 'u1', ['favorites']]]);
  expect(server.accounts.u1.favorites).toEqual(['place:fazao']);
  expect(h.favorites.keys).toEqual(['place:fazao']);
  expect(h.sync.pending).toBe(0);
});
