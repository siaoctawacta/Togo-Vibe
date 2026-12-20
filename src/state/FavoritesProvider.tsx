import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { EntityKind } from '../data/types';

// In-memory for now. The Profile phase persists this (AsyncStorage / SQLite)
// and syncs it with POST /api/v1/user/favorites.

type Key = `${EntityKind}:${string}`;

interface FavoritesValue {
  isSaved: (kind: EntityKind, id: string) => boolean;
  toggle: (kind: EntityKind, id: string) => void;
  count: number;
}

const FavoritesContext = createContext<FavoritesValue | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<Set<Key>>(() => new Set());

  const toggle = useCallback((kind: EntityKind, id: string) => {
    setSaved((prev) => {
      const next = new Set(prev);
      const key: Key = `${kind}:${id}`;
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const value = useMemo<FavoritesValue>(
    () => ({ isSaved: (kind, id) => saved.has(`${kind}:${id}`), toggle, count: saved.size }),
    [saved, toggle],
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites must be used inside <FavoritesProvider>');
  return ctx;
}
