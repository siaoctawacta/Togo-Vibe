import {
  AirVent,
  Coffee,
  CookingPot,
  Flower2,
  Footprints,
  Plane,
  SquareParking,
  TreePalm,
  UtensilsCrossed,
  WavesLadder,
  Wifi,
  type LucideIcon,
} from 'lucide-react-native';
import type { Amenity, Hotel, HotelType } from '../../data/types';
import type { ImageTone } from '../SmartImage';

export const amenityIcons: Record<Amenity, LucideIcon> = {
  wifi: Wifi,
  pool: WavesLadder,
  ac: AirVent,
  parking: SquareParking,
  'airport-shuttle': Plane,
  breakfast: Coffee,
  restaurant: UtensilsCrossed,
  beach: TreePalm,
  spa: Flower2,
  kitchen: CookingPot,
  'guided-hikes': Footprints,
};

export const typeTone: Record<HotelType, ImageTone> = {
  luxury: 'stay-city',
  boutique: 'stay-home',
  hotel: 'stay-city',
  'eco-lodge': 'stay-lodge',
  guesthouse: 'stay-home',
  residence: 'stay-city',
};

export interface GallerySlide {
  src?: string;
  tone: ImageTone;
}

/**
 * Gallery slides for a hotel. Until the hotel sends photos, each slide is
 * branded artwork for what it offers (building, room, pool, beach, dining),
 * so the swipeable gallery still tells the story.
 */
export function hotelSlides(h: Hotel): GallerySlide[] {
  const cover = typeTone[h.type];
  if (h.images.length > 0) return h.images.map((src) => ({ src, tone: cover }));
  // Open-data hotels: nothing is known about rooms or services, so one cover only.
  if (h.source === 'overture') return [{ tone: cover }];
  const tones: ImageTone[] = [cover, 'hotel'];
  if (h.amenities.includes('pool')) tones.push('stay-pool');
  if (h.amenities.includes('beach')) tones.push('stay-beach');
  if (h.amenities.includes('breakfast') || h.amenities.includes('restaurant')) tones.push('stay-dining');
  return tones.slice(0, 4).map((tone) => ({ tone }));
}
