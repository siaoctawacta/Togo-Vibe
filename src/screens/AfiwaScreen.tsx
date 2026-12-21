import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useIsFocused, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import * as Speech from 'expo-speech';
import { StatusBar } from 'expo-status-bar';
import { ArrowUp, MapPin, SquarePen, Square, Sparkles } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedKeyboard,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAfiwa, type ChatMessage } from '../afiwa/AfiwaProvider';
import { SPEECH_RATES, useSettings } from '../state/SettingsProvider';
import { AFIWA_LIMITS } from '../afiwa/spec';
import { plainText } from '../components/afiwa/Markdown';
import { MessageBubble } from '../components/afiwa/MessageBubble';
import { Welcome } from '../components/afiwa/Welcome';
import { useI18n } from '../i18n/I18nProvider';
import type { TabParamList } from '../navigation/types';
import { useLocation } from '../state/LocationProvider';
import { readable } from '../theme/layout';
import { palette } from '../theme/palette';
import { shadows } from '../theme/shadows';

/** Height of the floating tab bar (see TabBar.tsx) plus a gap. */
const TAB_BAR_SPACE = 68 + 10;

function HeaderAvatar({ busy }: { busy: boolean }) {
  const reduced = useReducedMotion();
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.set(busy && !reduced ? withRepeat(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }), -1, false) : withTiming(0, { duration: 200 }));
  }, [busy, reduced, pulse]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - pulse.value) * (pulse.value > 0 ? 1 : 0), transform: [{ scale: 1 + pulse.value * 0.8 }] }));
  return (
    <View className="h-12 w-12 items-center justify-center">
      <Animated.View style={ring} className="absolute h-12 w-12 rounded-full bg-gold" />
      <View className="h-12 w-12 items-center justify-center rounded-full bg-forest-900">
        <Sparkles size={22} color={palette.gold.DEFAULT} strokeWidth={2.4} />
      </View>
    </View>
  );
}

export function AfiwaScreen() {
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { t, lang } = useI18n();
  const a = t.afiwa;
  const { messages, busy, mode, unreachable, send, stop, reset } = useAfiwa();
  const { settings } = useSettings();
  const { isUserLocation, status: locStatus, request } = useLocation();
  const [draft, setDraft] = useState('');
  const [speaking, setSpeaking] = useState<string | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const atBottom = useRef(true);
  const lastY = useRef(0);

  // A mood tapped on Home ("Beach day") arrives as a route param: ask it once, then clear it.
  const route = useRoute<RouteProp<TabParamList, 'Guide'>>();
  const navigation = useNavigation<BottomTabNavigationProp<TabParamList, 'Guide'>>();
  const mood = route.params?.mood;
  useEffect(() => {
    if (!mood) return;
    send(a.moodPrompt.replace('{mood}', mood));
    navigation.setParams({ mood: undefined });
  }, [mood, a.moodPrompt, send, navigation]);

  // Stop reading aloud when leaving the tab.
  useEffect(() => {
    if (!focused) Speech.stop();
  }, [focused]);
  useEffect(() => () => void Speech.stop(), []);

  const keyboard = useAnimatedKeyboard();
  const closedOffset = Math.max(insets.bottom, 12) + 4 + TAB_BAR_SPACE;
  const composerStyle = useAnimatedStyle(() => ({ paddingBottom: Math.max(keyboard.height.value + 10, closedOffset) }));

  const submit = (text = draft) => {
    if (!text.trim() || busy) return;
    send(text);
    setDraft('');
    atBottom.current = true;
  };

  const onSpeak = (m: ChatMessage) => {
    Speech.stop();
    if (speaking === m.id) return setSpeaking(null);
    const done = () => setSpeaking((cur) => (cur === m.id ? null : cur));
    Speech.speak(plainText(m.text), { language: lang === 'fr' ? 'fr-FR' : 'en-US', rate: SPEECH_RATES[settings.speechRate], onDone: done, onStopped: done, onError: done });
    setSpeaking(m.id);
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const y = contentOffset.y;
    // Follow the answer until the traveler scrolls up to read; a fast-growing answer
    // that outruns the scroll animation must not count as "scrolled away".
    if (y + layoutMeasurement.height >= contentSize.height - 80) atBottom.current = true;
    else if (y < lastY.current - 4) atBottom.current = false;
    lastY.current = y;
  };

  const lastAfiwa = [...messages].reverse().find((m) => m.role === 'afiwa');

  // Settings › Afiwa › "Read answers aloud": speak each answer once it is complete.
  const wasBusy = useRef(busy);
  useEffect(() => {
    const finished = wasBusy.current && !busy;
    wasBusy.current = busy;
    if (!finished || !settings.autoRead || !focused || !lastAfiwa?.text.trim()) return;
    Speech.stop();
    const id = lastAfiwa.id;
    const done = () => setSpeaking((cur) => (cur === id ? null : cur));
    Speech.speak(plainText(lastAfiwa.text), { language: lang === 'fr' ? 'fr-FR' : 'en-US', rate: SPEECH_RATES[settings.speechRate], onDone: done, onStopped: done, onError: done });
    setSpeaking(id);
  }, [busy, settings.autoRead, settings.speechRate, focused, lastAfiwa, lang]);
  const statusText = mode === 'offline' ? a.status.offline : unreachable ? a.status.unreachable : a.status.ai;
  const statusDot = mode === 'ai' && !unreachable ? 'bg-forest-500' : 'bg-amber';

  return (
    <View className="flex-1 bg-sand">
      {focused && <StatusBar style="dark" />}

      {/* Header */}
      <View style={{ paddingTop: insets.top + 8 }} className="flex-row items-center gap-3 border-b border-ink-100 bg-sand px-5 pb-3">
        <HeaderAvatar busy={busy} />
        <View className="flex-1">
          <Text className="font-display text-[24px] leading-[28px] text-ink">Afiwa</Text>
          <View className="mt-0.5 flex-row items-center gap-1.5">
            <View className={`h-2 w-2 rounded-full ${statusDot}`} />
            <Text numberOfLines={1} className="flex-1 font-sans-medium text-[12px] text-ink-500">
              {statusText}
            </Text>
          </View>
        </View>
        {messages.length > 0 && (
          <Pressable
            onPress={() => {
              Speech.stop();
              setSpeaking(null);
              reset();
              atBottom.current = true;
              scroll.current?.scrollTo({ y: 0, animated: false });
            }}
            accessibilityRole="button"
            accessibilityLabel={a.newChat}
            hitSlop={8}
            className="h-11 w-11 items-center justify-center rounded-full bg-white"
            style={shadows.card}
          >
            <SquarePen size={19} color={palette.forest.DEFAULT} />
          </Pressable>
        )}
      </View>

      {/* Conversation */}
      <ScrollView
        ref={scroll}
        className="flex-1"
        contentContainerClassName="gap-4 px-5 pt-4"
        contentContainerStyle={[{ paddingBottom: 16 }, readable]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onScroll={onScroll}
        scrollEventThrottle={64}
        onContentSizeChange={() => {
          // Follow the conversation; the welcome view stays at the top so the greeting shows.
          if (messages.length > 0 && atBottom.current) scroll.current?.scrollToEnd({ animated: true });
        }}
      >
        {messages.length === 0 ? (
          <Welcome onAsk={submit} onMood={(m) => submit(a.moodPrompt.replace('{mood}', m))} offline={mode === 'offline'} />
        ) : (
          <>
            {messages.map((m) => (
              <MessageBubble
                key={m.id}
                message={m}
                speaking={speaking === m.id}
                onSpeak={() => onSpeak(m)}
                showSuggestions={!busy && m.id === lastAfiwa?.id}
                onSuggestion={submit}
              />
            ))}
            <Text className="mt-1 px-1 text-center font-sans text-[11px] leading-4 text-ink-400">
              {mode === 'offline' ? a.disclaimerOffline : a.disclaimer}
            </Text>
          </>
        )}
      </ScrollView>

      {/* Composer */}
      <Animated.View style={composerStyle} className="border-t border-ink-100 bg-sand px-4 pt-2.5">
        <View style={[shadows.card, readable]} className="flex-row items-end gap-2 rounded-[26px] bg-white py-1.5 pl-1.5 pr-1.5">
          <Pressable
            onPress={request}
            disabled={isUserLocation || locStatus === 'locating'}
            accessibilityRole="button"
            accessibilityLabel={isUserLocation ? a.location.on : a.location.use}
            hitSlop={6}
            className={`h-10 w-10 items-center justify-center rounded-full ${isUserLocation ? 'bg-forest-50' : 'bg-sand-100'}`}
          >
            <MapPin size={18} color={isUserLocation ? palette.forest.DEFAULT : palette.ink[500]} fill={isUserLocation ? palette.forest[100] : 'transparent'} />
          </Pressable>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={a.placeholder}
            placeholderTextColor={palette.ink[400]}
            multiline
            maxLength={AFIWA_LIMITS.maxInput}
            submitBehavior="submit"
            returnKeyType="send"
            onSubmitEditing={() => submit()}
            onKeyPress={(e) => {
              // Web: Enter sends, Shift+Enter adds a line.
              const ne = e.nativeEvent as { key: string; shiftKey?: boolean };
              if (Platform.OS === 'web' && ne.key === 'Enter' && !ne.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            accessibilityLabel={a.placeholder}
            className="max-h-[120px] min-h-[40px] flex-1 py-2.5 font-sans text-[15px] leading-5 text-ink"
            style={Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : undefined}
          />
          {busy ? (
            <Pressable
              onPress={stop}
              accessibilityRole="button"
              accessibilityLabel={a.stop}
              className="h-10 w-10 items-center justify-center rounded-full bg-forest-900"
            >
              <Square size={14} color={palette.gold.DEFAULT} fill={palette.gold.DEFAULT} />
            </Pressable>
          ) : (
            <Pressable
              onPress={() => submit()}
              disabled={!draft.trim()}
              accessibilityRole="button"
              accessibilityLabel={a.send}
              className={`h-10 w-10 items-center justify-center rounded-full ${draft.trim() ? 'bg-gold' : 'bg-ink-100'}`}
            >
              <ArrowUp size={19} color={draft.trim() ? palette.forest[900] : palette.ink[400]} strokeWidth={2.6} />
            </Pressable>
          )}
        </View>
      </Animated.View>
    </View>
  );
}
