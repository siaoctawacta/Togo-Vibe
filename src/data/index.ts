import { getSubcategory, type SubcategoryId } from './categories';
import { haversineKm } from './geo';
import directory from './hotelsDirectory.json';
import spotsRaw from './spots.json';
import raw from './togo.json';
import type { EntityKind, Hotel, Lang, Place, PlaceCategory, Restaurant, Spot, TogoDataset } from './types';

// The JSON is the mock backend. Swap this module for API calls
// (GET /api/v1/places, /restaurants, /hotels) without touching screens.
// Hotels: the hand-written ones first, then every other hotel from open map data
// (src/data/hotelsDirectory.json, built by scripts/spots/build_hotels.py).
const curated = raw as unknown as TogoDataset;
export const data: TogoDataset = { ...curated, hotels: [...curated.hotels, ...(directory.hotels as Hotel[])] };

/** Hotels that come from open map data (no photos, prices or amenities confirmed). */
export const HOTEL_DIRECTORY_META = directory._meta;
export const isDirectoryHotel = (h: Hotel) => h.source === 'overture';

export const getPlace = (id: string) => data.places.find((p) => p.id === id);
export const getRestaurant = (id: string) => data.restaurants.find((r) => r.id === id);
export const getHotel = (id: string) => data.hotels.find((h) => h.id === id);

/** Closest other places to a place (straight-line km), nearest first. */
export function nearbyPlaces(place: Place, limit = 4) {
  return data.places
    .filter((p) => p.id !== place.id)
    .map((p) => ({ place: p, distanceKm: haversineKm(place.location, p.location) }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);
}

const byRating = <T extends { ratingAvg: number; reviewCount: number }>(a: T, b: T) =>
  b.ratingAvg - a.ratingAvg || b.reviewCount - a.reviewCount;

export const featuredPlaces = (category: PlaceCategory | 'all' = 'all') =>
  data.places.filter((p) => p.isFeatured && (category === 'all' || p.category === category));

export const placesByCategory = (category: PlaceCategory | 'all') =>
  data.places.filter((p) => category === 'all' || p.category === category).sort(byRating);

export const trendingInLome = () =>
  data.places.filter((p) => p.isTrending && p.city === 'Lomé').sort((a, b) => b.reviewCount - a.reviewCount);

export const hiddenGems = () => data.places.filter((p) => p.isHiddenGem).sort(byRating);

/** Sponsored listings first (Featured Listings revenue), then by rating. */
const sponsoredFirst = <T extends { isSponsored: boolean; ratingAvg: number; reviewCount: number }>(a: T, b: T) =>
  Number(b.isSponsored) - Number(a.isSponsored) || byRating(a, b);

export const topRestaurants = () => [...data.restaurants].sort(sponsoredFirst);
/** Home's "Rest & Retreat" row: the curated hotels (with photos and prices), not the whole directory. */
export const topHotels = () => data.hotels.filter((h) => !isDirectoryHotel(h)).sort(sponsoredFirst);

// ---------------------------------------------------------------------------
// Universal search: accent- and case-insensitive, so "aneho" finds "Aného"
// and "fete" finds "Fétiche".
// ---------------------------------------------------------------------------

export const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export interface SearchHit {
  kind: EntityKind;
  id: string;
  title: string;
  subtitle: string;
  image?: string;
  /** Places only: drives the thumbnail fallback colour. */
  category?: PlaceCategory;
  /** Spots only: drives the icon and colour of the thumbnail. */
  sub?: SubcategoryId;
  score: number;
}

const scoreFields = (query: string, primary: string, secondary: string[]) => {
  const q = normalize(query);
  const p = normalize(primary);
  if (p.startsWith(q)) return 3;
  if (p.split(/\s+/).some((w) => w.startsWith(q))) return 2.5;
  if (p.includes(q)) return 2;
  if (secondary.some((f) => normalize(f).includes(q))) return 1;
  return 0;
};

export function searchAll(query: string, limit = 8, lang: Lang = 'en'): SearchHit[] {
  if (normalize(query).length < 2) return [];

  const placeHits = data.places.map((p: Place) => ({
    kind: 'place' as const,
    id: p.id,
    title: p.title,
    subtitle: `${p.city} · ${p.category}`,
    image: p.images[0],
    category: p.category,
    score: scoreFields(query, p.title, [p.city, p.region, p.category, p.tagline.en, p.tagline.fr, ...p.moods]),
  }));
  const eatHits = data.restaurants.map((r: Restaurant) => ({
    kind: 'restaurant' as const,
    id: r.id,
    title: r.name,
    subtitle: `${r.city} · ${r.specialties[0][lang]}`,
    image: r.images[0],
    score: scoreFields(query, r.name, [r.city, r.region, r.cuisine, ...r.specialties.flatMap((s) => [s.en, s.fr])]),
  }));
  const stayHits = data.hotels.map((h: Hotel) => ({
    kind: 'hotel' as const,
    id: h.id,
    title: h.name,
    subtitle: `${h.city} · ${'★'.repeat(h.stars)}`,
    image: h.images[0],
    score: scoreFields(query, h.name, [h.city, h.region, h.type, ...h.amenities]),
  }));

  // Spots rank just below curated listings with the same score: those have photos and reviews.
  const spotHits = (spotsRaw.spots as Spot[]).map((s) => {
    const sub = getSubcategory(s.sub);
    return {
      kind: 'spot' as const,
      id: s.id,
      title: s.name,
      subtitle: `${s.city} · ${sub?.label[lang] ?? ''}`,
      sub: sub?.id,
      score: scoreFields(query, s.name, [s.city, s.region, sub?.label.en ?? '', sub?.label.fr ?? '']) * 0.99,
    };
  });

  return [...placeHits, ...eatHits, ...stayHits, ...spotHits]
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** 145000 -> "145 000 FCFA" (manual grouping: Intl support varies across Hermes builds). */
export const formatXof = (amount: number) =>
  `${String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`;

/** Entry fee label: null means the price varies (guide, negotiation), 0 means free. */
export const entryFeeLabel = (fee: number | null, labels: { free: string; varies: string }) =>
  fee === null ? labels.varies : fee === 0 ? labels.free : formatXof(fee);
