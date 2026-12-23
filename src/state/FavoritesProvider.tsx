import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { EntityKind } from '../data/types';
import { markDirty } from '../sync/dirty';
import { maybeAskForReview } from './rating';
import { KEYS, loadJSON, saveJSON } from './storage';

// Stored on the device and sent to the person's account by SyncProvider.

export type FavoriteKey = `${EntityKind}:${string}`;

interface FavoritesValue {
  isSaved: (kind: EntityKind, id: string) => boolean;
  toggle: (kind: EntityKind, id: string) => void;
  count: number;
  /** Saved keys, most recent first ("place:koutammakou"). */
  keys: FavoriteKey[];
  clear: () => void;
  /** Sets the whole list from the account (not an edit: nothing to send back). */
  replace: (keys: FavoriteKey[]) => void;
  /** False until what was stored on the device has been read. */
  hydrated: boolean;
}

const FavoritesContext = createContext<FavoritesValue | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<FavoriteKey[]>([]);
  const [hydrated, setHydrated] = useState(false);
  /** Set once replace() ran: a late load must not bring back what it replaced. */
  const replaced = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadJSON<FavoriteKey[]>(KEYS.favorites, []).then((stored) => {
      if (cancelled) return;
      if (!replaced.current) {
        // Places saved before the load finished come first.
        setSaved((cur) => (cur.length ? [...cur, ...stored.filter((x) => !cur.includes(x))] : stored));
      }
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = useCallback(
    (kind: EntityKind, id: string) => {
      const key: FavoriteKey = `${kind}:${id}`;
      const adding = !saved.includes(key);
      const next = adding ? [key, ...saved] : saved.filter((k) => k !== key);
      setSaved(next);
      saveJSON(KEYS.favorites, next);
      markDirty('favorites');
      // At natural milestones the store's own review sheet may appear (see rating.ts).
      if (adding) maybeAskForReview(next.length);
    },
    [saved],
  );
  const count = saved.length;

  const clear = useCallback(() => {
    setSaved([]);
    saveJSON(KEYS.favorites, []);
    markDirty('favorites');
  }, []);

  const replace = useCallback((keys: FavoriteKey[]) => {
    replaced.current = true;
    setSaved(keys);
    saveJSON(KEYS.favorites, keys);
  }, []);

  const value = useMemo<FavoritesValue>(
    () => ({ isSaved: (kind, id) => saved.includes(`${kind}:${id}`), toggle, count, keys: saved, clear, replace, hydrated }),
    [saved, toggle, count, clear, replace, hydrated],
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites must be used inside <FavoritesProvider>');
  return ctx;
}
