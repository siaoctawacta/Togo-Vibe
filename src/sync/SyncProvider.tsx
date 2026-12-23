import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { useAuth } from '../auth/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { useFavorites } from '../state/FavoritesProvider';
import { useReviews } from '../state/ReviewsProvider';
import { DEFAULT_SETTINGS, newProfile, useSettings } from '../state/SettingsProvider';
import { eraseAll } from '../state/storage';
import { clearDirty, dirtyMarks, markDirty, readDirty, SECTIONS, subscribeDirty, type Section } from './dirty';
import { changedSections, mergeAccount, newestFirst } from './merge';
import { readOwner, setOwner } from './owner';
import { bindRemote, type AccountData, type Remote } from './remote';

// Keeps the person's data in their account, offline-first. The providers stay the copy the
// screens read; edits mark a section dirty and are pushed 2 s after the last one, when the
// app comes back to the foreground, and on retry after a failure. On sign-in the device's
// data is reconciled with the account according to whose data it is (see reconcile).
// All network work runs one job at a time, and a job started for one person never applies
// anything once someone else (or nobody) is signed in.

const PUSH_DELAY_MS = 2000;
const RETRY_MS = 30_000;
/** How long sign-out waits for pending changes to go out before calling them unsaved. */
const SIGN_OUT_PATIENCE_MS = 15_000;

interface SyncValue {
  /** Sections with changes the account has not received yet. */
  pending: number;
  /** Sends pending changes now. False when offline or failing. */
  flush: () => Promise<boolean>;
  /**
   * Sends pending changes, signs out and wipes the person's data from the phone.
   * 'unsaved' (and nothing done) when changes could not be sent, unless `force`.
   */
  signOutAndWipe: (force?: boolean) => Promise<'done' | 'unsaved'>;
}

const SyncContext = createContext<SyncValue | null>(null);

/** Thrown when the person signed in changed while a job was waiting. */
class Stale extends Error {}

interface Job {
  uid: string;
  gen: number;
}

const EMPTY: AccountData = {
  favorites: [],
  reviews: [],
  settings: DEFAULT_SETTINGS,
  profile: { name: '', since: '' },
  lang: 'device',
};

export function SyncProvider({ children, remote: given }: { children: ReactNode; remote?: Remote }) {
  const { user, backend, signOut } = useAuth();
  const favorites = useFavorites();
  const reviews = useReviews();
  const settings = useSettings();
  const i18n = useI18n();

  // The dev and unconfigured backends have no database: nothing to sync.
  const remote = useMemo(() => given ?? (backend.remote ? bindRemote(backend.remote) : null), [given, backend.remote]);
  const hydrated = favorites.hydrated && reviews.hydrated && settings.hydrated && i18n.hydrated;
  const uid = user?.id ?? null;
  const userName = user?.name ?? '';

  /** The device's data as the providers last rendered it, or as this provider last applied it. */
  const local = useRef<AccountData>(EMPTY);
  useLayoutEffect(() => {
    local.current = {
      favorites: favorites.keys,
      reviews: reviews.mine,
      settings: settings.settings,
      profile: settings.profile,
      lang: i18n.langPref,
    };
  }, [favorites.keys, reviews.mine, settings.settings, settings.profile, i18n.langPref]);

  const setters = useRef({
    favorites: favorites.replace,
    reviews: reviews.replace,
    settings: settings.replaceAll,
    lang: i18n.replaceLangPref,
    updateProfile: settings.updateProfile,
  });
  useLayoutEffect(() => {
    setters.current = {
      favorites: favorites.replace,
      reviews: reviews.replace,
      settings: settings.replaceAll,
      lang: i18n.replaceLangPref,
      updateProfile: settings.updateProfile,
    };
  }, [favorites.replace, reviews.replace, settings.replaceAll, i18n.replaceLangPref, settings.updateProfile]);

  /** Who the work is for; `gen` changes whenever the signed-in person does. */
  const session = useRef<{ uid: string | null; gen: number; name: string }>({ uid: null, gen: 0, name: '' });
  /** The person whose data has been reconciled with their account since they signed in. */
  const reconciled = useRef<string | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const timers = useRef<{ push?: ReturnType<typeof setTimeout>; retry?: ReturnType<typeof setTimeout> }>({});
  const [hydration] = useState(() => {
    let resolve: () => void = () => {};
    const promise = new Promise<void>((r) => (resolve = r));
    return { promise, resolve };
  });
  const [dirtyCount, setDirtyCount] = useState(0);
  /** The latest sync, for the retry timer that a sync sets. */
  const retry = useRef<() => Promise<boolean>>(async () => true);

  const clearTimers = useCallback(() => {
    clearTimeout(timers.current.push);
    clearTimeout(timers.current.retry);
    timers.current = {};
  }, []);

  /** Forget every job of the person who was signed in. */
  const newSession = useCallback(
    (next: string | null) => {
      session.current = { uid: next, gen: session.current.gen + 1, name: session.current.name };
      reconciled.current = null;
      queue.current = Promise.resolve();
      clearTimers();
    },
    [clearTimers],
  );

  useLayoutEffect(() => {
    session.current.name = userName;
  }, [userName]);

  useLayoutEffect(() => {
    if (session.current.uid !== uid) newSession(uid);
  }, [uid, newSession]);

  useEffect(() => {
    if (hydrated) hydration.resolve();
  }, [hydrated, hydration]);

  // Stop everything on unmount.
  useEffect(() => () => newSession(null), [newSession]);

  /** Puts data on the device (the providers and their stored copy). Not an edit. */
  const apply = useCallback((data: AccountData, sections: readonly Section[]) => {
    const set = setters.current;
    const next = { ...local.current };
    if (sections.includes('favorites')) {
      set.favorites(data.favorites);
      next.favorites = data.favorites;
    }
    if (sections.includes('reviews')) {
      const sorted = [...data.reviews].sort(newestFirst);
      set.reviews(sorted);
      next.reviews = sorted;
    }
    if (sections.includes('profile')) {
      set.settings(data.settings, data.profile);
      set.lang(data.lang);
      next.settings = data.settings;
      next.profile = data.profile;
      next.lang = data.lang;
    }
    // Async work after this point must see the new data before the providers re-render.
    local.current = next;
  }, []);

  const wipeLocal = useCallback(async () => {
    await eraseAll();
    await setOwner(null);
    await clearDirty(SECTIONS);
    apply({ ...EMPTY, profile: newProfile() }, SECTIONS);
  }, [apply]);

  const sync = useCallback((): Promise<boolean> => {
    const { uid: current, gen } = session.current;
    if (!remote || !current) return Promise.resolve(true);
    const job: Job = { uid: current, gen };
    const alive = () => session.current.gen === job.gen;
    const check = () => {
      if (!alive()) throw new Stale();
    };
    const withName = (data: AccountData, since = data.profile.since): AccountData => ({
      ...data,
      profile: { ...data.profile, name: session.current.name, since },
    });

    /** Sends every dirty section; a change made meanwhile stays dirty. */
    const pushDirty = async () => {
      await readDirty();
      check();
      const marks = dirtyMarks();
      if (!marks.size) return;
      const sections = SECTIONS.filter((s) => marks.has(s));
      await remote.pushAccount(job.uid, local.current, sections);
      check();
      await clearDirty(sections, marks);
    };

    const reconcile = async () => {
      const owner = await readOwner();
      check();

      if (owner === job.uid) {
        // This person's data: send what is pending, then take the account's copy, except
        // for sections edited in the meantime (they are newer and go out next).
        await pushDirty();
        const account = await remote.fetchAccount(job.uid);
        check();
        const dirty = dirtyMarks();
        apply(withName(account, account.profile.since || local.current.profile.since), SECTIONS.filter((s) => !dirty.has(s)));
        reconciled.current = job.uid;
        return;
      }

      // Someone else's data is wiped, never uploaded. What remains is unowned.
      if (owner !== null) await wipeLocal();
      check();

      const account = await remote.fetchAccount(job.uid);
      check();
      // From here to the push nothing waits, so no edit slips between the snapshot and the marks.
      const merged = withName(mergeAccount(local.current, account));
      const changed = changedSections(merged, account);
      apply(merged, SECTIONS);
      // Remember what the account still lacks, in case the push fails or the app is killed.
      for (const s of changed) markDirty(s);
      const marks = dirtyMarks();
      if (changed.length) await remote.pushAccount(job.uid, merged, changed);
      check();
      // Only now is the device this person's: a failed push leaves it unowned, and the merge
      // runs again next time (unions, so nothing pulled is lost).
      await setOwner(job.uid);
      await clearDirty([...marks.keys()], marks);
      reconciled.current = job.uid;
    };

    const run = async (): Promise<boolean> => {
      await hydration.promise;
      if (!alive()) return false;
      try {
        if (reconciled.current !== job.uid) await reconcile();
        await pushDirty();
        clearTimeout(timers.current.retry);
        return true;
      } catch (error) {
        if (error instanceof Stale || !alive()) return false;
        // Offline or failing: try again later, and on the next edit or foreground.
        clearTimeout(timers.current.retry);
        timers.current.retry = setTimeout(() => void retry.current(), RETRY_MS);
        return false;
      }
    };

    const next = queue.current.then(run, run);
    queue.current = next.catch(() => {});
    return next;
  }, [remote, hydration, apply, wipeLocal]);

  useLayoutEffect(() => {
    retry.current = sync;
  }, [sync]);

  // Reconcile once the person is known and the device's data has been read.
  useEffect(() => {
    if (remote && uid && hydrated) void sync();
  }, [remote, uid, hydrated, sync]);

  // The account's name is the one shown (auth owns it).
  useEffect(() => {
    if (uid && hydrated && local.current.profile.name !== userName) setters.current.updateProfile({ name: userName });
  }, [uid, userName, hydrated]);

  // Count pending sections; push 2 s after the last edit.
  useEffect(() => {
    let mounted = true;
    readDirty().then((list) => mounted && setDirtyCount(list.length));
    const unsubscribe = subscribeDirty((change) => {
      setDirtyCount(dirtyMarks().size);
      if (change !== 'mark' || !remote || !session.current.uid) return;
      // Edits before the sign-in reconciliation are sent by it.
      if (reconciled.current !== session.current.uid) return;
      clearTimeout(timers.current.push);
      timers.current.push = setTimeout(() => void sync(), PUSH_DELAY_MS);
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [remote, sync]);

  // Back in the foreground: send what is pending, or finish a sign-in sync that failed.
  useEffect(() => {
    if (!remote) return;
    const subscription = AppState.addEventListener('change', (state) => {
      const { uid: current } = session.current;
      if (state === 'active' && current && (dirtyMarks().size || reconciled.current !== current)) void sync();
    });
    return () => subscription.remove();
  }, [remote, sync]);

  const flush = useCallback(() => {
    clearTimeout(timers.current.push);
    return sync();
  }, [sync]);

  const signOutAndWipe = useCallback(
    async (force = false): Promise<'done' | 'unsaved'> => {
      // A stalled request must not hold sign-out forever; with `force`, its late answer is ignored.
      const saved = await new Promise<boolean>((resolve) => {
        const timer = setTimeout(() => resolve(false), SIGN_OUT_PATIENCE_MS);
        void flush().then((ok) => {
          clearTimeout(timer);
          resolve(ok);
        });
      });
      if (!saved && !force) return 'unsaved';
      await signOut();
      // Nothing started for this person may land on the device from now on.
      newSession(null);
      await wipeLocal();
      return 'done';
    },
    [flush, signOut, newSession, wipeLocal],
  );

  const value = useMemo<SyncValue>(
    () => ({ pending: remote ? dirtyCount : 0, flush, signOutAndWipe }),
    [remote, dirtyCount, flush, signOutAndWipe],
  );
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncValue {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync must be used inside <SyncProvider>');
  return ctx;
}
