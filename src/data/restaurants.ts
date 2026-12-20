import { data, normalize } from './index';
import { haversineKm, type LatLng } from './geo';
import type { Cuisine, Restaurant } from './types';

export type PriceTier = Restaurant['priceTier'];
export type RestaurantSort = 'recommended' | 'nearest' | 'price';

export interface RestaurantFilters {
  query: string;
  cuisine: Cuisine | 'all';
  /** Empty = any price. */
  tiers: PriceTier[];
  city: string | null;
  sort: RestaurantSort;
}

export const emptyRestaurantFilters: RestaurantFilters = {
  query: '',
  cuisine: 'all',
  tiers: [],
  city: null,
  sort: 'recommended',
};

export interface RestaurantResult {
  restaurant: Restaurant;
  distanceKm: number;
}

// Extra words per cuisine so "fish", "poisson" or "grill" find the right places.
const cuisineWords: Record<Cuisine, string> = {
  local: 'local togolese togolais maquis',
  seafood: 'seafood fish poisson fruits de mer',
  grill: 'grill grillades braise bbq',
  international: 'international continental',
};

const matchesQuery = (r: Restaurant, q: string) => {
  if (!q) return true;
  const haystack = normalize(
    [r.name, r.city, r.location.address, cuisineWords[r.cuisine], ...r.specialties.flatMap((s) => [s.en, s.fr])].join(' '),
  );
  return q.split(/\s+/).every((word) => haystack.includes(word));
};

const byRating = (a: RestaurantResult, b: RestaurantResult) =>
  b.restaurant.ratingAvg - a.restaurant.ratingAvg || b.restaurant.reviewCount - a.restaurant.reviewCount;

const sorters: Record<RestaurantSort, (a: RestaurantResult, b: RestaurantResult) => number> = {
  // Sponsored listings first (Featured Listings revenue), then rating.
  recommended: (a, b) => Number(b.restaurant.isSponsored) - Number(a.restaurant.isSponsored) || byRating(a, b),
  nearest: (a, b) => a.distanceKm - b.distanceKm,
  price: (a, b) => a.restaurant.priceTier - b.restaurant.priceTier || byRating(a, b),
};

export function filterRestaurants(f: RestaurantFilters, origin: LatLng): RestaurantResult[] {
  const q = normalize(f.query);
  return data.restaurants
    .filter(
      (r) =>
        (f.cuisine === 'all' || r.cuisine === f.cuisine) &&
        (f.tiers.length === 0 || f.tiers.includes(r.priceTier)) &&
        (!f.city || r.city === f.city) &&
        matchesQuery(r, q),
    )
    .map((restaurant) => ({ restaurant, distanceKm: haversineKm(origin, restaurant.location) }))
    .sort(sorters[f.sort]);
}

/** Cities with restaurants, most first, for the city chips. */
export function restaurantCities() {
  const counts = new Map<string, number>();
  data.restaurants.forEach((r) => counts.set(r.city, (counts.get(r.city) ?? 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([city, count]) => ({ city, count }));
}

export const sponsoredRestaurants = () => data.restaurants.filter((r) => r.isSponsored);

export const hasActiveFilters = (f: RestaurantFilters) =>
  f.query.trim() !== '' || f.cuisine !== 'all' || f.tiers.length > 0 || f.city !== null;
