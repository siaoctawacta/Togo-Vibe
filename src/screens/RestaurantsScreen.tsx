import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import {
  ChevronLeft,
  Fish,
  Flame,
  Globe,
  LocateFixed,
  Navigation2,
  Search,
  Soup,
  UtensilsCrossed,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '../components/PressableScale';
import { PriceSelector } from '../components/restaurants/PriceSelector';
import { FeaturedRestaurantCard, RestaurantCard } from '../components/restaurants/RestaurantCard';
import { FlagStripe } from '../components/ui';
import {
  emptyRestaurantFilters,
  filterRestaurants,
  hasActiveFilters,
  restaurantCities,
  sponsoredRestaurants,
  type RestaurantFilters,
  type RestaurantSort,
} from '../data/restaurants';
import type { Cuisine } from '../data/types';
import { useI18n } from '../i18n/I18nProvider';
import { useLocation } from '../state/LocationProvider';
import { readable } from '../theme/layout';
import { palette } from '../theme/palette';
import { shadows } from '../theme/shadows';

const cuisines: { id: Cuisine | 'all'; Icon: LucideIcon }[] = [
  { id: 'all', Icon: UtensilsCrossed },
  { id: 'local', Icon: Soup },
  { id: 'seafood', Icon: Fish },
  { id: 'grill', Icon: Flame },
  { id: 'international', Icon: Globe },
];
const sorts: RestaurantSort[] = ['recommended', 'nearest', 'price'];
const cities = restaurantCities();
const featured = sponsoredRestaurants();

/**
 * "Flavors of Togo": restaurant directory with cuisine chips, $–$$$$ price
 * selector, city filter, sponsored "Featured" carousel, and direct WhatsApp,
 * call and Google Maps directions on every card.
 */
export function RestaurantsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { t } = useI18n();
  const { origin, isUserLocation, status, request } = useLocation();
  const [filters, setFilters] = useState<RestaurantFilters>(emptyRestaurantFilters);
  const set = (patch: Partial<RestaurantFilters>) => setFilters((f) => ({ ...f, ...patch }));

  const results = useMemo(() => filterRestaurants(filters, origin), [filters, origin]);
  const filtering = hasActiveFilters(filters);
  const countLabel =
    results.length === 1 ? t.restaurants.countOne : t.restaurants.count.replace('{n}', String(results.length));
  const open = (id: string) => navigation.navigate('Detail', { kind: 'restaurant', id });

  const header = (
    <View>
      {/* Title */}
      <View style={{ paddingTop: insets.top + 8 }} className="flex-row items-center gap-3 px-5">
        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel={t.restaurants.back}
          style={shadows.card}
          className="h-11 w-11 items-center justify-center rounded-full bg-white"
        >
          <ChevronLeft size={22} color={palette.ink.DEFAULT} />
        </Pressable>
        <View className="flex-1">
          <FlagStripe />
          <Text accessibilityRole="header" className="mt-1.5 font-display text-[28px] leading-8 text-ink">
            {t.restaurants.title}
          </Text>
        </View>
      </View>
      <Text className="mt-1 px-5 pl-[76px] font-sans text-[13px] text-ink-500">{t.restaurants.subtitle}</Text>

      {/* Search */}
      <View style={shadows.card} className="mx-5 mt-4 h-[52px] flex-row items-center rounded-full bg-white pl-4 pr-1.5">
        <Search size={18} color={palette.ink[500]} />
        <TextInput
          value={filters.query}
          onChangeText={(query) => set({ query })}
          placeholder={t.restaurants.searchPlaceholder}
          placeholderTextColor={palette.ink[400]}
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel={t.restaurants.searchPlaceholder}
          className="ml-2.5 h-full flex-1 font-sans-medium text-[14px] text-ink"
          style={{ outlineStyle: 'none' } as object}
        />
        {filters.query.length > 0 && (
          <Pressable
            onPress={() => set({ query: '' })}
            accessibilityLabel={t.restaurants.clearSearch}
            hitSlop={8}
            className="h-8 w-8 items-center justify-center rounded-full bg-ink-100"
          >
            <X size={15} color={palette.ink[600]} />
          </Pressable>
        )}
      </View>

      {/* Cuisine chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-4" contentContainerClassName="gap-2 px-5">
        {cuisines.map(({ id, Icon }) => {
          const on = filters.cuisine === id;
          return (
            <PressableScale
              key={id}
              onPress={() => set({ cuisine: id })}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              className={`h-11 flex-row items-center gap-2 rounded-full px-4 ${on ? 'bg-forest-900' : 'border border-sand-200 bg-white'}`}
            >
              <Icon size={16} color={on ? palette.gold.DEFAULT : palette.amber[700]} />
              <Text className={`font-sans-semibold text-[13px] ${on ? 'text-white' : 'text-ink-800'}`}>
                {t.restaurants.cuisines[id]}
              </Text>
            </PressableScale>
          );
        })}
      </ScrollView>

      {/* Price */}
      <View className="mt-4 px-5">
        <PriceSelector value={filters.tiers} onChange={(tiers) => set({ tiers })} />
      </View>

      {/* Distance origin + city */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-4" contentContainerClassName="items-center gap-2 px-5">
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
            {isUserLocation ? t.restaurants.fromYou : t.restaurants.fromLome}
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
        <View className="mx-1 h-5 w-px bg-sand-200" />
        {[{ city: null as string | null, count: 0 }, ...cities].map(({ city, count }) => {
          const on = filters.city === city;
          return (
            <Pressable
              key={city ?? 'all'}
              onPress={() => set({ city })}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              className={`h-9 flex-row items-center gap-1.5 rounded-full px-3.5 ${on ? 'bg-forest' : 'bg-sand-100'}`}
            >
              <Text className={`font-sans-semibold text-[12px] ${on ? 'text-white' : 'text-ink-800'}`}>
                {city ?? t.restaurants.allCities}
              </Text>
              {city && <Text className={`font-sans-bold text-[11px] ${on ? 'text-gold' : 'text-ink-400'}`}>{count}</Text>}
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Featured (sponsored) */}
      {!filtering && featured.length > 0 && (
        <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(150)} className="mt-6">
          <Text className="mb-3 px-5 font-display text-[22px] text-ink">{t.restaurants.featured}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-3 px-5 pb-1">
            {featured.map((r) => (
              <FeaturedRestaurantCard key={r.id} restaurant={r} onPress={() => open(r.id)} />
            ))}
          </ScrollView>
        </Animated.View>
      )}

      {/* Count + sort */}
      <View className="mt-6 flex-row items-center justify-between px-5 pb-3">
        <Animated.Text key={countLabel} entering={FadeIn.duration(200)} className="font-sans-bold text-[14px] text-ink">
          {countLabel}
        </Animated.Text>
        <View className="flex-row rounded-full bg-sand-100 p-0.5">
          {sorts.map((s) => {
            const on = filters.sort === s;
            return (
              <Pressable
                key={s}
                onPress={() => set({ sort: s })}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                className={`rounded-full px-2.5 py-1.5 ${on ? 'bg-white' : ''}`}
                style={on ? shadows.card : undefined}
              >
                <Text className={`font-sans-semibold text-[11px] ${on ? 'text-forest' : 'text-ink-500'}`}>
                  {t.restaurants.sort[s]}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );

  return (
    <View className="flex-1 bg-sand">
      <StatusBar style="dark" />
      <FlatList
        data={results}
        keyExtractor={(r) => r.restaurant.id}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        ItemSeparatorComponent={() => <View className="h-3.5" />}
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInDown.delay(Math.min(index, 5) * 50).duration(350)} style={readable} className="px-5">
            <RestaurantCard result={item} onPress={() => open(item.restaurant.id)} />
          </Animated.View>
        )}
        ListEmptyComponent={
          <View className="items-center px-8 pt-10">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-amber-50">
              <UtensilsCrossed size={26} color={palette.amber[700]} />
            </View>
            <Text className="mt-4 font-display text-[22px] text-ink">{t.restaurants.emptyTitle}</Text>
            <Text className="mt-1 text-center font-sans text-[14px] text-ink-500">{t.restaurants.emptyBody}</Text>
            <PressableScale
              onPress={() => setFilters(emptyRestaurantFilters)}
              accessibilityRole="button"
              className="mt-5 rounded-full bg-forest px-6 py-3"
            >
              <Text className="font-sans-bold text-[14px] text-white">{t.restaurants.clearAll}</Text>
            </PressableScale>
          </View>
        }
        ListFooterComponent={
          results.length > 0 ? (
            <Text className="mt-6 text-center font-sans text-[11px] text-ink-400">{t.restaurants.mapsNote}</Text>
          ) : undefined
        }
      />
    </View>
  );
}
