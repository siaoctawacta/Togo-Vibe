import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import {
  BedDouble,
  CalendarDays,
  ChevronLeft,
  Database,
  Globe,
  Info,
  Link2,
  MapPin,
  Phone,
  Share2,
  type LucideIcon,
} from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Linking, Pressable, Share, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  FadeInDown,
  interpolate,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { amenityIcons, hotelSlides } from '../components/hotels/amenities';
import { BookingSheet } from '../components/hotels/BookingSheet';
import { HotelStars, OpenDataBadge, SponsoredBadge, useCallHotel, useHotelPrice } from '../components/hotels/HotelCard';
import { LocationCard } from '../components/place/LocationCard';
import { PhotoCarousel } from '../components/place/PhotoCarousel';
import { PhotoViewer } from '../components/place/PhotoViewer';
import { ReviewsSection, Stars } from '../components/place/ReviewsSection';
import { PressableScale } from '../components/PressableScale';
import { SaveButton } from '../components/ui';
import { getHotel } from '../data';
import { regionName } from '../data/explore';
import { formatDistance, haversineKm, mapLinkUrl } from '../data/geo';
import type { Hotel } from '../data/types';
import { useI18n } from '../i18n/I18nProvider';
import { useLocation } from '../state/LocationProvider';
import { useSecondPrice } from '../state/useMoney';
import { gutterFor } from '../theme/layout';
import { palette } from '../theme/palette';
import { shadows } from '../theme/shadows';

const HERO_H = 420;

/**
 * Hotel sheet (spec 3.4): swipeable photo gallery, amenities grid, direct
 * contact, location with directions, reviews, and "Check availability",
 * which pre-fills the partner's booking page (commission revenue).
 */
export function HotelDetailScreen({ id }: { id: string }) {
  const hotel = getHotel(id);
  return hotel ? <HotelDetail hotel={hotel} /> : <NotFound />;
}

function HotelDetail({ hotel: h }: { hotel: Hotel }) {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { t, l } = useI18n();
  const second = useSecondPrice();
  const { origin, isUserLocation } = useLocation();
  const callHotel = useCallHotel();
  const price = useHotelPrice();
  const [viewerAt, setViewerAt] = useState<number | null>(null);
  const [compact, setCompact] = useState(false);
  const [booking, setBooking] = useState(false);

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  const threshold = HERO_H - insets.top - 72;
  useAnimatedReaction(
    () => scrollY.value > threshold,
    (now, prev) => {
      if (now !== prev) scheduleOnRN(setCompact, now);
    },
  );
  const barBg = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [threshold - 50, threshold], [0, 1], 'clamp'),
  }));

  const d = t.hotels.detail;
  const region = regionName(h.region);
  const distanceKm = haversineKm(origin, h.location);
  const slides = hotelSlides(h);
  const priced = h.pricePerNightXof !== null;
  const eur = h.pricePerNightXof === null ? null : second(h.pricePerNightXof);
  const openData = h.source === 'overture';
  const call = () => callHotel(h);
  const share = () =>
    Share.share({
      title: h.name,
      message: `${h.name} · ${h.city}\n${mapLinkUrl(h.location)}`,
    }).catch(() => undefined);

  return (
    <View className="flex-1 bg-sand">
      <StatusBar style={compact ? 'dark' : 'light'} />

      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
      >
        <View>
          <PhotoCarousel
            images={h.images}
            tone={slides[0].tone}
            fallbackTones={slides.map((s) => s.tone)}
            height={HERO_H}
            scrollY={scrollY}
            onOpen={setViewerAt}
          />
          {h.images.length === 0 && (
            <View pointerEvents="none" className="absolute bottom-[76px] right-5 rounded-full bg-black/40 px-2.5 py-1">
              <Text className="font-sans-semibold text-[10px] text-white">{d.artwork}</Text>
            </View>
          )}
        </View>

        <View style={{ paddingHorizontal: gutterFor(width) }} className="-mt-8 rounded-t-[32px] bg-sand pt-6">
          {/* Title */}
          <Animated.View entering={FadeInDown.duration(420)}>
            <View className="flex-row items-center gap-2">
              <View className="flex-row items-center gap-1.5 rounded-full bg-lagoon-50 px-2.5 py-1">
                <BedDouble size={13} color={palette.lagoon.DEFAULT} />
                <Text className="font-sans-bold text-[11px] text-lagoon">{t.hotels.typeShort[h.type]}</Text>
              </View>
              {h.isSponsored && <SponsoredBadge />}
              {openData && <OpenDataBadge />}
            </View>
            <Text accessibilityRole="header" className="mt-3 font-display text-[32px] leading-[38px] text-ink">
              {h.name}
            </Text>
            <View className="mt-1.5 flex-row items-center gap-1.5">
              <MapPin size={14} color={palette.ink[400]} />
              <Text className="font-sans-medium text-[13px] text-ink-500">
                {h.city}
                {region ? ` · ${l(region)}` : ''}
              </Text>
            </View>
            {h.reviewCount > 0 && (
              <View className="mt-3 flex-row items-center gap-2">
                <Stars value={h.ratingAvg} size={14} />
                <Text className="font-sans-bold text-[13px] text-ink">{h.ratingAvg.toFixed(1)}</Text>
                <Text className="font-sans text-[13px] text-ink-500">
                  ({t.place.reviewsCount.replace('{n}', h.reviewCount.toLocaleString())})
                </Text>
              </View>
            )}
          </Animated.View>

          {/* Quick facts */}
          <Animated.View
            entering={FadeInDown.delay(80).duration(420)}
            style={shadows.card}
            className="mt-5 flex-row rounded-3xl bg-white py-3.5"
          >
            <Fact label={d.stars}>
              {h.stars > 0 ? (
                <HotelStars count={h.stars} size={13} />
              ) : (
                <Text className="font-sans-semibold text-[12px] text-ink-500">{d.notRated}</Text>
              )}
            </Fact>
            <Fact label={priced ? `${d.from} ${t.hotels.perNight}` : d.price} divider>
              <Text numberOfLines={1} className="font-sans-bold text-[13px] text-ink">
                {price(h)}
              </Text>
              {eur && <Text className="font-sans text-[11px] text-ink-500">≈ {eur}</Text>}
            </Fact>
            <Fact label={isUserLocation ? t.place.fromYouShort : t.place.fromLomeShort} divider>
              <Text className="font-sans-bold text-[13px] text-ink">{formatDistance(distanceKm)}</Text>
            </Fact>
          </Animated.View>

          <Section title={d.about}>
            <Text className="font-sans text-[15px] leading-6 text-ink-800">{l(h.description)}</Text>
            {openData && (
              <View className="mt-3 flex-row items-start gap-2 rounded-2xl bg-sand-100 px-3 py-2.5">
                <Database size={14} color={palette.ink[500]} style={{ marginTop: 1 }} />
                <Text className="flex-1 font-sans text-[12px] leading-[17px] text-ink-600">
                  {d.openData}
                  {h.approx ? `\n${d.approx}` : ''}
                </Text>
              </View>
            )}
          </Section>

          {h.amenities.length > 0 && (
            <Section title={d.amenities}>
              <View style={shadows.card} className="flex-row flex-wrap rounded-3xl bg-white p-2">
                {h.amenities.map((a) => {
                  const Icon = amenityIcons[a];
                  return (
                    <View key={a} className="w-1/2 flex-row items-center gap-3 p-2.5">
                      <View className="h-10 w-10 items-center justify-center rounded-2xl bg-lagoon-50">
                        <Icon size={18} color={palette.lagoon.DEFAULT} />
                      </View>
                      <Text className="flex-1 font-sans-semibold text-[13px] text-ink-800">{t.hotels.amenities[a]}</Text>
                    </View>
                  );
                })}
              </View>
            </Section>
          )}

          <Section title={d.contact}>
            <View style={shadows.card} className="gap-3 rounded-3xl bg-white p-4">
              {h.contactPhone !== '' && (
                <View className="flex-row items-center gap-3">
                  <View className="h-10 w-10 items-center justify-center rounded-full bg-forest-50">
                    <Phone size={17} color={palette.forest.DEFAULT} />
                  </View>
                  <View className="flex-1">
                    <Text className="font-sans text-[12px] text-ink-500">{d.phone}</Text>
                    <Text selectable className="font-sans-bold text-[15px] text-ink">
                      {h.contactPhone}
                    </Text>
                  </View>
                  <PressableScale
                    onPress={call}
                    accessibilityRole="link"
                    accessibilityLabel={`${t.hotels.call} ${h.name} ${h.contactPhone}`}
                    className="h-10 flex-row items-center gap-1.5 rounded-full bg-forest px-4"
                  >
                    <Phone size={14} color="#FFFFFF" />
                    <Text className="font-sans-bold text-[13px] text-white">{t.hotels.call}</Text>
                  </PressableScale>
                </View>
              )}
              {h.website && <LinkRow Icon={Globe} label={d.website} url={h.website} />}
              {h.social && <LinkRow Icon={Link2} label={d.social} url={h.social} />}
              {h.contactPhone === '' && !h.website && !h.social && (
                <Text className="font-sans text-[13px] text-ink-500">{t.hotels.noContact}</Text>
              )}
              {!h.contactVerified && h.contactPhone !== '' && (
                <View className="flex-row items-start gap-2 rounded-2xl bg-sand-100 px-3 py-2.5">
                  <Info size={14} color={palette.ink[500]} style={{ marginTop: 1 }} />
                  <Text className="flex-1 font-sans text-[12px] leading-[17px] text-ink-600">
                    {h.sample ? d.sample : openData ? d.openDataPhone : d.unverifiedPhone}
                  </Text>
                </View>
              )}
            </View>
          </Section>

          <Section title={d.location}>
            <LocationCard
              place={h}
              Icon={BedDouble}
              pinColor={palette.lagoon.DEFAULT}
              iconColor="#FFFFFF"
              origin={origin}
              isUserLocation={isUserLocation}
              distanceKm={distanceKm}
              onOpenMap={() =>
                navigation.navigate('SmartMap', {
                  focus: { kind: 'hotel', id: h.id },
                })
              }
            />
          </Section>

          <Section title={d.reviews}>
            <ReviewsSection
              target={{
                kind: 'hotel',
                id: h.id,
                title: h.name,
                ratingAvg: h.ratingAvg,
                reviewCount: h.reviewCount,
              }}
            />
          </Section>

          <Text className="mt-8 text-center font-sans text-[11px] leading-4 text-ink-400">{t.hotels.partnerNote}</Text>
        </View>
      </Animated.ScrollView>

      {/* Top bar: transparent over the photo, solid once scrolled */}
      <View style={{ paddingTop: insets.top + 6 }} className="absolute left-0 right-0 top-0 px-4 pb-2.5">
        <Animated.View style={[barBg, shadows.card]} className="absolute inset-0 bg-sand" />
        <View className="flex-row items-center gap-2">
          <RoundButton label={t.hotels.back} onPress={() => navigation.goBack()}>
            <ChevronLeft size={22} color={palette.ink.DEFAULT} />
          </RoundButton>
          <Text
            numberOfLines={1}
            style={{ opacity: compact ? 1 : 0 }}
            className="flex-1 text-center font-display text-[18px] text-ink"
          >
            {h.name}
          </Text>
          <RoundButton label={t.place.share} onPress={share}>
            <Share2 size={18} color={palette.ink.DEFAULT} />
          </RoundButton>
          <SaveButton kind="hotel" id={h.id} size={40} />
        </View>
      </View>

      {/* Sticky booking bar */}
      <View
        style={[{ bottom: insets.bottom + 12, left: gutterFor(width, 16), right: gutterFor(width, 16) }, shadows.float]}
        className="absolute flex-row items-center gap-2 rounded-full bg-white py-2 pl-5 pr-2"
      >
        <View className="flex-1">
          <Text numberOfLines={1} className="font-sans-bold text-[16px] text-ink">
            {price(h)}
          </Text>
          <Text numberOfLines={1} className="font-sans text-[11px] text-ink-500">
            {priced ? d.nightly : t.hotels.typeShort[h.type]}
          </Text>
        </View>
        <PressableScale
          onPress={() => setBooking(true)}
          accessibilityRole="button"
          className="h-12 flex-row items-center justify-center gap-2 rounded-full bg-forest px-5"
        >
          <CalendarDays size={16} color={palette.gold.DEFAULT} />
          <Text className="font-sans-bold text-[14px] text-white">{d.bookCta}</Text>
        </PressableScale>
      </View>

      <PhotoViewer images={h.images} openAt={viewerAt} title={h.name} onClose={() => setViewerAt(null)} />
      <BookingSheet hotel={h} visible={booking} onClose={() => setBooking(false)} />
    </View>
  );
}

/** A website or social page, opened in the browser. */
function LinkRow({ Icon, label, url }: { Icon: LucideIcon; label: string; url: string }) {
  const host = url
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/$/, '');
  return (
    <Pressable
      onPress={() => Linking.openURL(url)}
      accessibilityRole="link"
      accessibilityLabel={`${label}: ${host}`}
      className="flex-row items-center gap-3"
    >
      <View className="h-10 w-10 items-center justify-center rounded-full bg-forest-50">
        <Icon size={17} color={palette.forest.DEFAULT} />
      </View>
      <View className="flex-1">
        <Text className="font-sans text-[12px] text-ink-500">{label}</Text>
        <Text numberOfLines={1} className="font-sans-bold text-[14px] text-forest">
          {host}
        </Text>
      </View>
    </Pressable>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="mt-9">
      <Text accessibilityRole="header" className="font-display text-[22px] leading-7 text-ink">
        {title}
      </Text>
      <View className="mt-3">{children}</View>
    </View>
  );
}

function Fact({ label, divider, children }: { label: string; divider?: boolean; children: ReactNode }) {
  return (
    <View className={`flex-1 items-center gap-1 px-2 ${divider ? 'border-l border-sand-100' : ''}`}>
      <Text numberOfLines={1} className="font-sans text-[11px] text-ink-500">
        {label}
      </Text>
      {children}
    </View>
  );
}

function RoundButton({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      className="h-10 w-10 items-center justify-center rounded-full bg-white/90"
    >
      {children}
    </Pressable>
  );
}

function NotFound() {
  const navigation = useNavigation();
  const { t } = useI18n();
  return (
    <View className="flex-1 items-center justify-center gap-4 bg-sand px-8">
      <Text className="text-center font-sans text-[15px] text-ink-600">{t.place.notFound}</Text>
      <PressableScale onPress={() => navigation.goBack()} className="rounded-full bg-forest px-6 py-3">
        <Text className="font-sans-bold text-[14px] text-white">{t.hotels.back}</Text>
      </PressableScale>
    </View>
  );
}
