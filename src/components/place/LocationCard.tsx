import { Maximize2, MapPin, Navigation, Navigation2, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Path, Polygon } from 'react-native-svg';
import { data } from '../../data';
import { regionName } from '../../data/explore';
import { directionsUrl, formatDistance, wazeUrl, type LatLng } from '../../data/geo';
import { project, regionShapes } from '../../data/togoMap';
import type { GeoPoint, RegionId } from '../../data/types';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { shadows } from '../../theme/shadows';
import { PIN_PATH } from '../explore/TogoMap';
import { PressableScale } from '../PressableScale';

const MAP_H = 200;
/** Map units across the card (~1.2° of longitude, about 130 km). */
const VIEW_W = 118;

// Rough Gulf of Guinea coastline from Keta (Ghana) to Cotonou (Benin), so the
// sea shows beyond Togo's own coast. Togo's land is drawn over it.
const SEA = [
  [5.7, 0.4],
  [6.11, 1.19],
  [6.23, 1.62],
  [6.36, 2.4],
  [4.5, 2.4],
  [4.5, 0.4],
]
  .map(([lat, lng]) => {
    const p = project(lat, lng);
    return `${p.x},${p.y}`;
  })
  .join(' ');

/** Anything with a position: a place, restaurant or hotel. */
export interface MapPoint {
  id: string;
  region: RegionId;
  location: GeoPoint;
}

interface Props {
  place: MapPoint;
  /** Glyph inside the pin. */
  Icon: LucideIcon;
  /** Pin colour and glyph colour (spec: gold/emerald places, blue hotels). */
  pinColor?: string;
  iconColor?: string;
  origin: LatLng;
  isUserLocation: boolean;
  distanceKm: number;
  /** Opens the full map; without it the mini map is not tappable. */
  onOpenMap?: () => void;
}

/**
 * Offline mini map centred on the place (its region highlighted, other places
 * as dots), the address and distance, and one-tap directions in Google Maps or Waze.
 * Tapping the map can open the full Explore map with this point selected.
 */
export function LocationCard({
  place,
  Icon,
  pinColor = palette.gold.DEFAULT,
  iconColor = palette.forest[900],
  origin,
  isUserLocation,
  distanceKm,
  onOpenMap,
}: Props) {
  const { t, l } = useI18n();
  const [width, setWidth] = useState(0);
  const region = regionName(place.region);

  const scale = width / VIEW_W;
  const viewH = MAP_H / Math.max(scale, 0.0001);
  const c = project(place.location.lat, place.location.lng);
  const vx = c.x - VIEW_W / 2;
  const vy = c.y - viewH * 0.58;
  const toScreen = (lat: number, lng: number) => {
    const p = project(lat, lng);
    return { x: (p.x - vx) * scale, y: (p.y - vy) * scale };
  };
  const inView = (pt: { x: number; y: number }) => pt.x > 6 && pt.x < width - 6 && pt.y > 6 && pt.y < MAP_H - 6;

  const pin = toScreen(place.location.lat, place.location.lng);
  const others = data.places.filter((p) => p.id !== place.id).map((p) => ({ id: p.id, ...toScreen(p.location.lat, p.location.lng) }));
  const user = isUserLocation ? toScreen(origin.lat, origin.lng) : null;

  return (
    <View style={shadows.card} className="overflow-hidden rounded-3xl bg-white">
      <Pressable
        onPress={onOpenMap}
        disabled={!onOpenMap}
        accessibilityRole={onOpenMap ? 'button' : 'image'}
        accessibilityLabel={onOpenMap ? t.place.openMap : place.location.address}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{ height: MAP_H }}
        className="overflow-hidden bg-sand-100"
      >
        {width > 0 && (
          <>
            <Svg width={width} height={MAP_H} viewBox={`${vx} ${vy} ${VIEW_W} ${viewH}`}>
              <Polygon points={SEA} fill="#D7EEF2" />
              {regionShapes.map((r) => {
                const own = r.id === place.region;
                return (
                  <Path
                    key={r.id}
                    d={r.d}
                    fill={own ? palette.forest[50] : '#FFFFFF'}
                    stroke={own ? palette.forest[200] : palette.sand[200]}
                    strokeWidth={own ? 0.6 : 0.45}
                    strokeLinejoin="round"
                  />
                );
              })}
            </Svg>

            {regionShapes.map((r) => {
              const pt = { x: (r.label.x - vx) * scale, y: (r.label.y - vy) * scale };
              const name = regionName(r.id);
              if (!inView(pt) || Math.hypot(pt.x - pin.x, pt.y - pin.y) < 50) return null;
              return (
                <Text
                  key={r.id}
                  pointerEvents="none"
                  style={{ position: 'absolute', left: pt.x - 60, top: pt.y - 7, width: 120 }}
                  className={`text-center font-sans-bold text-[10px] uppercase tracking-[2px] ${
                    r.id === place.region ? 'text-forest/70' : 'text-ink-400'
                  }`}
                >
                  {name ? l(name) : r.id}
                </Text>
              );
            })}

            {others.filter(inView).map((o) => (
              <View
                key={o.id}
                pointerEvents="none"
                style={{ position: 'absolute', left: o.x - 5, top: o.y - 5 }}
                className="h-2.5 w-2.5 rounded-full border-2 border-white bg-forest"
              />
            ))}

            {user && inView(user) && (
              <View pointerEvents="none" style={{ position: 'absolute', left: user.x - 7, top: user.y - 7 }}>
                <View className="h-3.5 w-3.5 rounded-full border-2 border-white bg-lagoon" />
                <Text className="absolute left-4 top-[-1px] font-sans-bold text-[10px] text-lagoon">
                  {t.explore.you}
                </Text>
              </View>
            )}

            <Pulse x={pin.x} y={pin.y} />
            <View pointerEvents="none" style={{ position: 'absolute', left: pin.x - 18, top: pin.y - 46 }}>
              <Svg width={36} height={45} viewBox="0 0 32 40">
                <Path d={PIN_PATH} fill={pinColor} stroke="#FFFFFF" strokeWidth={2} />
              </Svg>
              <View className="absolute left-0 right-0 top-[9px] items-center">
                <Icon size={16} color={iconColor} strokeWidth={2.4} />
              </View>
            </View>
          </>
        )}

        {onOpenMap && (
          <View className="absolute right-3 top-3 flex-row items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5">
            <Maximize2 size={12} color={palette.forest.DEFAULT} />
            <Text className="font-sans-bold text-[11px] text-forest">{t.place.openMap}</Text>
          </View>
        )}
      </Pressable>

      <View className="p-4">
        <View className="flex-row items-start gap-2">
          <MapPin size={16} color={palette.forest.DEFAULT} style={{ marginTop: 2 }} />
          <View className="flex-1">
            <Text className="font-sans-semibold text-[14px] text-ink">{place.location.address}</Text>
            <Text className="font-sans text-[12px] text-ink-500">
              {region ? l(region) : ''} · {place.location.lat.toFixed(3)}, {place.location.lng.toFixed(3)}
            </Text>
          </View>
          <View className={`flex-row items-center gap-1 rounded-full px-2.5 py-1 ${isUserLocation ? 'bg-lagoon-50' : 'bg-forest-50'}`}>
            <Navigation2
              size={11}
              color={isUserLocation ? palette.lagoon.DEFAULT : palette.forest.DEFAULT}
              fill={isUserLocation ? palette.lagoon.DEFAULT : palette.forest.DEFAULT}
            />
            <Text className={`font-sans-bold text-[11px] ${isUserLocation ? 'text-lagoon' : 'text-forest'}`}>
              {(isUserLocation ? t.place.fromYou : t.place.fromLome).replace('{d}', formatDistance(distanceKm))}
            </Text>
          </View>
        </View>

        <View className="mt-4 flex-row gap-2.5">
          <PressableScale
            onPress={() => Linking.openURL(directionsUrl(place.location))}
            accessibilityRole="link"
            accessibilityLabel={`${t.place.directions}: ${t.place.googleMaps}`}
            className="h-12 flex-1 flex-row items-center justify-center gap-2 rounded-full bg-forest"
          >
            <Navigation size={16} color="#FFFFFF" />
            <Text className="font-sans-bold text-[14px] text-white">{t.place.googleMaps}</Text>
          </PressableScale>
          <PressableScale
            onPress={() => Linking.openURL(wazeUrl(place.location))}
            accessibilityRole="link"
            accessibilityLabel={`${t.place.directions}: ${t.place.waze}`}
            className="h-12 flex-1 flex-row items-center justify-center gap-2 rounded-full border border-forest-200 bg-white"
          >
            <Navigation size={16} color={palette.forest.DEFAULT} />
            <Text className="font-sans-bold text-[14px] text-forest">{t.place.waze}</Text>
          </PressableScale>
        </View>
      </View>
    </View>
  );
}

/** Soft gold ring under the pin tip. */
function Pulse({ x, y }: { x: number; y: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1, false));
  }, [p]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.45 * (1 - p.value), transform: [{ scale: 0.4 + p.value * 1.4 }] }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: x - 14, top: y - 7, width: 28, height: 14 }, ring]}
      className="rounded-full bg-gold"
    />
  );
}
