import { useNavigation } from '@react-navigation/native';
import { MapPinned, Sparkles, Star } from 'lucide-react-native';
import { ScrollView, Text, View } from 'react-native';
import Animated, { FadeInRight, useReducedMotion } from 'react-native-reanimated';
import { getEntry, priceLabel, typeLabel, type Entry } from '../../afiwa/catalog';
import { getPlace, getRestaurant } from '../../data/index';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { shadows } from '../../theme/shadows';
import { PressableScale } from '../PressableScale';
import { cuisineTone, SmartImage, type ImageTone } from '../SmartImage';
import { SaveButton } from '../ui';
import { SpotThumb } from '../vibes/SpotThumb';

function tone(e: Entry): ImageTone {
  if (e.kind === 'place') return getPlace(e.id)?.category ?? 'nature';
  if (e.kind === 'restaurant') return cuisineTone(getRestaurant(e.id)?.cuisine ?? 'local');
  return 'hotel';
}

function Card({ e, index }: { e: Entry; index: number }) {
  const navigation = useNavigation();
  const { t, lang } = useI18n();
  const reduced = useReducedMotion();
  const price = priceLabel(e, lang);

  return (
    <Animated.View entering={reduced ? undefined : FadeInRight.delay(index * 60).springify().damping(18)}>
      <PressableScale
        onPress={() => navigation.navigate('Detail', { kind: e.kind, id: e.id })}
        accessibilityRole="button"
        accessibilityLabel={`${e.name}, ${typeLabel(e, lang)}, ${e.city}`}
        style={shadows.card}
        className="w-[212px] overflow-hidden rounded-3xl bg-white"
        scaleTo={0.97}
      >
        <View className="h-[104px] w-full">
          {e.kind === 'spot' && e.sub ? (
            <View className="h-full w-full items-center justify-center bg-sand-100">
              <SpotThumb sub={e.sub} size={64} radius={20} />
            </View>
          ) : (
            <SmartImage src={e.image} tone={tone(e)} iconSize={22} className="h-full w-full" />
          )}
          <View className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5">
            <Text className="font-sans-bold text-[10px] uppercase tracking-[1px] text-forest">{t.kinds[e.kind]}</Text>
          </View>
          <View className="absolute right-2 top-2">
            <SaveButton kind={e.kind} id={e.id} size={30} />
          </View>
        </View>
        <View className="gap-1 p-3">
          <Text numberOfLines={1} className="font-sans-bold text-[14px] text-ink">
            {e.name}
          </Text>
          <Text numberOfLines={1} className="font-sans text-[12px] text-ink-500">
            {typeLabel(e, lang)} · {e.city}
          </Text>
          <View className="mt-0.5 flex-row items-center gap-2">
            {e.rating !== undefined && (
              <View className="flex-row items-center gap-1">
                <Star size={11} color={palette.gold[700]} fill={palette.gold.DEFAULT} />
                <Text className="font-sans-bold text-[11px] text-ink-800">{e.rating.toFixed(1)}</Text>
              </View>
            )}
            {price ? (
              <Text numberOfLines={1} className="flex-shrink font-sans-semibold text-[11px] text-forest">
                {price}
              </Text>
            ) : null}
            {e.sample ? (
              <View className="flex-row items-center gap-1 rounded-full bg-gold-50 px-1.5 py-0.5">
                <Sparkles size={10} color={palette.gold[700]} />
                <Text className="font-sans-bold text-[10px] text-gold-700">{t.vibes.sample}</Text>
              </View>
            ) : e.approx ? (
              <View className="flex-row items-center gap-1 rounded-full bg-sand-100 px-1.5 py-0.5">
                <MapPinned size={10} color={palette.ink[600]} />
                <Text className="font-sans-bold text-[10px] text-ink-600">{t.vibes.approx}</Text>
              </View>
            ) : null}
          </View>
        </View>
      </PressableScale>
    </Animated.View>
  );
}

/** Listings Afiwa recommended, as a horizontal row of tappable cards. */
export function ListingCards({ refs }: { refs: string[] }) {
  const entries = refs.map(getEntry).filter((e): e is Entry => !!e);
  if (!entries.length) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="gap-3 px-5 pb-3 pt-1"
      className="-mx-5"
    >
      {entries.map((e, i) => (
        <Card key={e.ref} e={e} index={i} />
      ))}
    </ScrollView>
  );
}
