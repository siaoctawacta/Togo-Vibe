import { useId } from 'react';
import { Platform } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';
import mark from '../theme/brandMark';
import { palette } from '../theme/palette';

const S = mark.size;
// Decorative: hidden from screen readers. On web `accessible` would reach the DOM as an invalid attribute.
const hidden = (Platform.OS === 'web' ? { 'aria-hidden': true } : { accessible: false }) as { accessible?: boolean };
const T = 64; // kente tile, as in scripts/brand/build-icons.js

/**
 * The TogoPulse mark, same shape as the app icon: gold pin on a pulse line, flag star in its head.
 * `tile`: draw it on the icon's rounded forest background, like the home-screen icon.
 */
export function BrandMark({ size = 48, pulse = true, tile = false }: { size?: number; pulse?: boolean; tile?: boolean }) {
  // useId returns ":r1:"-style ids; colons break url(#…) references on web.
  const id = `brand${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const mk = (
    <>
      {pulse ? (
        <Path d={mark.pulse} fill="none" stroke={palette.gold.DEFAULT} strokeWidth={mark.pulseWidth} strokeLinecap="round" strokeLinejoin="round" />
      ) : null}
      <Path d={mark.pin} fill={`url(#${id}gold)`} stroke={`url(#${id}gold)`} strokeWidth={mark.pinStroke} strokeLinejoin="round" />
      <Circle cx={mark.disc.cx} cy={mark.disc.cy} r={mark.disc.r} fill={palette.scarlet.DEFAULT} />
      <Path d={mark.star} fill="white" />
    </>
  );
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${S} ${S}`} {...hidden}>
      <Defs>
        <LinearGradient id={`${id}gold`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={palette.gold.DEFAULT} />
          <Stop offset="1" stopColor={palette.gold[600]} />
        </LinearGradient>
        {tile ? (
          <>
            <LinearGradient id={`${id}bg`} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={palette.forest[500]} />
              <Stop offset="0.55" stopColor={palette.forest[700]} />
              <Stop offset="1" stopColor={palette.forest[900]} />
            </LinearGradient>
            <Pattern id={`${id}kente`} patternUnits="userSpaceOnUse" width={T} height={T}>
              <Path d={`M0 ${T / 2} L${T / 4} ${T / 4} L${T / 2} ${T / 2} L${(3 * T) / 4} ${T / 4} L${T} ${T / 2}`} stroke={palette.gold.DEFAULT} strokeWidth={3} fill="none" />
              <Path d={`M${T / 2} ${T / 2 + 7} L${T / 2 + 9} ${T / 2 + 16} L${T / 2} ${T / 2 + 25} L${T / 2 - 9} ${T / 2 + 16} Z`} fill={palette.gold.DEFAULT} />
            </Pattern>
            <ClipPath id={`${id}round`}>
              <Rect width={S} height={S} rx={S * 0.225} />
            </ClipPath>
          </>
        ) : null}
      </Defs>
      {tile ? (
        <G clipPath={`url(#${id}round)`}>
          <Rect width={S} height={S} fill={`url(#${id}bg)`} />
          <Rect width={S} height={S} fill={`url(#${id}kente)`} opacity={0.07} />
          {mk}
        </G>
      ) : (
        mk
      )}
    </Svg>
  );
}
