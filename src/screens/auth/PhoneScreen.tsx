import { Check, ChevronDown, MessageCircle, MessageSquareText } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useAuth } from '../../auth/AuthProvider';
import type { PhoneChannel } from '../../auth/config';
import { COUNTRIES, toE164, type Country } from '../../auth/phone';
import { AuthButton, AuthPage, ErrorText, FieldInput } from '../../components/auth/AuthUI';
import { BottomSheet } from '../../components/BottomSheet';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { useSendCode } from './useSendCode';

/** Phone number with a country picker (Togo first) and, when both are set up, the WhatsApp | SMS choice. */
export function PhoneScreen() {
  const { t, lang } = useI18n();
  const p = t.auth.phone;
  const [country, setCountry] = useState<Country>(COUNTRIES[0]);
  const [number, setNumber] = useState('');
  // Only the channels the project sends on (WhatsApp first when both); the choice lives as long
  // as this screen (back from Code keeps it).
  const { channels: configured } = useAuth();
  const [channel, setChannel] = useState<PhoneChannel>(configured[0]);
  const [picking, setPicking] = useState(false);
  const [focused, setFocused] = useState(false);
  const { send, busy, error, clearError } = useSendCode();

  const e164 = toE164(country.dial, number);
  const submit = () => {
    if (e164) void send(channel, e164);
  };

  const icons = { whatsapp: MessageCircle, sms: MessageSquareText };
  const channels = configured.map((value) => ({ value, label: t.auth.code.channels[value], Icon: icons[value] }));

  return (
    <AuthPage title={p.title} body={p.body}>
      <Text className="mb-2 ml-1 font-sans-semibold text-[13px] text-ink-600">{p.number}</Text>
      <View className="flex-row gap-2.5">
        <Pressable
          onPress={() => setPicking(true)}
          accessibilityRole="button"
          accessibilityLabel={p.country.replace('{name}', country.name[lang]).replace('{dial}', country.dial)}
          className="h-14 flex-row items-center gap-1.5 rounded-2xl border-2 border-sand-200 bg-white px-3"
        >
          <Text className="text-[20px]">{country.flag}</Text>
          <Text className="font-sans-semibold text-[16px] text-ink">+{country.dial}</Text>
          <ChevronDown size={16} color={palette.ink[500]} />
        </Pressable>
        <View className="flex-1">
          <FieldInput
            label={p.number}
            focused={focused}
            setFocused={setFocused}
            value={number}
            onChangeText={(text) => {
              setNumber(text);
              clearError();
            }}
            placeholder={country.dial === '228' ? '90 12 34 56' : ''}
            keyboardType="phone-pad"
            inputMode="tel"
            textContentType="telephoneNumber"
            autoComplete="tel"
            returnKeyType="send"
            onSubmitEditing={submit}
            autoFocus
          />
        </View>
      </View>

      {channels.length > 1 ? (
        <>
          <Text className="mb-2 ml-1 mt-6 font-sans-semibold text-[13px] text-ink-600">{p.channel}</Text>
          <View className="flex-row gap-1 rounded-full bg-sand-100 p-1">
            {channels.map(({ value, label, Icon }) => {
              const on = channel === value;
              const color = on ? 'white' : value === 'whatsapp' ? palette.whatsapp[700] : palette.ink[600];
              return (
                <Pressable
                  key={value}
                  onPress={() => setChannel(value)}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  aria-selected={on}
                  className={`h-12 flex-1 flex-row items-center justify-center gap-2 rounded-full ${on ? 'bg-forest' : ''}`}
                >
                  <Icon size={18} color={color} />
                  <Text className={`font-sans-bold text-[15px] ${on ? 'text-white' : 'text-ink-600'}`}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      <ErrorText message={error} />
      <View className="mt-6">
        <AuthButton label={t.auth.send} disabled={!e164} busy={busy} onPress={submit} />
      </View>

      <BottomSheet visible={picking} title={p.countryTitle} closeLabel={t.auth.close} onClose={() => setPicking(false)}>
        <ScrollView contentContainerClassName="px-4 pb-2" keyboardShouldPersistTaps="handled">
          {COUNTRIES.map((c) => {
            const on = c.iso === country.iso;
            return (
              <Pressable
                key={c.iso}
                onPress={() => {
                  setCountry(c);
                  setPicking(false);
                  clearError();
                }}
                accessibilityRole="button"
                accessibilityLabel={`${c.name[lang]}, +${c.dial}`}
                aria-selected={on}
                className={`min-h-[56px] flex-row items-center gap-3 rounded-2xl px-3 ${on ? 'bg-forest-50' : ''}`}
              >
                <Text className="text-[22px]">{c.flag}</Text>
                <Text className="flex-1 font-sans-semibold text-[16px] text-ink">{c.name[lang]}</Text>
                <Text className="font-sans-semibold text-[15px] text-ink-500">+{c.dial}</Text>
                <View className="w-5">{on ? <Check size={18} color={palette.forest.DEFAULT} /> : null}</View>
              </Pressable>
            );
          })}
        </ScrollView>
      </BottomSheet>
    </AuthPage>
  );
}
