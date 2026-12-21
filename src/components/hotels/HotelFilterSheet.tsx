import { Check, Star, type LucideIcon } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { LatLng } from '../../data/geo';
import {
  FILTER_AMENITIES,
  filterHotels,
  hotelCities,
  type HotelFilters,
  type HotelSort,
  type PriceBand,
} from '../../data/hotels';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { BottomSheet } from '../BottomSheet';
import { PressableScale } from '../PressableScale';
import { amenityIcons } from './amenities';

interface Props {
  visible: boolean;
  value: HotelFilters;
  origin: LatLng;
  onApply: (next: HotelFilters) => void;
  onClose: () => void;
}

const SORTS: HotelSort[] = ['recommended', 'price', 'rating', 'nearest'];
const STARS = [0, 3, 4, 5];
const BANDS: PriceBand[] = ['budget', 'mid', 'upscale'];
const cities = hotelCities();

const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

/** Stars, price per night, amenities, town and sort. Edits a draft; "Show N stays" applies it. */
export function HotelFilterSheet({ visible, value, origin, onApply, onClose }: Props) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(value);
  const set = (patch: Partial<HotelFilters>) => setDraft((d) => ({ ...d, ...patch }));

  // Copy the applied filters into the draft each time the sheet opens.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setDraft(value);
  }

  // Search and type chips live on the screen; the sheet keeps them as they are.
  const merged = useMemo(() => ({ ...draft, query: value.query, type: value.type }), [draft, value.query, value.type]);
  const count = useMemo(() => filterHotels(merged, origin).length, [merged, origin]);
  const applyLabel =
    count === 0 ? t.hotels.showNone : count === 1 ? t.hotels.showOne : t.hotels.show.replace('{n}', String(count));

  const footer = (
    <View className="flex-row items-center gap-3 border-t border-sand-200 px-6 pt-4">
      <Pressable
        onPress={() => set({ minStars: 0, prices: [], amenities: [], city: null, sort: 'recommended' })}
        accessibilityRole="button"
        className="h-[54px] justify-center px-2"
      >
        <Text className="font-sans-bold text-[14px] text-ink-600 underline">{t.hotels.reset}</Text>
      </Pressable>
      <PressableScale
        onPress={() => onApply(merged)}
        disabled={count === 0}
        accessibilityRole="button"
        className={`h-[54px] flex-1 items-center justify-center rounded-full ${count === 0 ? 'bg-ink-200' : 'bg-forest'}`}
      >
        <Text className="font-sans-bold text-[15px] text-white">{applyLabel}</Text>
      </PressableScale>
    </View>
  );

  return (
    <BottomSheet visible={visible} title={t.hotels.filterTitle} closeLabel={t.hotels.close} onClose={onClose} footer={footer}>
      <ScrollView contentContainerClassName="px-6 pb-4" showsVerticalScrollIndicator={false}>
        <Section title={t.hotels.sortBy}>
          {SORTS.map((s) => (
            <Chip key={s} label={t.hotels.sort[s]} selected={draft.sort === s} onPress={() => set({ sort: s })} radio />
          ))}
        </Section>

        <Section title={t.hotels.stars}>
          {STARS.map((n) => (
            <Chip
              key={n}
              label={n === 0 ? t.hotels.anyStars : n === 5 ? '5★' : t.hotels.starsUp.replace('{n}', String(n))}
              Icon={n === 0 ? undefined : Star}
              selected={draft.minStars === n}
              onPress={() => set({ minStars: n })}
              radio
            />
          ))}
        </Section>

        <Section title={t.hotels.price}>
          <View className="w-full gap-2">
            {BANDS.map((b) => {
              const on = draft.prices.includes(b);
              return (
                <PressableScale
                  key={b}
                  onPress={() => set({ prices: toggle(draft.prices, b) })}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  className={`flex-row items-center gap-3 rounded-2xl px-4 py-3 ${on ? 'bg-forest-900' : 'border border-sand-200 bg-white'}`}
                >
                  <View
                    className={`h-5 w-5 items-center justify-center rounded-md ${on ? 'bg-gold' : 'border-2 border-sand-200'}`}
                  >
                    {on && <Check size={13} color={palette.forest[900]} strokeWidth={3.2} />}
                  </View>
                  <View className="flex-1">
                    <Text className={`font-sans-bold text-[14px] ${on ? 'text-white' : 'text-ink'}`}>{t.hotels.priceBands[b]}</Text>
                    <Text className={`font-sans text-[12px] ${on ? 'text-white/70' : 'text-ink-500'}`}>{t.hotels.priceHints[b]}</Text>
                  </View>
                </PressableScale>
              );
            })}
          </View>
        </Section>

        <Section title={t.hotels.amenitiesTitle}>
          {FILTER_AMENITIES.map((a) => (
            <Chip
              key={a}
              label={t.hotels.amenities[a]}
              Icon={amenityIcons[a]}
              selected={draft.amenities.includes(a)}
              onPress={() => set({ amenities: toggle(draft.amenities, a) })}
            />
          ))}
        </Section>

        <Section title={t.hotels.town}>
          <Chip label={t.hotels.allCities} selected={draft.city === null} onPress={() => set({ city: null })} radio />
          {cities.map(({ city, count: n }) => (
            <Chip key={city} label={city} count={n} selected={draft.city === city} onPress={() => set({ city })} radio />
          ))}
        </Section>
      </ScrollView>
    </BottomSheet>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="mt-5">
      <Text className="mb-3 font-sans-bold text-[12px] uppercase tracking-[1.5px] text-ink-500">{title}</Text>
      <View className="flex-row flex-wrap gap-2.5">{children}</View>
    </View>
  );
}

function Chip({
  label,
  selected,
  onPress,
  count,
  Icon,
  radio,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  count?: number;
  Icon?: LucideIcon;
  radio?: boolean;
}) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole={radio ? 'radio' : 'checkbox'}
      accessibilityState={{ checked: selected }}
      className={`h-11 flex-row items-center gap-2 rounded-full px-4 ${selected ? 'bg-forest-900' : 'border border-sand-200 bg-white'}`}
    >
      {selected && !radio ? (
        <Check size={15} color={palette.gold.DEFAULT} strokeWidth={3} />
      ) : Icon ? (
        <Icon
          size={15}
          color={Icon === Star || selected ? palette.gold.DEFAULT : palette.lagoon.DEFAULT}
          fill={Icon === Star ? palette.gold.DEFAULT : 'none'}
        />
      ) : null}
      <Text className={`font-sans-semibold text-[13px] ${selected ? 'text-white' : 'text-ink'}`}>{label}</Text>
      {count !== undefined && (
        <Text className={`font-sans-bold text-[11px] ${selected ? 'text-gold' : 'text-ink-400'}`}>{count}</Text>
      )}
    </PressableScale>
  );
}
