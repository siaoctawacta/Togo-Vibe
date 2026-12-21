import type { LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

interface Props {
  Icon: LucideIcon;
  /** Background of the badge and the icon colour. */
  bg: string;
  color: string;
  size?: number;
  iconSize?: number;
  /** Corner radius; defaults to a circle. */
  radius?: number;
  /** Pops in (spring + small wiggle) when it mounts, after this delay in ms. */
  enterDelay?: number;
  /** Gentle up-and-down drift while idle. */
  float?: boolean;
  /** A soft ring that pulses outwards (for hero icons). */
  halo?: boolean;
  /** Ring colour; defaults to the badge background. */
  haloColor?: string;
}

/**
 * Icon in a rounded badge with the app's category motion: it pops in with a
 * spring and a wiggle, can drift while idle, and can pulse a halo. All motion
 * is skipped when the system asks for reduced motion.
 */
export function VibeBadge({ Icon, bg, color, size = 48, iconSize, radius, enterDelay, float, halo, haloColor }: Props) {
  const reduce = useReducedMotion();
  const pop = useSharedValue(reduce || enterDelay === undefined ? 1 : 0);
  const tilt = useSharedValue(0);
  const drift = useSharedValue(0);
  const ring = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    if (enterDelay !== undefined) {
      pop.set(withDelay(enterDelay, withSpring(1, { damping: 11, stiffness: 180 })));
      tilt.set(
        withDelay(
          enterDelay + 120,
          withSequence(
            withTiming(-12, { duration: 110 }),
            withTiming(9, { duration: 130 }),
            withTiming(-5, { duration: 120 }),
            withSpring(0, { damping: 8 }),
          ),
        ),
      );
    }
    if (float) {
      const ease = Easing.inOut(Easing.sin);
      drift.set(
        withDelay(
          (enterDelay ?? 0) + 400,
          withRepeat(withSequence(withTiming(-3, { duration: 1500, easing: ease }), withTiming(0, { duration: 1500, easing: ease })), -1),
        ),
      );
    }
    if (halo) {
      ring.set(withRepeat(withTiming(1, { duration: 2200, easing: Easing.out(Easing.quad) }), -1));
    }
  }, [reduce, enterDelay, float, halo, pop, tilt, drift, ring]);

  const badgeStyle = useAnimatedStyle(() => ({
    opacity: pop.get(),
    transform: [{ translateY: drift.get() }, { scale: 0.6 + pop.get() * 0.4 }, { rotate: `${tilt.get()}deg` }],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.45 * (1 - ring.get()),
    transform: [{ scale: 1 + ring.get() * 0.45 }],
  }));

  const r = radius ?? size / 2;
  return (
    <View style={{ width: size, height: size }}>
      {halo && (
        <Animated.View
          pointerEvents="none"
          style={[{ position: 'absolute', width: size, height: size, borderRadius: r, borderWidth: 2, borderColor: haloColor ?? bg }, ringStyle]}
        />
      )}
      <Animated.View
        style={[{ width: size, height: size, borderRadius: r, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }, badgeStyle]}
      >
        <Icon size={iconSize ?? Math.round(size * 0.46)} color={color} strokeWidth={2.2} />
      </Animated.View>
    </View>
  );
}
