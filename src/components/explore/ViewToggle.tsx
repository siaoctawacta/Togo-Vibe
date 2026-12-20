import { List, Map as MapIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';

export type ExploreView = 'list' | 'map';

const SEGMENT = 78;

/** Segmented List / Map switch with a sliding thumb. */
export function ViewToggle({ value, onChange }: { value: ExploreView; onChange: (v: ExploreView) => void }) {
  const { t } = useI18n();
  const x = useSharedValue(value === 'list' ? 0 : SEGMENT);

  useEffect(() => {
    x.set(withSpring(value === 'list' ? 0 : SEGMENT, { damping: 18, stiffness: 240 }));
  }, [value, x]);

  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const segments = [
    { id: 'list' as const, label: t.explore.list, Icon: List },
    { id: 'map' as const, label: t.explore.map, Icon: MapIcon },
  ];

  return (
    <View className="flex-row rounded-full bg-white p-1" accessibilityRole="tablist">
      <Animated.View
        style={[{ width: SEGMENT }, thumbStyle]}
        className="absolute bottom-1 left-1 top-1 rounded-full bg-forest-900"
      />
      {segments.map(({ id, label, Icon }) => {
        const active = value === id;
        return (
          <Pressable
            key={id}
            onPress={() => onChange(id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={{ width: SEGMENT }}
            className="h-9 flex-row items-center justify-center gap-1.5"
          >
            <Icon size={15} color={active ? palette.gold.DEFAULT : palette.ink[500]} />
            <Text className={`font-sans-bold text-[12px] ${active ? 'text-white' : 'text-ink-500'}`}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
