import { LinearGradient } from 'expo-linear-gradient';
import { Clock, MapPin, Navigation2, Ticket } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import { entryFeeLabel } from '../../data';
import { regionName, type PlaceResult } from '../../data/explore';
import { formatDistance } from '../../data/geo';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { shadows } from '../../theme/shadows';
import { categoryIcons } from '../home/CategoryChips';
import { PressableScale } from '../PressableScale';
import { hoursLabel, toneColor } from '../place/hoursLabel';
import { SmartImage } from '../SmartImage';
import { GlassPill, Rating, SaveButton } from '../ui';

/** Full-width place card for the Explore list, with a distance badge on the photo. */
export function PlaceListCard({ result, onPress }: { result: PlaceResult; onPress: () => void }) {
  const { place, distanceKm } = result;
  const { t, l } = useI18n();
  const CategoryIcon = categoryIcons[place.category];
  const region = regionName(place.region);
  const hours = hoursLabel(place.hours, t);

  return (
    <PressableScale onPress={onPress} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={place.title}>
      <View style={shadows.card} className="rounded-[28px] bg-white p-2">
        <View className="h-[190px] overflow-hidden rounded-[22px]">
          <SmartImage src={place.images[0]} tone={place.category} style={StyleSheet.absoluteFill} iconSize={60} />
          <LinearGradient
            colors={['rgba(8,43,34,0.35)', 'rgba(8,43,34,0)']}
            locations={[0, 0.45]}
            style={StyleSheet.absoluteFill}
          />
          <View className="absolute left-2.5 right-2.5 top-2.5 flex-row items-center justify-between">
            <View className="flex-row items-center gap-1.5 rounded-full bg-forest-900/85 px-3 py-1.5">
              <Navigation2 size={12} color={palette.gold.DEFAULT} fill={palette.gold.DEFAULT} />
              <Text className="font-sans-bold text-[12px] text-white">{formatDistance(distanceKm)}</Text>
            </View>
            <SaveButton kind="place" id={place.id} />
          </View>
          <View className="absolute bottom-2.5 left-2.5">
            <GlassPill>
              <CategoryIcon size={12} color={palette.forest.DEFAULT} />
              <Text className="font-sans-bold text-[11px] text-forest">{t.categories[place.category]}</Text>
            </GlassPill>
          </View>
        </View>

        <View className="px-2.5 pb-2.5 pt-3">
          <View className="flex-row items-start justify-between gap-3">
            <Text numberOfLines={1} className="flex-1 font-display text-[20px] leading-6 text-ink">
              {place.title}
            </Text>
            <Rating value={place.ratingAvg} count={place.reviewCount} />
          </View>
          <View className="mt-1 flex-row items-center gap-1">
            <MapPin size={12} color={palette.ink[400]} />
            <Text numberOfLines={1} className="font-sans-medium text-[12px] text-ink-500">
              {place.city}
              {region ? ` · ${l(region)}` : ''}
            </Text>
          </View>
          <Text numberOfLines={2} className="mt-2 font-sans text-[13px] leading-[18px] text-ink-600">
            {l(place.tagline)}
          </Text>
          <View className="mt-3 flex-row items-center gap-4 border-t border-sand-100 pt-3">
            <View className="flex-row items-center gap-1.5">
              <Ticket size={14} color={palette.forest.DEFAULT} />
              <Text className="font-sans-semibold text-[12px] text-ink-800">
                {entryFeeLabel(place.entryFeeXof, { free: t.home.free, varies: t.explore.feeVaries })}
              </Text>
            </View>
            <View className="flex-1 flex-row items-center gap-1.5">
              <Clock size={14} color={toneColor[hours.tone]} />
              <Text numberOfLines={1} style={{ color: toneColor[hours.tone] }} className="flex-1 font-sans-semibold text-[12px]">
                {hours.text}
              </Text>
            </View>
          </View>
        </View>
      </View>
    </PressableScale>
  );
}
