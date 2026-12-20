import { Pressable, Text, View } from 'react-native';
import type { PriceTier } from '../../data/restaurants';
import { useI18n } from '../../i18n/I18nProvider';

const TIERS: PriceTier[] = [1, 2, 3, 4];

/** Multi-select $ … $$$$ segments; none selected = any price. */
export function PriceSelector({ value, onChange }: { value: PriceTier[]; onChange: (v: PriceTier[]) => void }) {
  const { t } = useI18n();
  const hint = value.length === 1 ? t.restaurants.priceHint[value[0]] : null;
  const toggle = (tier: PriceTier) =>
    onChange(value.includes(tier) ? value.filter((x) => x !== tier) : [...value, tier].sort());

  return (
    <View>
      <View className="mb-2 flex-row items-baseline justify-between">
        <Text className="font-sans-bold text-[12px] uppercase tracking-[1.5px] text-ink-500">{t.restaurants.price}</Text>
        {hint && <Text className="font-sans-medium text-[12px] text-forest">{hint}</Text>}
      </View>
      <View className="flex-row rounded-full bg-white p-1">
        {TIERS.map((tier) => {
          const on = value.includes(tier);
          return (
            <Pressable
              key={tier}
              onPress={() => toggle(tier)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${'$'.repeat(tier)} · ${t.restaurants.priceHint[tier]}`}
              className={`h-10 flex-1 items-center justify-center rounded-full ${on ? 'bg-forest' : ''}`}
            >
              <Text className={`font-sans-bold text-[14px] tracking-[1px] ${on ? 'text-gold' : 'text-ink-600'}`}>
                {'$'.repeat(tier)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
