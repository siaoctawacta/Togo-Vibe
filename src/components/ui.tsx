import { ChevronRight, Heart, Star } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import type { EntityKind } from '../data/types';
import { useFavorites } from '../state/FavoritesProvider';
import { palette } from '../theme/palette';

/** Three-colour accent from the flag: green, gold, scarlet. */
export function FlagStripe({ className = '' }: { className?: string }) {
  return (
    <View className={`flex-row overflow-hidden rounded-full ${className}`} style={{ height: 3, width: 28 }}>
      <View className="flex-1 bg-forest" />
      <View className="flex-1 bg-gold" />
      <View className="flex-1 bg-scarlet" />
    </View>
  );
}

export function Rating({ value, dark = false, count }: { value: number; dark?: boolean; count?: number }) {
  return (
    <View className="flex-row items-center gap-1">
      <Star size={13} color={palette.gold.DEFAULT} fill={palette.gold.DEFAULT} />
      <Text className={`font-sans-bold text-[12px] ${dark ? 'text-white' : 'text-ink'}`}>{value.toFixed(1)}</Text>
      {count !== undefined && (
        <Text className={`font-sans text-[11px] ${dark ? 'text-white/70' : 'text-ink-500'}`}>({count})</Text>
      )}
    </View>
  );
}

/** Frosted pill used on top of photos. */
export function GlassPill({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <View className={`flex-row items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 ${className}`}>{children}</View>
  );
}

export function SaveButton({ kind, id, size = 34 }: { kind: EntityKind; id: string; size?: number }) {
  const { isSaved, toggle } = useFavorites();
  const saved = isSaved(kind, id);
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={saved ? 'Remove from favourites' : 'Save to favourites'}
      hitSlop={8}
      onPress={() => {
        scale.value = withSequence(withSpring(1.3, { damping: 6 }), withSpring(1));
        toggle(kind, id);
      }}
    >
      <Animated.View
        style={[{ width: size, height: size }, style]}
        className="items-center justify-center rounded-full bg-white/90"
      >
        <Heart
          size={size * 0.5}
          color={saved ? palette.scarlet.DEFAULT : palette.ink[800]}
          fill={saved ? palette.scarlet.DEFAULT : 'transparent'}
          strokeWidth={2}
        />
      </Animated.View>
    </Pressable>
  );
}

export function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View className="mb-4 flex-row items-end justify-between px-5">
      <View className="flex-1 pr-3">
        <Text className="font-display text-[22px] leading-7 text-ink">{title}</Text>
        {subtitle ? <Text className="mt-0.5 font-sans text-[13px] text-ink-500">{subtitle}</Text> : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={10} className="flex-row items-center pb-1">
          <Text className="font-sans-semibold text-[13px] text-forest">{actionLabel}</Text>
          <ChevronRight size={16} color={palette.forest.DEFAULT} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** "$$" with the unused tiers dimmed, e.g. $$·$$ for tier 2. */
export function PriceTier({ tier }: { tier: 1 | 2 | 3 | 4 }) {
  return (
    <Text className="font-sans-bold text-[12px] text-forest">
      {'$'.repeat(tier)}
      <Text className="text-ink-200">{'$'.repeat(4 - tier)}</Text>
    </Text>
  );
}
