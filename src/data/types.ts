export type Lang = 'en' | 'fr';
export type Localized = Record<Lang, string>;

export type RegionId = 'maritime' | 'plateaux' | 'centrale' | 'kara' | 'savanes';
export type PlaceCategory = 'nature' | 'culture' | 'beach' | 'adventure';
export type Cuisine = 'local' | 'seafood' | 'international' | 'grill';
export type HotelType = 'luxury' | 'boutique' | 'hotel' | 'eco-lodge' | 'guesthouse' | 'residence';

/** Amenity ids used by hotel filters and icons (see src/data/hotels.ts). */
export type Amenity =
  | 'wifi'
  | 'pool'
  | 'ac'
  | 'parking'
  | 'airport-shuttle'
  | 'breakfast'
  | 'restaurant'
  | 'beach'
  | 'spa'
  | 'kitchen'
  | 'guided-hikes';

export interface GeoPoint {
  lat: number;
  lng: number;
  address: string;
}

export interface Region {
  id: RegionId;
  name: Localized;
  capital: string;
}

export interface HeroSlide {
  id: string;
  placeId: string;
  kicker: Localized;
  headline: Localized;
}

/**
 * Opening hours in Togo time (UTC+0 all year, no daylight saving).
 * `closedDays` uses 0 = Sunday … 6 = Saturday.
 */
export type OpeningHours =
  | { type: 'daily'; open: string; close: string; closedDays?: number[] }
  | { type: 'always' }
  | { type: 'daylight' };

export interface VisitTips {
  bestTime: Localized;
  wear: Localized;
  goodToKnow: Localized;
}

export interface Place {
  id: string;
  title: string;
  city: string;
  region: RegionId;
  category: PlaceCategory;
  tagline: Localized;
  description: Localized;
  /** Longer history & culture text, also read aloud by the audio guide. */
  story: Localized;
  tips: VisitTips;
  location: GeoPoint;
  images: string[];
  hours: OpeningHours;
  /** null = free with a guide / price varies; 0 = free */
  entryFeeXof: number | null;
  ratingAvg: number;
  reviewCount: number;
  isFeatured: boolean;
  isTrending: boolean;
  isHiddenGem: boolean;
  /** Mood tags the Vibe Check / Afiwa assistant matches against. */
  moods: string[];
}

export interface Restaurant {
  id: string;
  sample?: boolean;
  name: string;
  city: string;
  region: RegionId;
  cuisine: Cuisine;
  /** Signature dishes, shown on cards and searched. */
  specialties: Localized[];
  /** 1 = $, 4 = $$$$ */
  priceTier: 1 | 2 | 3 | 4;
  location: GeoPoint;
  images: string[];
  /**
   * `verified` must be true once the number is confirmed with the business.
   * Until then the app asks before calling, since sample numbers may belong to someone else.
   */
  contact: { phone: string; whatsapp: string; verified?: boolean };
  ratingAvg: number;
  reviewCount: number;
  isSponsored: boolean;
}

export interface Hotel {
  id: string;
  sample?: boolean;
  name: string;
  city: string;
  region: RegionId;
  type: HotelType;
  /** 0 = not rated (open-data listings carry no star rating). */
  stars: number;
  /** Lowest nightly rate for one room, in CFA francs. null = price on request (not known). */
  pricePerNightXof: number | null;
  amenities: Amenity[];
  location: GeoPoint;
  images: string[];
  description: Localized;
  /**
   * Partner booking page (affiliate / channel-manager link). Empty means the
   * app falls back to a Booking.com search for the hotel.
   */
  bookingUrl: string;
  contactPhone: string;
  /** Set once the number has been confirmed with the hotel. */
  contactVerified?: boolean;
  /** 0 with reviewCount 0 = no reviews yet. */
  ratingAvg: number;
  reviewCount: number;
  isSponsored: boolean;
  /** Set for listings from open map data (Overture Maps): no photos, prices or amenities confirmed. */
  source?: 'overture';
  website?: string;
  social?: string;
  /** The pin is a neighbourhood placeholder, not the exact address. */
  approx?: boolean;
}

/** `spot`: a listing from the open-data spots set (src/data/spots.json). */
export type EntityKind = 'place' | 'restaurant' | 'hotel' | 'spot';

/**
 * A spot from open data (Overture Maps), an editorial entry (a festival, a
 * ceremony, a landmark that is not a business) or a flagged sample.
 */
export interface Spot {
  id: string;
  name: string;
  /** Subcategory id from src/data/categories.ts. */
  sub: string;
  city: string;
  region: RegionId;
  lat: number;
  lng: number;
  address?: string;
  phone?: string;
  website?: string;
  /** Usually a Facebook page. */
  social?: string;
  source: 'overture' | 'editorial' | 'sample';
  /** The pin is only neighbourhood- or town-level. */
  approx?: boolean;
  sample?: boolean;
  /** Events: the usual season. */
  when?: Localized;
  about?: Localized;
}

/** Mirrors the spec's `reviews` collection. Only approved reviews are public. */
export interface Review {
  id: string;
  targetType: EntityKind;
  targetId: string;
  author: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  /** Language the review was written in. */
  lang: Lang;
  /** ISO date (YYYY-MM-DD). */
  date: string;
  status: 'approved' | 'pending';
}

export interface TogoDataset {
  regions: Region[];
  heroSlides: HeroSlide[];
  places: Place[];
  restaurants: Restaurant[];
  hotels: Hotel[];
  reviews: Review[];
}
