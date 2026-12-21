import { useIsFocused, useNavigation } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';
import { AfiwaCta } from '../components/home/AfiwaCta';
import { CategoryChips, type CategoryFilter } from '../components/home/CategoryChips';
import { EatCard, FeaturedPlaceCard, GemTile, StayCard, TrendingRow } from '../components/home/FeedCards';
import { HeroSlider } from '../components/home/HeroSlider';
import { HomeHeader } from '../components/home/HomeHeader';
import { UniversalSearch } from '../components/home/UniversalSearch';
import { VibeGrid } from '../components/vibes/VibeGrid';
import { FlagStripe, SectionHeader } from '../components/ui';
import { featuredPlaces, hiddenGems, placesByCategory, topHotels, topRestaurants, trendingInLome } from '../data';
import type { EntityKind } from '../data/types';
import { useI18n } from '../i18n/I18nProvider';
import { readable } from '../theme/layout';
import { TAB_BAR_CLEARANCE } from '../navigation/TabBar';

/** Staggered entrance for each feed section. */
const enter = (order: number) => FadeInDown.delay(120 + order * 90).duration(520).springify().damping(18);

export function HomeScreen() {
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const { t } = useI18n();
  const { height } = useWindowDimensions();
  const heroHeight = Math.round(Math.min(Math.max(height * 0.6, 420), 600));

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');

  // "All" shows the editorial picks; a category shows the best-rated places in it.
  const featured = useMemo(
    () => (category === 'all' ? featuredPlaces() : placesByCategory(category)),
    [category],
  );
  const trending = useMemo(() => trendingInLome().slice(0, 4), []);
  const eats = useMemo(() => topRestaurants(), []);
  const stays = useMemo(() => topHotels(), []);
  const gems = useMemo(() => hiddenGems().slice(0, 4), []);

  const openDetail = (kind: EntityKind, id: string) => navigation.navigate('Detail', { kind, id });

  return (
    <View className="flex-1 bg-sand">
      {isFocused && <StatusBar style="light" />}
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: TAB_BAR_CLEARANCE + 24 }}
      >
        {/* 1. Hero slider with the brand header floating on top */}
        <View>
          <HeroSlider height={heroHeight} onOpenPlace={(id) => openDetail('place', id)} />
          <HomeHeader />
        </View>

        {/* 2. Universal search, overlapping the hero edge */}
        <View style={readable} className="-mt-7">
          <UniversalSearch
            query={query}
            onChangeQuery={setQuery}
            onOpenHit={(hit) => openDetail(hit.kind, hit.id)}
            onOpenFilters={() => navigation.navigate('Tabs', { screen: 'Explore' })}
          />
        </View>

        {/* 3. Category chips + featured places */}
        <Animated.View entering={enter(0)} className="mt-7">
          <CategoryChips value={category} onChange={setCategory} />
        </Animated.View>

        <Animated.View entering={enter(1)} className="mt-7">
          <SectionHeader
            title={t.home.featured}
            actionLabel={t.home.viewAll}
            onAction={() =>
              navigation.navigate('Tabs', {
                screen: 'Explore',
                params: category === 'all' ? undefined : { category },
              })
            }
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-4 px-5 pb-2">
            {featured.map((place, i) => (
              <Animated.View
                key={`${category}-${place.id}`}
                entering={FadeIn.delay(i * 70).duration(380)}
                exiting={FadeOut.duration(120)}
                layout={LinearTransition.springify().damping(18)}
              >
                <FeaturedPlaceCard place={place} onPress={() => openDetail('place', place.id)} />
              </Animated.View>
            ))}
          </ScrollView>
        </Animated.View>

        {/* 4. The categories */}
        <Animated.View entering={enter(2)} className="mt-9">
          <SectionHeader title={t.vibes.title} subtitle={t.vibes.subtitle} />
          <VibeGrid
            onOpen={(category) => navigation.navigate('Vibe', { category })}
            onOpenMap={() => navigation.navigate('SmartMap', { layer: 'spot' })}
          />
        </Animated.View>

        {/* 5. AI guide entry */}
        <Animated.View entering={enter(3)} className="mt-9">
          <AfiwaCta onAsk={(mood) => navigation.navigate('Tabs', { screen: 'Guide', params: { mood } })} />
        </Animated.View>

        {/* 6. Trending in Lomé */}
        <Animated.View entering={enter(4)} className="mt-10">
          <SectionHeader title={t.home.trending} />
          <View className="gap-3 px-5">
            {trending.map((place, i) => (
              <TrendingRow key={place.id} place={place} rank={i + 1} onPress={() => openDetail('place', place.id)} />
            ))}
          </View>
        </Animated.View>

        {/* 7. Top eats */}
        <Animated.View entering={enter(5)} className="mt-10">
          <SectionHeader
            title={t.home.topEats}
            subtitle={t.home.topEatsSub}
            actionLabel={t.home.viewAll}
            onAction={() => navigation.navigate('Restaurants')}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-4 px-5 pb-3">
            {eats.map((r) => (
              <EatCard key={r.id} restaurant={r} onPress={() => openDetail('restaurant', r.id)} />
            ))}
          </ScrollView>
        </Animated.View>

        {/* 8. Stays */}
        <Animated.View entering={enter(6)} className="mt-8">
          <SectionHeader
            title={t.home.stays}
            subtitle={t.home.staysSub}
            actionLabel={t.home.viewAll}
            onAction={() => navigation.navigate('Hotels')}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-4 px-5 pb-3">
            {stays.map((h) => (
              <StayCard key={h.id} hotel={h} onPress={() => openDetail('hotel', h.id)} />
            ))}
          </ScrollView>
        </Animated.View>

        {/* 9. Hidden gems */}
        <Animated.View entering={enter(7)} className="mt-8">
          <SectionHeader title={t.home.hiddenGems} subtitle={t.home.hiddenGemsSub} />
          <View className="gap-3 px-5">
            {[gems.slice(0, 2), gems.slice(2, 4)].map((row, r) => (
              <View key={r} className="flex-row gap-3">
                {row.map((place) => (
                  <GemTile key={place.id} place={place} onPress={() => openDetail('place', place.id)} />
                ))}
              </View>
            ))}
          </View>
        </Animated.View>

        <View className="mt-10 items-center gap-2">
          <FlagStripe />
          <Text className="font-sans-medium text-[11px] text-ink-400">TogoPulse · Discover Togo</Text>
        </View>
      </ScrollView>
    </View>
  );
}
