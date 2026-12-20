import { Landmark, LayoutGrid, Mountain, Trees, Waves, type LucideIcon } from 'lucide-react-native';
import { ScrollView, Text } from 'react-native';
import type { PlaceCategory } from '../../data/types';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { PressableScale } from '../PressableScale';

export type CategoryFilter = PlaceCategory | 'all';

export const categoryIcons: Record<PlaceCategory, LucideIcon> = {
  nature: Trees,
  culture: Landmark,
  beach: Waves,
  adventure: Mountain,
};

const chips: { id: CategoryFilter; Icon: LucideIcon }[] = [
  { id: 'all', Icon: LayoutGrid },
  { id: 'nature', Icon: Trees },
  { id: 'culture', Icon: Landmark },
  { id: 'beach', Icon: Waves },
  { id: 'adventure', Icon: Mountain },
];

export function CategoryChips({ value, onChange }: { value: CategoryFilter; onChange: (v: CategoryFilter) => void }) {
  const { t } = useI18n();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="gap-2.5 px-5"
      accessibilityRole="tablist"
    >
      {chips.map(({ id, Icon }) => {
        const active = id === value;
        return (
          <PressableScale
            key={id}
            onPress={() => onChange(id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            className={`h-11 flex-row items-center gap-2 rounded-full px-4 ${
              active ? 'bg-forest-900' : 'border border-sand-200 bg-white'
            }`}
          >
            <Icon size={17} color={active ? palette.gold.DEFAULT : palette.forest.DEFAULT} />
            <Text className={`font-sans-semibold text-[13px] ${active ? 'text-white' : 'text-ink'}`}>
              {t.categories[id]}
            </Text>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}
