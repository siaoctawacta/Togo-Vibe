import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { X } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Linking, Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { resolveImage } from '../../data/images';
import { creditFor } from '../../data/photoCredits';
import { useI18n } from '../../i18n/I18nProvider';

interface Props {
  images: string[];
  /** Index to open at; null = closed. */
  openAt: number | null;
  title: string;
  onClose: () => void;
}

/**
 * Full-screen photo viewer with swipe between photos and the photo credit
 * (the Commons licences require attribution). Pinch-to-zoom uses the native
 * ScrollView zoom, which iOS supports.
 */
export function PhotoViewer({ images, openAt, title, onClose }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const [index, setIndex] = useState(openAt ?? 0);
  const [lastOpenAt, setLastOpenAt] = useState(openAt);
  if (openAt !== lastOpenAt) {
    setLastOpenAt(openAt);
    if (openAt !== null) setIndex(openAt);
  }

  // RN web ignores contentOffset, so also position the pager when it opens.
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (openAt !== null) pager.current?.scrollTo({ x: openAt * width, animated: false });
  }, [openAt, width]);

  const credit = creditFor(images[index]);

  return (
    <Modal
      visible={openAt !== null}
      animationType="fade"
      onRequestClose={onClose}
      supportedOrientations={['portrait', 'landscape']}
      statusBarTranslucent
    >
      <StatusBar style="light" />
      <View className="flex-1 bg-black">
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          // Start on the tapped photo (contentOffset is read on mount).
          contentOffset={{ x: (openAt ?? 0) * width, y: 0 }}
          onScroll={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
          scrollEventThrottle={32}
          ref={pager}
        >
          {images.map((ref, i) => (
            <ScrollView
              key={ref}
              style={{ width, height }}
              contentContainerStyle={{ width, height }}
              maximumZoomScale={3}
              minimumZoomScale={1}
              centerContent
              showsHorizontalScrollIndicator={false}
              showsVerticalScrollIndicator={false}
            >
              <Image
                source={resolveImage(ref)}
                style={{ width, height }}
                contentFit="contain"
                accessibilityLabel={`${title} ${i + 1}/${images.length}`}
              />
            </ScrollView>
          ))}
        </ScrollView>

        <View
          style={{ paddingTop: insets.top + 8 }}
          className="absolute left-0 right-0 top-0 flex-row items-center justify-between px-5"
        >
          <Text className="font-sans-bold text-[13px] text-white/90">
            {index + 1} / {images.length}
          </Text>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t.place.closePhotos}
            hitSlop={10}
            className="h-10 w-10 items-center justify-center rounded-full bg-white/15"
          >
            <X size={20} color="#FFFFFF" />
          </Pressable>
        </View>

        <View style={{ paddingBottom: insets.bottom + 16 }} className="absolute bottom-0 left-0 right-0 px-5">
          <Text className="font-display text-[20px] text-white">{title}</Text>
          {credit && (
            <Text
              onPress={() => Linking.openURL(credit.source)}
              accessibilityRole="link"
              className="mt-1 font-sans text-[12px] text-white/65"
            >
              {t.place.photoBy.replace('{author}', credit.author).replace('{licence}', credit.licence)} · Wikimedia
              Commons
            </Text>
          )}
        </View>
      </View>
    </Modal>
  );
}
