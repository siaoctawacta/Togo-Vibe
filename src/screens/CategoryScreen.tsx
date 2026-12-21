import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, Map as MapIcon, Search, SearchX, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInRight, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AfroPattern } from '../components/AfroPattern';
import { PressableScale } from '../components/PressableScale';
import { categoryIcons, subIcons, vibeColors } from '../components/vibes/icons';
import { VibeBadge } from '../components/vibes/VibeBadge';
import { VibeRow } from '../components/vibes/VibeRow';
import { getCategory, type SubcategoryId } from '../data/categories';
import { haversineKm } from '../data/geo';
import { filterListings, listingsInSub, type VibeListing } from '../data/spots';
import { useI18n } from '../i18n/I18nProvider';
import type { RootStackParamList } from '../navigation/types';
import { useLocation } from '../state/LocationProvider';
import { readable } from '../theme/layout';
import { palette } from '../theme/palette';
import { shadows } from '../theme/shadows';

/**
 * One category ("Food & Drink", "Culture & Heritage"…): a coloured header with
 * its animated icon, the four subcategories as chips, a search box, and every
 * listing in it: TogoPulse picks first, then events and landmarks, then open data.
 */
export function CategoryScreen() {
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Vibe'>>();
  const insets = useSafeAreaInsets();
  const { t, lang } = useI18n();
  const v = t.vibes;
  const { origin } = useLocation();

  const cat = getCategory(params.category);
  const c = vibeColors(cat.id);
  const [sub, setSub] = useState<SubcategoryId | 'all'>(params.sub ?? 'all');
  const [query, setQuery] = useState('');

  const listings = useMemo(() => filterListings(cat.id, sub, query, lang), [cat.id, sub, query, lang]);
  const total = useMemo(() => filterListings(cat.id, 'all', '', lang).length, [cat.id, lang]);
  const countLabel = (n: number) => (n === 1 ? v.countOne : v.count).replace('{n}', String(n));

  const open = (x: VibeListing) => navigation.navigate('Detail', { kind: x.kind, id: x.id });

  const header = (
    <View>
      {/* Coloured hero with the category's icon */}
      <View style={{ paddingTop: insets.top + 64 }} className="overflow-hidden rounded-b-4xl px-5 pb-7">
        <LinearGradient colors={[c.solid, c.text]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <AfroPattern opacity={0.1} size={30} />
        <View className="flex-row items-center gap-4">
          <VibeBadge
            Icon={categoryIcons[cat.id]}
            bg="#FFFFFF"
            color={c.solid}
            haloColor="#FFFFFF"
            size={68}
            enterDelay={80}
            float
            halo
          />
          <View className="flex-1">
            <Animated.Text
              entering={FadeInRight.delay(120).duration(420)}
              accessibilityRole="header"
              className="font-display text-[28px] leading-8 text-white"
            >
              {cat.label[lang]}
            </Animated.Text>
            <Animated.Text entering={FadeInRight.delay(200).duration(420)} className="mt-1 font-sans text-[13px] text-white/85">
              {cat.tagline[lang]}
            </Animated.Text>
          </View>
        </View>
        <Animated.Text entering={FadeIn.delay(300)} className="mt-4 font-sans-semibold text-[12px] uppercase tracking-wider text-white/80">
          {countLabel(total)}
        </Animated.Text>
      </View>

      {/* Subcategory chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        className="-mt-5"
        contentContainerClassName="gap-2 px-5 pb-2 pt-0.5"
      >
        {(['all', ...cat.subs.map((s) => s.id)] as const).map((id, i) => {
          const on = sub === id;
          const Icon = id === 'all' ? categoryIcons[cat.id] : subIcons[id];
          const label = id === 'all' ? v.all : cat.subs.find((s) => s.id === id)!.label[lang];
          const n = id === 'all' ? total : listingsInSub(id).length;
          return (
            <Animated.View key={id} entering={FadeInRight.delay(160 + i * 70).duration(380)} layout={LinearTransition.springify().damping(18)}>
              <PressableScale
                onPress={() => setSub(id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${label}, ${countLabel(n)}`}
                style={[shadows.card, { backgroundColor: on ? c.solid : '#FFFFFF' }]}
                className="h-11 flex-row items-center gap-2 rounded-full pl-1.5 pr-3.5"
              >
                {/* Re-keyed on selection so the icon pops again when chosen. */}
                <VibeBadge
                  key={on ? 'on' : 'off'}
                  Icon={Icon}
                  bg={on ? 'rgba(255,255,255,0.22)' : c.tint}
                  color={on ? '#FFFFFF' : c.solid}
                  size={32}
                  enterDelay={on ? 0 : undefined}
                />
                <Text className={`font-sans-semibold text-[13px] ${on ? 'text-white' : 'text-ink-800'}`}>{label}</Text>
                <Text style={{ color: on ? palette.gold.DEFAULT : c.text }} className="font-sans-bold text-[11px]">
                  {n}
                </Text>
              </PressableScale>
            </Animated.View>
          );
        })}
      </ScrollView>

      {/* Search inside the category */}
      <View className="mt-3 px-5">
        <View style={shadows.card} className="h-12 flex-row items-center rounded-full bg-white pl-4 pr-1.5">
          <Search size={17} color={palette.ink[500]} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={v.searchPlaceholder.replace('{name}', cat.label[lang])}
            placeholderTextColor={palette.ink[400]}
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel={v.searchPlaceholder.replace('{name}', cat.label[lang])}
            className="ml-2 h-full flex-1 font-sans-medium text-[14px] text-ink"
            style={{ outlineStyle: 'none' } as object}
          />
          {query.length > 0 && (
            <Pressable
              onPress={() => setQuery('')}
              accessibilityRole="button"
              accessibilityLabel={t.smartMap.clearSearch}
              hitSlop={8}
              className="h-8 w-8 items-center justify-center rounded-full bg-ink-100"
            >
              <X size={15} color={palette.ink[600]} />
            </Pressable>
          )}
        </View>
        <Animated.Text key={`${sub}-${listings.length}`} entering={FadeIn.duration(220)} className="mt-3 font-sans text-[12px] text-ink-500">
          {countLabel(listings.length)}
        </Animated.Text>
      </View>
    </View>
  );

  return (
    <View className="flex-1 bg-sand">
      <StatusBar style="light" />
      <FlatList
        data={listings}
        keyExtractor={(x) => x.key}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        initialNumToRender={10}
        contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
        ItemSeparatorComponent={() => <View className="h-3" />}
        renderItem={({ item, index }) => (
          <Animated.View
            // Re-keyed per subcategory so switching chips replays the cascade.
            key={`${sub}-${item.key}`}
            entering={index < 8 ? FadeInDown.delay(index * 55).duration(380) : undefined}
            style={readable}
            className="px-5"
          >
            <VibeRow listing={item} hideSub={sub !== 'all'} distanceKm={haversineKm(origin, item.location)} onPress={() => open(item)} />
          </Animated.View>
        )}
        ListEmptyComponent={
          <View className="mx-5 mt-2 items-center rounded-3xl bg-white px-6 py-8">
            <View style={{ backgroundColor: c.tint }} className="h-14 w-14 items-center justify-center rounded-full">
              <SearchX size={24} color={c.solid} />
            </View>
            <Text className="mt-3 font-sans-bold text-[15px] text-ink">{query ? v.noMatches : v.empty}</Text>
            {!query && <Text className="mt-1 text-center font-sans text-[13px] leading-5 text-ink-500">{v.emptyBody}</Text>}
          </View>
        }
        ListFooterComponent={<Text className="mx-6 mt-6 text-center font-sans text-[11px] leading-4 text-ink-400">{v.footnote}</Text>}
      />

      {/* Floating back button over the hero */}
      <View style={{ top: insets.top + 8 }} className="absolute left-4">
        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel={v.back}
          className="h-11 w-11 items-center justify-center rounded-full bg-white/25"
        >
          <ChevronLeft size={22} color="#FFFFFF" />
        </Pressable>
      </View>

      {/* Show the current selection on the Smart Map */}
      {listings.length > 0 && (
        <Animated.View entering={FadeInDown.delay(500).springify()} style={{ bottom: insets.bottom + 18 }} className="absolute self-center">
          <PressableScale
            onPress={() =>
              navigation.navigate('SmartMap', { vibe: { category: cat.id, sub: sub === 'all' ? undefined : sub } })
            }
            accessibilityRole="button"
            style={shadows.float}
            className="h-12 flex-row items-center gap-2 rounded-full bg-forest-900 px-5"
          >
            <MapIcon size={17} color={palette.gold.DEFAULT} />
            <Text className="font-sans-bold text-[14px] text-white">{v.showOnMap}</Text>
          </PressableScale>
        </Animated.View>
      )}
    </View>
  );
}
