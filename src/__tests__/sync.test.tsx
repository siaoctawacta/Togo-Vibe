import AsyncStorage from '@react-native-async-storage/async-storage';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { AuthProvider, useAuth } from '../auth/AuthProvider';
import type { AuthUser } from '../auth/backend';
import type { Review } from '../data/types';
import { I18nProvider, useI18n } from '../i18n/I18nProvider';
import { FavoritesProvider, useFavorites, type FavoriteKey } from '../state/FavoritesProvider';
import { ReviewsProvider, useReviews } from '../state/ReviewsProvider';
import { DEFAULT_SETTINGS, SettingsProvider, useSettings, type Profile } from '../state/SettingsProvider';
import { KEYS } from '../state/storage';
import { clearDirty, readDirty, SECTIONS, type Section } from '../sync/dirty';
import { readClaim, readOwner } from '../sync/owner';
import { useFinishedSignOut } from '../sync/signingOut';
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
    pushAccount: async (userId, data, sections, baseline) => {
      calls.push(['push', userId, [...sections]]);
      const hold = holds.push;
      holds.push = undefined;
      if (hold) await hold;
      if (state.offline) throw new Error('offline');
      const acc = (accounts[userId] ??= account());
      const copy = structuredClone(data);
      // Like remote.ts: upsert what the device has, delete only what the baseline knew and the device dropped.
      if (sections.includes('favorites')) {
        const gone = (baseline?.favorites ?? []).filter((k) => !copy.favorites.includes(k as FavoriteKey));
        acc.favorites = [...copy.favorites, ...acc.favorites.filter((k) => !copy.favorites.includes(k) && !gone.includes(k))];
      }
      if (sections.includes('reviews')) {
        const ids = copy.reviews.map((r) => r.id);
        const gone = (baseline?.reviews ?? []).filter((id) => !ids.includes(id));
        acc.reviews = [...copy.reviews, ...acc.reviews.filter((r) => !ids.includes(r.id) && !gone.includes(r.id))];
      }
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
  auth: useAuth(),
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
const settle = (ms = 0) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
    // A sync is a long chain of awaits; let every link of it run.
    for (let i = 0; i < 20; i++) await jest.advanceTimersByTimeAsync(0);
  });

async function renderApp({ user = ama as AuthUser | null, remote }: { user?: AuthUser | null; remote?: Remote } = {}) {
  const fake = fakeBackend(user);
  const { result, unmount } = await renderHook(useHooks, {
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
  return { ...fake, h, unmount };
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
const multiRemove = jest.mocked(AsyncStorage.multiRemove);
const removeStored = multiRemove.getMockImplementation()!;
const setItem = jest.mocked(AsyncStorage.setItem);
const writeStored = setItem.getMockImplementation()!;

afterEach(() => {
  getItem.mockImplementation(readStored);
  multiRemove.mockImplementation(removeStored);
  setItem.mockImplementation(writeStored);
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
  // An account that has a name keeps it; the earliest "member since" wins.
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

test('a name given before the account existed is carried into it', async () => {
  await seed({ favorites: ['place:fazao'], profile: { name: 'Old name', since: '2025-03-01' } satisfies Profile });
  const server = fakeRemote({ u1: account() });
  const { h, calls } = await renderApp({ user: { ...ama, name: '' }, remote: server.remote });

  expect(calls).toEqual([['setName', 'Old name']]);
  expect(h.auth.user?.name).toBe('Old name');
  expect(h.auth.needsName).toBe(false);
  expect(h.settings.profile).toEqual({ name: 'Old name', since: '2025-03-01' });
  expect(await readOwner()).toBe('u1');
  // Auth saved it; sync never sends the name itself.
  expect(server.accounts.u1.profile.name).toBe('');
});

test('a name waiting to be carried survives a restart while the account cannot be reached', async () => {
  await seed({ profile: { name: 'Old name', since: '2025-03-01' } satisfies Profile });
  const server = fakeRemote({ u1: account() });
  server.state.offline = true;
  const first = await renderApp({ user: { ...ama, name: '' }, remote: server.remote });
  expect(first.calls).toEqual([]);
  expect((await stored('profile')).name).toBe('Old name');
  await first.unmount();

  server.state.offline = false;
  const { calls, h } = await renderApp({ user: { ...ama, name: '' }, remote: server.remote });
  expect(calls).toEqual([['setName', 'Old name']]);
  expect(h.settings.profile.name).toBe('Old name');
});

test('a carried name that cannot be saved is offered on the Name screen', async () => {
  await seed({ profile: { name: 'Old name', since: '2025-03-01' } satisfies Profile });
  const server = fakeRemote({ u1: account() });
  const fake = fakeBackend({ ...ama, name: '' });
  fake.backend.setName = async () => {
    throw new Error('offline');
  };
  const { result } = await renderHook(useHooks, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <I18nProvider>
        <AuthProvider backend={fake.backend} methods={['phone', 'email']}>
          <DataProviders>
            <SyncProvider remote={server.remote}>{children}</SyncProvider>
          </DataProviders>
        </AuthProvider>
      </I18nProvider>
    ),
  });
  await settle();
  expect(result.current.auth.needsName).toBe(true);
  expect(result.current.sync.carriedName).toBe('Old name');
});

test.each([
  ['owner', { owner: 'u2' }],
  ['claim', { claim: 'u2' }],
] as const)('a name on someone else’s data is never carried (%s)', async (_kind, tag) => {
  await seed({ ...tag, favorites: ['place:kofi-only'], profile: { name: 'Kofi', since: '2025-03-01' } satisfies Profile });
  const server = fakeRemote({ u1: account() });
  const { h, calls } = await renderApp({ user: { ...ama, name: '' }, remote: server.remote });

  expect(calls).toEqual([]);
  expect(h.sync.carriedName).toBe('');
  expect(h.auth.needsName).toBe(true);
  expect(h.settings.profile.name).toBe('');
  expect(h.favorites.keys).toEqual([]);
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
  type Loaded = Omit<Hooks, 'sync' | 'auth'>;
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

test('dirty sections survive a restart and go out before the pull', async () => {
  await seed({ owner: 'u1', favorites: ['place:fazao'], dirty: ['favorites'] as Section[] });
  const server = fakeRemote({ u1: account({ favorites: ['place:koutammakou'] }) });
  const { h } = await renderApp({ remote: server.remote });

  // The unsent change from the last run goes out first; with no baseline nothing is deleted,
  // so the place this phone never knew about stays.
  expect(server.pushes()).toEqual([['push', 'u1', ['favorites']]]);
  expect(server.accounts.u1.favorites).toEqual(['place:fazao', 'place:koutammakou']);
  expect(h.favorites.keys).toEqual(['place:fazao', 'place:koutammakou']);
  expect(h.sync.pending).toBe(0);
});

test('a push never deletes what another device added', async () => {
  await seed({
    owner: 'u1',
    favorites: ['place:fazao', 'place:new-here'],
    reviews: [review('r1', '2026-12-01')],
    dirty: ['favorites', 'reviews'] as Section[],
    // What this phone last saw in the account: not R2 or the other phone's place.
    baseline: { uid: 'u1', favorites: ['place:fazao'], reviews: ['r1'] },
  });
  const server = fakeRemote({
    u1: account({
      favorites: ['place:fazao', 'place:other-phone'],
      reviews: [review('r1', '2026-12-01'), review('r2', '2026-12-10')],
    }),
  });
  const { h } = await renderApp({ remote: server.remote });

  expect(server.pushes()).toEqual([['push', 'u1', ['favorites', 'reviews']]]);
  expect([...server.accounts.u1.favorites].sort()).toEqual(['place:fazao', 'place:new-here', 'place:other-phone']);
  expect(server.accounts.u1.reviews.map((r) => r.id).sort()).toEqual(['r1', 'r2']);
  // And the pull brings them here.
  expect([...h.favorites.keys].sort()).toEqual(['place:fazao', 'place:new-here', 'place:other-phone']);
  expect(h.reviews.mine.map((r) => r.id)).toEqual(['r2', 'r1']);
});

test('a place saved during a pull does not let the next push delete the account’s other places', async () => {
  await seed({ owner: 'u1', favorites: ['place:mine'] });
  const server = fakeRemote({ u1: account({ favorites: ['place:mine', 'place:other-phone'] }) });
  const resume = server.hold('fetch');
  const { h } = await renderApp({ remote: server.remote });

  // Saved while the pull is on its way: the pulled list is not applied over it.
  await act(async () => h.favorites.toggle('place', 'new'));
  await act(async () => resume());
  await settle();
  expect(h.favorites.keys).toEqual(['place:new', 'place:mine']);

  await settle(2000);
  expect([...server.accounts.u1.favorites].sort()).toEqual(['place:mine', 'place:new', 'place:other-phone']);
});

test('a deletion on this device deletes it in the account', async () => {
  await seed({ owner: 'u1' });
  const server = fakeRemote({
    u1: account({ favorites: ['place:fazao', 'place:koutammakou'], reviews: [review('r1', '2026-12-01')] }),
  });
  const { h } = await renderApp({ remote: server.remote });
  expect(h.favorites.keys).toEqual(['place:fazao', 'place:koutammakou']);

  await act(async () => h.favorites.toggle('place', 'fazao'));
  await act(async () => h.reviews.clearMine());
  await settle(2000);
  expect(server.accounts.u1.favorites).toEqual(['place:koutammakou']);
  expect(server.accounts.u1.reviews).toEqual([]);

  // Later pushes go on deleting from what they sent.
  await act(async () => h.favorites.toggle('place', 'koutammakou'));
  await settle(2000);
  expect(server.accounts.u1.favorites).toEqual([]);
});

test('a failed merge never reaches the next account, and the device is wiped', async () => {
  await seed({ favorites: ['place:device'], reviews: [review('mine-device', '2026-11-01')] });
  const server = fakeRemote({
    u1: account({ favorites: ['place:ama'], reviews: [review('mine-ama', '2026-12-01')] }),
    u2: account({ favorites: ['place:kofi'] }),
  });
  const resume = server.hold('push');
  const { h, emit } = await renderApp({ remote: server.remote });
  server.state.offline = true;
  await act(async () => resume());
  await settle();
  // Ama's account data is on the phone, merged but not sent; the phone is claimed, not owned.
  expect([...h.favorites.keys].sort()).toEqual(['place:ama', 'place:device']);
  expect(await readOwner()).toBeNull();
  expect(await readClaim()).toBe('u1');

  // Ama's session ends without the sign-out wipe; Kofi signs in.
  server.state.offline = false;
  await act(async () => emit(null));
  await act(async () => emit(kofi));
  await settle();

  expect(h.favorites.keys).toEqual(['place:kofi']);
  expect(h.reviews.mine).toEqual([]);
  expect(server.accounts.u2.favorites).toEqual(['place:kofi']);
  expect(server.accounts.u2.reviews).toEqual([]);
  expect(server.pushes().filter((c) => c[1] === 'u2')).toEqual([]);
  expect(await readOwner()).toBe('u2');
  expect(await readClaim()).toBeNull();
});

test('a favorite deleted after a failed merge is not brought back', async () => {
  await seed({ favorites: ['place:device'] });
  const server = fakeRemote({ u1: account({ favorites: ['place:ama'] }) });
  const resume = server.hold('push');
  const { h } = await renderApp({ remote: server.remote });
  server.state.offline = true;
  await act(async () => resume());
  await settle();
  expect([...h.favorites.keys].sort()).toEqual(['place:ama', 'place:device']);

  await act(async () => h.favorites.toggle('place', 'ama'));
  server.state.offline = false;
  let ok: boolean | undefined;
  await act(async () => {
    ok = await h.sync.flush();
  });
  expect(ok).toBe(true);
  expect(h.favorites.keys).toEqual(['place:device']);
  expect(server.accounts.u1.favorites).toEqual(['place:device']);
  expect(await readOwner()).toBe('u1');
  expect(await readClaim()).toBeNull();
});

test('an app killed right after claiming the phone loses none of its data', async () => {
  await seed({ favorites: ['place:device'], lang: 'fr' });
  const server = fakeRemote({ u1: account({ favorites: ['place:ama'] }) });
  // The claim is stored, then the app dies before merging.
  setItem.mockImplementation(async (key, ...rest) => {
    await writeStored(key, ...rest);
    if (key === KEYS.claim) throw new Error('killed');
  });
  const first = await renderApp({ remote: server.remote });
  expect(await readClaim()).toBe('u1');
  expect(first.h.favorites.keys).toEqual(['place:device']);
  expect(server.pushes()).toEqual([]);
  await first.unmount();

  setItem.mockImplementation(writeStored);
  const { h } = await renderApp({ remote: server.remote });
  expect([...h.favorites.keys].sort()).toEqual(['place:ama', 'place:device']);
  expect([...server.accounts.u1.favorites].sort()).toEqual(['place:ama', 'place:device']);
  expect(server.accounts.u1.lang).toBe('fr');
  expect(await readOwner()).toBe('u1');
});

test('pending counts device data the account does not have yet', async () => {
  await seed({ favorites: ['place:fazao'], lang: 'fr' });
  const server = fakeRemote({ u1: account() });
  server.state.offline = true;
  const { h } = await renderApp({ remote: server.remote });

  // Nothing was edited, but the saved place and the language are not in the account.
  expect(await readDirty()).toEqual([]);
  expect(h.sync.pending).toBe(2);

  server.state.offline = false;
  let ok: boolean | undefined;
  await act(async () => {
    ok = await h.sync.flush();
  });
  expect(ok).toBe(true);
  expect(h.sync.pending).toBe(0);
});

test('a wipe left over from the last person never lands after the next person’s merge', async () => {
  await seed({ owner: 'u3', favorites: ['place:someone-else'] });
  const server = fakeRemote({ u1: account({ favorites: ['place:ama'] }), u2: account({ favorites: ['place:kofi'] }) });
  // Ama's wipe of the other person's data stalls in storage.
  const gate = deferred();
  let first = true;
  multiRemove.mockImplementation(async (...args) => {
    if (first) {
      first = false;
      await gate.promise;
    }
    return removeStored(...args);
  });
  const { h, emit } = await renderApp({ remote: server.remote });
  expect(server.calls).toEqual([]);

  // Kofi takes over; his sync runs once Ama's stale one has given up.
  await act(async () => emit(kofi));
  await settle();
  expect(h.favorites.keys).toEqual(['place:kofi']);

  // The stalled removal itself still lands (real AsyncStorage runs operations in order, so it
  // could not come this late); what matters is that Ama's job applies nothing after it.
  await act(async () => gate.resolve());
  await settle();
  expect(h.favorites.keys).toEqual(['place:kofi']);
  expect(server.calls.filter((c) => c[1] === 'u1')).toEqual([]);
});

test('signOutAndWipe marks the sign-out before it starts and clears the mark once wiped', async () => {
  await seed({ owner: 'u1', favorites: ['place:fazao'] });
  const server = fakeRemote({ u1: account({ favorites: ['place:fazao'] }) });
  const { h, backend } = await renderApp({ remote: server.remote });
  const signOut = backend.signOut;
  let marked: unknown;
  backend.signOut = async () => {
    marked = await stored('signingOut');
    await signOut();
  };
  await act(async () => {
    await h.sync.signOutAndWipe();
  });
  await settle();
  expect(marked).toBe(true);
  expect(await stored('signingOut')).toBeNull();
  expect(h.favorites.keys).toEqual([]);
});

test('a sign-out that fails leaves no mark behind', async () => {
  await seed({ owner: 'u1' });
  const server = fakeRemote({ u1: account() });
  const { h, backend } = await renderApp({ remote: server.remote });
  backend.signOut = async () => {
    throw new Error('refused');
  };
  await act(async () => {
    await expect(h.sync.signOutAndWipe()).rejects.toThrow('refused');
  });
  expect(await stored('signingOut')).toBeNull();
  expect(await readOwner()).toBe('u1');
});

/** The launch gate of App.tsx: whether the app may be shown yet. */
async function launch(user: AuthUser | null) {
  const fake = fakeBackend(user);
  const { result } = await renderHook(useFinishedSignOut, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <AuthProvider backend={fake.backend} methods={['email']}>
        {children}
      </AuthProvider>
    ),
  });
  return { ...fake, result };
}

test.each([
  ['before the session was removed', ama, [['signOut']]],
  ['after the session was removed', null, []],
] as const)('an app killed during sign-out (%s) finishes it at the next launch', async (_when, user, signOutCalls) => {
  await seed({ signingOut: true, owner: 'u1', favorites: ['place:fazao'], dirty: ['favorites'], baseline: { uid: 'u1', favorites: ['place:fazao'] } });
  const { result, calls } = await launch(user);
  await settle();
  expect(result.current).toBe(true);
  expect(calls).toEqual(signOutCalls);
  for (const key of ['signingOut', 'owner', 'favorites', 'dirty', 'baseline'] as const) expect(await stored(key)).toBeNull();
});

test('the app waits for an unfinished sign-out before showing anything', async () => {
  await seed({ signingOut: true, owner: 'u1', favorites: ['place:fazao'] });
  const gate = deferred();
  multiRemove.mockImplementation(async (...args) => {
    await gate.promise;
    return removeStored(...args);
  });
  const { result } = await launch(null);
  await settle();
  expect(result.current).toBe(false);
  await act(async () => gate.resolve());
  await settle();
  expect(result.current).toBe(true);
});

test('a launch with no unfinished sign-out changes nothing', async () => {
  await seed({ owner: 'u1', favorites: ['place:fazao'] });
  const { result, calls } = await launch(ama);
  await settle();
  expect(result.current).toBe(true);
  expect(calls).toEqual([]);
  expect(await stored('favorites')).toEqual(['place:fazao']);
});

test('a session the server ends wipes the phone', async () => {
  await seed({ owner: 'u1', favorites: ['place:fazao'], reviews: [review('mine-1', '2026-11-02')] });
  const server = fakeRemote({ u1: account({ favorites: ['place:fazao'], reviews: [review('mine-1', '2026-11-02')] }) });
  const { h, emit } = await renderApp({ remote: server.remote });
  expect(h.favorites.keys).toEqual(['place:fazao']);

  await act(async () => emit(null));
  await settle();
  expect(h.favorites.keys).toEqual([]);
  expect(h.reviews.mine).toEqual([]);
  expect(await readOwner()).toBeNull();
  expect(await stored('favorites')).toEqual([]);
  // Nothing was deleted from the account.
  expect(server.accounts.u1.favorites).toEqual(['place:fazao']);
});

test('a launch signed out with someone’s data still on the phone wipes it', async () => {
  await seed({ owner: 'u1', favorites: ['place:fazao'] });
  const { h } = await renderApp({ user: null, remote: fakeRemote().remote });
  expect(h.favorites.keys).toEqual([]);
  expect(await readOwner()).toBeNull();
});

test('an offline launch with the cached person keeps their data', async () => {
  await seed({ owner: 'u1', favorites: ['place:fazao'], dirty: ['favorites'] });
  const server = fakeRemote({ u1: account() });
  server.state.offline = true;
  const { h } = await renderApp({ remote: server.remote });
  expect(h.favorites.keys).toEqual(['place:fazao']);
  expect(await readOwner()).toBe('u1');
  expect(h.sync.pending).toBe(1);
});
