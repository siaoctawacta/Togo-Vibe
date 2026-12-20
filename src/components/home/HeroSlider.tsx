import { LinearGradient } from 'expo-linear-gradient';
import { ArrowUpRight, MapPin } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { data, getPlace } from '../../data';
import type { HeroSlide } from '../../data/types';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { PressableScale } from '../PressableScale';
import { SmartImage } from '../SmartImage';
import { Rating } from '../ui';

const AUTOPLAY_MS = 5500;
const PARALLAX = 0.3;

interface Props {
  height: number;
  onOpenPlace: (placeId: string) => void;
}

/**
 * Full-bleed, auto-playing hero carousel with parallax photos, fading copy
 * and stretchy pagination dots. All scroll-driven motion runs on the UI thread.
 */
export function HeroSlider({ height, onOpenPlace }: Props) {
  const { width } = useWindowDimensions();
  const slides = data.heroSlides;
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollX = useSharedValue(0);
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const userIsDragging = useRef(false);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollX.value = e.contentOffset.x;
    },
  });

  // Keep React state in sync with the visible slide (for autoplay + a11y).
  useAnimatedReaction(
    () => Math.round(scrollX.value / width),
    (current, previous) => {
      if (current !== previous) scheduleOnRN(setIndex, current);
    },
    [width],
  );

  useEffect(() => {
    indexRef.current = index;
  }, [index]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (userIsDragging.current) return;
      const next = (indexRef.current + 1) % slides.length;
      scrollRef.current?.scrollTo({ x: next * width, animated: true });
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [scrollRef, slides.length, width]);

  return (
    <View style={{ height }} className="overflow-hidden rounded-b-4xl bg-forest-900">
      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onScrollBeginDrag={() => {
          userIsDragging.current = true;
        }}
        onScrollEndDrag={() => {
          userIsDragging.current = false;
        }}
      >
        {slides.map((slide, i) => (
          <Slide
            key={slide.id}
            slide={slide}
            index={i}
            width={width}
            height={height}
            scrollX={scrollX}
            onPress={() => onOpenPlace(slide.placeId)}
          />
        ))}
      </Animated.ScrollView>

      <View className="absolute bottom-16 right-5 flex-row items-center gap-1.5" pointerEvents="none">
        {slides.map((s, i) => (
          <Dot key={s.id} index={i} width={width} scrollX={scrollX} />
        ))}
      </View>
    </View>
  );
}

function Slide({
  slide,
  index,
  width,
  height,
  scrollX,
  onPress,
}: {
  slide: HeroSlide;
  index: number;
  width: number;
  height: number;
  scrollX: SharedValue<number>;
  onPress: () => void;
}) {
  const { l, t } = useI18n();
  const place = getPlace(slide.placeId);
  const range = [(index - 1) * width, index * width, (index + 1) * width];

  // Photo moves slower than the page: the classic parallax depth cue.
  const photoStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(scrollX.value, range, [-width * PARALLAX, 0, width * PARALLAX], Extrapolation.CLAMP) },
    ],
  }));

  // Copy lifts and fades as the slide leaves.
  const copyStyle = useAnimatedStyle(() => {
    const distance = Math.min(Math.abs(scrollX.value - index * width) / width, 1);
    return {
      opacity: 1 - distance * 1.6,
      transform: [{ translateY: distance * 28 }],
    };
  });

  if (!place) return null;

  return (
    <View style={{ width, height, overflow: 'hidden' }}>
      <Animated.View
        style={[{ position: 'absolute', top: 0, bottom: 0, left: -width * PARALLAX, width: width * (1 + 2 * PARALLAX) }, photoStyle]}
      >
        <SmartImage
          src={place.images[0]}
          tone={place.category}
          style={StyleSheet.absoluteFill}
          iconSize={90}
          priority={index === 0 ? 'high' : 'normal'}
        />
      </Animated.View>

      <LinearGradient
        colors={['rgba(8,43,34,0.65)', 'rgba(8,43,34,0)', 'rgba(8,43,34,0.2)', 'rgba(8,43,34,0.94)']}
        locations={[0, 0.28, 0.5, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <Animated.View style={copyStyle} className="absolute bottom-16 left-5 right-24">
        <View className="mb-3 flex-row items-center gap-1.5 self-start rounded-full border border-white/25 bg-white/15 px-3 py-1.5">
          <MapPin size={13} color={palette.gold.DEFAULT} />
          <Text className="font-sans-semibold text-[12px] text-white">{l(slide.kicker)}</Text>
        </View>
        <Text
          accessibilityRole="header"
          className="font-display text-[33px] leading-[38px] text-white"
          numberOfLines={4}
        >
          {l(slide.headline)}
        </Text>
        <View className="mt-5 flex-row items-center gap-4">
          <PressableScale
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={`${t.home.discover} ${place.title}`}
            className="flex-row items-center gap-2 rounded-full bg-gold py-3 pl-5 pr-4"
          >
            <Text className="font-sans-bold text-[14px] text-forest-900">{t.home.discover}</Text>
            <ArrowUpRight size={18} color={palette.forest[900]} strokeWidth={2.4} />
          </PressableScale>
          <Rating value={place.ratingAvg} count={place.reviewCount} dark />
        </View>
      </Animated.View>
    </View>
  );
}

function Dot({ index, width, scrollX }: { index: number; width: number; scrollX: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const range = [(index - 1) * width, index * width, (index + 1) * width];
    return {
      width: interpolate(scrollX.value, range, [7, 24, 7], Extrapolation.CLAMP),
      opacity: interpolate(scrollX.value, range, [0.45, 1, 0.45], Extrapolation.CLAMP),
    };
  });
  return <Animated.View style={style} className="h-[7px] rounded-full bg-gold" />;
}
