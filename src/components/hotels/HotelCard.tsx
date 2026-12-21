import { CalendarDays, Database, MapPin, Navigation, Navigation2, Phone, Star } from 'lucide-react-native';
import { Linking, Text, View } from 'react-native';
import { formatXof } from '../../data';
import { telUrl } from '../../data/contact';
import { directionsUrl, formatDistance } from '../../data/geo';
import type { HotelResult } from '../../data/hotels';
import type { Hotel } from '../../data/types';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { shadows } from '../../theme/shadows';
import { PressableScale } from '../PressableScale';
import { useOpenContact } from '../restaurants/ContactActions';
import { SmartImage } from '../SmartImage';
import { Rating, SaveButton } from '../ui';
import { amenityIcons, hotelSlides, typeTone } from './amenities';
import { HotelGallery } from './HotelGallery';

const MAX_AMENITIES = 3;

export function HotelStars({ count, size = 12, color = palette.gold.DEFAULT }: { count: number; size?: number; color?: string }) {
  const { t } = useI18n();
  return (
    <View accessible accessibilityLabel={t.hotels.starsLabel.replace('{n}', String(count))} className="flex-row gap-0.5">
      {Array.from({ length: count }).map((_, i) => (
        <Star key={i} size={size} color={color} fill={color} />
      ))}
    </View>
  );
}

export function SponsoredBadge() {
  const { t } = useI18n();
  return (
    <View className="rounded-full bg-gold px-2 py-0.5">
      <Text className="font-sans-bold text-[9px] uppercase tracking-wider text-forest-900">{t.hotels.sponsored}</Text>
    </View>
  );
}

/** Price line text: the nightly rate, or "price on request" when the hotel hasn't shared it. */
export function useHotelPrice() {
  const { t } = useI18n();
  return (h: Hotel) => (h.pricePerNightXof === null ? t.hotels.priceOnRequest : formatXof(h.pricePerNightXof));
}

/** Calls the hotel. Sample numbers and numbers from open data ask first. */
export function useCallHotel() {
  const { t } = useI18n();
  const openContact = useOpenContact();
  return (h: Hotel) =>
    h.source === 'overture'
      ? openContact(telUrl(h.contactPhone), false, { title: t.vibes.unverifiedTitle, body: t.vibes.unverifiedBody })
      : openContact(telUrl(h.contactPhone), h.contactVerified);
}

export function OpenDataBadge() {
  const { t } = useI18n();
  return (
    <View className="flex-row items-center gap-1 rounded-full bg-sand-100 px-2 py-0.5">
      <Database size={10} color={palette.ink[500]} />
      <Text className="font-sans-bold text-[10px] text-ink-500">{t.hotels.openData}</Text>
    </View>
  );
}

interface Props {
  result: HotelResult;
  onPress: () => void;
  onBook: (hotel: Hotel) => void;
}

/**
 * List card: swipeable gallery, type and stars, top amenities, nightly price,
 * and actions (check availability, call, directions).
 */
export function HotelCard(props: Props) {
  return props.result.hotel.source === 'overture' ? <DirectoryHotelCard {...props} /> : <FullHotelCard {...props} />;
}

function FullHotelCard({ result, onPress, onBook }: Props) {
  const { hotel: h, distanceKm } = result;
  const { t } = useI18n();
  const call = useCallHotel();
  const price = useHotelPrice();
  const extra = h.amenities.length - MAX_AMENITIES;

  return (
    <View style={shadows.card} className="overflow-hidden rounded-[28px] bg-white">
      <View>
        <HotelGallery slides={hotelSlides(h)} height={190} label={h.name} onPress={onPress} />
        <View pointerEvents="box-none" className="absolute left-3 right-3 top-3 flex-row items-start justify-between">
          <View pointerEvents="none" className="flex-row items-center gap-1.5">
            {h.isSponsored && <SponsoredBadge />}
            <View className="rounded-full bg-white/90 px-2.5 py-1">
              <Text className="font-sans-bold text-[10px] uppercase tracking-wider text-lagoon">{t.hotels.typeShort[h.type]}</Text>
            </View>
          </View>
          <SaveButton kind="hotel" id={h.id} size={34} />
        </View>
      </View>

      <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={h.name} className="px-4 pt-3.5">
        <View className="flex-row items-center justify-between gap-2">
          <HotelStars count={h.stars} />
          {h.reviewCount > 0 && <Rating value={h.ratingAvg} count={h.reviewCount} />}
        </View>
        <Text numberOfLines={1} className="mt-1.5 font-display text-[21px] leading-7 text-ink">
          {h.name}
        </Text>
        <View className="mt-1 flex-row items-center gap-2">
          <View className="flex-shrink flex-row items-center gap-1">
            <MapPin size={12} color={palette.ink[400]} />
            <Text numberOfLines={1} className="flex-shrink font-sans-medium text-[12px] text-ink-500">
              {h.city}
            </Text>
          </View>
          <View className="flex-row items-center gap-1 rounded-full bg-forest-50 px-2 py-0.5">
            <Navigation2 size={10} color={palette.forest.DEFAULT} fill={palette.forest.DEFAULT} />
            <Text className="font-sans-bold text-[11px] text-forest">{formatDistance(distanceKm)}</Text>
          </View>
        </View>

        <View className="mt-3 flex-row flex-wrap gap-1.5">
          {h.amenities.slice(0, MAX_AMENITIES).map((a) => {
            const Icon = amenityIcons[a];
            return (
              <View key={a} className="flex-row items-center gap-1 rounded-full bg-lagoon-50 px-2.5 py-1">
                <Icon size={12} color={palette.lagoon.DEFAULT} />
                <Text className="font-sans-semibold text-[11px] text-ink-800">{t.hotels.amenities[a]}</Text>
              </View>
            );
          })}
          {extra > 0 && (
            <View className="rounded-full bg-sand-100 px-2.5 py-1">
              <Text className="font-sans-semibold text-[11px] text-ink-600">+{extra}</Text>
            </View>
          )}
        </View>

        <View className="mt-3 flex-row items-baseline gap-1">
          {h.pricePerNightXof !== null && <Text className="font-sans text-[12px] text-ink-500">{t.hotels.from}</Text>}
          <Text className="font-sans-bold text-[17px] text-ink">{price(h)}</Text>
          {h.pricePerNightXof !== null && <Text className="font-sans text-[12px] text-ink-500">{t.hotels.perNight}</Text>}
        </View>
      </PressableScale>

      <View className="flex-row gap-2 px-4 pb-4 pt-3">
        <PressableScale
          onPress={() => onBook(h)}
          accessibilityRole="button"
          accessibilityLabel={`${t.hotels.checkAvailability}: ${h.name}`}
          className="h-11 flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-forest"
        >
          <CalendarDays size={15} color={palette.gold.DEFAULT} />
          <Text numberOfLines={1} className="font-sans-bold text-[13px] text-white">
            {t.hotels.checkAvailability}
          </Text>
        </PressableScale>
        {h.contactPhone !== '' && (
          <PressableScale
            onPress={() => call(h)}
            accessibilityRole="link"
            accessibilityLabel={`${t.hotels.call} ${h.name} ${h.contactPhone}`}
            className="h-11 w-11 items-center justify-center rounded-full border border-forest-200 bg-white"
          >
            <Phone size={16} color={palette.forest.DEFAULT} />
          </PressableScale>
        )}
        <PressableScale
          onPress={() => Linking.openURL(directionsUrl(h.location))}
          accessibilityRole="link"
          accessibilityLabel={`${t.hotels.directions}: ${h.name}`}
          className="h-11 w-11 items-center justify-center rounded-full border border-forest-200 bg-white"
        >
          <Navigation size={16} color={palette.forest.DEFAULT} />
        </PressableScale>
      </View>
    </View>
  );
}

/**
 * Compact row for hotels from open map data: no photos, prices or amenities are
 * known, so it shows what is (type, town, distance, contact) without a gallery.
 */
function DirectoryHotelCard({ result, onPress, onBook }: Props) {
  const { hotel: h, distanceKm } = result;
  const { t } = useI18n();
  const call = useCallHotel();

  return (
    <View style={shadows.card} className="overflow-hidden rounded-3xl bg-white">
      <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={`${h.name}, ${t.hotels.typeShort[h.type]}, ${h.city}`} className="flex-row gap-3 p-3">
        <SmartImage tone={typeTone[h.type]} iconSize={22} className="h-[76px] w-[76px] rounded-2xl" />
        <View className="flex-1 justify-center">
          <Text numberOfLines={1} className="font-sans-bold text-[15px] text-ink">
            {h.name}
          </Text>
          <Text numberOfLines={1} className="mt-0.5 font-sans-medium text-[12px] text-ink-500">
            {t.hotels.typeShort[h.type]} · {h.city}
          </Text>
          <View className="mt-1.5 flex-row flex-wrap items-center gap-1.5">
            <View className="flex-row items-center gap-1 rounded-full bg-forest-50 px-2 py-0.5">
              <Navigation2 size={10} color={palette.forest.DEFAULT} fill={palette.forest.DEFAULT} />
              <Text className="font-sans-bold text-[11px] text-forest">{formatDistance(distanceKm)}</Text>
            </View>
            <Text className="font-sans-semibold text-[11px] text-ink-500">{t.hotels.priceOnRequest}</Text>
          </View>
          <View className="mt-1.5 flex-row">
            <OpenDataBadge />
          </View>
        </View>
        <SaveButton kind="hotel" id={h.id} size={32} />
      </PressableScale>
      <View className="flex-row items-center gap-2 border-t border-sand-100 px-3 py-2.5">
        <PressableScale
          onPress={() => onBook(h)}
          accessibilityRole="button"
          accessibilityLabel={`${t.hotels.checkAvailability}: ${h.name}`}
          className="h-9 flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-forest px-3.5"
        >
          <CalendarDays size={13} color={palette.gold.DEFAULT} />
          <Text className="font-sans-bold text-[12px] text-white">{t.hotels.checkAvailability}</Text>
        </PressableScale>
        {h.contactPhone !== '' && (
          <PressableScale
            onPress={() => call(h)}
            accessibilityRole="link"
            accessibilityLabel={`${t.hotels.call} ${h.name} ${h.contactPhone}`}
            className="h-9 w-9 items-center justify-center rounded-full border border-forest-200 bg-white"
          >
            <Phone size={14} color={palette.forest.DEFAULT} />
          </PressableScale>
        )}
        <PressableScale
          onPress={() => Linking.openURL(directionsUrl(h.location))}
          accessibilityRole="link"
          accessibilityLabel={`${t.hotels.directions}: ${h.name}`}
          className="h-9 w-9 items-center justify-center rounded-full border border-forest-200 bg-white"
        >
          <Navigation size={14} color={palette.forest.DEFAULT} />
        </PressableScale>
      </View>
    </View>
  );
}
