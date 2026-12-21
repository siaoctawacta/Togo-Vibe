import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import {
  BedDouble,
  Building2,
  ChevronDown,
  ChevronLeft,
  Gem,
  House,
  LocateFixed,
  Navigation2,
  Map as MapIcon,
  Search,
  SlidersHorizontal,
  Sofa,
  Tent,
  Hotel as HotelIcon,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookingSheet } from '../components/hotels/BookingSheet';
import { HotelCard } from '../components/hotels/HotelCard';
import { HotelFilterSheet } from '../components/hotels/HotelFilterSheet';
import { PressableScale } from '../components/PressableScale';
import { FlagStripe } from '../components/ui';
import {
  emptyHotelFilters,
  filterHotels,
  groupByRegion,
  hasActiveFilters,
  HOTEL_TYPES,
  hotelsPerRegion,
  REGION_ORDER,
  sheetFilterCount,
  type HotelFilters,
  type HotelResult,
} from '../data/hotels';
import { regionName } from '../data/explore';
import type { Hotel, HotelType, RegionId } from '../data/types';
import { useI18n } from '../i18n/I18nProvider';
import { useLocation } from '../state/LocationProvider';
import { readable } from '../theme/layout';
import { palette } from '../theme/palette';
import { shadows } from '../theme/shadows';

const typeIcons: Record<HotelType | 'all', LucideIcon> = {
  all: BedDouble,
  luxury: Gem,
  boutique: Sofa,
  hotel: HotelIcon,
  'eco-lodge': Tent,
  guesthouse: House,
  residence: Building2,
};

const REGION_COUNTS = hotelsPerRegion();

/**
 * "Rest & Retreat": every hotel, eco-lodge, guesthouse and residence in Togo,
 * grouped by region (south to north). Our curated hotels come first in each
 * region with photos, prices and amenities; the rest come from open map data.
 * Region and type chips and search up top; stars, price per night, amenities
 * and town in the filter sheet. Each card books through the partner
 * (commission revenue) or calls the hotel directly.
 */
export function HotelsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { t, l } = useI18n();
  const { origin, isUserLocation, status, request } = useLocation();
  const [filters, setFilters] = useState<HotelFilters>(emptyHotelFilters);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [bookingHotel, setBookingHotel] = useState<Hotel | null>(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const set = (patch: Partial<HotelFilters>) => setFilters((f) => ({ ...f, ...patch }));

  const results = useMemo(() => filterHotels(filters, origin), [filters, origin]);
  const sections = useMemo(
    () =>
      groupByRegion(results).map((g) => ({
        region: g.region,
        title: t.hotels.regionHeader.replace('{region}', l(regionName(g.region)!)).replace('{n}', String(g.results.length)),
        data: g.results,
      })),
    [results, t, l],
  );
  const regionLabel = (r: RegionId) => l(regionName(r)!);
  const sheetCount = sheetFilterCount(filters);
  const countLabel = results.length === 1 ? t.hotels.countOne : t.hotels.count.replace('{n}', String(results.length));
  const open = (id: string) => navigation.navigate('Detail', { kind: 'hotel', id });
  const book = (h: Hotel) => {
    setBookingHotel(h);
    setBookingOpen(true);
  };

  // Applied sheet filters, shown as removable chips under the type chips.
  const activeChips: { key: string; label: string; remove: () => void }[] = [
    ...(filters.minStars > 0
      ? [
          {
            key: 'stars',
            label: filters.minStars === 5 ? '5★' : t.hotels.starsUp.replace('{n}', String(filters.minStars)),
            remove: () => set({ minStars: 0 }),
          },
        ]
      : []),
    ...filters.prices.map((p) => ({
      key: `price-${p}`,
      label: t.hotels.priceBands[p],
      remove: () => set({ prices: filters.prices.filter((x) => x !== p) }),
    })),
    ...filters.amenities.map((a) => ({
      key: `amenity-${a}`,
      label: t.hotels.amenities[a],
      remove: () => set({ amenities: filters.amenities.filter((x) => x !== a) }),
    })),
    ...(filters.city
      ? [
          {
            key: 'city',
            label: filters.city,
            remove: () => set({ city: null }),
          },
        ]
      : []),
  ];

  const header = (
    <View>
      {/* Title */}
      <View style={{ paddingTop: insets.top + 8 }} className="flex-row items-center gap-3 px-5">
        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel={t.hotels.back}
          style={shadows.card}
          className="h-11 w-11 items-center justify-center rounded-full bg-white"
        >
          <ChevronLeft size={22} color={palette.ink.DEFAULT} />
        </Pressable>
        <View className="flex-1">
          <FlagStripe />
          <Text accessibilityRole="header" className="mt-1.5 font-display text-[28px] leading-8 text-ink">
            {t.hotels.title}
          </Text>
        </View>
      </View>
      <Text className="mt-1 px-5 pl-[76px] font-sans text-[13px] text-ink-500">{t.hotels.subtitle}</Text>

      {/* Search + filters */}
      <View className="mx-5 mt-4 flex-row items-center gap-2.5">
        <View style={shadows.card} className="h-[52px] flex-1 flex-row items-center rounded-full bg-white pl-4 pr-1.5">
          <Search size={18} color={palette.ink[500]} />
          <TextInput
            value={filters.query}
            onChangeText={(query) => set({ query })}
            placeholder={t.hotels.searchPlaceholder}
            placeholderTextColor={palette.ink[400]}
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel={t.hotels.searchPlaceholder}
            className="ml-2.5 h-full flex-1 font-sans-medium text-[14px] text-ink"
            style={{ outlineStyle: 'none' } as object}
          />
          {filters.query.length > 0 && (
            <Pressable
              onPress={() => set({ query: '' })}
              accessibilityLabel={t.hotels.clearSearch}
              hitSlop={8}
              className="h-8 w-8 items-center justify-center rounded-full bg-ink-100"
            >
              <X size={15} color={palette.ink[600]} />
            </Pressable>
          )}
        </View>
        <PressableScale
          onPress={() => setSheetOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={sheetCount > 0 ? `${t.hotels.filters} (${sheetCount})` : t.hotels.filters}
          style={shadows.card}
          className={`h-[52px] w-[52px] items-center justify-center rounded-full ${sheetCount > 0 ? 'bg-forest-900' : 'bg-white'}`}
        >
          <SlidersHorizontal size={19} color={sheetCount > 0 ? palette.gold.DEFAULT : palette.ink.DEFAULT} />
          {sheetCount > 0 && (
            <View className="absolute -right-0.5 -top-0.5 h-5 min-w-5 items-center justify-center rounded-full border-2 border-sand bg-scarlet px-1">
              <Text className="font-sans-bold text-[10px] text-white">{sheetCount}</Text>
            </View>
          )}
        </PressableScale>
      </View>

      {/* Type chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-4" contentContainerClassName="gap-2 px-5">
        {(['all', ...HOTEL_TYPES] as const).map((id) => {
          const on = filters.type === id;
          const Icon = typeIcons[id];
          return (
            <PressableScale
              key={id}
              onPress={() => set({ type: id })}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              className={`h-11 flex-row items-center gap-2 rounded-full px-4 ${on ? 'bg-forest-900' : 'border border-sand-200 bg-white'}`}
            >
              <Icon size={16} color={on ? palette.gold.DEFAULT : palette.lagoon.DEFAULT} />
              <Text className={`font-sans-semibold text-[13px] ${on ? 'text-white' : 'text-ink-800'}`}>{t.hotels.types[id]}</Text>
            </PressableScale>
          );
        })}
      </ScrollView>

      {/* Regions */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-2.5" contentContainerClassName="gap-2 px-5">
        {([null, ...REGION_ORDER] as (RegionId | null)[]).map((id) => {
          const on = filters.region === id;
          const count = id ? REGION_COUNTS[id] : Object.values(REGION_COUNTS).reduce((a, b) => a + b, 0);
          return (
            <PressableScale
              key={id ?? 'all'}
              onPress={() => set({ region: id })}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${id ? regionLabel(id) : t.hotels.allRegions}, ${count}`}
              className={`h-9 flex-row items-center gap-1.5 rounded-full px-3.5 ${on ? 'bg-lagoon' : 'bg-lagoon-50'}`}
            >
              {id === null && <MapIcon size={13} color={on ? '#FFFFFF' : palette.lagoon.DEFAULT} />}
              <Text className={`font-sans-semibold text-[12px] ${on ? 'text-white' : 'text-lagoon'}`}>
                {id ? regionLabel(id) : t.hotels.allRegions}
              </Text>
              <Text className={`font-sans-bold text-[11px] ${on ? 'text-white/80' : 'text-lagoon/70'}`}>{count}</Text>
            </PressableScale>
          );
        })}
      </ScrollView>

      {/* Distance origin + applied filters */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="mt-3"
        contentContainerClassName="items-center gap-2 px-5"
      >
        <Pressable
          onPress={isUserLocation || status === 'locating' ? undefined : request}
          accessibilityRole="button"
          className={`h-9 flex-row items-center gap-1.5 rounded-full px-3 ${isUserLocation ? 'bg-lagoon-50' : 'border border-sand-200 bg-white'}`}
        >
          {isUserLocation ? (
            <LocateFixed size={14} color={palette.lagoon.DEFAULT} />
          ) : (
            <Navigation2 size={13} color={palette.forest.DEFAULT} fill={palette.forest.DEFAULT} />
          )}
          <Text className={`font-sans-semibold text-[12px] ${isUserLocation ? 'text-lagoon' : 'text-ink-600'}`}>
            {isUserLocation ? t.hotels.fromYou : t.hotels.fromLome}
          </Text>
          {!isUserLocation && (
            <Text className="font-sans-bold text-[12px] text-forest">
              ·{' '}
              {status === 'locating'
                ? t.explore.locating
                : status === 'denied' || status === 'unavailable'
                  ? t.explore.locationDenied
                  : t.explore.useLocation}
            </Text>
          )}
        </Pressable>
        {activeChips.map((c) => (
          <Animated.View key={c.key} entering={FadeIn.duration(200)}>
            <Pressable
              onPress={c.remove}
              accessibilityRole="button"
              accessibilityLabel={`${c.label}, ${t.hotels.clearAll}`}
              className="h-9 flex-row items-center gap-1.5 rounded-full bg-forest-900 pl-3.5 pr-2.5"
            >
              <Text className="font-sans-semibold text-[12px] text-white">{c.label}</Text>
              <X size={13} color={palette.gold.DEFAULT} />
            </Pressable>
          </Animated.View>
        ))}
      </ScrollView>

      {/* Count + sort */}
      <View className="mt-5 flex-row items-center justify-between px-5 pb-3">
        <Animated.Text key={countLabel} entering={FadeIn.duration(200)} className="font-sans-bold text-[14px] text-ink">
          {countLabel}
        </Animated.Text>
        <Pressable
          onPress={() => setSheetOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`${t.hotels.sortBy}: ${t.hotels.sort[filters.sort]}`}
          className="flex-row items-center gap-1 rounded-full bg-sand-100 px-3 py-1.5"
        >
          <Text className="font-sans text-[12px] text-ink-500">{t.hotels.sortBy}</Text>
          <Text className="font-sans-bold text-[12px] text-forest">{t.hotels.sort[filters.sort]}</Text>
          <ChevronDown size={14} color={palette.forest.DEFAULT} />
        </Pressable>
      </View>
    </View>
  );

  return (
    <View className="flex-1 bg-sand">
      <StatusBar style="dark" />
      <SectionList<HotelResult, { region: RegionId; title: string; data: HotelResult[] }>
        sections={sections}
        keyExtractor={(r) => r.hotel.id}
        ListHeaderComponent={header}
        stickySectionHeadersEnabled
        initialNumToRender={8}
        windowSize={9}
        renderSectionHeader={({ section }) => (
          <View className="bg-sand">
          <View style={readable} className="flex-row items-center gap-2 px-5 pb-3 pt-4">
            <View className="h-2 w-2 rounded-full bg-lagoon" />
            <Text accessibilityRole="header" className="font-display text-[20px] text-ink">
              {section.title}
            </Text>
          </View>
          </View>
        )}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        ItemSeparatorComponent={() => <View className="h-4" />}
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInDown.delay(Math.min(index, 4) * 60).duration(350)} style={readable} className="px-5">
            <HotelCard result={item} onPress={() => open(item.hotel.id)} onBook={book} />
          </Animated.View>
        )}
        ListEmptyComponent={
          <View className="items-center px-8 pt-10">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-lagoon-50">
              <BedDouble size={26} color={palette.lagoon.DEFAULT} />
            </View>
            <Text className="mt-4 font-display text-[22px] text-ink">{t.hotels.emptyTitle}</Text>
            <Text className="mt-1 text-center font-sans text-[14px] text-ink-500">{t.hotels.emptyBody}</Text>
            {hasActiveFilters(filters) && (
              <PressableScale
                onPress={() => setFilters(emptyHotelFilters)}
                accessibilityRole="button"
                className="mt-5 rounded-full bg-forest px-6 py-3"
              >
                <Text className="font-sans-bold text-[14px] text-white">{t.hotels.clearAll}</Text>
              </PressableScale>
            )}
          </View>
        }
        ListFooterComponent={
          results.length > 0 ? (
            <Text className="mx-8 mt-6 text-center font-sans text-[11px] leading-4 text-ink-400">{t.hotels.partnerNote}</Text>
          ) : undefined
        }
      />

      <HotelFilterSheet
        visible={sheetOpen}
        value={filters}
        origin={origin}
        onApply={(next) => {
          setFilters(next);
          setSheetOpen(false);
        }}
        onClose={() => setSheetOpen(false)}
      />
      {bookingHotel && <BookingSheet hotel={bookingHotel} visible={bookingOpen} onClose={() => setBookingOpen(false)} />}
    </View>
  );
}
