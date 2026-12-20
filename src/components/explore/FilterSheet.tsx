import { Check, X } from 'lucide-react-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { data } from '../../data';
import { filterPlaces, type PlaceFilters, type SortKey } from '../../data/explore';
import type { LatLng } from '../../data/geo';
import type { PlaceCategory, RegionId } from '../../data/types';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { categoryIcons } from '../home/CategoryChips';
import { PressableScale } from '../PressableScale';

interface Props {
  visible: boolean;
  value: PlaceFilters;
  origin: LatLng;
  onApply: (next: PlaceFilters) => void;
  onClose: () => void;
}

const SORTS: SortKey[] = ['recommended', 'nearest', 'popular'];
const CATEGORIES: PlaceCategory[] = ['nature', 'culture', 'beach', 'adventure'];

const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

/**
 * Bottom-sheet filter drawer. Edits a draft, shows the live result count,
 * and only commits on "Show N places".
 */
export function FilterSheet({ visible, value, origin, onApply, onClose }: Props) {
  const { t, l } = useI18n();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const [draft, setDraft] = useState(value);
  const progress = useSharedValue(0);

  // Open: copy the applied filters into the draft and mount (during render,
  // not in an effect, so there is no extra render pass).
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setDraft(value);
      setMounted(true);
    }
  }

  useEffect(() => {
    if (visible) {
      progress.set(withTiming(1, { duration: 340, easing: Easing.out(Easing.cubic) }));
    } else {
      progress.set(
        withTiming(0, { duration: 220, easing: Easing.in(Easing.quad) }, (finished) => {
          if (finished) scheduleOnRN(setMounted, false);
        }),
      );
    }
  }, [visible, progress]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.value) * height * 0.8 }] }));

  const count = useMemo(() => filterPlaces({ ...draft, query: value.query }, origin).length, [draft, value.query, origin]);
  const regionCounts = useMemo(() => {
    const counts: Partial<Record<RegionId, number>> = {};
    data.places.forEach((p) => (counts[p.region] = (counts[p.region] ?? 0) + 1));
    return counts;
  }, []);

  const applyLabel = count === 0 ? t.explore.showNone : count === 1 ? t.explore.showOne : t.explore.show.replace('{n}', String(count));

  return (
    <Modal visible={mounted} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={backdropStyle} className="absolute inset-0 bg-forest-900/50">
        <Pressable accessibilityLabel="Close filters" onPress={onClose} className="flex-1" />
      </Animated.View>

      <Animated.View
        style={[sheetStyle, { maxHeight: height * 0.88, paddingBottom: Math.max(insets.bottom, 16) }]}
        className="absolute bottom-0 left-0 right-0 rounded-t-[32px] bg-sand"
        accessibilityViewIsModal
      >
        <View className="items-center pt-3">
          <View className="h-1.5 w-11 rounded-full bg-sand-200" />
        </View>
        <View className="flex-row items-center justify-between px-6 pb-2 pt-3">
          <Text className="font-display text-[26px] text-ink">{t.explore.filters}</Text>
          <Pressable
            onPress={onClose}
            accessibilityLabel="Close"
            className="h-10 w-10 items-center justify-center rounded-full bg-white"
          >
            <X size={18} color={palette.ink.DEFAULT} />
          </Pressable>
        </View>

        <ScrollView contentContainerClassName="px-6 pb-4" showsVerticalScrollIndicator={false}>
          <Section title={t.explore.sortBy}>
            {SORTS.map((key) => (
              <Chip
                key={key}
                label={t.explore.sort[key]}
                selected={draft.sort === key}
                onPress={() => setDraft((d) => ({ ...d, sort: key }))}
              />
            ))}
          </Section>

          <Section title={t.explore.regions}>
            {data.regions.map((r) => (
              <Chip
                key={r.id}
                label={l(r.name)}
                count={regionCounts[r.id] ?? 0}
                selected={draft.regions.includes(r.id)}
                onPress={() => setDraft((d) => ({ ...d, regions: toggle(d.regions, r.id) }))}
              />
            ))}
          </Section>

          <Section title={t.explore.types}>
            {CATEGORIES.map((c) => (
              <Chip
                key={c}
                label={t.categories[c]}
                Icon={categoryIcons[c]}
                selected={draft.categories.includes(c)}
                onPress={() => setDraft((d) => ({ ...d, categories: toggle(d.categories, c) }))}
              />
            ))}
          </Section>
        </ScrollView>

        <View className="flex-row items-center gap-3 border-t border-sand-200 px-6 pt-4">
          <Pressable
            onPress={() => setDraft((d) => ({ ...d, regions: [], categories: [], sort: 'recommended' }))}
            className="h-[54px] justify-center px-2"
          >
            <Text className="font-sans-bold text-[14px] text-ink-600 underline">{t.explore.reset}</Text>
          </Pressable>
          <PressableScale
            onPress={() => onApply({ ...draft, query: value.query })}
            disabled={count === 0}
            accessibilityRole="button"
            className={`h-[54px] flex-1 items-center justify-center rounded-full ${count === 0 ? 'bg-ink-200' : 'bg-forest'}`}
          >
            <Text className="font-sans-bold text-[15px] text-white">{applyLabel}</Text>
          </PressableScale>
        </View>
      </Animated.View>
    </Modal>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="mt-5">
      <Text className="mb-3 font-sans-bold text-[12px] uppercase tracking-[1.5px] text-ink-500">{title}</Text>
      <View className="flex-row flex-wrap gap-2.5">{children}</View>
    </View>
  );
}

function Chip({
  label,
  selected,
  onPress,
  count,
  Icon,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  count?: number;
  Icon?: (typeof categoryIcons)[PlaceCategory];
}) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      className={`h-11 flex-row items-center gap-2 rounded-full px-4 ${
        selected ? 'bg-forest-900' : 'border border-sand-200 bg-white'
      }`}
    >
      {selected ? (
        <Check size={15} color={palette.gold.DEFAULT} strokeWidth={3} />
      ) : Icon ? (
        <Icon size={15} color={palette.forest.DEFAULT} />
      ) : null}
      <Text className={`font-sans-semibold text-[13px] ${selected ? 'text-white' : 'text-ink'}`}>{label}</Text>
      {count !== undefined && (
        <Text className={`font-sans-bold text-[11px] ${selected ? 'text-gold' : 'text-ink-400'}`}>{count}</Text>
      )}
    </PressableScale>
  );
}
