import { useFocusEffect } from '@react-navigation/native';
import * as Speech from 'expo-speech';
import { Headphones, Pause, Play } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useI18n } from '../../i18n/I18nProvider';
import { SPEECH_RATES, useSettings } from '../../state/SettingsProvider';
import { palette } from '../../theme/palette';
import { AfroPattern } from '../AfroPattern';
import { PressableScale } from '../PressableScale';

/** Speech rate and the matching reading speed used to estimate progress. */
const CHARS_PER_SECOND = 14;

/**
 * Audio guide toggle: reads the place's story aloud with the device's
 * text-to-speech voice (works offline, in English or French), with a live
 * caption and progress bar. Recorded tours are a Pro Pass feature.
 */
export function AudioGuide({ text }: { text: string }) {
  const { t, lang } = useI18n();
  const RATE = SPEECH_RATES[useSettings().settings.speechRate];
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const progress = useSharedValue(0);
  const startedAt = useRef(0);
  const boundary = useRef<number | null>(null);

  // Sentences with their start offsets, for the live caption.
  const sentences = useMemo(() => {
    const out: { start: number; text: string }[] = [];
    const re = /[^.!?]+[.!?]+\s*/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) out.push({ start: m.index, text: m[0].trim() });
    return out.length ? out : [{ start: 0, text }];
  }, [text]);
  const minutes = Math.max(1, Math.round(text.length / CHARS_PER_SECOND / RATE / 60));

  // Each playback gets an id, so callbacks from an earlier utterance are ignored.
  const session = useRef(0);

  const reset = useCallback(() => {
    setPlaying(false);
    setPosition(0);
    boundary.current = null;
    progress.set(withTiming(0, { duration: 250 }));
  }, [progress]);

  const stop = useCallback(() => {
    session.current += 1;
    Speech.stop();
    reset();
  }, [reset]);

  const play = () => {
    stop();
    const id = session.current;
    const end = () => {
      if (session.current === id) reset();
    };
    startedAt.current = Date.now();
    setPlaying(true);
    Speech.speak(text, {
      language: lang === 'fr' ? 'fr-FR' : 'en-US',
      rate: RATE,
      // Word-level position where the platform reports it (iOS, Android, most browsers).
      onBoundary: (e: { charIndex: number }) => {
        if (session.current === id) boundary.current = e.charIndex;
      },
      onDone: end,
      onStopped: end,
      onError: end,
    });
  };

  // Advance the caption and progress bar from the spoken position,
  // or from elapsed time where the platform doesn't report it.
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      const estimated = ((Date.now() - startedAt.current) / 1000) * CHARS_PER_SECOND * RATE;
      const pos = Math.min(text.length, boundary.current ?? estimated);
      setPosition(pos);
      progress.set(withTiming(pos / text.length, { duration: 400, easing: Easing.linear }));
      // Safety net if the platform never reports the end.
      if (boundary.current === null && estimated > text.length * 1.15) stop();
    }, 400);
    return () => clearInterval(id);
  }, [playing, text, progress, stop, RATE]);

  // Never keep talking after leaving the screen or switching language.
  useFocusEffect(useCallback(() => () => stop(), [stop]));
  useEffect(() => stop, [lang, stop]);

  const caption = [...sentences].reverse().find((s) => s.start <= position)?.text ?? sentences[0].text;
  const bar = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  return (
    <View className="overflow-hidden rounded-3xl bg-forest-900 p-4">
      <View className="absolute inset-0 opacity-50">
        <AfroPattern />
      </View>
      <View className="flex-row items-center gap-3.5">
        <PressableScale
          onPress={playing ? stop : play}
          accessibilityRole="togglebutton"
          accessibilityLabel={playing ? t.place.audio.stop : t.place.audio.play}
          accessibilityState={{ checked: playing }}
          className="h-14 w-14 items-center justify-center rounded-full bg-gold"
        >
          {playing ? (
            <Pause size={22} color={palette.forest[900]} fill={palette.forest[900]} />
          ) : (
            <Play size={22} color={palette.forest[900]} fill={palette.forest[900]} style={{ marginLeft: 3 }} />
          )}
        </PressableScale>
        <View className="flex-1">
          <View className="flex-row items-center gap-1.5">
            <Headphones size={13} color={palette.gold.DEFAULT} />
            <Text className="font-sans-bold text-[11px] uppercase tracking-[1.5px] text-gold">
              {playing ? t.place.audio.playing : t.place.audio.title}
            </Text>
          </View>
          <Text className="mt-0.5 font-sans-semibold text-[14px] text-white">
            {t.place.audio.subtitle.replace('{min}', String(minutes))}
          </Text>
        </View>
        <Equalizer playing={playing} />
      </View>

      {playing && (
        <Animated.View entering={FadeIn.duration(250)} className="mt-3.5">
          <View className="h-1 overflow-hidden rounded-full bg-white/15">
            <Animated.View style={bar} className="h-full rounded-full bg-gold" />
          </View>
          <Animated.Text
            key={caption}
            entering={FadeIn.duration(300)}
            numberOfLines={3}
            className="mt-3 font-sans text-[13px] leading-5 text-white/85"
          >
            {caption}
          </Animated.Text>
        </Animated.View>
      )}
      <Text className="mt-3 font-sans text-[11px] leading-4 text-white/55">{t.place.audio.note}</Text>
    </View>
  );
}

const BARS = [0.55, 1, 0.7, 0.9];

function Equalizer({ playing }: { playing: boolean }) {
  return (
    <View className="h-7 flex-row items-end gap-[3px]" accessibilityElementsHidden importantForAccessibility="no">
      {BARS.map((peak, i) => (
        <Bar key={i} peak={peak} delay={i * 110} playing={playing} />
      ))}
    </View>
  );
}

function Bar({ peak, delay, playing }: { peak: number; delay: number; playing: boolean }) {
  const h: SharedValue<number> = useSharedValue(0.25);
  useEffect(() => {
    if (playing) {
      h.set(
        withDelay(
          delay,
          withRepeat(withSequence(withTiming(peak, { duration: 320 }), withTiming(0.2, { duration: 320 })), -1, true),
        ),
      );
    } else {
      cancelAnimation(h);
      h.set(withTiming(0.25, { duration: 200 }));
    }
  }, [playing, peak, delay, h]);
  const style = useAnimatedStyle(() => ({ height: `${h.value * 100}%` }));
  return <Animated.View style={style} className="w-[4px] rounded-full bg-gold" />;
}
