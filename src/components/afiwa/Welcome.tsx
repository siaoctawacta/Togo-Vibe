import { ArrowUpRight, Compass, Leaf, Landmark, MapPin, Waves } from 'lucide-react-native';
import { Text, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { useI18n } from '../../i18n/I18nProvider';
import { useLocation } from '../../state/LocationProvider';
import { palette } from '../../theme/palette';
import { shadows } from '../../theme/shadows';
import { AfroPattern } from '../AfroPattern';
import { PressableScale } from '../PressableScale';

const MOOD_ICONS = [Leaf, Waves, Landmark];

/** First screen of a chat: who Afiwa is, mood quick-starts and example questions. */
export function Welcome({ onAsk, onMood, offline }: { onAsk: (text: string) => void; onMood: (mood: string) => void; offline: boolean }) {
  const { t } = useI18n();
  const a = t.afiwa;
  const reduced = useReducedMotion();
  const { status, isUserLocation, request } = useLocation();
  const enter = (i: number) => (reduced ? undefined : FadeInDown.delay(80 + i * 70).springify().damping(18));

  return (
    <View className="gap-5">
      <Animated.View entering={enter(0)} style={shadows.float} className="overflow-hidden rounded-[30px] bg-forest-900 p-6">
        <AfroPattern color={palette.gold.DEFAULT} opacity={0.08} size={34} />
        <View className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-forest-500/40" />
        <Text className="font-display text-[26px] leading-[32px] text-white">{a.greeting}</Text>
        <Text className="mt-2 font-sans text-[14px] leading-[21px] text-white/80">{a.intro}</Text>

        <Text className="mt-5 font-sans-bold text-[11px] uppercase tracking-[2px] text-gold">{a.moodsTitle}</Text>
        <View className="mt-2.5 flex-row flex-wrap gap-2">
          {t.guideCta.moods.map((mood, i) => {
            const Icon = MOOD_ICONS[i] ?? Compass;
            return (
              <PressableScale
                key={mood}
                onPress={() => onMood(mood)}
                accessibilityRole="button"
                className="flex-row items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-2"
              >
                <Icon size={14} color={palette.gold.DEFAULT} />
                <Text className="font-sans-semibold text-[12px] text-white">{mood}</Text>
              </PressableScale>
            );
          })}
        </View>
      </Animated.View>

      <Animated.View entering={enter(1)}>
        <Text className="mb-2.5 px-1 font-sans-bold text-[11px] uppercase tracking-[2px] text-ink-500">{a.tryAsking}</Text>
        <View style={shadows.card} className="overflow-hidden rounded-3xl bg-white">
          {a.starters.map((q, i) => (
            <PressableScale
              key={q}
              onPress={() => onAsk(q)}
              accessibilityRole="button"
              scaleTo={0.98}
              className={`flex-row items-center gap-3 px-4 py-3.5 ${i ? 'border-t border-ink-100' : ''}`}
            >
              <Text className="flex-1 font-sans-medium text-[14px] text-ink-800">{q}</Text>
              <ArrowUpRight size={16} color={palette.forest.DEFAULT} />
            </PressableScale>
          ))}
        </View>
      </Animated.View>

      <Animated.View entering={enter(2)} className="gap-3">
        {!isUserLocation && (
          <PressableScale
            onPress={request}
            disabled={status === 'locating'}
            accessibilityRole="button"
            className="flex-row items-center gap-2 self-start rounded-full bg-white px-3.5 py-2"
            style={shadows.card}
          >
            <MapPin size={14} color={palette.forest.DEFAULT} />
            <Text className="font-sans-semibold text-[12px] text-forest">
              {status === 'denied' || status === 'unavailable' ? a.location.denied : a.location.use}
            </Text>
          </PressableScale>
        )}
        <Text className="px-1 font-sans text-[12px] leading-[17px] text-ink-500">{offline ? a.disclaimerOffline : a.disclaimer}</Text>
      </Animated.View>
    </View>
  );
}
