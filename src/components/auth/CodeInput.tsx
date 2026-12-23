import { useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import { useI18n } from '../../i18n/I18nProvider';

export const CODE_LENGTH = 6;

/**
 * Six boxes drawn over one real, nearly invisible TextInput. The single input is what gets SMS
 * autofill (oneTimeCode / sms-otp), paste ("123 456" fills every box) and the screen reader, which
 * reads it as one field. `onComplete` fires once each time the sixth digit arrives.
 */
export function CodeInput({
  value,
  onChange,
  onComplete,
  autoFocus = false,
  invalid = false,
}: {
  value: string;
  onChange: (code: string) => void;
  onComplete: (code: string) => void;
  autoFocus?: boolean;
  invalid?: boolean;
}) {
  const { t } = useI18n();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(autoFocus);

  const change = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    if (digits === value) return;
    onChange(digits);
    if (digits.length === CODE_LENGTH) onComplete(digits);
  };

  return (
    <Pressable onPress={() => input.current?.focus()} accessible={false} className="relative">
      <View
        className="flex-row justify-center gap-2"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        aria-hidden
      >
        {Array.from({ length: CODE_LENGTH }, (_, i) => {
          const digit = value[i] ?? '';
          const active = focused && (i === value.length || (i === CODE_LENGTH - 1 && value.length === CODE_LENGTH));
          const border = invalid ? 'border-scarlet' : active ? 'border-forest' : digit ? 'border-forest-200' : 'border-sand-200';
          return (
            <View key={i} className={`h-[60px] max-w-[56px] flex-1 items-center justify-center rounded-2xl border-2 bg-white ${border}`}>
              <Text className="font-display text-[26px] text-ink">{digit}</Text>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={input}
        value={value}
        onChangeText={change}
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel={t.auth.code.field}
        keyboardType="number-pad"
        inputMode="numeric"
        textContentType="oneTimeCode"
        autoComplete={Platform.OS === 'web' ? 'one-time-code' : 'sms-otp'}
        caretHidden
        contextMenuHidden={false}
        selectionColor="transparent"
        // Covers the boxes so a tap anywhere focuses it; almost transparent so the boxes show.
        style={[
          { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.015, color: 'transparent', fontSize: 1 },
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
        ]}
      />
    </Pressable>
  );
}
