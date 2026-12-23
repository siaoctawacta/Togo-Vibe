import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { ChevronLeft, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthError } from '../../auth/backend';
import { useI18n } from '../../i18n/I18nProvider';
import type { Strings } from '../../i18n/strings';
import { FORM_MAX, readable } from '../../theme/layout';
import { palette } from '../../theme/palette';
import { shadows } from '../../theme/shadows';
import { PressableScale } from '../PressableScale';
import { FlagStripe } from '../ui';

/** The message to show for anything a sign-in call threw. */
export function authErrorMessage(t: Strings, error: unknown): string {
  return t.auth.errors[error instanceof AuthError ? error.code : 'unknown'];
}

/** Tablets get more room above the title. The form stays near the top, clear of the keyboard. */
const TABLET_WIDTH = 700;

/**
 * Page shell for the sign-in steps: back button, flag accent, title, intro line, then the form.
 * The keyboard pushes the content up (iOS) and the page scrolls, so the field in use stays visible.
 */
export function AuthPage({ title, body, back = true, children }: { title: string; body?: ReactNode; back?: boolean; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  const { t } = useI18n();
  const tablet = width >= TABLET_WIDTH;
  return (
    <View className="flex-1 bg-sand">
      <StatusBar style="dark" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }}
        >
          <View style={[readable, { maxWidth: FORM_MAX }]} className="px-6">
            {back ? (
              <Pressable
                onPress={() => navigation.goBack()}
                accessibilityRole="button"
                accessibilityLabel={t.auth.back}
                hitSlop={8}
                className="h-11 w-11 items-center justify-center rounded-full bg-white"
                style={shadows.card}
              >
                <ChevronLeft size={22} color={palette.ink.DEFAULT} />
              </Pressable>
            ) : null}
            <FlagStripe className={tablet ? 'mt-20' : back ? 'mt-8' : 'mt-2'} />
            <Text accessibilityRole="header" className="mt-3 font-display text-[30px] leading-[37px] text-ink">
              {title}
            </Text>
            {typeof body === 'string' ? <Text className="mt-2 font-sans text-[15px] leading-[22px] text-ink-600">{body}</Text> : body}
            <View className="mt-7">{children}</View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

type ButtonVariant = 'primary' | 'outline';

/** Full-width pill button used across the sign-in screens. */
export function AuthButton({
  label,
  onPress,
  disabled = false,
  busy = false,
  variant = 'primary',
  Icon,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  variant?: ButtonVariant;
  Icon?: LucideIcon;
}) {
  const off = disabled || busy;
  const primary = variant === 'primary';
  const fg = primary ? 'white' : palette.ink[800];
  return (
    <PressableScale
      onPress={onPress}
      disabled={off}
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={off}
      aria-busy={busy}
      className={`h-14 flex-row items-center justify-center gap-2.5 rounded-full px-4 ${
        primary ? 'bg-forest' : 'border border-ink-400 bg-white'
      } ${disabled && !busy ? 'opacity-45' : ''}`}
      style={primary && !off ? shadows.card : undefined}
    >
      {busy ? <ActivityIndicator size="small" color={fg} /> : Icon ? <Icon size={19} color={fg} /> : null}
      <Text numberOfLines={1} className={`font-sans-bold text-[16px] ${primary ? 'text-white' : 'text-ink-800'}`}>
        {label}
      </Text>
    </PressableScale>
  );
}

/** A labelled text field. The visible label is also what screen readers announce. */
export function AuthField({ label, invalid = false, ...input }: TextInputProps & { label: string; invalid?: boolean }) {
  const [focused, setFocused] = useState(false);
  return (
    <View>
      <Text className="mb-2 ml-1 font-sans-semibold text-[13px] text-ink-600">{label}</Text>
      <FieldInput label={label} focused={focused} invalid={invalid} setFocused={setFocused} {...input} />
    </View>
  );
}

/** The bare input of a field; used on its own next to the country picker. */
export function FieldInput({
  label,
  focused,
  invalid,
  setFocused,
  onFocus,
  onBlur,
  ...input
}: TextInputProps & { label: string; focused: boolean; invalid?: boolean; setFocused: (on: boolean) => void }) {
  return (
    <TextInput
      accessibilityLabel={label}
      placeholderTextColor={palette.ink[400]}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      className={`h-14 rounded-2xl border-2 bg-white px-4 font-sans-semibold text-[17px] text-ink ${
        invalid ? 'border-scarlet' : focused ? 'border-forest' : 'border-sand-200'
      }`}
      style={Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : undefined}
      {...input}
    />
  );
}

/** Inline error under a form; read out as soon as it appears. */
export function ErrorText({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <Text accessibilityRole="alert" accessibilityLiveRegion="polite" className="mt-3 font-sans-semibold text-[14px] leading-5 text-scarlet">
      {message}
    </Text>
  );
}
