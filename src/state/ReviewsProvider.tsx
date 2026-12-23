import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { data } from '../data';
import type { EntityKind, Lang, Review } from '../data/types';
import { markDirty } from '../sync/dirty';
import { KEYS, loadJSON, saveJSON } from './storage';

// The user's own reviews are kept on the device and sent to their account by
// SyncProvider. They stay "pending" until approved in the admin moderation queue,
// so only their author sees them meanwhile.

interface NewReview {
  targetType: EntityKind;
  targetId: string;
  rating: Review['rating'];
  comment: string;
  lang: Lang;
}

interface ReviewsValue {
  /** Approved reviews plus the user's own pending ones, newest first. */
  reviewsFor: (targetType: EntityKind, targetId: string) => Review[];
  add: (review: NewReview) => void;
  /** The user's own reviews (pending moderation), newest first. */
  mine: Review[];
  clearMine: () => void;
  /** Sets the person's reviews from the account (not an edit: nothing to send back). */
  replace: (mine: Review[]) => void;
  /** False until what was stored on the device has been read. */
  hydrated: boolean;
}

const ReviewsContext = createContext<ReviewsValue | null>(null);

/** Newest first; the same day falls back on the id, so every list sorts the same way. */
export const newestFirst = (a: Review, b: Review) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id);

export function ReviewsProvider({ children }: { children: ReactNode }) {
  const [mine, setMine] = useState<Review[]>([]);
  const [hydrated, setHydrated] = useState(false);
  /** Set once replace() ran: a late load must not bring back what it replaced. */
  const replaced = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadJSON<Review[]>(KEYS.reviews, []).then((stored) => {
      if (cancelled) return;
      if (!replaced.current) setMine((cur) => [...cur, ...stored.filter((r) => !cur.some((c) => c.id === r.id))]);
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const add = useCallback(
    (r: NewReview) => {
      const next: Review[] = [
        { ...r, id: `mine-${Date.now()}`, author: '', date: new Date().toISOString().slice(0, 10), status: 'pending' },
        ...mine,
      ];
      setMine(next);
      saveJSON(KEYS.reviews, next);
      markDirty('reviews');
    },
    [mine],
  );

  const clearMine = useCallback(() => {
    setMine([]);
    saveJSON(KEYS.reviews, []);
    markDirty('reviews');
  }, []);

  const replace = useCallback((next: Review[]) => {
    replaced.current = true;
    setMine(next);
    saveJSON(KEYS.reviews, next);
  }, []);

  const value = useMemo<ReviewsValue>(
    () => ({
      reviewsFor: (type, id) =>
        [...mine, ...data.reviews.filter((r) => r.status === 'approved')]
          .filter((r) => r.targetType === type && r.targetId === id)
          .sort(newestFirst),
      add,
      mine,
      clearMine,
      replace,
      hydrated,
    }),
    [mine, add, clearMine, replace, hydrated],
  );

  return <ReviewsContext.Provider value={value}>{children}</ReviewsContext.Provider>;
}

export function useReviews() {
  const ctx = useContext(ReviewsContext);
  if (!ctx) throw new Error('useReviews must be used inside <ReviewsProvider>');
  return ctx;
}
