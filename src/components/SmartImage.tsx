import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import {
  BedDouble,
  Building2,
  Coffee,
  Fish,
  Flame,
  Globe,
  House,
  Landmark,
  Mountain,
  Soup,
  Tent,
  TreePalm,
  Trees,
  UtensilsCrossed,
  Waves,
  WavesLadder,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { resolveImage } from '../data/images';
import { AfroPattern } from './AfroPattern';

export type ImageTone =
  | 'nature'
  | 'culture'
  | 'beach'
  | 'adventure'
  | 'restaurant'
  | 'hotel'
  | 'food-local'
  | 'food-seafood'
  | 'food-grill'
  | 'food-international'
  | 'stay-city'
  | 'stay-home'
  | 'stay-lodge'
  | 'stay-pool'
  | 'stay-beach'
  | 'stay-dining';

const tones: Record<ImageTone, { colors: [string, string, string]; Icon: LucideIcon }> = {
  nature: { colors: ['#0B7D5D', '#006A4E', '#082B22'], Icon: Trees },
  culture: { colors: ['#C2410C', '#9A3412', '#431407'], Icon: Landmark },
  beach: { colors: ['#0EA5E9', '#0F766E', '#134E4A'], Icon: Waves },
  adventure: { colors: ['#A16207', '#3F6212', '#14532D'], Icon: Mountain },
  restaurant: { colors: ['#F59E0B', '#C2410C', '#7C2D12'], Icon: UtensilsCrossed },
  hotel: { colors: ['#3B82F6', '#1E3A8A', '#172554'], Icon: BedDouble },
  // Restaurants without a photo, one look per cuisine (same icons as the cuisine chips).
  'food-local': { colors: ['#F59E0B', '#C2410C', '#7C2D12'], Icon: Soup },
  'food-seafood': { colors: ['#38BDF8', '#0369A1', '#0C4A6E'], Icon: Fish },
  'food-grill': { colors: ['#EF4444', '#991B1B', '#450A0A'], Icon: Flame },
  'food-international': { colors: ['#B45309', '#78350F', '#292524'], Icon: Globe },
  // Hotel gallery slides while a hotel has no photos yet (see components/hotels/gallery.ts).
  'stay-city': { colors: ['#60A5FA', '#1D4ED8', '#172554'], Icon: Building2 },
  'stay-home': { colors: ['#FBBF24', '#B45309', '#451A03'], Icon: House },
  'stay-lodge': { colors: ['#4ADE80', '#15803D', '#052E16'], Icon: Tent },
  'stay-pool': { colors: ['#67E8F9', '#0891B2', '#164E63'], Icon: WavesLadder },
  'stay-beach': { colors: ['#FDE68A', '#0EA5E9', '#0C4A6E'], Icon: TreePalm },
  'stay-dining': { colors: ['#FCA5A5', '#B91C1C', '#450A0A'], Icon: Coffee },
};

/** Fallback artwork tone for a restaurant's cuisine. */
export const cuisineTone = (cuisine: 'local' | 'seafood' | 'grill' | 'international'): ImageTone => `food-${cuisine}`;

interface Props {
  /** "local:<name>" for a bundled photo (works offline) or an https URL. */
  src?: string;
  tone: ImageTone;
  style?: StyleProp<ViewStyle>;
  className?: string;
  /** Size of the fallback glyph. */
  iconSize?: number;
  priority?: 'low' | 'normal' | 'high';
}

/**
 * Bundled or remote photo (expo-image, disk-cached). When the image is missing or
 * fails, it renders a branded gradient + kente motif instead of a grey box,
 * so the layout always looks intentional, including offline.
 */
export function SmartImage({ src, tone, style, className, iconSize = 44, priority = 'normal' }: Props) {
  const [failed, setFailed] = useState(false);
  const { colors, Icon } = tones[tone];
  const source = resolveImage(src);
  const showFallback = !source || failed;

  return (
    <View className={`overflow-hidden ${className ?? ''}`} style={style}>
      {showFallback ? (
        <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill}>
          <AfroPattern />
          <View className="absolute -bottom-3 -right-3 opacity-25">
            <Icon size={iconSize * 2.2} color="#FFFFFF" strokeWidth={1.2} />
          </View>
        </LinearGradient>
      ) : (
        <Image
          source={source}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={350}
          cachePolicy="memory-disk"
          priority={priority}
          onError={() => setFailed(true)}
        />
      )}
    </View>
  );
}
