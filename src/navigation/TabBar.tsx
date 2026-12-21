import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Compass, House, Sparkles, UserRound, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, Text, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../i18n/I18nProvider';
import { palette } from '../theme/palette';
import { shadows } from '../theme/shadows';
import type { TabParamList } from './types';

const BAR_HEIGHT = 68;
/** Bottom padding scrollable screens need so content can clear the floating bar. */
export const TAB_BAR_CLEARANCE = BAR_HEIGHT + 40;

const icons: Record<keyof TabParamList, LucideIcon> = {
  Home: House,
  Explore: Compass,
  Guide: Sparkles,
  Profile: UserRound,
};

/** Floating pill tab bar: the active tab expands into a gold capsule with its label. */
/** Whether the on-screen keyboard is open (the bar steps aside so chat composers sit right above the keys). */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const keyboardOpen = useKeyboardOpen();
  const labels: Record<keyof TabParamList, string> = {
    Home: t.tabs.home,
    Explore: t.tabs.explore,
    Guide: t.tabs.guide,
    Profile: t.tabs.profile,
  };

  if (keyboardOpen) return null;

  return (
    <View
      pointerEvents="box-none"
      className="absolute left-0 right-0 items-center px-5"
      style={{ bottom: Math.max(insets.bottom, 12) + 4 }}
    >
      <View
        style={[shadows.tabBar, { height: BAR_HEIGHT }]}
        className="w-full max-w-[440px] flex-row items-center justify-between rounded-full bg-forest-900 px-2"
        accessibilityRole="tablist"
      >
        {state.routes.map((route, index) => {
          const name = route.name as keyof TabParamList;
          const Icon = icons[name];
          const focused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={labels[name]}
              className={focused ? '' : 'flex-1 items-center'}
            >
              <Animated.View
                layout={LinearTransition.springify().damping(20).stiffness(220)}
                className={`h-[52px] flex-row items-center justify-center rounded-full ${
                  focused ? 'gap-2 bg-gold px-5' : 'w-[52px]'
                }`}
              >
                <Icon
                  size={22}
                  color={focused ? palette.forest[900] : 'rgba(255,255,255,0.62)'}
                  strokeWidth={focused ? 2.4 : 2}
                />
                {focused && (
                  <Animated.View entering={FadeIn.duration(220)}>
                    <Text className="font-sans-bold text-[13px] text-forest-900">{labels[name]}</Text>
                  </Animated.View>
                )}
              </Animated.View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
