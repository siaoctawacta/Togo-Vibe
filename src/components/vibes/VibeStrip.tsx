import { ScrollView, Text, View } from 'react-native';
import Animated, { FadeInRight } from 'react-native-reanimated';
import { CATEGORIES, type CategoryId } from '../../data/categories';
import { useI18n } from '../../i18n/I18nProvider';
import { shadows } from '../../theme/shadows';
import { PressableScale } from '../PressableScale';
import { categoryIcons, vibeColors } from './icons';
import { VibeBadge } from './VibeBadge';

/** A row of the seven categories as round icons with labels; tapping one opens that category. */
export function VibeStrip({ onOpen }: { onOpen: (category: CategoryId) => void }) {
  const { t, lang } = useI18n();
  return (
    <View>
      <Text className="mb-2.5 font-sans-bold text-[15px] text-ink">{t.vibes.browse}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5" contentContainerClassName="gap-3 px-5 pb-3">
        {CATEGORIES.map((cat, i) => {
          const c = vibeColors(cat.id);
          return (
            <Animated.View key={cat.id} entering={FadeInRight.delay(i * 60).duration(380)}>
              <PressableScale
                onPress={() => onOpen(cat.id)}
                accessibilityRole="button"
                accessibilityLabel={cat.label[lang]}
                style={shadows.card}
                className="w-[92px] items-center rounded-3xl bg-white px-1.5 pb-2.5 pt-3"
              >
                <VibeBadge Icon={categoryIcons[cat.id]} bg={c.tint} color={c.solid} size={46} enterDelay={100 + i * 60} />
                <Text numberOfLines={2} className="mt-2 text-center font-sans-semibold text-[11px] leading-[14px] text-ink-800">
                  {cat.label[lang]}
                </Text>
              </PressableScale>
            </Animated.View>
          );
        })}
      </ScrollView>
    </View>
  );
}
