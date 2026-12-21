import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import mark from '../theme/brandMark';
import { palette } from '../theme/palette';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Same box as the native splash image (app.json → expo-splash-screen → imageWidth). */
const BOX = 200;
// The splash PNG draws the mark scaled down inside its square; widen the viewBox to match.
const PAD = (mark.size * (1 / mark.splashScale - 1)) / 2;
const VIEWBOX = `${-PAD} ${-PAD} ${mark.size + 2 * PAD} ${mark.size + 2 * PAD}`;
/** Where the pin's tip (and the pulse line) sits, as a fraction of BOX. */
const TIP = (mark.disc.cy + 350 + PAD) / (mark.size + 2 * PAD);
const L = mark.pulseLength;
const BLIP = 170; // length of the bright trace that runs along the pulse

/** Shortest time the intro stays up, so the animation is seen even when the app is ready at once. */
const MIN_MS = 2300;
const MIN_MS_REDUCED = 700;
const WORD_AT = 1200; // ms after mount

/**
 * First-launch animation. It starts on the exact frame of the native splash (same colour, same
 * mark, same size) and hides the splash under it, then plays: the pin hops onto the line, a
 * heartbeat runs along the pulse and ripples out from the tip, and the name rises in. It fades
 * away once `ready` is true and the minimum time has passed. Reduce motion: a short, still version.
 */
export function LaunchIntro({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const reduced = useReducedMotion();
  const [minElapsed, setMinElapsed] = useState(false);
  const [startedAt] = useState(Date.now);

  const hop = useSharedValue(0); // pin lift in px (negative = up)
  const squash = useSharedValue(1);
  const blip = useSharedValue(L + BLIP); // dash offset of the bright trace
  const ripple1 = useSharedValue(0);
  const ripple2 = useSharedValue(0);
  const lift = useSharedValue(0); // mark moves up to make room for the name
  const word = useSharedValue(0);
  const exit = useSharedValue(0);

  useEffect(() => {
    const t = setTimeout(() => setMinElapsed(true), reduced ? MIN_MS_REDUCED : MIN_MS);
    if (reduced) return () => clearTimeout(t);
    const ease = Easing.out(Easing.cubic);
    // 1. Pin hops up and lands with a little squash.
    hop.value = withDelay(
      180,
      withSequence(
        withTiming(-26, { duration: 240, easing: ease }),
        // Falls back like under gravity; never sinks below the line.
        withTiming(0, { duration: 190, easing: Easing.in(Easing.quad) }),
      ),
    );
    squash.value = withDelay(610, withSequence(withTiming(0.88, { duration: 90 }), withSpring(1, { damping: 7, stiffness: 300 })));
    // 2. On landing, a heartbeat trace runs left to right along the pulse…
    blip.value = withDelay(560, withTiming(-BLIP, { duration: 900, easing: Easing.inOut(Easing.quad) }));
    // …and two rings ripple out from the tip: lub, dub.
    ripple1.value = withDelay(620, withTiming(1, { duration: 900, easing: ease }));
    ripple2.value = withDelay(820, withTiming(1, { duration: 900, easing: ease }));
    return () => clearTimeout(t);
  }, [reduced, hop, squash, blip, ripple1, ripple2]);

  // 3. The mark rises and the name comes in under it, once its typeface has loaded.
  useEffect(() => {
    if (!ready) return;
    if (reduced) {
      word.value = withTiming(1, { duration: 250 });
      return;
    }
    const wait = Math.max(0, WORD_AT - (Date.now() - startedAt));
    const ease = Easing.out(Easing.cubic);
    lift.value = withDelay(wait, withTiming(1, { duration: 520, easing: ease }));
    word.value = withDelay(wait + 100, withTiming(1, { duration: 520, easing: ease }));
  }, [ready, reduced, startedAt, lift, word]);

  useEffect(() => {
    if (!ready || !minElapsed) return;
    exit.value = withTiming(1, { duration: reduced ? 200 : 420, easing: Easing.in(Easing.quad) }, (finished) => {
      if (finished) runOnJS(onDone)();
    });
  }, [ready, minElapsed, reduced, exit, onDone]);

  const rootStyle = useAnimatedStyle(() => ({ opacity: 1 - exit.value }));
  const groupStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -28 * lift.value }, { scale: 1 + 0.08 * exit.value }],
  }));
  const pinStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: hop.value }, { scaleY: squash.value }, { scaleX: 2 - squash.value }],
  }));
  const blipProps = useAnimatedProps(() => ({ strokeDashoffset: blip.value }));
  const ripple1Style = useAnimatedStyle(() => rippleFrame(ripple1.value));
  const ripple2Style = useAnimatedStyle(() => rippleFrame(ripple2.value));
  const wordStyle = useAnimatedStyle(() => ({
    opacity: word.value,
    transform: [{ translateY: 14 * (1 - word.value) }],
  }));

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.root, rootStyle]}
      pointerEvents={ready && minElapsed ? 'none' : 'auto'}
      accessible
      accessibilityLabel="TogoPulse"
      // The splash stays up until this exact frame is on screen, so the handover is invisible.
      onLayout={() => SplashScreen.hide()}
    >
      <Animated.View style={[styles.box, groupStyle]}>
        {/* Ground ripples, flattened into ellipses under the pin's tip. */}
        <Animated.View style={[styles.ripple, ripple1Style]} />
        <Animated.View style={[styles.ripple, ripple2Style]} />

        <Svg width={BOX} height={BOX} viewBox={VIEWBOX} style={StyleSheet.absoluteFill}>
          <Path
            d={mark.pulse}
            fill="none"
            stroke={palette.gold.DEFAULT}
            strokeWidth={mark.pulseWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <AnimatedPath
            d={mark.pulse}
            fill="none"
            stroke="white"
            strokeOpacity={0.9}
            strokeWidth={mark.pulseWidth * 0.55}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={[BLIP, L + BLIP]}
            animatedProps={blipProps}
          />
        </Svg>

        <Animated.View style={[StyleSheet.absoluteFill, styles.pinOrigin, pinStyle]}>
          <Svg width={BOX} height={BOX} viewBox={VIEWBOX}>
            <Defs>
              <LinearGradient id="introGold" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={palette.gold.DEFAULT} />
                <Stop offset="1" stopColor={palette.gold[600]} />
              </LinearGradient>
            </Defs>
            <Path d={mark.pin} fill="url(#introGold)" stroke="url(#introGold)" strokeWidth={mark.pinStroke} strokeLinejoin="round" />
            <Circle cx={mark.disc.cx} cy={mark.disc.cy} r={mark.disc.r} fill={palette.scarlet.DEFAULT} />
            <Path d={mark.star} fill="white" />
          </Svg>
        </Animated.View>
      </Animated.View>

      {/* Only once fonts are in: no flash of system type. */}
      {ready ? (
        <Animated.View style={[styles.words, wordStyle]}>
          <Text className="font-display-bold text-4xl text-white" allowFontScaling={false}>
            Togo<Text className="text-gold">Pulse</Text>
          </Text>
          <Text className="mt-1 font-sans-medium text-sm tracking-[3px] text-forest-100" allowFontScaling={false}>
            WOEZƆ · TOGO
          </Text>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

function rippleFrame(v: number) {
  'worklet';
  return {
    opacity: v === 0 ? 0 : 0.5 * (1 - v),
    transform: [{ scale: 0.3 + 1.5 * v }],
  };
}

const RIPPLE = BOX * 0.62;

const styles = StyleSheet.create({
  root: {
    backgroundColor: palette.forest[900],
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
  },
  box: { width: BOX, height: BOX },
  pinOrigin: { transformOrigin: ['50%', `${TIP * 100}%`, 0] },
  ripple: {
    position: 'absolute',
    width: RIPPLE,
    height: RIPPLE * 0.26,
    left: (BOX - RIPPLE) / 2,
    top: BOX * TIP - (RIPPLE * 0.26) / 2,
    borderRadius: RIPPLE,
    borderWidth: 2,
    borderColor: palette.gold.DEFAULT,
  },
  // Absolutely placed under the mark's centre so the mark itself stays exactly where the splash had it.
  words: {
    position: 'absolute',
    top: '50%',
    marginTop: BOX / 2 - 40,
    alignItems: 'center',
  },
});
