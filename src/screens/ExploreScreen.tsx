import { useIsFocused, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { Compass, LocateFixed, Map as MapIcon, Navigation2, Search, SlidersHorizontal, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FilterSheet } from '../components/explore/FilterSheet';
import { PlaceListCard } from '../components/explore/PlaceListCard';
import { TogoMap } from '../components/explore/TogoMap';
import { ViewToggle, type ExploreView } from '../components/explore/ViewToggle';
import { PressableScale } from '../components/PressableScale';
import { VibeStrip } from '../components/vibes/VibeStrip';
import { activeFilterCount, emptyFilters, filterPlaces, regionName, type PlaceFilters } from '../data/explore';
import { useI18n } from '../i18n/I18nProvider';
import { TAB_BAR_CLEARANCE } from '../navigation/TabBar';
import type { TabParamList } from '../navigation/types';
import { useLocation } from '../state/LocationProvider';
import { palette } from '../theme/palette';
import { shadows } from '../theme/shadows';

/**
 * Places explorer ("Grand Marché finder"): search, filter drawer
 * (region, type, sort), and a List / Map toggle with distance badges.
 */
export function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<TabParamList, 'Explore'>>();
  const isFocused = useIsFocused();
  const { t, l } = useI18n();
  const { origin, isUserLocation, status, request } = useLocation();

  const [filters, setFilters] = useState<PlaceFilters>(() => ({
    ...emptyFilters,
    categories: route.params?.category ? [route.params.category] : [],
    regions: route.params?.region ? [route.params.region] : [],
  }));
  const [view, setView] = useState<ExploreView>('list');
  const [sheetOpen, setSheetOpen] = useState(false);

  // Deep links from Home ("View all" on a category) pre-set the filters once,
  // then the params are cleared so the same link works again later.
  const paramCategory = route.params?.category;
  const paramRegion = route.params?.region;
  const paramKey = paramCategory || paramRegion ? `${paramCategory ?? ''}|${paramRegion ?? ''}` : undefined;
  const [consumedKey, setConsumedKey] = useState(paramKey);
  if (paramKey !== consumedKey) {
    setConsumedKey(paramKey);
    if (paramKey) {
      setFilters((f) => ({
        ...f,
        categories: paramCategory ? [paramCategory] : [],
        regions: paramRegion ? [paramRegion] : [],
      }));
    }
  }
  // Legacy deep link: all places, map view, that pin selected.
  // The counter remounts the map so the same place can be focused again later.
  const paramFocus = route.params?.focus;
  const [focus, setFocus] = useState<{ id: string; n: number } | null>(null);
  const [consumedFocus, setConsumedFocus] = useState<string | undefined>(undefined);
  if (paramFocus !== consumedFocus) {
    setConsumedFocus(paramFocus);
    if (paramFocus) {
      setFilters(emptyFilters);
      setView('map');
      setFocus((f) => ({ id: paramFocus, n: (f?.n ?? 0) + 1 }));
    }
  }
  useEffect(() => {
    if (paramKey || paramFocus) navigation.setParams({ category: undefined, region: undefined, focus: undefined } as never);
  }, [paramKey, paramFocus, navigation]);

  const results = useMemo(() => filterPlaces(filters, origin), [filters, origin]);
  const badge = activeFilterCount(filters);
  const countLabel = results.length === 1 ? t.explore.countOne : t.explore.count.replace('{n}', String(results.length));
  const openPlace = (id: string) => navigation.navigate('Detail', { kind: 'place', id });

  return (
    <View className="flex-1 bg-sand">
      {isFocused && <StatusBar style="dark" />}

      {/* Header */}
      <View style={{ paddingTop: insets.top + 10 }} className="px-5">
        <View className="flex-row items-end justify-between">
          <View>
            <Text accessibilityRole="header" className="font-display text-[32px] leading-9 text-ink">
              {t.explore.title}
            </Text>
            <Animated.Text
              key={countLabel}
              entering={FadeIn.duration(250)}
              className="font-sans text-[13px] text-ink-500"
            >
              {countLabel}
            </Animated.Text>
          </View>
          <ViewToggle value={view} onChange={setView} />
        </View>

        <View className="mt-4 flex-row items-center gap-3">
          <View
            style={shadows.card}
            className="h-[52px] flex-1 flex-row items-center rounded-full bg-white pl-4 pr-1.5"
          >
            <Search size={18} color={palette.ink[500]} />
            <TextInput
              value={filters.query}
              onChangeText={(query) => setFilters((f) => ({ ...f, query }))}
              placeholder={t.explore.searchPlaceholder}
              placeholderTextColor={palette.ink[400]}
              autoCorrect={false}
              returnKeyType="search"
              accessibilityLabel={t.explore.searchPlaceholder}
              className="ml-2.5 h-full flex-1 font-sans-medium text-[14px] text-ink"
              style={{ outlineStyle: 'none' } as object}
            />
            {filters.query.length > 0 && (
              <Pressable
                onPress={() => setFilters((f) => ({ ...f, query: '' }))}
                accessibilityLabel="Clear search"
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
            accessibilityLabel={`${t.explore.filters}${badge ? ` (${badge})` : ''}`}
            style={shadows.card}
            className="h-[52px] w-[52px] items-center justify-center rounded-full bg-forest"
          >
            <SlidersHorizontal size={20} color="#FFFFFF" />
            {badge > 0 && (
              <View className="absolute -right-0.5 -top-0.5 h-5 min-w-5 items-center justify-center rounded-full border-2 border-sand bg-gold px-1">
                <Text className="font-sans-bold text-[10px] text-forest-900">{badge}</Text>
              </View>
            )}
          </PressableScale>
        </View>
      </View>

      {/* Distance origin + removable active filters */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="mt-3 max-h-[44px] grow-0"
        contentContainerClassName="items-center gap-2 px-5"
      >
        <Pressable
          onPress={isUserLocation || status === 'locating' ? undefined : request}
          accessibilityRole="button"
          className={`h-9 flex-row items-center gap-1.5 rounded-full px-3 ${
            isUserLocation ? 'bg-lagoon-50' : 'border border-sand-200 bg-white'
          }`}
        >
          {isUserLocation ? (
            <LocateFixed size={14} color={palette.lagoon.DEFAULT} />
          ) : (
            <Navigation2 size={13} color={palette.forest.DEFAULT} fill={palette.forest.DEFAULT} />
          )}
          <Text className={`font-sans-semibold text-[12px] ${isUserLocation ? 'text-lagoon' : 'text-ink-600'}`}>
            {isUserLocation ? t.explore.fromYou : t.explore.fromLome}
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

        {filters.sort !== 'recommended' && (
          <RemovablePill
            label={t.explore.sort[filters.sort]}
            onRemove={() => setFilters((f) => ({ ...f, sort: 'recommended' }))}
          />
        )}
        {filters.regions.map((id) => {
          const name = regionName(id);
          return (
            <RemovablePill
              key={id}
              label={name ? l(name) : id}
              onRemove={() => setFilters((f) => ({ ...f, regions: f.regions.filter((r) => r !== id) }))}
            />
          );
        })}
        {filters.categories.map((c) => (
          <RemovablePill
            key={c}
            label={t.categories[c]}
            onRemove={() => setFilters((f) => ({ ...f, categories: f.categories.filter((x) => x !== c) }))}
          />
        ))}
      </ScrollView>

      {/* Body */}
      {view === 'list' ? (
        <Animated.View key="list" entering={FadeIn.duration(220)} exiting={FadeOut.duration(150)} className="flex-1">
          <Animated.FlatList
            data={results}
            keyExtractor={(r) => r.place.id}
            itemLayoutAnimation={LinearTransition.springify().damping(20)}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingTop: 12,
              paddingBottom: TAB_BAR_CLEARANCE + 16,
              gap: 16,
            }}
            renderItem={({ item, index }) => (
              <Animated.View entering={FadeInDown.delay(Math.min(index, 5) * 60).duration(380)}>
                <PlaceListCard result={item} onPress={() => openPlace(item.place.id)} />
              </Animated.View>
            )}
            ListHeaderComponent={<VibeStrip onOpen={(category) => navigation.navigate('Vibe', { category })} />}
            ListEmptyComponent={<EmptyState onReset={() => setFilters(emptyFilters)} />}
          />
        </Animated.View>
      ) : (
        <Animated.View
          key={`map-${focus?.n ?? 0}`}
          entering={FadeIn.duration(260)}
          exiting={FadeOut.duration(150)}
          className="mt-2 flex-1"
        >
          <TogoMap
            results={results}
            activeRegions={filters.regions}
            origin={origin}
            isUserLocation={isUserLocation}
            onOpenPlace={openPlace}
            initialSelected={focus?.id}
          />
          <Pressable
            onPress={() => navigation.navigate('SmartMap', { layer: 'place' })}
            accessibilityRole="button"
            accessibilityLabel={t.smartMap.openA11y}
            style={shadows.card}
            className="absolute right-5 top-2 h-9 flex-row items-center gap-1.5 rounded-full bg-white px-3.5"
          >
            <MapIcon size={14} color={palette.forest.DEFAULT} />
            <Text className="font-sans-bold text-[12px] text-forest">{t.smartMap.open}</Text>
          </Pressable>
        </Animated.View>
      )}

      <FilterSheet
        visible={sheetOpen}
        value={filters}
        origin={origin}
        onClose={() => setSheetOpen(false)}
        onApply={(next) => {
          setFilters(next);
          setSheetOpen(false);
        }}
      />
    </View>
  );
}

function RemovablePill({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(150)} layout={LinearTransition}>
      <Pressable
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel={`Remove ${label}`}
        className="h-9 flex-row items-center gap-1.5 rounded-full bg-forest-900 pl-3.5 pr-2.5"
      >
        <Text className="font-sans-semibold text-[12px] text-white">{label}</Text>
        <X size={13} color={palette.gold.DEFAULT} strokeWidth={2.6} />
      </Pressable>
    </Animated.View>
  );
}

function EmptyState({ onReset }: { onReset: () => void }) {
  const { t } = useI18n();
  return (
    <Animated.View entering={FadeInDown.duration(300)} className="items-center px-8 pt-16">
      <View className="h-16 w-16 items-center justify-center rounded-full bg-forest-50">
        <Compass size={28} color={palette.forest.DEFAULT} />
      </View>
      <Text className="mt-4 font-display text-[22px] text-ink">{t.explore.emptyTitle}</Text>
      <Text className="mt-1 text-center font-sans text-[14px] leading-5 text-ink-500">{t.explore.emptyBody}</Text>
      <PressableScale onPress={onReset} accessibilityRole="button" className="mt-5 rounded-full bg-forest px-6 py-3">
        <Text className="font-sans-bold text-[14px] text-white">{t.explore.clearAll}</Text>
      </PressableScale>
    </Animated.View>
  );
}
