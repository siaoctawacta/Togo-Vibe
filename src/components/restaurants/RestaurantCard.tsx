import { LinearGradient } from 'expo-linear-gradient';
import { MapPin, Navigation2 } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import { formatDistance } from '../../data/geo';
import type { RestaurantResult } from '../../data/restaurants';
import type { Restaurant } from '../../data/types';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { shadows } from '../../theme/shadows';
import { PressableScale } from '../PressableScale';
import { cuisineTone, SmartImage } from '../SmartImage';
import { PriceTier, Rating, SaveButton } from '../ui';
import { ContactActions } from './ContactActions';

function SponsoredBadge() {
  const { t } = useI18n();
  return (
    <View className="rounded-full bg-gold px-2 py-0.5">
      <Text className="font-sans-bold text-[9px] uppercase tracking-wider text-forest-900">{t.restaurants.sponsored}</Text>
    </View>
  );
}

/** List card: photo, cuisine, signature dishes, price, distance, and direct WhatsApp / call / directions. */
export function RestaurantCard({ result, onPress }: { result: RestaurantResult; onPress: () => void }) {
  const { restaurant: r, distanceKm } = result;
  const { t, l } = useI18n();
  return (
    <View style={shadows.card} className="rounded-[28px] bg-white p-3">
      <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={r.name} className="flex-row gap-3">
        <View>
          <SmartImage src={r.images[0]} tone={cuisineTone(r.cuisine)} iconSize={26} className="h-[108px] w-[108px] rounded-[20px]" />
          <View className="absolute left-1.5 top-1.5">
            <SaveButton kind="restaurant" id={r.id} size={28} />
          </View>
        </View>
        <View className="flex-1 py-0.5">
          <View className="flex-row items-center gap-2">
            <Text className="font-sans-bold text-[10px] uppercase tracking-wider text-amber-700">
              {t.restaurants.cuisineShort[r.cuisine]}
            </Text>
            {r.isSponsored && <SponsoredBadge />}
          </View>
          <Text numberOfLines={1} className="mt-1 font-display text-[19px] leading-6 text-ink">
            {r.name}
          </Text>
          <Text numberOfLines={1} className="mt-0.5 font-sans text-[12px] text-ink-600">
            {r.specialties.map(l).join(' · ')}
          </Text>
          <View className="mt-1.5 flex-row items-center gap-1">
            <MapPin size={11} color={palette.ink[400]} />
            <Text numberOfLines={1} className="font-sans-medium text-[12px] text-ink-500">
              {r.city}
            </Text>
          </View>
          <View className="mt-2 flex-row items-center gap-2.5">
            <Rating value={r.ratingAvg} count={r.reviewCount} />
            <PriceTier tier={r.priceTier} />
            <View className="flex-row items-center gap-1 rounded-full bg-forest-50 px-2 py-0.5">
              <Navigation2 size={10} color={palette.forest.DEFAULT} fill={palette.forest.DEFAULT} />
              <Text className="font-sans-bold text-[11px] text-forest">{formatDistance(distanceKm)}</Text>
            </View>
          </View>
        </View>
      </PressableScale>
      <View className="mt-3">
        <ContactActions restaurant={r} size="sm" />
      </View>
    </View>
  );
}

/** Wide photo card for the sponsored "Featured" carousel (Featured Listings revenue). */
export function FeaturedRestaurantCard({ restaurant: r, onPress }: { restaurant: Restaurant; onPress: () => void }) {
  const { t, l } = useI18n();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${r.name}, ${t.restaurants.sponsored}`}
      style={shadows.card}
      className="h-[176px] w-[292px] overflow-hidden rounded-[28px]"
    >
      <SmartImage src={r.images[0]} tone={cuisineTone(r.cuisine)} iconSize={40} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(8,43,34,0.88)']} locations={[0.3, 1]} style={StyleSheet.absoluteFill} />
      <View className="absolute left-3 right-3 top-3 flex-row items-center justify-between">
        <SponsoredBadge />
        <SaveButton kind="restaurant" id={r.id} size={30} />
      </View>
      <View className="absolute bottom-3.5 left-4 right-4">
        <Text numberOfLines={1} className="font-display text-[22px] text-white">
          {r.name}
        </Text>
        <Text numberOfLines={1} className="mt-0.5 font-sans text-[12px] text-white/80">
          {r.city} · {r.specialties.map(l).join(' · ')}
        </Text>
        <View className="mt-1.5 flex-row items-center gap-2.5">
          <Rating value={r.ratingAvg} count={r.reviewCount} dark />
          <Text className="font-sans-bold text-[12px] text-gold">{'$'.repeat(r.priceTier)}</Text>
        </View>
      </View>
    </PressableScale>
  );
}
