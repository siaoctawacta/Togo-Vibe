import { data, normalize } from './index';
import { haversineKm, type LatLng } from './geo';
import type { Place, PlaceCategory, RegionId } from './types';

export type SortKey = 'recommended' | 'nearest' | 'popular';

export interface PlaceFilters {
  query: string;
  /** Empty = all regions. */
  regions: RegionId[];
  /** Empty = all types. */
  categories: PlaceCategory[];
  sort: SortKey;
}

export const emptyFilters: PlaceFilters = { query: '', regions: [], categories: [], sort: 'recommended' };

export interface PlaceResult {
  place: Place;
  distanceKm: number;
}

/** Number of active drawer filters (shown as a badge on the filter button). */
export const activeFilterCount = (f: PlaceFilters) =>
  f.regions.length + f.categories.length + (f.sort === 'recommended' ? 0 : 1);

const matchesQuery = (p: Place, q: string) => {
  if (!q) return true;
  const haystack = normalize(
    [p.title, p.city, p.region, p.category, p.tagline.en, p.tagline.fr, ...p.moods].join(' '),
  );
  // Every word must match somewhere: "kpalime falls" finds Kpimé and Womé.
  return q.split(/\s+/).every((word) => haystack.includes(word));
};

const sorters: Record<SortKey, (a: PlaceResult, b: PlaceResult) => number> = {
  recommended: (a, b) => b.place.ratingAvg - a.place.ratingAvg || b.place.reviewCount - a.place.reviewCount,
  nearest: (a, b) => a.distanceKm - b.distanceKm,
  popular: (a, b) => b.place.reviewCount - a.place.reviewCount,
};

export function filterPlaces(filters: PlaceFilters, origin: LatLng): PlaceResult[] {
  const q = normalize(filters.query);
  return data.places
    .filter(
      (p) =>
        (filters.regions.length === 0 || filters.regions.includes(p.region)) &&
        (filters.categories.length === 0 || filters.categories.includes(p.category)) &&
        matchesQuery(p, q),
    )
    .map((place) => ({ place, distanceKm: haversineKm(origin, place.location) }))
    .sort(sorters[filters.sort]);
}

export const regionName = (id: RegionId) => data.regions.find((r) => r.id === id)?.name;
