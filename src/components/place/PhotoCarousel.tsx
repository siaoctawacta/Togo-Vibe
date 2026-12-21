import { useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useI18n } from '../../i18n/I18nProvider';
import { SmartImage, type ImageTone } from '../SmartImage';

interface Props {
  images: string[];
  tone: ImageTone;
  /** Artwork slides to show while there are no photos (defaults to one `tone` slide). */
  fallbackTones?: ImageTone[];
  height: number;
  /** Vertical scroll of the page: stretches the photo on pull-down, parallax on scroll. */
  scrollY: SharedValue<number>;
  onOpen: (index: number) => void;
}

/** Full-width swipeable gallery with animated dots and a counter. */
export function PhotoCarousel({ images, tone, fallbackTones, height, scrollY, onOpen }: Props) {
  const { width } = useWindowDimensions();
  const { t } = useI18n();
  const scrollX = useSharedValue(0);
  const [index, setIndex] = useState(0);
  // Without photos, show branded artwork slides instead.
  const slides: { src?: string; tone: ImageTone }[] =
    images.length > 0 ? images.map((src) => ({ src, tone })) : (fallbackTones ?? [tone]).map((t2) => ({ tone: t2 }));

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.value = e.contentOffset.x;
  });

  useAnimatedReaction(
    () => Math.round(scrollX.value / Math.max(1, width)),
    (i, prev) => {
      if (i !== prev) scheduleOnRN(setIndex, i);
    },
  );

  const stretch = useAnimatedStyle(() => {
    const y = scrollY.value;
    return {
      transform: [
        { translateY: y < 0 ? y / 2 : y * 0.45 },
        { scale: interpolate(y, [-height, 0], [2, 1], 'clamp') },
      ],
    };
  });

  return (
    <View style={{ height }} className="overflow-hidden bg-forest-900">
      <Animated.View style={[{ width, height }, stretch]}>
        <Animated.ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          scrollEnabled={slides.length > 1}
        >
          {slides.map(({ src, tone: slideTone }, i) => (
            <Pressable
              key={src ?? `${slideTone}-${i}`}
              onPress={src ? () => onOpen(i) : undefined}
              disabled={!src}
              accessibilityRole={src ? 'imagebutton' : 'image'}
              accessibilityLabel={
                src ? t.place.openPhotos.replace('{i}', String(i + 1)).replace('{n}', String(slides.length)) : undefined
              }
              style={{ width, height }}
            >
              <SmartImage src={src} tone={slideTone} iconSize={84} priority={i === 0 ? 'high' : 'normal'} style={{ flex: 1 }} />
            </Pressable>
          ))}
        </Animated.ScrollView>
      </Animated.View>

      {slides.length > 1 && (
        <>
          <View pointerEvents="none" className="absolute bottom-12 left-0 right-0 flex-row justify-center gap-1.5">
            {slides.map((_, i) => (
              <Dot key={i} index={i} scrollX={scrollX} width={width} />
            ))}
          </View>
          <View pointerEvents="none" className="absolute bottom-11 right-5 rounded-full bg-black/40 px-2.5 py-1">
            <Text className="font-sans-bold text-[11px] text-white">
              {index + 1} / {slides.length}
            </Text>
          </View>
        </>
      )}
    </View>
  );
}

function Dot({ index, scrollX, width }: { index: number; scrollX: SharedValue<number>; width: number }) {
  const style = useAnimatedStyle(() => {
    const d = Math.abs(scrollX.value / Math.max(1, width) - index);
    const active = Math.max(0, 1 - d);
    return { width: 6 + active * 16, opacity: 0.55 + active * 0.45 };
  });
  return <Animated.View style={style} className="h-1.5 rounded-full bg-white" />;
}
