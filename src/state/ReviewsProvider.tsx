import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { data } from '../data';
import type { EntityKind, Lang, Review } from '../data/types';

// In-memory for now. The backend phase sends new reviews to POST /api/v1/reviews
// (signed-in users only); they stay "pending" until approved in the admin
// moderation queue, so only their author sees them meanwhile.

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
}

const ReviewsContext = createContext<ReviewsValue | null>(null);

const newestFirst = (a: Review, b: Review) => b.date.localeCompare(a.date);

export function ReviewsProvider({ children }: { children: ReactNode }) {
  const [mine, setMine] = useState<Review[]>([]);

  const add = useCallback((r: NewReview) => {
    setMine((prev) => [
      {
        ...r,
        id: `mine-${Date.now()}`,
        author: '',
        date: new Date().toISOString().slice(0, 10),
        status: 'pending',
      },
      ...prev,
    ]);
  }, []);

  const value = useMemo<ReviewsValue>(
    () => ({
      reviewsFor: (type, id) =>
        [...mine, ...data.reviews.filter((r) => r.status === 'approved')]
          .filter((r) => r.targetType === type && r.targetId === id)
          .sort(newestFirst),
      add,
    }),
    [mine, add],
  );

  return <ReviewsContext.Provider value={value}>{children}</ReviewsContext.Provider>;
}

export function useReviews() {
  const ctx = useContext(ReviewsContext);
  if (!ctx) throw new Error('useReviews must be used inside <ReviewsProvider>');
  return ctx;
}
