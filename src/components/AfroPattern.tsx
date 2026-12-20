import { useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';

interface Props {
  color?: string;
  opacity?: number;
  /** Tile size in px. */
  size?: number;
}

/**
 * Kente-inspired repeating motif (zigzag weave + diamonds + dots).
 * Fills its parent absolutely; used on image fallbacks and the Afiwa card.
 */
export function AfroPattern({ color = '#FFFFFF', opacity = 0.14, size = 28 }: Props) {
  // useId returns ":r1:"-style ids; colons break url(#…) references on web.
  const id = `afro${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const s = size;
  const h = s / 2;

  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <Pattern id={id} patternUnits="userSpaceOnUse" width={s} height={s}>
          <Path
            d={`M0 ${h} L${s / 4} ${s / 4} L${h} ${h} L${(3 * s) / 4} ${s / 4} L${s} ${h}`}
            stroke={color}
            strokeWidth={1.4}
            fill="none"
          />
          <Path
            d={`M${h} ${h + 3} L${h + 4} ${h + 7} L${h} ${h + 11} L${h - 4} ${h + 7} Z`}
            fill={color}
          />
          <Circle cx={0} cy={s - 3} r={1.2} fill={color} />
          <Circle cx={s} cy={s - 3} r={1.2} fill={color} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} opacity={opacity} />
    </Svg>
  );
}
