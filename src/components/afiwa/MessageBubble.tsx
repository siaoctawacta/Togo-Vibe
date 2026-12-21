import { CircleAlert, Sparkles, Square, Volume2, WifiOff } from 'lucide-react-native';
import { useEffect } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import type { ChatMessage } from '../../afiwa/AfiwaProvider';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { shadows } from '../../theme/shadows';
import { PressableScale } from '../PressableScale';
import { ListingCards } from './ListingCards';
import { Markdown } from './Markdown';

function Dot({ delay }: { delay: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.set(withDelay(delay, withRepeat(withSequence(withTiming(-4, { duration: 280 }), withTiming(0, { duration: 280 })), -1, false)));
  }, [delay, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={style} className="h-2 w-2 rounded-full bg-forest-500" />;
}

/** Three bouncing dots while Afiwa thinks. */
export function TypingDots() {
  return (
    <View className="flex-row items-center gap-1.5 py-1.5" accessibilityLabel="Afiwa is typing">
      <Dot delay={0} />
      <Dot delay={140} />
      <Dot delay={280} />
    </View>
  );
}

/** Afiwa's small avatar beside her messages. */
export function AfiwaMark({ size = 30 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size }} className="items-center justify-center rounded-full bg-forest-900">
      <Sparkles size={size * 0.5} color={palette.gold.DEFAULT} strokeWidth={2.4} />
    </View>
  );
}

interface Props {
  message: ChatMessage;
  speaking: boolean;
  onSpeak: () => void;
  /** Follow-up chips (only under the latest answer). */
  showSuggestions: boolean;
  onSuggestion: (text: string) => void;
}

export function MessageBubble({ message: m, speaking, onSpeak, showSuggestions, onSuggestion }: Props) {
  const { t } = useI18n();
  const reduced = useReducedMotion();
  const entering = reduced ? undefined : FadeInDown.springify().damping(20).stiffness(180);

  if (m.role === 'user') {
    return (
      <Animated.View entering={entering} className="max-w-[85%] self-end rounded-3xl rounded-br-md bg-forest px-4 py-3">
        <Text className="font-sans-medium text-[15px] leading-[21px] text-white">{m.text}</Text>
      </Animated.View>
    );
  }

  const n = t.afiwa.notices;
  const notice = m.notice ? n[m.notice] : undefined;
  const done = m.status === 'done' || m.status === 'stopped';
  const working = !done && !m.text;

  return (
    <Animated.View entering={entering} className="gap-2">
      <View className="flex-row items-end gap-2">
        <AfiwaMark />
        <View style={shadows.card} className="max-w-[86%] flex-shrink rounded-3xl rounded-bl-md bg-white px-4 py-3">
          {notice ? (
            <View className={`mb-2.5 flex-row items-start gap-2 rounded-2xl px-3 py-2 ${m.notice === 'refusal' ? 'bg-scarlet-50' : 'bg-amber-50'}`}>
              {m.notice === 'fellBack' ? (
                <WifiOff size={14} color={palette.amber[700]} style={{ marginTop: 2 }} />
              ) : (
                <CircleAlert size={14} color={m.notice === 'refusal' ? palette.scarlet.DEFAULT : palette.amber[700]} style={{ marginTop: 2 }} />
              )}
              <Text className={`flex-1 font-sans-medium text-[12px] leading-[17px] ${m.notice === 'refusal' ? 'text-scarlet' : 'text-amber-700'}`}>{notice}</Text>
            </View>
          ) : null}

          {working ? (
            m.tool ? (
              <View className="flex-row items-center gap-2 py-1" accessibilityLiveRegion="polite">
                <ActivityIndicator size="small" color={palette.forest.DEFAULT} />
                <Text className="font-sans-medium text-[13px] text-ink-500">{t.afiwa.tools[m.tool]}</Text>
              </View>
            ) : (
              <TypingDots />
            )
          ) : m.text ? (
            <Markdown text={m.text} />
          ) : m.status === 'stopped' ? (
            <Text className="font-sans text-[14px] text-ink-500">{t.afiwa.stopped}</Text>
          ) : null}

          {!working && m.tool && !done ? (
            <View className="mt-2 flex-row items-center gap-2">
              <ActivityIndicator size="small" color={palette.forest.DEFAULT} />
              <Text className="font-sans-medium text-[12px] text-ink-500">{t.afiwa.tools[m.tool]}</Text>
            </View>
          ) : null}

          {done && m.text ? (
            <View className="mt-2.5 flex-row items-center justify-between gap-3">
              {m.source === 'offline' ? (
                <View className="flex-row items-center gap-1 rounded-full bg-sand-100 px-2 py-0.5">
                  <WifiOff size={10} color={palette.ink[500]} />
                  <Text className="font-sans-bold text-[10px] text-ink-500">{t.afiwa.offlineBadge}</Text>
                </View>
              ) : m.status === 'stopped' ? (
                <Text className="font-sans-medium text-[11px] text-ink-500">{t.afiwa.stopped}</Text>
              ) : (
                <View />
              )}
              <Pressable
                onPress={onSpeak}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={speaking ? t.afiwa.stopListening : t.afiwa.listen}
                className="flex-row items-center gap-1.5 rounded-full bg-forest-50 px-2.5 py-1"
              >
                {speaking ? <Square size={11} color={palette.forest.DEFAULT} fill={palette.forest.DEFAULT} /> : <Volume2 size={13} color={palette.forest.DEFAULT} />}
                <Text className="font-sans-bold text-[11px] text-forest">{speaking ? t.afiwa.stopListening : t.afiwa.listen}</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>

      {m.refs.length ? (
        <View className="pl-[38px]">
          <ListingCards refs={m.refs} />
        </View>
      ) : null}

      {showSuggestions && m.suggestions.length ? (
        <View className="flex-row flex-wrap gap-2 pl-[38px]">
          {m.suggestions.map((s) => (
            <PressableScale
              key={s}
              onPress={() => onSuggestion(s)}
              accessibilityRole="button"
              className="rounded-full border border-forest/20 bg-white px-3.5 py-2"
            >
              <Text className="font-sans-semibold text-[12px] text-forest">{s}</Text>
            </PressableScale>
          ))}
        </View>
      ) : null}
    </Animated.View>
  );
}
