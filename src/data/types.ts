export type Lang = 'en' | 'fr';
export type Localized = Record<Lang, string>;

export type RegionId = 'maritime' | 'plateaux' | 'centrale' | 'kara' | 'savanes';
export type PlaceCategory = 'nature' | 'culture' | 'beach' | 'adventure';
export type Cuisine = 'local' | 'seafood' | 'international' | 'grill';
export type HotelType = 'luxury' | 'boutique' | 'eco-lodge' | 'guesthouse';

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

export interface Place {
  id: string;
  title: string;
  city: string;
  region: RegionId;
  category: PlaceCategory;
  tagline: Localized;
  description: Localized;
  location: GeoPoint;
  images: string[];
  openingHours: string;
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
  specialties: string[];
  /** 1 = $, 4 = $$$$ */
  priceTier: 1 | 2 | 3 | 4;
  location: GeoPoint;
  images: string[];
  contact: { phone: string; whatsapp: string };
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
  stars: number;
  pricePerNightXof: number;
  amenities: string[];
  location: GeoPoint;
  images: string[];
  bookingUrl: string;
  contactPhone: string;
  ratingAvg: number;
  reviewCount: number;
  isSponsored: boolean;
}

export type EntityKind = 'place' | 'restaurant' | 'hotel';

export interface TogoDataset {
  regions: Region[];
  heroSlides: HeroSlide[];
  places: Place[];
  restaurants: Restaurant[];
  hotels: Hotel[];
}
