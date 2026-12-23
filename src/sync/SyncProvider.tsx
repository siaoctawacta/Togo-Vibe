import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { useAuth } from '../auth/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { useFavorites } from '../state/FavoritesProvider';
import { newestFirst, useReviews } from '../state/ReviewsProvider';
import { DEFAULT_SETTINGS, newProfile, useSettings } from '../state/SettingsProvider';
import { eraseAll } from '../state/storage';
import { readBaseline, writeBaseline } from './baseline';
import { clearDirty, dirtyMarks, markDirty, readDirty, SECTIONS, subscribeDirty, type Section } from './dirty';
import { changedSections, deviceSections, mergeAccount } from './merge';
import { readClaim, readOwner, setClaim, setOwner } from './owner';
import { bindRemote, type AccountData, type Baseline, type Remote } from './remote';
import { clearSigningOut, markSigningOut } from './signingOut';

// Keeps the person's data in their account, offline-first. The providers stay the copy the
// screens read; edits mark a section dirty and are pushed 2 s after the last one, when the
// app comes back to the foreground, and on retry after a failure. On sign-in the device's
// data is reconciled with the account according to whose data it is (see reconcile).
// Signing out wipes the phone; so does a session that ends any other way (expired or
// revoked by the server) while the phone holds an account's data.
// All work runs one job at a time. When the person changes, the old person's job gives up
// at its next step (it never applies or stores anything after that) and the next person's
// jobs start once it has.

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
  /**
   * The first name given on this phone before any account, while it is being carried into
   * the account of the person signing in (whose account has none). The Name screen offers it
   * if saving it failed. '' otherwise.
   */
  carriedName: string;
}

const SyncContext = createContext<SyncValue | null>(null);

/** Thrown when the person signed in changed while a job was waiting. */
class Stale extends Error {}

interface Session {
  uid: string | null;
  /** Changes whenever the signed-in person does. */
  gen: number;
  name: string;
  /** Rejects with Stale when the session ends, so waiting jobs give up at once. */
  ended: Promise<never>;
  end: () => void;
}

function startSession(uid: string | null, gen: number, name: string): Session {
  let end = () => {};
  const ended = new Promise<never>((_resolve, reject) => {
    end = () => reject(new Stale());
  });
  ended.catch(() => {});
  return { uid, gen, name, ended, end };
}

/** Waits for `work`, unless `session` ends first; either way a stale job stops here (Stale). */
function stepIn(session: Session, current: () => Session) {
  return <T,>(work: Promise<T>): Promise<T> =>
    Promise.race([work, session.ended]).then((value) => {
      if (current().gen !== session.gen) throw new Stale();
      return value;
    });
}

/** The saved places and reviews of `data`, for the sections given, as baseline entries. */
function baselineOf(data: AccountData, sections: readonly Section[]): Partial<Baseline> {
  return {
    ...(sections.includes('favorites') ? { favorites: data.favorites } : null),
    ...(sections.includes('reviews') ? { reviews: data.reviews.map((r) => r.id) } : null),
  };
}

const EMPTY: AccountData = {
  favorites: [],
  reviews: [],
  settings: DEFAULT_SETTINGS,
  profile: { name: '', since: '' },
  lang: 'device',
};

export function SyncProvider({ children, remote: given }: { children: ReactNode; remote?: Remote }) {
  const { user, status, backend, signOut, setName } = useAuth();
  const favorites = useFavorites();
  const reviews = useReviews();
  const settings = useSettings();
  const i18n = useI18n();

  // The dev and unconfigured backends have no database: nothing to sync.
  const remote = useMemo(() => given ?? (backend.remote ? bindRemote(backend.remote) : null), [given, backend.remote]);
  const hydrated = favorites.hydrated && reviews.hydrated && settings.hydrated && i18n.hydrated;
  const uid = user?.id ?? null;
  const userName = user?.name ?? '';

  const rendered = useMemo<AccountData>(
    () => ({ favorites: favorites.keys, reviews: reviews.mine, settings: settings.settings, profile: settings.profile, lang: i18n.langPref }),
    [favorites.keys, reviews.mine, settings.settings, settings.profile, i18n.langPref],
  );
  /** The device's data as the providers last rendered it, or as this provider last applied it. */
  const local = useRef<AccountData>(EMPTY);
  useLayoutEffect(() => {
    local.current = rendered;
  }, [rendered]);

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

  const session = useRef<Session>(startSession(null, 0, ''));
  /** The person whose data has been reconciled with their account since they signed in. */
  const reconciled = useRef<string | null>(null);
  /** Every job, one after the other (never reset: a new person's jobs wait for the old ones to give up). */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const timers = useRef<{ push?: ReturnType<typeof setTimeout>; retry?: ReturnType<typeof setTimeout> }>({});
  const [hydration] = useState(() => {
    let resolve: () => void = () => {};
    const promise = new Promise<void>((r) => (resolve = r));
    return { promise, resolve };
  });
  const [dirtyList, setDirtyList] = useState<Section[]>([]);
  /** No owner tag: the device's own data is not (all) in an account yet. */
  const [unowned, setUnowned] = useState(false);
  /** The latest sync, for the retry timer that a sync sets. */
  const retry = useRef<() => Promise<boolean>>(async () => true);
  const [carriedName, setCarriedName] = useState('');

  const clearTimers = useCallback(() => {
    clearTimeout(timers.current.push);
    clearTimeout(timers.current.retry);
    timers.current = {};
  }, []);

  /** Ends the jobs of the person who was signed in. */
  const newSession = useCallback(
    (next: string | null) => {
      const old = session.current;
      old.end();
      session.current = startSession(next, old.gen + 1, old.name);
      reconciled.current = null;
      clearTimers();
    },
    [clearTimers],
  );

  const enqueue = useCallback(<T,>(work: () => Promise<T>): Promise<T> => {
    const run = queue.current.then(work);
    queue.current = run.catch(() => {});
    return run;
  }, []);

  useLayoutEffect(() => {
    session.current.name = userName;
  }, [userName]);

  useLayoutEffect(() => {
    if (session.current.uid === uid) return;
    newSession(uid);
    setCarriedName('');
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

  /**
   * Erases the person's data from the phone (owner, claim, baseline and dirty marks too).
   * `step` makes a job's wipe give up, with nothing applied, if the job goes stale.
   */
  const wipeDevice = useCallback(
    async (step: <T>(work: Promise<T>) => Promise<T> = (work) => work) => {
      await step(eraseAll());
      await step(setOwner(null));
      await step(clearDirty(SECTIONS));
      apply({ ...EMPTY, profile: newProfile() }, SECTIONS);
      setUnowned(true);
    },
    [apply],
  );

  const sync = useCallback((): Promise<boolean> => {
    const current = session.current;
    const uid = current.uid;
    if (!remote || !uid) return Promise.resolve(true);
    const alive = () => session.current.gen === current.gen;
    const step = stepIn(current, () => session.current);
    const withName = (data: AccountData, since = data.profile.since): AccountData => ({
      ...data,
      profile: { ...data.profile, name: session.current.name, since },
    });

    /** Sends every dirty section; a change made meanwhile stays dirty. */
    const pushDirty = async () => {
      await step(readDirty());
      const baseline = await step(readBaseline(uid));
      const marks = dirtyMarks();
      if (!marks.size) return;
      const sections = SECTIONS.filter((s) => marks.has(s));
      const data = local.current;
      await step(remote.pushAccount(uid, data, sections, baseline));
      await step(writeBaseline(uid, baselineOf(data, sections)));
      await step(clearDirty(sections, marks));
    };

    /** This person's data: send what is pending, then take the account's copy. */
    const pullAsOwner = async () => {
      await pushDirty();
      const account = await step(remote.fetchAccount(uid));
      // Sections edited in the meantime are newer; they go out next.
      const dirty = dirtyMarks();
      const sections = SECTIONS.filter((s) => !dirty.has(s));
      apply(withName(account, account.profile.since || local.current.profile.since), sections);
      await step(writeBaseline(uid, baselineOf(account, sections)));
      reconciled.current = uid;
    };

    const own = async () => {
      await step(setOwner(uid));
      await step(setClaim(null));
      setUnowned(false);
    };

    const reconcile = async () => {
      const owner = await step(readOwner());
      const claim = await step(readClaim());
      if (owner === uid) return pullAsOwner();

      if (owner !== null || (claim !== null && claim !== uid)) {
        // Someone else's data, or unowned data already mixed with someone else's account:
        // wiped, never uploaded.
        await wipeDevice(step);
      } else if (claim === uid) {
        // Merged with this account earlier but not sent: finish sending (dirty marks and the
        // baseline say what), without merging again, then it is this person's.
        await pushDirty();
        await own();
        return pullAsOwner();
      }
      // Data from before anyone signed in: its first name goes into an account that has none.
      const carried = owner === null && claim === null && !current.name ? local.current.profile.name : '';

      const account = await step(remote.fetchAccount(uid));
      if (carried) {
        setCarriedName(carried);
        // Auth owns the name. If saving fails, the Name screen offers it instead.
        const saved = await step(setName(carried).then(() => true, () => false));
        if (saved) current.name = carried;
      }
      // Before mixing in the account's data: mark what the device has of its own, store the
      // marks, then claim the device. A restart after this finishes the job instead of merging.
      for (const s of deviceSections(local.current)) markDirty(s);
      await step(readDirty());
      await step(setClaim(uid));
      // From here to the marks nothing waits, so no edit slips between the snapshot and them.
      const merged = withName(mergeAccount(local.current, account));
      const changed = changedSections(merged, account);
      apply(merged, SECTIONS);
      for (const s of changed) markDirty(s);
      const marks = dirtyMarks();
      // The account's rows are known now; nothing else may be deleted.
      const known = baselineOf(account, SECTIONS) as Baseline;
      await step(writeBaseline(uid, known));
      if (changed.length) await step(remote.pushAccount(uid, merged, changed, known));
      await step(writeBaseline(uid, baselineOf(merged, SECTIONS)));
      // Only now is the device this person's; a failed push leaves it claimed.
      await own();
      await step(clearDirty([...marks.keys()], marks));
      reconciled.current = uid;
    };

    return enqueue(async () => {
      try {
        await step(hydration.promise);
        if (reconciled.current !== uid) await reconcile();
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
    });
  }, [remote, hydration, apply, wipeDevice, enqueue, setName]);

  useLayoutEffect(() => {
    retry.current = sync;
  }, [sync]);

  // Reconcile once the person is known and the device's data has been read.
  useEffect(() => {
    if (remote && uid && hydrated) void sync();
  }, [remote, uid, hydrated, sync]);

  // The account's name is the one shown (auth owns it). An account with no name yet leaves the
  // device's alone: the person only sees the Name screen then, and if the data is nobody's,
  // that name is carried into the account (see reconcile).
  useEffect(() => {
    if (uid && hydrated && userName && local.current.profile.name !== userName) setters.current.updateProfile({ name: userName });
  }, [uid, userName, hydrated]);

  // Nobody signed in, but the phone still holds an account's data: the session ended without
  // the sign-out wipe (expired or revoked by the server, or ended at launch). Wipe it now.
  // A launch offline keeps the session it had, so this never runs for it.
  useEffect(() => {
    if (status !== 'signedOut') return;
    const current = session.current;
    const step = stepIn(current, () => session.current);
    void enqueue(async () => {
      try {
        if (current.uid !== null || (await step(readOwner())) === null) return;
        await wipeDevice(step);
      } catch {
        // Someone signed in meanwhile: their sync handles the data.
      }
    });
  }, [status, enqueue, wipeDevice]);

  // Whether the device's data is tagged with an account yet.
  useEffect(() => {
    if (!remote) return;
    let mounted = true;
    readOwner().then((owner) => mounted && setUnowned(owner === null));
    return () => {
      mounted = false;
    };
  }, [remote]);

  // Track pending sections; push 2 s after the last edit.
  useEffect(() => {
    let mounted = true;
    readDirty().then((list) => mounted && setDirtyList(list));
    const unsubscribe = subscribeDirty((change) => {
      const marks = dirtyMarks();
      setDirtyList(SECTIONS.filter((s) => marks.has(s)));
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
      // From here, a launch finishes this sign-out if the app is killed before the wipe.
      await markSigningOut();
      try {
        await signOut();
      } catch (error) {
        await clearSigningOut();
        throw error;
      }
      // The person's jobs give up; the wipe runs after them and before anyone else's.
      newSession(null);
      await enqueue(() => wipeDevice());
      await clearSigningOut();
      return 'done';
    },
    [flush, signOut, newSession, enqueue, wipeDevice],
  );

  // Pending: dirty sections, plus the device's own data while it is in no account yet.
  const pending = useMemo(() => {
    if (!remote) return 0;
    return new Set([...dirtyList, ...(unowned ? deviceSections(rendered) : [])]).size;
  }, [remote, dirtyList, unowned, rendered]);

  const value = useMemo<SyncValue>(
    () => ({ pending, flush, signOutAndWipe, carriedName }),
    [pending, flush, signOutAndWipe, carriedName],
  );
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncValue {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync must be used inside <SyncProvider>');
  return ctx;
}

/** SyncValue.carriedName; '' outside a SyncProvider (the sign-in screens alone, in tests). */
export function useCarriedName(): string {
  return useContext(SyncContext)?.carriedName ?? '';
}
