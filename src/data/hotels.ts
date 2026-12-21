import { data, normalize } from './index';
import { haversineKm, type LatLng } from './geo';
import { togoToday } from './hours';
import type { Amenity, Hotel, HotelType, RegionId } from './types';

export type HotelSort = 'recommended' | 'price' | 'rating' | 'nearest';
export type PriceBand = 'budget' | 'mid' | 'upscale';

export interface HotelFilters {
  query: string;
  type: HotelType | 'all';
  /** 0 = any; otherwise this many stars or more. */
  minStars: number;
  /** Empty = any price. */
  prices: PriceBand[];
  /** A hotel must have every amenity listed. */
  amenities: Amenity[];
  city: string | null;
  region: RegionId | null;
  sort: HotelSort;
}

export const emptyHotelFilters: HotelFilters = {
  query: '',
  type: 'all',
  minStars: 0,
  prices: [],
  amenities: [],
  city: null,
  region: null,
  sort: 'recommended',
};

/** Nightly price bands in CFA francs: [from, to). */
export const PRICE_BANDS: Record<PriceBand, [number, number]> = {
  budget: [0, 30000],
  mid: [30000, 80000],
  upscale: [80000, Infinity],
};

export const priceBand = (xof: number): PriceBand =>
  (Object.keys(PRICE_BANDS) as PriceBand[]).find((b) => xof >= PRICE_BANDS[b][0] && xof < PRICE_BANDS[b][1]) ?? 'upscale';

/** Amenities offered as filters, in display order (spec 3.4: Wi-Fi, pool, AC, parking, shuttle). */
export const FILTER_AMENITIES: Amenity[] = ['wifi', 'pool', 'ac', 'parking', 'airport-shuttle', 'breakfast', 'beach'];

export const HOTEL_TYPES: HotelType[] = ['hotel', 'luxury', 'boutique', 'eco-lodge', 'guesthouse', 'residence'];

/** Regions in the order the list shows them, south to north. */
export const REGION_ORDER: RegionId[] = ['maritime', 'plateaux', 'centrale', 'kara', 'savanes'];

export interface HotelResult {
  hotel: Hotel;
  distanceKm: number;
}

// Extra search words per type and amenity, in English and French.
const typeWords: Record<HotelType, string> = {
  luxury: 'luxury luxe palace',
  boutique: 'boutique villa charme',
  hotel: 'hotel hôtel',
  'eco-lodge': 'eco lodge ecolodge nature foret forest',
  guesthouse: 'guesthouse auberge maison hotes',
  residence: 'residence apartment appartement meuble furnished',
};
const amenityWords: Partial<Record<Amenity, string>> = {
  pool: 'pool piscine',
  beach: 'beach plage',
  spa: 'spa',
  'airport-shuttle': 'airport aeroport shuttle navette',
};

const matchesQuery = (h: Hotel, q: string) => {
  if (!q) return true;
  const haystack = normalize(
    [h.name, h.city, h.region, h.location.address, typeWords[h.type], ...h.amenities.map((a) => amenityWords[a] ?? '')].join(' '),
  );
  return q.split(/\s+/).every((word) => haystack.includes(word));
};

const byRating = (a: HotelResult, b: HotelResult) =>
  b.hotel.ratingAvg - a.hotel.ratingAvg || b.hotel.reviewCount - a.hotel.reviewCount;

// Hotels from open data have no price: they go after every priced hotel.
const priceOrInf = (h: Hotel) => h.pricePerNightXof ?? Infinity;
const openDataLast = (a: HotelResult, b: HotelResult) => Number(a.hotel.source === 'overture') - Number(b.hotel.source === 'overture');

const sorters: Record<HotelSort, (a: HotelResult, b: HotelResult) => number> = {
  // Sponsored listings first (Featured Listings revenue), then our curated hotels, then rating.
  recommended: (a, b) => Number(b.hotel.isSponsored) - Number(a.hotel.isSponsored) || openDataLast(a, b) || byRating(a, b),
  price: (a, b) => priceOrInf(a.hotel) - priceOrInf(b.hotel) || openDataLast(a, b),
  rating: byRating,
  nearest: (a, b) => a.distanceKm - b.distanceKm,
};

export function filterHotels(f: HotelFilters, origin: LatLng): HotelResult[] {
  const q = normalize(f.query);
  return data.hotels
    .filter(
      (h) =>
        (f.type === 'all' || h.type === f.type) &&
        h.stars >= f.minStars &&
        (f.prices.length === 0 || (h.pricePerNightXof !== null && f.prices.includes(priceBand(h.pricePerNightXof)))) &&
        f.amenities.every((a) => h.amenities.includes(a)) &&
        (!f.city || h.city === f.city) &&
        (!f.region || h.region === f.region) &&
        matchesQuery(h, q),
    )
    .map((hotel) => ({ hotel, distanceKm: haversineKm(origin, hotel.location) }))
    .sort(sorters[f.sort]);
}

export interface RegionGroup {
  region: RegionId;
  results: HotelResult[];
}

/** Results split by region (south to north); order inside each region is kept. */
export function groupByRegion(results: HotelResult[]): RegionGroup[] {
  return REGION_ORDER.map((region) => ({ region, results: results.filter((r) => r.hotel.region === region) })).filter(
    (g) => g.results.length > 0,
  );
}

/** Number of hotels per region, for the region chips. */
export function hotelsPerRegion(): Record<RegionId, number> {
  const counts = { maritime: 0, plateaux: 0, centrale: 0, kara: 0, savanes: 0 } as Record<RegionId, number>;
  data.hotels.forEach((h) => (counts[h.region] += 1));
  return counts;
}

/** Cities with hotels, most first. */
export function hotelCities() {
  const counts = new Map<string, number>();
  data.hotels.forEach((h) => counts.set(h.city, (counts.get(h.city) ?? 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([city, count]) => ({ city, count }));
}

/** Filters that live in the filter sheet (not the search bar or type chips). */
export const sheetFilterCount = (f: HotelFilters) =>
  (f.minStars > 0 ? 1 : 0) + f.prices.length + f.amenities.length + (f.city ? 1 : 0);

export const hasActiveFilters = (f: HotelFilters) =>
  f.query.trim() !== '' || f.type !== 'all' || f.region !== null || sheetFilterCount(f) > 0;

// ---------------------------------------------------------------------------
// Booking (commission revenue): the app never takes payment itself. It sends
// the traveller to the hotel's partner booking page with the dates filled in.

export interface StayRequest {
  /** YYYY-MM-DD, Togo time. */
  checkIn: string;
  nights: number;
  adults: number;
  rooms: number;
}

const DAY_MS = 86_400_000;

/** YYYY-MM-DD plus n days (dates are UTC, which is also Togo time). */
export const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

export const defaultStay = (): StayRequest => ({ checkIn: addDays(togoToday(), 1), nights: 2, adults: 2, rooms: 1 });

/** Estimated room cost before taxes: lowest nightly rate x nights x rooms. */
export const estimateStay = (h: Hotel, s: StayRequest) =>
  h.pricePerNightXof === null ? null : h.pricePerNightXof * s.nights * s.rooms;

/**
 * Affiliate id appended to Booking.com links, so stays booked through the app
 * earn the booking commission. Set EXPO_PUBLIC_BOOKING_AID in .env.
 */
const BOOKING_AID = process.env.EXPO_PUBLIC_BOOKING_AID ?? '';

/**
 * The page "Continue to booking" opens. A hotel's own partner link
 * (`bookingUrl`) wins; otherwise a Booking.com search for the hotel, with
 * the dates and guests filled in.
 */
const query = (params: Record<string, string>) =>
  Object.entries(params)
    .filter(([, v]) => v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

export function bookingLink(h: Hotel, s: StayRequest): { url: string; partner: string } {
  const checkOut = addDays(s.checkIn, s.nights);
  if (h.bookingUrl) {
    const stay = query({ checkin: s.checkIn, checkout: checkOut, adults: String(s.adults), rooms: String(s.rooms) });
    const host = h.bookingUrl.replace(/^https?:\/\//, '').split(/[/?#]/)[0].replace(/^www\./, '');
    return { url: `${h.bookingUrl}${h.bookingUrl.includes('?') ? '&' : '?'}${stay}`, partner: host };
  }
  const search = query({
    ss: `${h.name}, ${h.city}, Togo`,
    checkin: s.checkIn,
    checkout: checkOut,
    group_adults: String(s.adults),
    no_rooms: String(s.rooms),
    group_children: '0',
    aid: BOOKING_AID,
  });
  return { url: `https://www.booking.com/searchresults.html?${search}`, partner: 'Booking.com' };
}
