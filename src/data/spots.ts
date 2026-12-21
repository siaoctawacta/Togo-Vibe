import { CATEGORIES, CURATED, getSubcategory, type CategoryId, type SubcategoryId } from './categories';
import { haversineKm, type LatLng } from './geo';
import { getHotel, getPlace, getRestaurant, normalize } from './index';
import raw from './spots.json';
import type { EntityKind, Lang, Localized, RegionId, Spot } from './types';

/** Open-data spots (Overture Maps), editorial events and landmarks, and flagged samples. */
export const SPOTS = raw.spots as Spot[];
export const SPOTS_META = raw._meta;

const spotMap = new Map(SPOTS.map((s) => [s.id, s]));
export const getSpot = (id: string) => spotMap.get(id);

/** One row in a category list: a spot, or one of the curated listings. */
export interface VibeListing {
  key: string;
  kind: EntityKind;
  id: string;
  name: string;
  city: string;
  region: RegionId;
  location: LatLng;
  sub: SubcategoryId;
  /** Curated listings have photos and ratings; spots have neither. */
  image?: string;
  rating?: number;
  source: 'curated' | Spot['source'];
  approx?: boolean;
  when?: Localized;
}

const fromSpot = (s: Spot): VibeListing => ({
  key: `spot:${s.id}`,
  kind: 'spot',
  id: s.id,
  name: s.name,
  city: s.city,
  region: s.region,
  location: { lat: s.lat, lng: s.lng },
  sub: s.sub as SubcategoryId,
  source: s.source,
  approx: s.approx,
  when: s.when,
});

function fromCurated(kind: Exclude<EntityKind, 'spot'>, id: string, sub: SubcategoryId): VibeListing | null {
  const e = kind === 'place' ? getPlace(id) : kind === 'restaurant' ? getRestaurant(id) : getHotel(id);
  if (!e) return null;
  return {
    key: `${kind}:${id}`,
    kind,
    id,
    name: 'title' in e ? e.title : e.name,
    city: e.city,
    region: e.region,
    location: e.location,
    sub,
    image: e.images[0],
    rating: e.ratingAvg,
    source: 'curated',
  };
}

// Curated first (photos, reviews), then editorial, open data, and samples last.
const rank = { curated: 0, editorial: 1, overture: 2, sample: 3 } as const;

/** Every listing, grouped by subcategory and ordered for display. */
const bySub = new Map<SubcategoryId, VibeListing[]>(
  CATEGORIES.flatMap((c) => c.subs).map((s) => {
    const curated = (CURATED[s.id] ?? []).map((c) => fromCurated(c.kind, c.id, s.id)).filter((x): x is VibeListing => !!x);
    const spots = SPOTS.filter((x) => x.sub === s.id).map(fromSpot);
    return [s.id, [...curated, ...spots].sort((a, b) => rank[a.source] - rank[b.source])];
  }),
);

export const listingsInSub = (sub: SubcategoryId) => bySub.get(sub) ?? [];

export const listingsInCategory = (category: CategoryId) =>
  CATEGORIES.find((c) => c.id === category)!.subs.flatMap((s) => listingsInSub(s.id));

/** Number of listings per category, for the home tiles. */
export const categoryCount = (category: CategoryId) => listingsInCategory(category).length;

/** Every spot as a listing (for the Smart Map). */
export const ALL_SPOT_LISTINGS = SPOTS.map(fromSpot);

/** Listings in a category or one of its subcategories that match the search. */
export function filterListings(category: CategoryId, sub: SubcategoryId | 'all', query: string, lang: Lang) {
  const pool = sub === 'all' ? listingsInCategory(category) : listingsInSub(sub);
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return pool;
  return pool.filter((x) => {
    const hay = normalize(`${x.name} ${x.city} ${getSubcategory(x.sub)?.label[lang] ?? ''}`);
    return words.every((w) => hay.includes(w));
  });
}

/** Other spots in the same subcategory, nearest first. */
export function nearbyInSub(spot: Spot, limit = 6) {
  return listingsInSub(spot.sub as SubcategoryId)
    .filter((x) => x.key !== `spot:${spot.id}`)
    .map((x) => ({ listing: x, distanceKm: haversineKm({ lat: spot.lat, lng: spot.lng }, x.location) }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);
}

const curatedSub = new Map<string, SubcategoryId>(
  Object.entries(CURATED).flatMap(([s, list]) => (list ?? []).map((c) => [`${c.kind}:${c.id}`, s as SubcategoryId] as const)),
);

/** Which subcategory a curated listing is filed under, if any. */
export const subOfCurated = (kind: EntityKind, id: string) => curatedSub.get(`${kind}:${id}`);
