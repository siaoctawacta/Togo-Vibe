import { Search, SlidersHorizontal, X } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';
import { searchAll, type SearchHit } from '../../data';
import type { EntityKind } from '../../data/types';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { shadows } from '../../theme/shadows';
import { PressableScale } from '../PressableScale';
import { SmartImage, type ImageTone } from '../SmartImage';
import { SpotThumb } from '../vibes/SpotThumb';

const kindStyle: Record<EntityKind, { bg: string; text: string; tone: ImageTone }> = {
  place: { bg: 'bg-forest-50', text: 'text-forest', tone: 'nature' },
  restaurant: { bg: 'bg-amber-50', text: 'text-amber', tone: 'restaurant' },
  hotel: { bg: 'bg-lagoon-50', text: 'text-lagoon', tone: 'hotel' },
  spot: { bg: 'bg-vibe-culture-50', text: 'text-vibe-culture-700', tone: 'culture' },
};

interface Props {
  query: string;
  onChangeQuery: (q: string) => void;
  onOpenHit: (hit: SearchHit) => void;
  onOpenFilters: () => void;
}

/** One search box for places, restaurants, hotels and local spots, with live results. */
export function UniversalSearch({ query, onChangeQuery, onOpenHit, onOpenFilters }: Props) {
  const { t, lang } = useI18n();
  const hits = useMemo(() => searchAll(query, 6, lang), [query, lang]);
  const showPanel = query.trim().length >= 2;

  return (
    <View className="px-5">
      <View style={shadows.float} className="h-[58px] flex-row items-center rounded-full bg-white pl-5 pr-1.5">
        <Search size={20} color={palette.ink[500]} />
        <TextInput
          value={query}
          onChangeText={onChangeQuery}
          placeholder={t.home.searchPlaceholder}
          placeholderTextColor={palette.ink[400]}
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel={t.home.searchPlaceholder}
          className="ml-3 h-full flex-1 font-sans-medium text-[15px] text-ink"
          style={{ outlineStyle: 'none' } as object}
        />
        {query.length > 0 && (
          <Pressable
            onPress={() => onChangeQuery('')}
            hitSlop={8}
            accessibilityLabel="Clear search"
            className="mr-1 h-8 w-8 items-center justify-center rounded-full bg-ink-100"
          >
            <X size={16} color={palette.ink[600]} />
          </Pressable>
        )}
        <PressableScale
          onPress={onOpenFilters}
          accessibilityRole="button"
          accessibilityLabel="Filters"
          className="h-[46px] w-[46px] items-center justify-center rounded-full bg-forest"
        >
          <SlidersHorizontal size={19} color="#FFFFFF" />
        </PressableScale>
      </View>

      {showPanel && (
        <Animated.View
          entering={FadeInDown.duration(220)}
          exiting={FadeOut.duration(150)}
          layout={LinearTransition}
          style={shadows.card}
          className="mt-3 overflow-hidden rounded-3xl bg-white p-2"
        >
          {hits.length === 0 ? (
            <Text className="px-3 py-4 font-sans text-[14px] text-ink-500">
              {t.home.noResults.replace('{q}', query.trim())}
            </Text>
          ) : (
            hits.map((hit) => {
              const k = kindStyle[hit.kind];
              return (
                <Pressable
                  key={`${hit.kind}:${hit.id}`}
                  onPress={() => onOpenHit(hit)}
                  className="flex-row items-center gap-3 rounded-2xl px-2 py-2 active:bg-sand"
                >
                  {hit.sub ? (
                    <SpotThumb sub={hit.sub} size={48} radius={12} />
                  ) : (
                    <SmartImage src={hit.image} tone={hit.category ?? k.tone} iconSize={14} className="h-12 w-12 rounded-xl" />
                  )}
                  <View className="flex-1">
                    <Text numberOfLines={1} className="font-sans-semibold text-[14px] text-ink">
                      {hit.title}
                    </Text>
                    <Text numberOfLines={1} className="font-sans text-[12px] capitalize text-ink-500">
                      {hit.subtitle}
                    </Text>
                  </View>
                  <View className={`rounded-full px-2.5 py-1 ${k.bg}`}>
                    <Text className={`font-sans-bold text-[11px] ${k.text}`}>{t.kinds[hit.kind]}</Text>
                  </View>
                </Pressable>
              );
            })
          )}
        </Animated.View>
      )}
    </View>
  );
}
