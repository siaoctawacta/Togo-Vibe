import { LinearGradient } from 'expo-linear-gradient';
import { BedDouble, Flame, Gem, MapPin, Star, Wifi, Waves as Pool } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import { formatXof } from '../../data';
import type { Hotel, Place, Restaurant } from '../../data/types';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { shadows } from '../../theme/shadows';
import { PressableScale } from '../PressableScale';
import { SmartImage } from '../SmartImage';
import { GlassPill, PriceTier, Rating, SaveButton } from '../ui';

const bottomFade = ['rgba(8,43,34,0)', 'rgba(8,43,34,0.25)', 'rgba(8,43,34,0.9)'] as const;

/** Tall photo card for the "Featured places" rail. */
export function FeaturedPlaceCard({ place, onPress }: { place: Place; onPress: () => void }) {
  const { l } = useI18n();
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={place.title}>
      <View style={shadows.card} className="h-[300px] w-[230px] overflow-hidden rounded-[28px] bg-forest-900">
        <SmartImage uri={place.images[0]} tone={place.category} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={bottomFade} locations={[0.35, 0.6, 1]} style={StyleSheet.absoluteFill} />
        <View className="absolute left-3 right-3 top-3 flex-row items-center justify-between">
          <GlassPill>
            <Rating value={place.ratingAvg} />
          </GlassPill>
          <SaveButton kind="place" id={place.id} />
        </View>
        <View className="absolute bottom-4 left-4 right-4">
          <Text numberOfLines={2} className="font-display text-[22px] leading-[26px] text-white">
            {place.title}
          </Text>
          <View className="mt-1.5 flex-row items-center gap-1">
            <MapPin size={12} color={palette.gold.DEFAULT} />
            <Text numberOfLines={1} className="font-sans-medium text-[12px] text-white/85">
              {place.city}
            </Text>
          </View>
          <Text numberOfLines={1} className="mt-1 font-sans text-[12px] text-white/70">
            {l(place.tagline)}
          </Text>
        </View>
      </View>
    </PressableScale>
  );
}

/** Ranked row for "Trending now in Lomé". */
export function TrendingRow({ place, rank, onPress }: { place: Place; rank: number; onPress: () => void }) {
  const { l, t } = useI18n();
  return (
    <PressableScale onPress={onPress} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={place.title}>
      <View style={shadows.card} className="flex-row items-center gap-3.5 rounded-3xl bg-white p-2.5 pr-4">
        <SmartImage uri={place.images[0]} tone={place.category} iconSize={22} className="h-[76px] w-[76px] rounded-2xl" />
        <View className="flex-1">
          <Text numberOfLines={1} className="font-sans-bold text-[15px] text-ink">
            {place.title}
          </Text>
          <Text numberOfLines={1} className="mt-0.5 font-sans text-[12px] text-ink-500">
            {l(place.tagline)}
          </Text>
          <View className="mt-1.5 flex-row items-center gap-3">
            <Rating value={place.ratingAvg} />
            <View className="flex-row items-center gap-1">
              <Flame size={12} color={palette.scarlet.DEFAULT} />
              <Text className="font-sans-medium text-[11px] text-ink-500">
                {place.reviewCount} {t.home.reviews}
              </Text>
            </View>
          </View>
        </View>
        <Text className="font-display-bold text-[28px] text-gold-600">{String(rank).padStart(2, '0')}</Text>
      </View>
    </PressableScale>
  );
}

const cuisineLabel: Record<Restaurant['cuisine'], { en: string; fr: string }> = {
  local: { en: 'Local', fr: 'Local' },
  seafood: { en: 'Seafood', fr: 'Fruits de mer' },
  international: { en: 'International', fr: 'International' },
  grill: { en: 'Grill', fr: 'Grillades' },
};

/** Restaurant card for "Flavors of Togo". */
export function EatCard({ restaurant: r, onPress }: { restaurant: Restaurant; onPress: () => void }) {
  const { l, t } = useI18n();
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={r.name}>
      <View style={shadows.card} className="w-[210px] rounded-[26px] bg-white p-2">
        <View className="h-[130px] overflow-hidden rounded-[20px]">
          <SmartImage uri={r.images[0]} tone="restaurant" style={StyleSheet.absoluteFill} iconSize={30} />
          <View className="absolute left-2 right-2 top-2 flex-row items-center justify-between">
            {r.isSponsored ? (
              <View className="rounded-full bg-gold px-2.5 py-1">
                <Text className="font-sans-bold text-[10px] uppercase tracking-wider text-forest-900">
                  {t.home.sponsored}
                </Text>
              </View>
            ) : (
              <View />
            )}
            <SaveButton kind="restaurant" id={r.id} size={30} />
          </View>
        </View>
        <View className="px-2 pb-2 pt-3">
          <View className="flex-row items-center justify-between">
            <Text className="font-sans-bold text-[11px] uppercase tracking-wider text-amber">
              {l(cuisineLabel[r.cuisine])}
            </Text>
            <PriceTier tier={r.priceTier} />
          </View>
          <Text numberOfLines={1} className="mt-1 font-sans-bold text-[15px] text-ink">
            {r.name}
          </Text>
          <Text numberOfLines={1} className="mt-0.5 font-sans text-[12px] text-ink-500">
            {r.specialties.join(' · ')}
          </Text>
          <View className="mt-2 flex-row items-center justify-between">
            <View className="flex-row items-center gap-1">
              <MapPin size={12} color={palette.ink[400]} />
              <Text className="font-sans-medium text-[12px] text-ink-500">{r.city}</Text>
            </View>
            <Rating value={r.ratingAvg} />
          </View>
        </View>
      </View>
    </PressableScale>
  );
}

/** Wide hotel card for "Rest & retreat". */
export function StayCard({ hotel: h, onPress }: { hotel: Hotel; onPress: () => void }) {
  const { t } = useI18n();
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={h.name}>
      <View style={shadows.card} className="w-[290px] rounded-[28px] bg-white p-2">
        <View className="h-[170px] overflow-hidden rounded-[22px]">
          <SmartImage uri={h.images[0]} tone="hotel" style={StyleSheet.absoluteFill} />
          <View className="absolute left-2.5 right-2.5 top-2.5 flex-row items-center justify-between">
            <GlassPill>
              {Array.from({ length: h.stars }).map((_, i) => (
                <Star key={i} size={11} color={palette.gold.DEFAULT} fill={palette.gold.DEFAULT} />
              ))}
            </GlassPill>
            <SaveButton kind="hotel" id={h.id} />
          </View>
          {h.isSponsored && (
            <View className="absolute bottom-2.5 left-2.5 rounded-full bg-gold px-2.5 py-1">
              <Text className="font-sans-bold text-[10px] uppercase tracking-wider text-forest-900">
                {t.home.sponsored}
              </Text>
            </View>
          )}
        </View>
        <View className="px-2.5 pb-2.5 pt-3">
          <View className="flex-row items-start justify-between gap-2">
            <Text numberOfLines={1} className="flex-1 font-sans-bold text-[16px] text-ink">
              {h.name}
            </Text>
            <Rating value={h.ratingAvg} />
          </View>
          <View className="mt-1 flex-row items-center gap-3">
            <View className="flex-row items-center gap-1">
              <MapPin size={12} color={palette.ink[400]} />
              <Text className="font-sans-medium text-[12px] text-ink-500">{h.city}</Text>
            </View>
            {h.amenities.includes('wifi') && <Wifi size={13} color={palette.ink[400]} />}
            {h.amenities.includes('pool') && <Pool size={13} color={palette.ink[400]} />}
            <BedDouble size={13} color={palette.ink[400]} />
          </View>
          <Text className="mt-2.5 font-sans-bold text-[16px] text-forest">
            {formatXof(h.pricePerNightXof)}
            <Text className="font-sans text-[12px] text-ink-500"> {t.home.perNight}</Text>
          </Text>
        </View>
      </View>
    </PressableScale>
  );
}

/** Square tile for the "Hidden gems" grid. */
export function GemTile({ place, onPress }: { place: Place; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={place.title} style={{ flex: 1 }}>
      <View className="aspect-[4/5] overflow-hidden rounded-3xl bg-forest-900">
        <SmartImage uri={place.images[0]} tone={place.category} style={StyleSheet.absoluteFill} iconSize={34} />
        <LinearGradient colors={bottomFade} locations={[0.3, 0.55, 1]} style={StyleSheet.absoluteFill} />
        <View className="absolute left-3 top-3 h-8 w-8 items-center justify-center rounded-full bg-white/90">
          <Gem size={15} color={palette.forest.DEFAULT} />
        </View>
        <View className="absolute bottom-3 left-3 right-3">
          <Text numberOfLines={3} className="font-display text-[17px] leading-5 text-white">
            {place.title}
          </Text>
          <Text numberOfLines={1} className="mt-1 font-sans-medium text-[11px] text-white/80">
            {place.city}
          </Text>
        </View>
      </View>
    </PressableScale>
  );
}
