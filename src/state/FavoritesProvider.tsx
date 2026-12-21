import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { EntityKind } from '../data/types';
import { maybeAskForReview } from './rating';
import { KEYS, loadJSON, saveJSON } from './storage';

// Stored on the device. The accounts phase syncs it with POST /api/v1/user/favorites.

export type FavoriteKey = `${EntityKind}:${string}`;

interface FavoritesValue {
  isSaved: (kind: EntityKind, id: string) => boolean;
  toggle: (kind: EntityKind, id: string) => void;
  count: number;
  /** Saved keys, most recent first ("place:koutammakou"). */
  keys: FavoriteKey[];
  clear: () => void;
}

const FavoritesContext = createContext<FavoritesValue | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<FavoriteKey[]>([]);

  useEffect(() => {
    let cancelled = false;
    loadJSON<FavoriteKey[]>(KEYS.favorites, []).then((k) => !cancelled && setSaved((cur) => [...cur, ...k.filter((x) => !cur.includes(x))]));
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
      // At natural milestones the store's own review sheet may appear (see rating.ts).
      if (adding) maybeAskForReview(next.length);
    },
    [saved],
  );
  const count = saved.length;

  const clear = useCallback(() => {
    setSaved([]);
    saveJSON(KEYS.favorites, []);
  }, []);

  const value = useMemo<FavoritesValue>(
    () => ({ isSaved: (kind, id) => saved.includes(`${kind}:${id}`), toggle, count, keys: saved, clear }),
    [saved, toggle, count, clear],
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites must be used inside <FavoritesProvider>');
  return ctx;
}
