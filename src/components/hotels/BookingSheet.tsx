import * as WebBrowser from 'expo-web-browser';
import { ExternalLink, Minus, Plus, ShieldCheck } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { formatXof } from '../../data';
import { addDays, bookingLink, defaultStay, estimateStay, type StayRequest } from '../../data/hotels';
import { togoToday } from '../../data/hours';
import type { Hotel } from '../../data/types';
import { useI18n } from '../../i18n/I18nProvider';
import { useSecondPrice } from '../../state/useMoney';
import { palette } from '../../theme/palette';
import { BottomSheet } from '../BottomSheet';
import { PressableScale } from '../PressableScale';

const DAYS_AHEAD = 60;
const LIMITS = { nights: [1, 30], adults: [1, 12], rooms: [1, 6] } as const;

interface Props {
  hotel: Hotel;
  visible: boolean;
  onClose: () => void;
}

const fmt = (iso: string, locale: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale, { ...opts, timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));

/**
 * Dates, nights and guests, an estimated total, then the partner's booking
 * page (in-app browser) with everything pre-filled. Booking commission is
 * earned on the partner side; the app never handles payment.
 */
export function BookingSheet({ hotel: h, visible, onClose }: Props) {
  const { t, lang } = useI18n();
  const locale = lang === 'fr' ? 'fr-FR' : 'en-GB';
  const second = useSecondPrice();
  const [stay, setStay] = useState<StayRequest>(defaultStay);
  const [opening, setOpening] = useState(false);
  const set = (patch: Partial<StayRequest>) => setStay((s) => ({ ...s, ...patch }));

  const today = togoToday();
  const days = useMemo(() => Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i)), [today]);
  const checkOut = addDays(stay.checkIn, stay.nights);
  const total = estimateStay(h, stay);
  const eur = total === null ? null : second(total);
  const link = bookingLink(h, stay);
  const b = t.hotels.booking;

  const nightsLabel = (stay.nights === 1 ? b.night : b.nightsN).replace('{n}', String(stay.nights));
  const roomsLabel = (stay.rooms === 1 ? b.room : b.roomsN).replace('{n}', String(stay.rooms));

  const book = async () => {
    setOpening(true);
    try {
      await WebBrowser.openBrowserAsync(link.url, {
        toolbarColor: palette.forest.DEFAULT,
        controlsColor: palette.gold.DEFAULT,
        dismissButtonStyle: 'close',
      });
    } finally {
      setOpening(false);
    }
  };

  const footer = (
    <View className="border-t border-sand-200 px-6 pt-4">
      <PressableScale
        onPress={book}
        disabled={opening}
        accessibilityRole="link"
        accessibilityHint={link.url}
        className="h-[56px] flex-row items-center justify-center gap-2 rounded-full bg-forest"
      >
        <Text className="font-sans-bold text-[15px] text-white">
          {(opening ? b.opening : b.continueTo).replace('{partner}', link.partner)}
        </Text>
        <ExternalLink size={16} color={palette.gold.DEFAULT} />
      </PressableScale>
    </View>
  );

  return (
    <BottomSheet visible={visible} title={b.title} closeLabel={t.hotels.close} onClose={onClose} footer={footer}>
      <ScrollView contentContainerClassName="pb-4" showsVerticalScrollIndicator={false}>
        <Text numberOfLines={1} className="px-6 font-sans-semibold text-[14px] text-ink-600">
          {h.name} · {h.city}
        </Text>

        {/* Check-in date */}
        <Text className="mb-3 mt-5 px-6 font-sans-bold text-[12px] uppercase tracking-[1.5px] text-ink-500">{b.checkIn}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-6">
          {days.map((iso, i) => {
            const on = iso === stay.checkIn;
            const top = i === 0 ? b.today : i === 1 ? b.tomorrow : fmt(iso, locale, { weekday: 'short' });
            return (
              <Pressable
                key={iso}
                onPress={() => set({ checkIn: iso })}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={fmt(iso, locale, {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                })}
                className={`h-[78px] w-[66px] items-center justify-center rounded-2xl ${on ? 'bg-forest-900' : 'border border-sand-200 bg-white'}`}
              >
                <Text numberOfLines={1} className={`font-sans-semibold text-[11px] ${on ? 'text-gold' : 'text-ink-500'}`}>
                  {top}
                </Text>
                <Text className={`font-display text-[22px] leading-7 ${on ? 'text-white' : 'text-ink'}`}>
                  {fmt(iso, locale, { day: 'numeric' })}
                </Text>
                <Text className={`font-sans text-[11px] ${on ? 'text-white/70' : 'text-ink-500'}`}>
                  {fmt(iso, locale, { month: 'short' })}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <Text className="mt-2.5 px-6 font-sans-medium text-[13px] text-ink-600">
          {b.checkOut.replace(
            '{date}',
            fmt(checkOut, locale, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            }),
          )}
        </Text>

        {/* Nights, adults, rooms */}
        <View className="mx-6 mt-5 rounded-3xl bg-white px-4">
          <Stepper label={b.nights} value={stay.nights} limits={LIMITS.nights} onChange={(nights) => set({ nights })} />
          <Stepper
            label={b.adults}
            value={stay.adults}
            limits={LIMITS.adults}
            onChange={(adults) => set({ adults, rooms: Math.min(stay.rooms, adults) })}
            divider
          />
          <Stepper
            label={b.rooms}
            value={stay.rooms}
            limits={[LIMITS.rooms[0], Math.min(LIMITS.rooms[1], stay.adults)]}
            onChange={(rooms) => set({ rooms })}
            divider
          />
        </View>

        {/* Estimate (only when the hotel has shared its rates) */}
        {total === null || h.pricePerNightXof === null ? (
          <View className="mx-6 mt-4 rounded-3xl bg-sand-100 p-5">
            <Text className="font-sans-bold text-[11px] uppercase tracking-[1.5px] text-forest">{t.hotels.priceOnRequest}</Text>
            <Text className="mt-1.5 font-sans text-[13px] leading-[19px] text-ink-600">{b.noEstimate}</Text>
          </View>
        ) : (
          <View className="mx-6 mt-4 rounded-3xl bg-forest-900 p-5">
            <Text className="font-sans-bold text-[11px] uppercase tracking-[1.5px] text-gold">{b.estimate}</Text>
            <View className="mt-1 flex-row items-baseline gap-2">
              <Text className="font-display text-[30px] leading-9 text-white">{formatXof(total)}</Text>
              {eur && <Text className="font-sans-semibold text-[14px] text-white/70">≈ {eur}</Text>}
            </View>
            <Text className="mt-1.5 font-sans text-[12px] leading-[18px] text-white/70">
              {b.estimateNote
                .replace('{price}', formatXof(h.pricePerNightXof))
                .replace('{nights}', nightsLabel)
                .replace('{rooms}', roomsLabel)}
            </Text>
          </View>
        )}

        <View className="mx-6 mt-4 flex-row items-start gap-2">
          <ShieldCheck size={15} color={palette.forest.DEFAULT} style={{ marginTop: 1 }} />
          <Text className="flex-1 font-sans text-[12px] leading-[18px] text-ink-500">{t.hotels.partnerNote}</Text>
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

function Stepper({
  label,
  value,
  limits: [min, max],
  onChange,
  divider,
}: {
  label: string;
  value: number;
  limits: readonly [number, number];
  onChange: (n: number) => void;
  divider?: boolean;
}) {
  const { t } = useI18n();
  const what = label.toLowerCase();
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment' && value < max) onChange(value + 1);
        if (e.nativeEvent.actionName === 'decrement' && value > min) onChange(value - 1);
      }}
      className={`h-16 flex-row items-center ${divider ? 'border-t border-sand-100' : ''}`}
    >
      <Text className="flex-1 font-sans-semibold text-[15px] text-ink">{label}</Text>
      <StepButton
        Icon={Minus}
        label={t.hotels.booking.decrease.replace('{what}', what)}
        disabled={value <= min}
        onPress={() => onChange(value - 1)}
      />
      <Text className="w-10 text-center font-sans-bold text-[17px] text-ink">{value}</Text>
      <StepButton
        Icon={Plus}
        label={t.hotels.booking.increase.replace('{what}', what)}
        disabled={value >= max}
        onPress={() => onChange(value + 1)}
      />
    </View>
  );
}

function StepButton({
  Icon,
  label,
  disabled,
  onPress,
}: {
  Icon: typeof Plus;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      hitSlop={6}
      className={`h-9 w-9 items-center justify-center rounded-full border ${disabled ? 'border-sand-100' : 'border-forest-200'}`}
    >
      <Icon size={16} color={disabled ? palette.ink[400] : palette.forest.DEFAULT} />
    </Pressable>
  );
}
