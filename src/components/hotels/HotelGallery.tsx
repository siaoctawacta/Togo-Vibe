import { useState } from 'react';
import { Pressable, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useI18n } from '../../i18n/I18nProvider';
import { SmartImage } from '../SmartImage';
import type { GallerySlide } from './amenities';

interface Props {
  slides: GallerySlide[];
  height: number;
  label: string;
  onPress: () => void;
  className?: string;
}

/** In-card swipeable gallery: swipe for more photos, tap to open the hotel. */
export function HotelGallery({ slides, height, label, onPress, className }: Props) {
  const { t } = useI18n();
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width === 0) return;
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== index) setIndex(Math.max(0, Math.min(slides.length - 1, i)));
  };

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height }}
      className={`overflow-hidden bg-lagoon-50 ${className ?? ''}`}
    >
      {width > 0 && (
        <ScrollView
          horizontal
          pagingEnabled
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={32}
          scrollEnabled={slides.length > 1}
        >
          {slides.map((s, i) => (
            <Pressable
              key={s.src ?? `${s.tone}-${i}`}
              onPress={onPress}
              accessibilityRole="imagebutton"
              accessibilityLabel={`${label}, ${t.hotels.photo.replace('{i}', String(i + 1)).replace('{n}', String(slides.length))}`}
              style={{ width, height }}
            >
              <SmartImage src={s.src} tone={s.tone} iconSize={46} priority={i === 0 ? 'high' : 'low'} style={{ flex: 1 }} />
            </Pressable>
          ))}
        </ScrollView>
      )}
      {slides.length > 1 && (
        <View pointerEvents="none" className="absolute bottom-2.5 left-0 right-0 flex-row justify-center gap-1.5">
          {slides.map((_, i) => (
            <View
              key={i}
              className={`h-1.5 rounded-full ${i === index ? 'w-5 bg-white' : 'w-1.5 bg-white/60'}`}
            />
          ))}
        </View>
      )}
    </View>
  );
}
