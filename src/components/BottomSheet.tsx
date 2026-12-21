import { X } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { SHEET_MAX } from '../theme/layout';
import { palette } from '../theme/palette';

interface Props {
  visible: boolean;
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
  /** Pinned below the scrolling content (e.g. the main action). */
  footer?: ReactNode;
}

/** Slide-up sheet with a dimmed backdrop; stays mounted until its close animation ends. */
export function BottomSheet({ visible, title, closeLabel, onClose, children, footer }: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // Full width on phones; a centred sheet on tablets.
  const sheetWidth = Math.min(width, SHEET_MAX);
  const [mounted, setMounted] = useState(visible);
  const progress = useSharedValue(0);

  // Mount on open during render (not in an effect), so the first frame is already in place.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setMounted(true);
  }

  useEffect(() => {
    if (visible) {
      progress.set(withTiming(1, { duration: 340, easing: Easing.out(Easing.cubic) }));
    } else {
      progress.set(
        withTiming(0, { duration: 220, easing: Easing.in(Easing.quad) }, (finished) => {
          if (finished) scheduleOnRN(setMounted, false);
        }),
      );
    }
  }, [visible, progress]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.value) * height * 0.8 }] }));

  return (
    <Modal visible={mounted} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={backdropStyle} className="absolute inset-0 bg-forest-900/50">
        <Pressable accessibilityLabel={closeLabel} onPress={onClose} className="flex-1" />
      </Animated.View>

      <Animated.View
        style={[sheetStyle, { maxHeight: height * 0.9, paddingBottom: Math.max(insets.bottom, 16), width: sheetWidth, left: (width - sheetWidth) / 2 }]}
        className="absolute bottom-0 rounded-t-[32px] bg-sand"
        accessibilityViewIsModal
      >
        <View className="items-center pt-3">
          <View className="h-1.5 w-11 rounded-full bg-sand-200" />
        </View>
        <View className="flex-row items-center justify-between gap-3 px-6 pb-2 pt-3">
          <Text accessibilityRole="header" numberOfLines={2} className="flex-1 font-display text-[26px] leading-8 text-ink">
            {title}
          </Text>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
            className="h-10 w-10 items-center justify-center rounded-full bg-white"
          >
            <X size={18} color={palette.ink.DEFAULT} />
          </Pressable>
        </View>
        {children}
        {footer}
      </Animated.View>
    </Modal>
  );
}
