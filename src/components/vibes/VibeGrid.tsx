import { LinearGradient } from 'expo-linear-gradient';
import { ChevronRight, Map as MapIcon } from 'lucide-react-native';
import { Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { CATEGORIES, type CategoryId } from '../../data/categories';
import { categoryCount } from '../../data/spots';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { AfroPattern } from '../AfroPattern';
import { PressableScale } from '../PressableScale';
import { categoryIcons, subIcons, vibeColors } from './icons';
import { VibeBadge } from './VibeBadge';

const COUNTS = Object.fromEntries(CATEGORIES.map((c) => [c.id, categoryCount(c.id)])) as Record<CategoryId, number>;

interface Props {
  onOpen: (category: CategoryId) => void;
  onOpenMap: () => void;
}

/**
 * "Explore by vibe": the seven categories as tiles (two per row) plus an
 * "all on the map" tile. Tiles slide in one after another and each icon pops,
 * wiggles, then drifts gently.
 */
export function VibeGrid({ onOpen, onOpenMap }: Props) {
  const { t, lang } = useI18n();
  const v = t.vibes;
  const tiles = [...CATEGORIES.map((c) => c.id), 'map' as const];

  return (
    <View className="flex-row flex-wrap gap-3 px-5">
      {tiles.map((id, i) => {
        const enter = FadeInDown.delay(80 + i * 70).duration(480).springify().damping(16);
        if (id === 'map') {
          return (
            <Animated.View key={id} entering={enter} className="w-[48%] grow">
              <PressableScale
                onPress={onOpenMap}
                accessibilityRole="button"
                accessibilityLabel={`${v.mapTile}. ${v.mapTileSub}`}
                className="h-[118px] overflow-hidden rounded-3xl bg-forest-900 p-3.5"
              >
                <AfroPattern color={palette.gold.DEFAULT} opacity={0.12} size={22} />
                <VibeBadge Icon={MapIcon} bg={palette.gold.DEFAULT} color={palette.forest[900]} size={42} enterDelay={160 + i * 70} float />
                <Text className="mt-auto font-sans-bold text-[14px] text-white">{v.mapTile}</Text>
                <Text numberOfLines={1} className="font-sans text-[11px] text-white/70">
                  {v.mapTileSub}
                </Text>
              </PressableScale>
            </Animated.View>
          );
        }
        const cat = CATEGORIES.find((c) => c.id === id)!;
        const c = vibeColors(id);
        const n = COUNTS[id];
        return (
          <Animated.View key={id} entering={enter} className="w-[48%] grow">
            <PressableScale
              onPress={() => onOpen(id)}
              accessibilityRole="button"
              accessibilityLabel={`${cat.label[lang]}, ${(n === 1 ? v.countOne : v.count).replace('{n}', String(n))}`}
              className="h-[118px] overflow-hidden rounded-3xl p-3.5"
              style={{ backgroundColor: c.tint }}
            >
              <LinearGradient
                colors={[`${c.solid}00`, `${c.solid}1F`]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
              />
              <View className="flex-row items-start justify-between">
                <VibeBadge Icon={categoryIcons[id]} bg={c.solid} color="#FFFFFF" size={42} enterDelay={160 + i * 70} float />
                {/* The four subcategories as a little icon cluster. */}
                <View className="w-[52px] flex-row flex-wrap justify-end gap-1">
                  {cat.subs.map((s) => {
                    const Icon = subIcons[s.id];
                    return (
                      <View key={s.id} className="h-[22px] w-[22px] items-center justify-center rounded-full bg-white/80">
                        <Icon size={12} color={c.solid} strokeWidth={2.2} />
                      </View>
                    );
                  })}
                </View>
              </View>
              <Text numberOfLines={1} style={{ color: c.text }} className="mt-auto font-sans-bold text-[14px]">
                {cat.label[lang]}
              </Text>
              <View className="flex-row items-center">
                <Text numberOfLines={1} className="flex-1 font-sans-medium text-[11px] text-ink-500">
                  {(n === 1 ? v.countOne : v.count).replace('{n}', String(n))}
                </Text>
                <ChevronRight size={14} color={c.solid} />
              </View>
            </PressableScale>
          </Animated.View>
        );
      })}
    </View>
  );
}
