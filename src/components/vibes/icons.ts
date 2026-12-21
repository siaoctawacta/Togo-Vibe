import {
  Amphora,
  BookOpen,
  Castle,
  ChefHat,
  Compass,
  Croissant,
  Disc3,
  Drum,
  Flame,
  Flower,
  Flower2,
  Footprints,
  Frame,
  HandHeart,
  Landmark,
  Laptop,
  Martini,
  MicVocal,
  Mountain,
  Paintbrush,
  PartyPopper,
  Sailboat,
  Scissors,
  ShoppingBag,
  ShoppingBasket,
  Binoculars,
  Building2,
  Carrot,
  Clapperboard,
  Dumbbell,
  Gamepad2,
  ShoppingCart,
  Store,
  Tag,
  Trophy,
  Volleyball,
  Soup,
  Sparkles,
  Spool,
  Sunset,
  Tent,
  TreePalm,
  Trees,
  Utensils,
  Waves,
  type LucideIcon,
} from 'lucide-react-native';
import { getSubcategory, type CategoryId, type SubcategoryId } from '../../data/categories';
import { palette } from '../../theme/palette';

export const categoryIcons: Record<CategoryId, LucideIcon> = {
  food: Utensils,
  nature: TreePalm,
  culture: Landmark,
  experiences: Compass,
  events: PartyPopper,
  shopping: ShoppingBag,
  markets: Store,
  leisure: Volleyball,
  chill: Sunset,
};

export const subIcons: Record<SubcategoryId, LucideIcon> = {
  'street-food': Flame,
  'cafes-bakeries': Croissant,
  'bars-lounges': Martini,
  'local-tastings': Soup,
  beaches: Waves,
  'waterfalls-hikes': Mountain,
  'lakes-eco': Binoculars,
  'parks-viewpoints': Trees,
  'markets-crafts': ShoppingBasket,
  'sacred-historic': Castle,
  'galleries-museums': Frame,
  ceremonies: Drum,
  workshops: Paintbrush,
  'guided-tours': Footprints,
  'cooking-classes': ChefHat,
  'boat-trips': Sailboat,
  'live-music': MicVocal,
  'pop-ups': Tent,
  festivals: Sparkles,
  'club-nights': Disc3,
  textiles: Spool,
  'fashion-tailors': Scissors,
  'wood-pottery': Amphora,
  'cosmetics-spices': Flower2,
  'local-markets': Carrot,
  malls: Building2,
  supermarkets: ShoppingCart,
  stores: Tag,
  gyms: Dumbbell,
  gaming: Gamepad2,
  'cinemas-fun': Clapperboard,
  'pools-sports': Trophy,
  'work-cafes': Laptop,
  spas: HandHeart,
  yoga: Flower,
  reading: BookOpen,
};

export interface VibeColors {
  /** Solid fill (white icons sit on it). */
  solid: string;
  /** Soft background. */
  tint: string;
  /** Text on the tint. */
  text: string;
}

export const vibeColors = (c: CategoryId): VibeColors => ({
  solid: palette.vibe[c],
  tint: palette.vibe[`${c}-50`],
  text: palette.vibe[`${c}-700`],
});

/** Colours of the category a subcategory belongs to. */
export const subColors = (sub: SubcategoryId) => vibeColors(getSubcategory(sub)?.category ?? 'food');
