import { ChevronUp, MapPinned } from 'lucide-react-native';
import { useEffect, useMemo, useRef } from 'react';
import { FlatList, PanResponder, Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { data } from '../../data';
import { getSubcategory, type SubcategoryId } from '../../data/categories';
import { formatDistance } from '../../data/geo';
import type { MapItem } from '../../data/smartMap';
import type { RegionId, Spot } from '../../data/types';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { shadows } from '../../theme/shadows';
import { hotelSlides } from '../hotels/amenities';
import { cuisineTone, SmartImage } from '../SmartImage';
import { SpotThumb } from '../vibes/SpotThumb';
import { itemColor } from './MapPin';

/** Height of the collapsed sheet (handle, title, region chips), before the safe area. */
export const SHEET_PEEK = 150;
const SPRING = { damping: 24, stiffness: 240, mass: 0.9 };

interface Props {
  /** Slid away while a pin's preview card is showing. */
  hidden: boolean;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  height: number;
  bottomInset: number;
  title: string;
  subtitle: string;
  emptyText: string;
  items: MapItem[];
  distanceKm: (item: MapItem) => number;
  onPick: (item: MapItem) => void;
  onJump: (region: RegionId | 'all') => void;
}

/**
 * Draggable list under the map: what is in view (or the search results),
 * with region shortcuts. Drag or tap the handle to expand or collapse.
 */
export function MapSheet({
  hidden,
  expanded,
  onExpandedChange,
  height,
  bottomInset,
  title,
  subtitle,
  emptyText,
  items,
  distanceKm,
  onPick,
  onJump,
}: Props) {
  const { t, l } = useI18n();
  const m = t.smartMap;
  const collapsedY = height - SHEET_PEEK - bottomInset;
  const target = hidden ? height + 24 : expanded ? 0 : collapsedY;
  const ty = useSharedValue(target);
  const live = useRef({ collapsedY, expanded, onExpandedChange });

  useEffect(() => {
    live.current = { collapsedY, expanded, onExpandedChange };
  }, [collapsedY, expanded, onExpandedChange]);

  useEffect(() => {
    ty.set(withSpring(target, SPRING));
  }, [target, ty]);

  const start = useRef(0);
  // Handlers only run during a drag, never during render.
  const drag = useMemo(() => {
    // eslint-disable-next-line react-hooks/refs
    return PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderGrant: () => {
        start.current = ty.get();
      },
      onPanResponderMove: (_, g) => {
        ty.set(Math.min(live.current.collapsedY, Math.max(0, start.current + g.dy)));
      },
      onPanResponderRelease: (_, g) => {
        const { collapsedY: c, onExpandedChange: change } = live.current;
        const open = g.vy < -0.4 || (g.vy <= 0.4 && ty.get() < c / 2);
        ty.set(withSpring(open ? 0 : c, SPRING));
        change(open);
      },
    });
  }, [ty]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: ty.value }] }));

  return (
    <Animated.View
      style={[style, shadows.float, { height, paddingBottom: bottomInset }]}
      className="absolute bottom-0 left-0 right-0 rounded-t-[30px] bg-sand"
      pointerEvents={hidden ? 'none' : 'auto'}
    >
      <View {...drag.panHandlers}>
        <Pressable
          onPress={() => onExpandedChange(!expanded)}
          accessibilityRole="button"
          accessibilityLabel={expanded ? m.hideList : m.showList}
          accessibilityState={{ expanded }}
          className="px-5 pb-2 pt-2.5"
        >
          <View className="h-1.5 w-11 self-center rounded-full bg-sand-200" />
          <View className="mt-2.5 flex-row items-center gap-3">
            <View className="flex-1">
              <Text className="font-display text-[21px] leading-7 text-ink">{title}</Text>
              <Text numberOfLines={1} className="font-sans text-[12px] text-ink-500">
                {subtitle}
              </Text>
            </View>
            <View
              style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }}
              className="h-9 w-9 items-center justify-center rounded-full bg-white"
            >
              <ChevronUp size={18} color={palette.ink.DEFAULT} />
            </View>
          </View>
        </Pressable>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="items-center gap-2 px-5 pb-3">
          <Text className="mr-1 font-sans-bold text-[11px] uppercase tracking-[1.5px] text-ink-400">{m.jumpTo}</Text>
          <JumpChip label={m.allTogo} onPress={() => onJump('all')} />
          {data.regions.map((r) => (
            <JumpChip key={r.id} label={l(r.name)} onPress={() => onJump(r.id)} />
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={items}
        keyExtractor={(i) => i.key}
        scrollEnabled={expanded}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="px-5 pb-4"
        ItemSeparatorComponent={() => <View className="h-2" />}
        renderItem={({ item }) => <Row item={item} distanceKm={distanceKm(item)} onPress={() => onPick(item)} />}
        ListEmptyComponent={
          <View className="items-center px-6 pt-6">
            <MapPinned size={24} color={palette.ink[400]} />
            <Text className="mt-2 text-center font-sans text-[13px] leading-5 text-ink-500">{emptyText}</Text>
          </View>
        }
      />
    </Animated.View>
  );
}

function JumpChip({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" className="h-9 justify-center rounded-full border border-sand-200 bg-white px-3.5">
      <Text className="font-sans-semibold text-[12px] text-ink-800">{label}</Text>
    </Pressable>
  );
}

function Row({ item, distanceKm, onPress }: { item: MapItem; distanceKm: number; onPress: () => void }) {
  const { t, lang } = useI18n();
  const img =
    item.kind === 'place'
      ? { src: item.entity.images[0], tone: item.entity.category }
      : item.kind === 'restaurant'
        ? { src: item.entity.images[0], tone: cuisineTone(item.entity.cuisine) }
        : item.kind === 'hotel'
          ? hotelSlides(item.entity)[0]
          : null;
  const kindLabel = item.kind === 'spot' ? getSubcategory(item.entity.sub)?.label[lang] : t.smartMap.kinds[item.kind];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${kindLabel}, ${item.city}`}
      className="flex-row items-center gap-3 rounded-2xl bg-white p-2 pr-3"
    >
      {img ? (
        <SmartImage src={img.src} tone={img.tone} iconSize={14} className="h-12 w-12 rounded-xl" />
      ) : (
        <SpotThumb sub={(item.entity as Spot).sub as SubcategoryId} size={48} radius={12} />
      )}
      <View className="flex-1">
        <Text numberOfLines={1} className="font-sans-bold text-[14px] text-ink">
          {item.name}
        </Text>
        <View className="mt-0.5 flex-row items-center gap-1.5">
          <View style={{ backgroundColor: itemColor(item) }} className="h-2 w-2 rounded-full" />
          <Text numberOfLines={1} className="flex-shrink font-sans text-[12px] text-ink-500">
            {kindLabel} · {item.city}
          </Text>
        </View>
      </View>
      <View className="items-end">
        <Text className="font-sans-bold text-[12px] text-forest">{formatDistance(distanceKm)}</Text>
        {item.kind !== 'spot' && item.entity.reviewCount > 0 && <Text className="font-sans text-[11px] text-ink-500">★ {item.entity.ratingAvg.toFixed(1)}</Text>}
      </View>
    </Pressable>
  );
}
