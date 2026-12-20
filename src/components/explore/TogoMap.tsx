import { LinearGradient } from 'expo-linear-gradient';
import { Navigation, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  FadeOutDown,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { regionName, type PlaceResult } from '../../data/explore';
import { directionsUrl, formatDistance, type LatLng } from '../../data/geo';
import { MAP_HEIGHT, MAP_WIDTH, project, regionShapes } from '../../data/togoMap';
import type { RegionId } from '../../data/types';
import { useI18n } from '../../i18n/I18nProvider';
import { TAB_BAR_CLEARANCE } from '../../navigation/TabBar';
import { palette } from '../../theme/palette';
import { shadows } from '../../theme/shadows';
import { categoryIcons } from '../home/CategoryChips';
import { PressableScale } from '../PressableScale';
import { SmartImage } from '../SmartImage';
import { Rating } from '../ui';

interface Props {
  results: PlaceResult[];
  /** Regions chosen in the filter drawer; empty = all. */
  activeRegions: RegionId[];
  origin: LatLng;
  isUserLocation: boolean;
  onOpenPlace: (id: string) => void;
  /** Place to show selected when the map opens (from Place Details). */
  initialSelected?: string;
}

interface Cluster {
  key: string;
  x: number;
  y: number;
  items: PlaceResult[];
}

/** Drop-pin outline (32x40 viewBox), anchored at its tip. */
export const PIN_PATH = 'M16 0C7.2 0 0 7 0 15.7 0 27.5 16 40 16 40s16-12.5 16-24.3C32 7 24.8 0 16 0z';

const PAD_X = 28;
const PAD_TOP = 56;
/** Pins closer than this (px) merge into one numbered cluster. */
const CLUSTER_PX = 30;
const PIN_W = 32;
const PIN_H = 40;
const SINGLE_CARD_H = 196;
const CLUSTER_CARD_H = 206;

/**
 * Offline vector map of Togo: real region outlines (Natural Earth), emerald
 * pins, distance-aware clusters and a preview card with directions.
 * Works without network or API keys. The Smart Map screen adds native
 * Google Maps / Mapbox tiles on top of this.
 */
export function TogoMap({ results, activeRegions, origin, isUserLocation, onOpenPlace, initialSelected }: Props) {
  const { t, l } = useI18n();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [selectedKey, setSelectedKey] = useState<string | null>(initialSelected ?? null);
  const shift = useSharedValue(0);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: width, h: height });
  };

  // Fit Togo into the space between the header and the tab bar.
  const fit = useMemo(() => {
    const availW = size.w - PAD_X * 2;
    const availH = size.h - PAD_TOP - TAB_BAR_CLEARANCE - 18;
    const scale = Math.max(0, Math.min(availW / MAP_WIDTH, availH / MAP_HEIGHT));
    return {
      scale,
      left: (size.w - MAP_WIDTH * scale) / 2,
      top: PAD_TOP + Math.max(0, (availH - MAP_HEIGHT * scale) / 2),
    };
  }, [size]);

  const toScreen = (lat: number, lng: number) => {
    const p = project(lat, lng);
    return { x: fit.left + p.x * fit.scale, y: fit.top + p.y * fit.scale };
  };

  // Greedy screen-space clustering, recomputed when results or size change.
  const clusters = useMemo<Cluster[]>(() => {
    if (!fit.scale) return [];
    const out: Cluster[] = [];
    results.forEach((r) => {
      const pt = toScreen(r.place.location.lat, r.place.location.lng);
      const near = out.find((c) => Math.hypot(c.x - pt.x, c.y - pt.y) < CLUSTER_PX);
      if (near) {
        near.items.push(r);
        near.x = (near.x * (near.items.length - 1) + pt.x) / near.items.length;
        near.y = (near.y * (near.items.length - 1) + pt.y) / near.items.length;
      } else {
        out.push({ key: r.place.id, x: pt.x, y: pt.y, items: [r] });
      }
    });
    return out.map((c) => ({ ...c, key: c.items.map((i) => i.place.id).sort().join('+') }));
    // toScreen only depends on fit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results, fit]);

  // A selection is one place (by id) or a whole cluster (by cluster key).
  // If filters remove it, it simply resolves to nothing.
  const selectedCluster = clusters.find((c) => c.key === selectedKey);
  const selectedSingle =
    selectedCluster?.items.length === 1
      ? selectedCluster.items[0]
      : selectedCluster
        ? undefined
        : results.find((r) => r.place.id === selectedKey);
  const activeKey = selectedCluster || selectedSingle ? selectedKey : null;
  const selectedY = selectedSingle
    ? toScreen(selectedSingle.place.location.lat, selectedSingle.place.location.lng).y
    : selectedCluster?.y;
  const cardH = selectedSingle ? SINGLE_CARD_H : selectedCluster ? CLUSTER_CARD_H : 0;

  // Pan the map up so the selected pin stays visible above the preview card.
  useEffect(() => {
    const visibleBottom = size.h - TAB_BAR_CLEARANCE - cardH - 24;
    const needed = selectedY !== undefined ? Math.max(0, selectedY - visibleBottom) : 0;
    shift.set(withSpring(-needed, { damping: 20, stiffness: 160 }));
  }, [selectedY, cardH, size.h, shift]);

  const canvasStyle = useAnimatedStyle(() => ({ transform: [{ translateY: shift.value }] }));
  const strokeWidth = fit.scale ? 1.4 / fit.scale : 1;
  const filtering = activeRegions.length > 0;
  const userPt = isUserLocation ? toScreen(origin.lat, origin.lng) : null;
  const userOnMap =
    userPt && userPt.x > 0 && userPt.x < size.w && userPt.y > 0 && userPt.y < size.h - TAB_BAR_CLEARANCE;

  return (
    <View className="flex-1 overflow-hidden" onLayout={onLayout}>
      <LinearGradient
        colors={[palette.sand[100], palette.sand[100], '#D7EEF2']}
        locations={[0, 0.72, 1]}
        style={StyleSheet.absoluteFill}
      />

      {fit.scale > 0 && (
        <Animated.View style={[StyleSheet.absoluteFill, canvasStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSelectedKey(null)} accessible={false} />

          {/* Neighbours, for orientation */}
          <NeighbourLabel text={t.explore.neighbours.north} style={{ top: fit.top - 40, left: 0, right: 0 }} center />
          <NeighbourLabel text={t.explore.neighbours.west} style={{ top: fit.top + MAP_HEIGHT * fit.scale * 0.55, left: 10 }} />
          <NeighbourLabel text={t.explore.neighbours.east} style={{ top: fit.top + MAP_HEIGHT * fit.scale * 0.62, right: 10 }} />
          <NeighbourLabel
            text={t.explore.neighbours.sea}
            style={{ top: fit.top + MAP_HEIGHT * fit.scale - 6, right: fit.left + MAP_WIDTH * fit.scale * 0.55 }}
            sea
          />

          <View
            pointerEvents="none"
            style={{ position: 'absolute', left: fit.left, top: fit.top, width: MAP_WIDTH * fit.scale, height: MAP_HEIGHT * fit.scale }}
          >
            <Svg width="100%" height="100%" viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}>
              {regionShapes.map((r) => {
                const active = !filtering || activeRegions.includes(r.id);
                return (
                  <Path
                    key={r.id}
                    d={r.d}
                    fill={active ? (filtering ? palette.forest[50] : '#FFFFFF') : palette.sand[200]}
                    fillOpacity={active ? 1 : 0.55}
                    stroke={active && filtering ? palette.forest[200] : palette.sand[200]}
                    strokeWidth={strokeWidth}
                    strokeLinejoin="round"
                  />
                );
              })}
            </Svg>
          </View>

          {regionShapes.map((r) => {
            const name = regionName(r.id);
            const active = !filtering || activeRegions.includes(r.id);
            return (
              <Text
                key={r.id}
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: fit.left + r.label.x * fit.scale - 60,
                  top: fit.top + r.label.y * fit.scale - 8,
                  width: 120,
                }}
                className={`text-center font-sans-bold text-[10px] uppercase tracking-[2px] ${
                  active && filtering ? 'text-forest' : 'text-ink-400'
                }`}
              >
                {name ? l(name) : r.id}
              </Text>
            );
          })}

          {userOnMap && userPt && <UserDot x={userPt.x} y={userPt.y} label={t.explore.you} />}

          {clusters.map((c, i) =>
            c.items.length === 1 ? (
              <PlacePin
                key={c.key}
                cluster={c}
                index={i}
                selected={activeKey === c.key}
                onPress={() => setSelectedKey(c.key)}
              />
            ) : (
              <ClusterPin
                key={c.key}
                cluster={c}
                index={i}
                selected={activeKey === c.key || c.items.some((r) => r.place.id === activeKey)}
                onPress={() => setSelectedKey(c.key)}
              />
            ),
          )}
        </Animated.View>
      )}

      {selectedSingle ? (
        <SinglePreview
          key={selectedSingle.place.id}
          result={selectedSingle}
          onClose={() => setSelectedKey(null)}
          onOpen={() => onOpenPlace(selectedSingle.place.id)}
          regionLabel={(() => {
            const n = regionName(selectedSingle.place.region);
            return n ? l(n) : '';
          })()}
        />
      ) : selectedCluster ? (
        <ClusterPreview
          key={selectedCluster.key}
          cluster={selectedCluster}
          onClose={() => setSelectedKey(null)}
          onPick={(id) => setSelectedKey(id)}
        />
      ) : null}
    </View>
  );
}

function NeighbourLabel({
  text,
  style,
  center,
  sea,
}: {
  text: string;
  style: object;
  center?: boolean;
  sea?: boolean;
}) {
  return (
    <Text
      pointerEvents="none"
      style={[{ position: 'absolute' }, style]}
      className={`font-sans-semibold text-[10px] tracking-[3px] ${center ? 'text-center' : ''} ${
        sea ? 'font-display text-[13px] normal-case tracking-[1px] text-lagoon/60' : 'text-ink-400/70'
      }`}
    >
      {text}
    </Text>
  );
}

/** Emerald drop pin with the category glyph; anchored at its tip. */
function PlacePin({
  cluster,
  index,
  selected,
  onPress,
}: {
  cluster: Cluster;
  index: number;
  selected: boolean;
  onPress: () => void;
}) {
  const { place } = cluster.items[0];
  const Icon = categoryIcons[place.category];
  const fill = selected ? palette.gold.DEFAULT : palette.forest.DEFAULT;
  return (
    <Animated.View
      entering={ZoomIn.delay(80 + index * 45).springify().damping(14)}
      style={{ position: 'absolute', left: cluster.x - PIN_W / 2, top: cluster.y - PIN_H, zIndex: selected ? 10 : 1 }}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={place.title}
        hitSlop={6}
        style={{ transform: [{ scale: selected ? 1.2 : 1 }], transformOrigin: 'bottom' }}
      >
        <Svg width={PIN_W} height={PIN_H} viewBox="0 0 32 40">
          <Path
            d={PIN_PATH}
            fill={fill}
            stroke="#FFFFFF"
            strokeWidth={2}
          />
        </Svg>
        <View className="absolute left-0 right-0 top-[8px] items-center">
          <Icon size={15} color={selected ? palette.forest[900] : '#FFFFFF'} strokeWidth={2.4} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

function ClusterPin({
  cluster,
  index,
  selected,
  onPress,
}: {
  cluster: Cluster;
  index: number;
  selected: boolean;
  onPress: () => void;
}) {
  const size = 38;
  return (
    <Animated.View
      entering={ZoomIn.delay(80 + index * 45).springify().damping(14)}
      style={{ position: 'absolute', left: cluster.x - size / 2, top: cluster.y - size / 2, zIndex: selected ? 10 : 2 }}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${cluster.items.length} places`}
        hitSlop={6}
        style={[{ width: size, height: size, transform: [{ scale: selected ? 1.15 : 1 }] }, shadows.card]}
        className={`items-center justify-center rounded-full border-[3px] border-white ${
          selected ? 'bg-gold' : 'bg-forest-900'
        }`}
      >
        <Text className={`font-sans-bold text-[14px] ${selected ? 'text-forest-900' : 'text-gold'}`}>
          {cluster.items.length}
        </Text>
      </Pressable>
      <View pointerEvents="none" className="absolute -inset-1.5 -z-10 rounded-full bg-forest/20" />
    </Animated.View>
  );
}

function UserDot({ x, y, label }: { x: number; y: number; label: string }) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.set(withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1, false));
  }, [pulse]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - pulse.value), transform: [{ scale: 1 + pulse.value * 2 }] }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x - 8, top: y - 8, zIndex: 5 }}>
      <Animated.View style={ring} className="absolute h-4 w-4 rounded-full bg-lagoon" />
      <View className="h-4 w-4 rounded-full border-2 border-white bg-lagoon" />
      <Text className="absolute left-5 top-0 font-sans-bold text-[10px] text-lagoon">{label}</Text>
    </View>
  );
}

function SinglePreview({
  result,
  regionLabel,
  onClose,
  onOpen,
}: {
  result: PlaceResult;
  regionLabel: string;
  onClose: () => void;
  onOpen: () => void;
}) {
  const { t } = useI18n();
  const { place, distanceKm } = result;
  return (
    <Animated.View
      entering={FadeInDown.springify().damping(18)}
      exiting={FadeOutDown.duration(160)}
      style={[{ bottom: TAB_BAR_CLEARANCE - 14 }, shadows.float]}
      className="absolute left-4 right-4 rounded-[28px] bg-white p-3"
    >
      <View className="flex-row gap-3">
        <SmartImage src={place.images[0]} tone={place.category} iconSize={26} className="h-[92px] w-[92px] rounded-2xl" />
        <View className="flex-1 pr-7">
          <Text numberOfLines={1} className="font-display text-[19px] text-ink">
            {place.title}
          </Text>
          <Text numberOfLines={1} className="mt-0.5 font-sans-medium text-[12px] text-ink-500">
            {place.city} · {regionLabel}
          </Text>
          <View className="mt-2 flex-row items-center gap-3">
            <Rating value={place.ratingAvg} count={place.reviewCount} />
            <View className="flex-row items-center gap-1 rounded-full bg-forest-50 px-2 py-0.5">
              <Navigation size={11} color={palette.forest.DEFAULT} />
              <Text className="font-sans-bold text-[11px] text-forest">{formatDistance(distanceKm)}</Text>
            </View>
          </View>
        </View>
        <Pressable
          onPress={onClose}
          accessibilityLabel="Close preview"
          hitSlop={8}
          className="absolute right-0 top-0 h-8 w-8 items-center justify-center rounded-full bg-sand"
        >
          <X size={15} color={palette.ink[600]} />
        </Pressable>
      </View>
      <View className="mt-3 flex-row gap-2.5">
        <PressableScale
          onPress={() => Linking.openURL(directionsUrl(place.location))}
          accessibilityRole="link"
          className="h-12 flex-1 flex-row items-center justify-center gap-2 rounded-full border border-forest-200 bg-white"
        >
          <Navigation size={16} color={palette.forest.DEFAULT} />
          <Text className="font-sans-bold text-[14px] text-forest">{t.explore.directions}</Text>
        </PressableScale>
        <PressableScale
          onPress={onOpen}
          accessibilityRole="button"
          className="h-12 flex-1 items-center justify-center rounded-full bg-forest"
        >
          <Text className="font-sans-bold text-[14px] text-white">{t.explore.details}</Text>
        </PressableScale>
      </View>
    </Animated.View>
  );
}

function ClusterPreview({
  cluster,
  onClose,
  onPick,
}: {
  cluster: Cluster;
  onClose: () => void;
  onPick: (placeId: string) => void;
}) {
  const { t } = useI18n();
  return (
    <Animated.View
      entering={FadeInDown.springify().damping(18)}
      exiting={FadeOutDown.duration(160)}
      style={[{ bottom: TAB_BAR_CLEARANCE - 14 }, shadows.float]}
      className="absolute left-4 right-4 rounded-[28px] bg-white py-3"
    >
      <View className="flex-row items-center justify-between px-4 pb-2.5">
        <Text className="font-sans-bold text-[14px] text-ink">
          {t.explore.placesHere.replace('{n}', String(cluster.items.length))}
        </Text>
        <Pressable
          onPress={onClose}
          accessibilityLabel="Close preview"
          hitSlop={8}
          className="h-8 w-8 items-center justify-center rounded-full bg-sand"
        >
          <X size={15} color={palette.ink[600]} />
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2.5 px-4">
        {cluster.items.map(({ place, distanceKm }) => (
          <PressableScale
            key={place.id}
            onPress={() => onPick(place.id)}
            accessibilityRole="button"
            accessibilityLabel={place.title}
            className="w-[150px]"
          >
            <SmartImage src={place.images[0]} tone={place.category} iconSize={20} className="h-[86px] w-full rounded-2xl" />
            <Text numberOfLines={1} className="mt-2 font-sans-bold text-[13px] text-ink">
              {place.title}
            </Text>
            <Text className="font-sans-medium text-[11px] text-ink-500">{formatDistance(distanceKm)}</Text>
          </PressableScale>
        ))}
      </ScrollView>
    </Animated.View>
  );
}
