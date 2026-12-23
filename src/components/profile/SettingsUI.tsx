import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Children, Fragment, type ReactNode } from 'react';
import { Alert, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { readable } from '../../theme/layout';
import { shadows } from '../../theme/shadows';
import { PressableScale } from '../PressableScale';

/** Confirm a destructive action: a native alert on phones, `window.confirm` on web. */
export function useConfirm() {
  const { t } = useI18n();
  const s = t.account.settings;
  return (title: string, body: string, onConfirm: () => void) => {
    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n\n${body}`)) onConfirm();
      return;
    }
    Alert.alert(title, body, [
      { text: s.cancel, style: 'cancel' },
      { text: s.confirm, style: 'destructive', onPress: onConfirm },
    ]);
  };
}

/** A short message after an action (alert on phones, `window.alert` on web). */
export function notify(message: string) {
  if (Platform.OS === 'web') window.alert(message);
  else Alert.alert(message);
}

/** Page shell for the screens pushed from Profile: back button, title, scrolling body. */
export function SubPage({ title, subtitle, right, children }: { title: string; subtitle?: string; right?: ReactNode; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { t } = useI18n();
  return (
    <View className="flex-1 bg-sand">
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={[{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40 }, readable]} keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center gap-3 px-5">
          <Pressable
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel={t.place.back}
            className="h-11 w-11 items-center justify-center rounded-full bg-white"
            style={shadows.card}
          >
            <ChevronLeft size={22} color={palette.ink.DEFAULT} />
          </Pressable>
          <View className="flex-1">
            <Text className="font-display text-[26px] leading-8 text-ink" accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? <Text className="font-sans text-[13px] text-ink-500">{subtitle}</Text> : null}
          </View>
          {right}
        </View>
        {children}
      </ScrollView>
    </View>
  );
}

/** A titled white card of rows, with hairlines between them. */
export function Group({ title, footer, children, delay = 0 }: { title?: string; footer?: string; children: ReactNode; delay?: number }) {
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <Animated.View entering={FadeInDown.delay(delay).duration(420)} className="mx-5 mt-6">
      {title ? <Text className="mb-2 ml-1 font-sans-bold text-[11px] uppercase tracking-[1.5px] text-ink-500">{title}</Text> : null}
      <View style={shadows.card} className="overflow-hidden rounded-3xl bg-white">
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 && <View className="ml-16 h-px bg-sand-100" />}
            {row}
          </Fragment>
        ))}
      </View>
      {footer ? <Text className="mx-1 mt-2 font-sans text-[12px] leading-[17px] text-ink-500">{footer}</Text> : null}
    </Animated.View>
  );
}

type Tone = 'forest' | 'gold' | 'lagoon' | 'scarlet' | 'amber' | 'ink';
const TONES: Record<Tone, { bg: string; fg: string }> = {
  forest: { bg: 'bg-forest-50', fg: palette.forest.DEFAULT },
  gold: { bg: 'bg-gold-50', fg: palette.gold[700] },
  lagoon: { bg: 'bg-lagoon-50', fg: palette.lagoon.DEFAULT },
  scarlet: { bg: 'bg-scarlet-50', fg: palette.scarlet.DEFAULT },
  amber: { bg: 'bg-amber-50', fg: palette.amber[700] },
  ink: { bg: 'bg-ink-100', fg: palette.ink[600] },
};

export function RowIcon({ Icon, tone = 'forest' }: { Icon: LucideIcon; tone?: Tone }) {
  return (
    <View className={`h-9 w-9 items-center justify-center rounded-xl ${TONES[tone].bg}`}>
      <Icon size={18} color={TONES[tone].fg} />
    </View>
  );
}

/** A tappable row: icon, label (+ sub text), optional value, chevron. */
export function Row({
  Icon,
  tone,
  label,
  sub,
  value,
  onPress,
  danger,
  chevron = true,
  role = 'button',
  disabled,
}: {
  Icon: LucideIcon;
  tone?: Tone;
  label: string;
  sub?: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
  chevron?: boolean;
  role?: 'button' | 'link';
  disabled?: boolean;
}) {
  const body = (
    <>
      <RowIcon Icon={Icon} tone={danger ? 'scarlet' : tone} />
      <View className="flex-1">
        <Text className={`font-sans-semibold text-[15px] ${danger ? 'text-scarlet' : 'text-ink'}`}>{label}</Text>
        {sub ? <Text className="mt-0.5 font-sans text-[12px] leading-[17px] text-ink-500">{sub}</Text> : null}
      </View>
      {value ? <Text className="font-sans-semibold text-[13px] text-ink-500">{value}</Text> : null}
      {onPress && chevron ? <ChevronRight size={18} color={palette.ink[400]} /> : null}
    </>
  );
  if (!onPress) return <View className="min-h-[60px] flex-row items-center gap-3 px-4 py-3">{body}</View>;
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.98}
      disabled={disabled}
      accessibilityState={{ disabled: !!disabled }}
      accessibilityRole={role}
      accessibilityLabel={sub ? `${label}, ${sub}` : label}
      className={`min-h-[60px] flex-row items-center gap-3 px-4 py-3 ${disabled ? 'opacity-50' : ''}`}
    >
      {body}
    </PressableScale>
  );
}

/** A row with an on/off switch. */
export function ToggleRow({
  Icon,
  tone,
  label,
  sub,
  value,
  onChange,
  disabled,
}: {
  Icon: LucideIcon;
  tone?: Tone;
  label: string;
  sub?: string;
  value: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <View className={`min-h-[60px] flex-row items-center gap-3 px-4 py-3 ${disabled ? 'opacity-50' : ''}`}>
      <RowIcon Icon={Icon} tone={tone} />
      <View className="flex-1">
        <Text className="font-sans-semibold text-[15px] text-ink">{label}</Text>
        {sub ? <Text className="mt-0.5 font-sans text-[12px] leading-[17px] text-ink-500">{sub}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        accessibilityLabel={label}
        trackColor={{ false: palette.ink[200], true: palette.forest.DEFAULT }}
        thumbColor="white"
        {...(Platform.OS === 'web' ? { activeThumbColor: 'white' } : {})}
      />
    </View>
  );
}

/** A labelled row with a segmented choice under it ("Language: Phone · English · Français"). */
export function ChoiceRow<T extends string>({
  Icon,
  tone,
  label,
  sub,
  options,
  value,
  onChange,
}: {
  Icon: LucideIcon;
  tone?: Tone;
  label: string;
  sub?: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View className="gap-3 px-4 py-3.5">
      <View className="flex-row items-center gap-3">
        <RowIcon Icon={Icon} tone={tone} />
        <View className="flex-1">
          <Text className="font-sans-semibold text-[15px] text-ink">{label}</Text>
          {sub ? <Text className="mt-0.5 font-sans text-[12px] leading-[17px] text-ink-500">{sub}</Text> : null}
        </View>
      </View>
      <View className="flex-row rounded-2xl bg-sand-100 p-1" accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={o.label}
              className={`flex-1 items-center justify-center rounded-xl px-1 py-2 ${on ? 'bg-white' : ''}`}
              style={on ? shadows.card : undefined}
            >
              <Text numberOfLines={1} className={`font-sans-bold text-[12px] ${on ? 'text-forest' : 'text-ink-500'}`}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
