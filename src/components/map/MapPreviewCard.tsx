import { CalendarDays, ChevronRight, MessageCircle, Navigation, X } from 'lucide-react-native';
import { Linking, Pressable, Text, View } from 'react-native';
import { entryFeeLabel, formatXof } from '../../data';
import { whatsappUrl } from '../../data/contact';
import { directionsUrl, formatDistance } from '../../data/geo';
import type { MapItem } from '../../data/smartMap';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { shadows } from '../../theme/shadows';
import { hotelSlides } from '../hotels/amenities';
import { HotelStars } from '../hotels/HotelCard';
import { hoursShortLabel, toneColor } from '../place/hoursLabel';
import { PressableScale } from '../PressableScale';
import { useOpenContact } from '../restaurants/ContactActions';
import { cuisineTone, SmartImage, type ImageTone } from '../SmartImage';
import { PriceTier, Rating, SaveButton } from '../ui';
import { layerColor } from './MapPin';

interface Props {
  item: MapItem;
  distanceKm: number;
  isUserLocation: boolean;
  onClose: () => void;
  onDetails: () => void;
  onBook: () => void;
}

const imageOf = (i: MapItem): { src?: string; tone: ImageTone } =>
  i.kind === 'place'
    ? { src: i.entity.images[0], tone: i.entity.category }
    : i.kind === 'restaurant'
      ? { src: i.entity.images[0], tone: cuisineTone(i.entity.cuisine) }
      : hotelSlides(i.entity)[0];

/** Bottom card for the selected pin: photo, key facts and the next step for that kind of listing. */
export function MapPreviewCard({ item, distanceKm, isUserLocation, onClose, onDetails, onBook }: Props) {
  const { t } = useI18n();
  const m = t.smartMap;
  const openContact = useOpenContact();
  const img = imageOf(item);
  const rating = item.entity.ratingAvg;
  const reviews = item.entity.reviewCount;

  return (
    <View style={shadows.float} className="rounded-[28px] bg-white p-3">
      <View className="flex-row gap-3">
        <View>
          <Pressable onPress={onDetails} accessibilityRole="imagebutton" accessibilityLabel={`${m.details}: ${item.name}`}>
            <SmartImage src={img.src} tone={img.tone} iconSize={26} className="h-[104px] w-[96px] rounded-[20px]" />
          </Pressable>
          <View className="absolute left-1.5 top-1.5">
            <SaveButton kind={item.kind} id={item.id} size={28} />
          </View>
        </View>
        <View className="flex-1 py-0.5">
          <View className="flex-row items-center gap-1.5 pr-9">
            <View style={{ backgroundColor: layerColor[item.kind] }} className="h-2 w-2 rounded-full" />
            <Text numberOfLines={1} className="flex-shrink font-sans-bold text-[10px] uppercase tracking-wider text-ink-500">
              {item.kind === 'place'
                ? t.categories[item.entity.category]
                : item.kind === 'restaurant'
                  ? t.restaurants.cuisineShort[item.entity.cuisine]
                  : t.hotels.typeShort[item.entity.type]}
            </Text>
          </View>
          <Text numberOfLines={2} className="mt-1 pr-2 font-display text-[19px] leading-6 text-ink">
            {item.name}
          </Text>
          <Text numberOfLines={1} className="mt-0.5 font-sans text-[12px] text-ink-500">
            {item.city} · {formatDistance(distanceKm)} {isUserLocation ? m.fromYou : m.fromLome}
          </Text>
          <View className="mt-1.5 flex-row flex-wrap items-center gap-x-2.5 gap-y-1">
            <Rating value={rating} count={reviews} />
            <Facts item={item} />
          </View>
        </View>
      </View>
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={m.close}
        hitSlop={10}
        className="absolute right-3 top-3 h-8 w-8 items-center justify-center rounded-full bg-sand-100"
      >
        <X size={15} color={palette.ink.DEFAULT} />
      </Pressable>

      <View className="mt-3 flex-row gap-2">
        <PressableScale
          onPress={() => Linking.openURL(directionsUrl(item.location))}
          accessibilityRole="link"
          accessibilityLabel={`${m.directions}: ${item.name}`}
          className="h-11 w-11 items-center justify-center rounded-full border border-forest-200 bg-white"
        >
          <Navigation size={16} color={palette.forest.DEFAULT} />
        </PressableScale>
        {item.kind === 'restaurant' && (
          <PressableScale
            onPress={() =>
              openContact(
                whatsappUrl(item.entity.contact.whatsapp, t.restaurants.whatsappMessage.replace('{name}', item.name)),
                item.entity.contact.verified,
              )
            }
            accessibilityRole="link"
            accessibilityLabel={`${m.whatsapp} ${item.name}`}
            className="h-11 flex-row items-center gap-1.5 rounded-full bg-whatsapp-50 px-4"
          >
            <MessageCircle size={15} color={palette.whatsapp[700]} />
            <Text className="font-sans-bold text-[13px] text-whatsapp-700">{m.whatsapp}</Text>
          </PressableScale>
        )}
        {item.kind === 'hotel' && (
          <PressableScale
            onPress={onBook}
            accessibilityRole="button"
            accessibilityLabel={`${m.book}: ${item.name}`}
            className="h-11 flex-row items-center gap-1.5 rounded-full bg-lagoon-50 px-4"
          >
            <CalendarDays size={15} color={palette.lagoon.DEFAULT} />
            <Text className="font-sans-bold text-[13px] text-lagoon">{m.book}</Text>
          </PressableScale>
        )}
        <PressableScale
          onPress={onDetails}
          accessibilityRole="button"
          className="h-11 flex-1 flex-row items-center justify-center gap-1 rounded-full bg-forest"
        >
          <Text className="font-sans-bold text-[14px] text-white">{m.details}</Text>
          <ChevronRight size={16} color={palette.gold.DEFAULT} />
        </PressableScale>
      </View>
    </View>
  );
}

/** The one or two facts that matter most for each kind. */
function Facts({ item }: { item: MapItem }) {
  const { t } = useI18n();
  if (item.kind === 'place') {
    const hours = hoursShortLabel(item.entity.hours, t);
    const fee = entryFeeLabel(item.entity.entryFeeXof, { free: t.smartMap.free, varies: t.place.varies });
    return (
      <>
        <Text numberOfLines={1} style={{ color: toneColor[hours.tone] }} className="font-sans-bold text-[12px]">
          {hours.text}
        </Text>
        <Text numberOfLines={1} className="font-sans-semibold text-[12px] text-ink-600">
          {fee}
        </Text>
      </>
    );
  }
  if (item.kind === 'restaurant') return <PriceTier tier={item.entity.priceTier} />;
  return (
    <>
      <HotelStars count={item.entity.stars} size={11} />
      <Text numberOfLines={1} className="font-sans-semibold text-[12px] text-ink-600">
        {formatXof(item.entity.pricePerNightXof)} {t.smartMap.perNight}
      </Text>
    </>
  );
}
