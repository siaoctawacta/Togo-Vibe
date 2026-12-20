import { ArrowRight, Sparkles } from 'lucide-react-native';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { shadows } from '../../theme/shadows';
import { AfroPattern } from '../AfroPattern';
import { PressableScale } from '../PressableScale';

/** Entry point to the AI concierge. Mood chips deep-link into a pre-filled chat. */
export function AfiwaCta({ onAsk }: { onAsk: (mood?: string) => void }) {
  const { t } = useI18n();
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1, false);
  }, [pulse]);

  // Expanding "pulse" ring behind the sparkle: the app's namesake motion.
  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - pulse.value),
    transform: [{ scale: 1 + pulse.value * 0.9 }],
  }));

  return (
    <View className="px-5">
      <View style={shadows.float} className="overflow-hidden rounded-[30px] bg-forest-900 p-6">
        <AfroPattern color={palette.gold.DEFAULT} opacity={0.09} size={34} />
        <View className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-forest-500/40" />

        <View className="flex-row items-center gap-3">
          <View className="h-12 w-12 items-center justify-center">
            <Animated.View style={ringStyle} className="absolute h-12 w-12 rounded-full bg-gold" />
            <View className="h-12 w-12 items-center justify-center rounded-full bg-gold">
              <Sparkles size={22} color={palette.forest[900]} strokeWidth={2.4} />
            </View>
          </View>
          <View>
            <Text className="font-sans-bold text-[11px] uppercase tracking-[2px] text-gold">{t.guideCta.eyebrow}</Text>
            <Text className="font-sans text-[12px] text-white/70">{t.guideCta.body}</Text>
          </View>
        </View>

        <Text className="mt-5 font-display text-[25px] leading-[31px] text-white">{t.guideCta.title}</Text>

        <View className="mt-5 flex-row flex-wrap gap-2">
          {t.guideCta.moods.map((mood) => (
            <PressableScale
              key={mood}
              onPress={() => onAsk(mood)}
              accessibilityRole="button"
              className="rounded-full border border-white/20 bg-white/10 px-3.5 py-2"
            >
              <Text className="font-sans-semibold text-[12px] text-white">{mood}</Text>
            </PressableScale>
          ))}
        </View>

        <PressableScale
          onPress={() => onAsk()}
          accessibilityRole="button"
          className="mt-6 h-[52px] flex-row items-center justify-between rounded-full bg-gold pl-6 pr-1.5"
        >
          <Text className="font-sans-bold text-[15px] text-forest-900">{t.guideCta.button}</Text>
          <View className="h-10 w-10 items-center justify-center rounded-full bg-forest-900">
            <ArrowRight size={18} color={palette.gold.DEFAULT} />
          </View>
        </PressableScale>
      </View>
    </View>
  );
}
