import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { CalendarDays, ChevronLeft, Heart, Info, MapPin, Navigation, Share2, Shirt } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, Share, Text, View, useWindowDimensions } from 'react-native';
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
import { categoryIcons } from '../components/home/CategoryChips';
import { AudioGuide } from '../components/place/AudioGuide';
import { HoursCard } from '../components/place/HoursCard';
import { hoursShortLabel, toneColor } from '../components/place/hoursLabel';
import { LocationCard } from '../components/place/LocationCard';
import { PhotoCarousel } from '../components/place/PhotoCarousel';
import { PhotoViewer } from '../components/place/PhotoViewer';
import { ReviewsSection, Stars } from '../components/place/ReviewsSection';
import { PressableScale } from '../components/PressableScale';
import { SmartImage } from '../components/SmartImage';
import { SaveButton } from '../components/ui';
import { entryFeeLabel, getPlace, nearbyPlaces } from '../data';
import { regionName } from '../data/explore';
import { directionsUrl, formatDistance, haversineKm, mapLinkUrl } from '../data/geo';
import type { Place } from '../data/types';
import { useI18n } from '../i18n/I18nProvider';
import { useFavorites } from '../state/FavoritesProvider';
import { useLocation } from '../state/LocationProvider';
import { gutterFor } from '../theme/layout';
import { palette } from '../theme/palette';
import { shadows } from '../theme/shadows';

const HERO_H = 440;
/** Stories longer than this start collapsed behind "Read more". */
const STORY_PREVIEW_LINES = 5;

/**
 * Place details: full-width photo carousel (full-screen viewer), history &
 * culture, audio guide, visit tips, live opening hours and admission
 * (FCFA / EUR / USD), mini map with Google Maps / Waze directions, reviews,
 * nearby places, and Save / Directions always within reach.
 */
export function PlaceDetailScreen({ id }: { id: string }) {
  const place = getPlace(id);
  return place ? <PlaceDetail place={place} /> : <NotFound />;
}

function PlaceDetail({ place }: { place: Place }) {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { t, l } = useI18n();
  const { origin, isUserLocation } = useLocation();
  const { isSaved, toggle } = useFavorites();
  const [viewerAt, setViewerAt] = useState<number | null>(null);
  const [storyOpen, setStoryOpen] = useState(false);
  const [compact, setCompact] = useState(false);

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  // Switch the status bar and top bar once the photo has scrolled away.
  const threshold = HERO_H - insets.top - 72;
  useAnimatedReaction(
    () => scrollY.value > threshold,
    (now, prev) => {
      if (now !== prev) scheduleOnRN(setCompact, now);
    },
  );
  const barBg = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.value, [threshold - 50, threshold], [0, 1], 'clamp') }));

  const CategoryIcon = categoryIcons[place.category];
  const region = regionName(place.region);
  const distanceKm = haversineKm(origin, place.location);
  const hours = hoursShortLabel(place.hours, t);
  const saved = isSaved('place', place.id);
  const nearby = nearbyPlaces(place, 4);

  const share = () =>
    Share.share({ title: place.title, message: `${place.title} · ${l(place.tagline)}\n${mapLinkUrl(place.location)}` }).catch(
      () => undefined,
    );
  const openMap = () => navigation.navigate('SmartMap', { focus: { kind: 'place', id: place.id } });

  return (
    <View className="flex-1 bg-sand">
      <StatusBar style={compact ? 'dark' : 'light'} />

      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
      >
        <PhotoCarousel images={place.images} tone={place.category} height={HERO_H} scrollY={scrollY} onOpen={setViewerAt} />

        <View style={{ paddingHorizontal: gutterFor(width) }} className="-mt-8 rounded-t-[32px] bg-sand pt-6">
          {/* Title */}
          <Animated.View entering={FadeInDown.duration(420)}>
            <View className="flex-row items-center gap-2">
              <View className="flex-row items-center gap-1.5 rounded-full bg-forest-50 px-2.5 py-1">
                <CategoryIcon size={13} color={palette.forest.DEFAULT} />
                <Text className="font-sans-bold text-[11px] text-forest">{t.categories[place.category]}</Text>
              </View>
              {place.isHiddenGem && (
                <View className="rounded-full bg-gold-50 px-2.5 py-1">
                  <Text className="font-sans-bold text-[11px] text-gold-700">{t.home.hiddenGems}</Text>
                </View>
              )}
            </View>
            <Text accessibilityRole="header" className="mt-3 font-display text-[32px] leading-[38px] text-ink">
              {place.title}
            </Text>
            <View className="mt-1.5 flex-row items-center gap-1.5">
              <MapPin size={14} color={palette.ink[400]} />
              <Text className="font-sans-medium text-[13px] text-ink-500">
                {place.city}
                {region ? ` · ${l(region)}` : ''}
              </Text>
            </View>
            <View className="mt-3 flex-row items-center gap-2">
              <Stars value={place.ratingAvg} size={14} />
              <Text className="font-sans-bold text-[13px] text-ink">{place.ratingAvg.toFixed(1)}</Text>
              <Text className="font-sans text-[13px] text-ink-500">
                ({t.place.reviewsCount.replace('{n}', place.reviewCount.toLocaleString())})
              </Text>
            </View>
          </Animated.View>

          {/* Quick facts */}
          <Animated.View
            entering={FadeInDown.delay(80).duration(420)}
            style={shadows.card}
            className="mt-5 flex-row rounded-3xl bg-white py-3.5"
          >
            <Fact label={t.place.hours} value={hours.text} color={toneColor[hours.tone]} />
            <Fact
              label={t.place.admission}
              value={entryFeeLabel(place.entryFeeXof, { free: t.place.free, varies: t.place.varies })}
              divider
            />
            <Fact
              label={isUserLocation ? t.place.fromYouShort : t.place.fromLomeShort}
              value={formatDistance(distanceKm)}
              divider
            />
          </Animated.View>

          <Text className="mt-5 font-sans-medium text-[16px] leading-6 text-ink-800">{l(place.description)}</Text>

          <View className="mt-5">
            <AudioGuide text={`${place.title}. ${l(place.story)}`} />
          </View>

          <Section title={t.place.story}>
            <Text
              numberOfLines={storyOpen ? undefined : STORY_PREVIEW_LINES}
              className="font-sans text-[15px] leading-6 text-ink-600"
            >
              {l(place.story)}
            </Text>
            <Pressable onPress={() => setStoryOpen((o) => !o)} hitSlop={8} className="mt-2 self-start">
              <Text className="font-sans-bold text-[14px] text-forest">
                {storyOpen ? t.place.readLess : t.place.readMore}
              </Text>
            </Pressable>
          </Section>

          <Section title={t.place.tips}>
            <View style={shadows.card} className="gap-4 rounded-3xl bg-white p-4">
              <Tip Icon={CalendarDays} title={t.place.bestTime} body={l(place.tips.bestTime)} />
              <Tip Icon={Shirt} title={t.place.wear} body={l(place.tips.wear)} />
              <Tip Icon={Info} title={t.place.goodToKnow} body={l(place.tips.goodToKnow)} />
            </View>
          </Section>

          <Section title={t.place.hoursAdmission}>
            <HoursCard hours={place.hours} feeXof={place.entryFeeXof} />
          </Section>

          <Section title={t.place.location}>
            <LocationCard
              place={place}
              Icon={CategoryIcon}
              origin={origin}
              isUserLocation={isUserLocation}
              distanceKm={distanceKm}
              onOpenMap={openMap}
            />
          </Section>

          <Section title={t.place.reviews}>
            <ReviewsSection
              target={{
                kind: 'place',
                id: place.id,
                title: place.title,
                ratingAvg: place.ratingAvg,
                reviewCount: place.reviewCount,
              }}
            />
          </Section>

          <Section title={t.place.nearby} subtitle={t.place.nearbySub}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5" contentContainerClassName="gap-3 px-5">
              {nearby.map(({ place: p, distanceKm: d }) => (
                <PressableScale
                  key={p.id}
                  onPress={() => navigation.navigate('Detail', { kind: 'place', id: p.id })}
                  accessibilityRole="button"
                  accessibilityLabel={p.title}
                  style={shadows.card}
                  className="w-[164px] rounded-3xl bg-white p-2"
                >
                  <SmartImage src={p.images[0]} tone={p.category} iconSize={22} className="h-[100px] rounded-2xl" />
                  <View className="px-1.5 pb-1 pt-2">
                    <Text numberOfLines={1} className="font-sans-bold text-[13px] text-ink">
                      {p.title}
                    </Text>
                    <Text className="mt-0.5 font-sans text-[11px] text-ink-500">
                      {t.place.away.replace('{d}', formatDistance(d))} · ★ {p.ratingAvg.toFixed(1)}
                    </Text>
                  </View>
                </PressableScale>
              ))}
            </ScrollView>
          </Section>
        </View>
      </Animated.ScrollView>

      {/* Top bar: transparent over the photo, solid once scrolled */}
      <View style={{ paddingTop: insets.top + 6 }} className="absolute left-0 right-0 top-0 px-4 pb-2.5">
        <Animated.View style={[barBg, shadows.card]} className="absolute inset-0 bg-sand" />
        <View className="flex-row items-center gap-2">
          <RoundButton label={t.place.back} onPress={() => navigation.goBack()}>
            <ChevronLeft size={22} color={palette.ink.DEFAULT} />
          </RoundButton>
          <Text
            numberOfLines={1}
            style={{ opacity: compact ? 1 : 0 }}
            className="flex-1 text-center font-display text-[18px] text-ink"
          >
            {place.title}
          </Text>
          <RoundButton label={t.place.share} onPress={share}>
            <Share2 size={18} color={palette.ink.DEFAULT} />
          </RoundButton>
          <SaveButton kind="place" id={place.id} size={40} />
        </View>
      </View>

      {/* Sticky actions */}
      <View
        style={[{ bottom: insets.bottom + 12, left: gutterFor(width, 16), right: gutterFor(width, 16) }, shadows.float]}
        className="absolute flex-row gap-2.5 rounded-full bg-white p-2"
      >
        <PressableScale
          onPress={() => toggle('place', place.id)}
          accessibilityRole="button"
          accessibilityState={{ selected: saved }}
          className={`h-12 flex-row items-center justify-center gap-2 rounded-full px-5 ${saved ? 'bg-scarlet-50' : 'bg-sand'}`}
        >
          <Heart
            size={18}
            color={saved ? palette.scarlet.DEFAULT : palette.ink[800]}
            fill={saved ? palette.scarlet.DEFAULT : 'transparent'}
          />
          <Text className={`font-sans-bold text-[14px] ${saved ? 'text-scarlet' : 'text-ink'}`}>
            {saved ? t.place.saved : t.place.save}
          </Text>
        </PressableScale>
        <PressableScale
          onPress={() => Linking.openURL(directionsUrl(place.location))}
          accessibilityRole="link"
          className="h-12 flex-1 flex-row items-center justify-center gap-2 rounded-full bg-forest"
        >
          <Navigation size={17} color="#FFFFFF" />
          <Text className="font-sans-bold text-[15px] text-white">{t.place.directions}</Text>
        </PressableScale>
      </View>

      <PhotoViewer images={place.images} openAt={viewerAt} title={place.title} onClose={() => setViewerAt(null)} />
    </View>
  );
}

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <View className="mt-9">
      <Text accessibilityRole="header" className="font-display text-[22px] leading-7 text-ink">
        {title}
      </Text>
      {subtitle ? <Text className="mt-0.5 font-sans text-[13px] text-ink-500">{subtitle}</Text> : null}
      <View className="mt-3">{children}</View>
    </View>
  );
}

function Fact({ label, value, color, divider }: { label: string; value: string; color?: string; divider?: boolean }) {
  return (
    <View className={`flex-1 items-center px-2 ${divider ? 'border-l border-sand-100' : ''}`}>
      <Text numberOfLines={1} className="font-sans text-[11px] text-ink-500">
        {label}
      </Text>
      <Text
        numberOfLines={2}
        style={color ? { color } : undefined}
        className="mt-1 text-center font-sans-bold text-[13px] leading-[17px] text-ink"
      >
        {value}
      </Text>
    </View>
  );
}

function Tip({ Icon, title, body }: { Icon: typeof Info; title: string; body: string }) {
  return (
    <View className="flex-row gap-3">
      <View className="h-9 w-9 items-center justify-center rounded-full bg-forest-50">
        <Icon size={17} color={palette.forest.DEFAULT} />
      </View>
      <View className="flex-1">
        <Text className="font-sans-bold text-[14px] text-ink">{title}</Text>
        <Text className="mt-0.5 font-sans text-[14px] leading-5 text-ink-600">{body}</Text>
      </View>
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
        <Text className="font-sans-bold text-[14px] text-white">{t.place.back}</Text>
      </PressableScale>
    </View>
  );
}
