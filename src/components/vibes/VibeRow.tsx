import { CalendarDays, MapPinned, Sparkles, Star } from 'lucide-react-native';
import { Text, View } from 'react-native';
import { getSubcategory } from '../../data/categories';
import { formatDistance } from '../../data/geo';
import type { VibeListing } from '../../data/spots';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { shadows } from '../../theme/shadows';
import { PressableScale } from '../PressableScale';
import { SmartImage } from '../SmartImage';
import { SaveButton } from '../ui';
import { subColors } from './icons';
import { SpotThumb } from './SpotThumb';

interface Props {
  listing: VibeListing;
  distanceKm?: number;
  onPress: () => void;
  /** Hide the subcategory label (when the list is already one subcategory). */
  hideSub?: boolean;
}

/** One listing in a category: photo or icon, name, subcategory · town, and what kind of entry it is. */
export function VibeRow({ listing: x, distanceKm, onPress, hideSub }: Props) {
  const { t, lang } = useI18n();
  const v = t.vibes;
  const c = subColors(x.sub);
  const sub = getSubcategory(x.sub);

  // One badge says how far to trust the entry: an event's season, a TogoPulse pick, a sample, or an approximate pin.
  const badge = x.when
    ? { Icon: CalendarDays, text: x.when[lang] }
    : x.source === 'curated'
      ? null
      : x.source === 'editorial' && !x.approx
        ? { Icon: Sparkles, text: v.landmark }
        : x.source === 'sample'
          ? { Icon: Sparkles, text: v.sample }
          : x.approx
            ? { Icon: MapPinned, text: v.approx }
            : null;

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${x.name}, ${sub?.label[lang] ?? ''}, ${x.city}`}
      style={shadows.card}
      className="flex-row items-center gap-3 rounded-3xl bg-white p-2.5 pr-3"
      scaleTo={0.98}
    >
      {x.image ? (
        <SmartImage src={x.image} tone="nature" iconSize={18} className="h-[64px] w-[64px] rounded-2xl" />
      ) : (
        <SpotThumb sub={x.sub} size={64} radius={18} />
      )}
      <View className="flex-1">
        <Text numberOfLines={1} className="font-sans-bold text-[15px] text-ink">
          {x.name}
        </Text>
        <Text numberOfLines={1} className="mt-0.5 font-sans text-[12px] text-ink-500">
          {hideSub ? x.city : `${sub?.label[lang] ?? ''} · ${x.city}`}
          {distanceKm !== undefined ? ` · ${formatDistance(distanceKm)}` : ''}
        </Text>
        <View className="mt-1.5 flex-row items-center gap-1.5">
          {x.rating !== undefined && (
            <View className="flex-row items-center gap-1 rounded-full bg-gold-50 px-2 py-0.5">
              <Star size={11} color={palette.gold[700]} fill={palette.gold.DEFAULT} />
              <Text className="font-sans-bold text-[11px] text-ink-800">{x.rating.toFixed(1)}</Text>
            </View>
          )}
          {x.source === 'curated' && (
            <View className="rounded-full bg-forest-50 px-2 py-0.5">
              <Text className="font-sans-bold text-[11px] text-forest">{v.pick}</Text>
            </View>
          )}
          {badge && (
            <View style={{ backgroundColor: c.tint }} className="flex-shrink flex-row items-center gap-1 rounded-full px-2 py-0.5">
              <badge.Icon size={11} color={c.text} />
              <Text numberOfLines={1} style={{ color: c.text }} className="flex-shrink font-sans-bold text-[11px]">
                {badge.text}
              </Text>
            </View>
          )}
        </View>
      </View>
      <SaveButton kind={x.kind} id={x.id} size={32} />
    </PressableScale>
  );
}
