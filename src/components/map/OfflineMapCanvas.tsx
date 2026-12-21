import { useEffect, useImperativeHandle, useMemo, useRef, useState, type ComponentRef } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path, Polygon, Rect } from 'react-native-svg';
import { regionName } from '../../data/explore';
import { clusterItems, expandCluster, type MapCluster, type MapRegion } from '../../data/smartMap';
import { project, regionShapes, unproject } from '../../data/togoMap';
import { useI18n } from '../../i18n/I18nProvider';
import { palette } from '../../theme/palette';
import { CLUSTER_SIZE, ClusterView, MapPinView, PIN, PIN_SELECTED } from './MapPin';
import type { MapCanvasProps } from './types';

/** Camera: centre and zoom (pixels per map unit; 100 map units = 1° of latitude). */
interface Cam {
  lat: number;
  lng: number;
  k: number;
}

// Gulf of Guinea, so the coast reads as coast (drawn under Togo's land).
const SEA = [
  [5.72, -1.2],
  [5.78, 0.3],
  [5.9, 0.68],
  [6.11, 1.19],
  [6.23, 1.62],
  [6.36, 2.4],
  [6.35, 3.2],
  [2.5, 3.2],
  [2.5, -1.2],
]
  .map(([lat, lng]) => {
    const p = project(lat, lng);
    return `${p.x},${p.y}`;
  })
  .join(' ');

const NEIGHBOURS = [
  { name: 'GHANA', lat: 8.1, lng: -0.45 },
  { name: 'BÉNIN', lat: 8.4, lng: 2.15 },
  { name: 'BURKINA FASO', lat: 11.35, lng: 0.6 },
];

/** Degrees of longitude per map unit at Togo's latitude. */
const LNG_PER_UNIT = 1 / (project(0, 1).x - project(0, 0).x);
const MIN_K = 0.3;
const MAX_K = 3000;
const clampK = (k: number) => Math.min(MAX_K, Math.max(MIN_K, k));

/**
 * Offline vector map of Togo with drag to pan, wheel / buttons to zoom, and the same pins,
 * clusters and selection as the native map. Used on web (react-native-maps has no web support)
 * and in Android builds made without a Google Maps key.
 */
export function OfflineMapCanvas({
  ref,
  items,
  selectedKey,
  onSelect,
  onMapPress,
  initialRegion,
  onRegionChange,
  user,
  insets,
}: MapCanvasProps) {
  const { l, t } = useI18n();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [cam, setCam] = useState<Cam | null>(null);
  const live = useRef({ cam: null as Cam | null, size, insets });
  const container = useRef<ComponentRef<typeof View>>(null);
  const tween = useRef<number | null>(null);

  useEffect(() => {
    live.current = { cam, size, insets };
  }, [cam, size, insets]);

  const camFor = (r: MapRegion, s = size): Cam => {
    const availH = Math.max(1, s.h - insets.top - insets.bottom);
    const kLat = availH / (r.latitudeDelta * 100);
    const kLng = s.w / (r.longitudeDelta / LNG_PER_UNIT);
    return { lat: r.latitude, lng: r.longitude, k: clampK(Math.min(kLat, kLng)) };
  };

  const regionFor = (c: Cam, s: { w: number; h: number }, ins: { top: number; bottom: number }): MapRegion => ({
    latitude: c.lat,
    longitude: c.lng,
    latitudeDelta: Math.max(1, s.h - ins.top - ins.bottom) / c.k / 100,
    longitudeDelta: (s.w / c.k) * LNG_PER_UNIT,
  });

  const onLayout = (e: LayoutChangeEvent) => {
    const next = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height };
    setSize(next);
    if (!cam) setCam(camFor(initialRegion, next));
  };

  // Smooth camera moves (centre and log-zoom interpolated).
  const animate = (to: Cam, ms = 420) => {
    const from = live.current.cam;
    if (tween.current) cancelAnimationFrame(tween.current);
    if (!from) {
      setCam(to);
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      const e = 1 - (1 - p) ** 3;
      setCam({
        lat: from.lat + (to.lat - from.lat) * e,
        lng: from.lng + (to.lng - from.lng) * e,
        k: Math.exp(Math.log(from.k) + (Math.log(to.k) - Math.log(from.k)) * e),
      });
      tween.current = p < 1 ? requestAnimationFrame(step) : null;
    };
    tween.current = requestAnimationFrame(step);
  };

  useImperativeHandle(ref, () => ({
    animateTo: (r) => animate(camFor(r, live.current.size)),
  }));

  // Report the region once the camera settles.
  useEffect(() => {
    if (!cam || !size.w) return;
    const timer = setTimeout(() => onRegionChange(regionFor(cam, size, insets)), 160);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cam, size, insets.top, insets.bottom]);

  // Drag to pan; a tap on empty map clears the selection.
  const startCam = useRef<Cam | null>(null);
  // Handlers only run during a gesture, never during render.
  const pan = useMemo(() => {
    // eslint-disable-next-line react-hooks/refs
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) + Math.abs(g.dy) > 5,
      onPanResponderGrant: () => {
        if (tween.current) cancelAnimationFrame(tween.current);
        startCam.current = live.current.cam;
      },
      onPanResponderMove: (_, g) => {
        const s = startCam.current;
        if (!s) return;
        const c = project(s.lat, s.lng);
        const next = unproject(c.x - g.dx / s.k, c.y - g.dy / s.k);
        setCam({ ...s, lat: next.lat, lng: next.lng });
      },
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dx) + Math.abs(g.dy) <= 5) onMapPress();
        startCam.current = null;
      },
      onPanResponderTerminationRequest: () => true,
    });
  }, [onMapPress]);

  // Mouse wheel / trackpad zoom.
  useEffect(() => {
    const el = container.current as unknown as HTMLElement | null;
    if (!el?.addEventListener) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const c = live.current.cam;
      if (!c) return;
      setCam({ ...c, k: clampK(c.k * Math.exp(-e.deltaY * 0.0018)) });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const region = cam && size.w ? regionFor(cam, size, insets) : initialRegion;
  const selected = items.find((i) => i.key === selectedKey);
  const clusters = useMemo(
    () => clusterItems(selectedKey ? items.filter((i) => i.key !== selectedKey) : items, region),
    // Region changes with the camera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, selectedKey, region.latitude, region.longitude, region.longitudeDelta],
  );

  if (!cam || !size.w) {
    return <View ref={container} onLayout={onLayout} style={StyleSheet.absoluteFill} className="bg-sand-100" />;
  }

  const centre = project(cam.lat, cam.lng);
  const cx = size.w / 2;
  const cy = insets.top + (size.h - insets.top - insets.bottom) / 2;
  const toScreen = (lat: number, lng: number) => {
    const p = project(lat, lng);
    return { x: cx + (p.x - centre.x) * cam.k, y: cy + (p.y - centre.y) * cam.k };
  };
  const vb = `${centre.x - cx / cam.k} ${centre.y - cy / cam.k} ${size.w / cam.k} ${size.h / cam.k}`;
  const zoomedOut = region.longitudeDelta > 1.2;

  const pressCluster = (c: MapCluster) => {
    if (c.items.length === 1) onSelect(c.items[0]);
    else animate(camFor(expandCluster(c, region)));
  };

  const me = user ? toScreen(user.lat, user.lng) : null;

  return (
    <View ref={container} onLayout={onLayout} style={StyleSheet.absoluteFill} className="overflow-hidden bg-sand-100" {...pan.panHandlers}>
      <Svg width={size.w} height={size.h} viewBox={vb} style={StyleSheet.absoluteFill}>
        <Rect x={-2000} y={-2000} width={5000} height={5000} fill="#EFEBDD" />
        <Polygon points={SEA} fill="#CFE8EE" />
        {regionShapes.map((r) => (
          <Path
            key={r.id}
            d={r.d}
            fill="#FFFFFF"
            stroke={palette.forest[200]}
            strokeWidth={Math.max(0.15, 1.1 / cam.k)}
            strokeLinejoin="round"
          />
        ))}
      </Svg>

      {NEIGHBOURS.map((n) => {
        const p = toScreen(n.lat, n.lng);
        return (
          <Text
            key={n.name}
            pointerEvents="none"
            style={{ position: 'absolute', left: p.x - 70, top: p.y - 8, width: 140 }}
            className="text-center font-sans-bold text-[11px] tracking-[3px] text-ink-400/70"
          >
            {n.name}
          </Text>
        );
      })}
      {zoomedOut &&
        regionShapes.map((r) => {
          const ll = unproject(r.label.x, r.label.y);
          const p = toScreen(ll.lat, ll.lng);
          const name = regionName(r.id);
          return (
            <Text
              key={r.id}
              pointerEvents="none"
              style={{ position: 'absolute', left: p.x - 60, top: p.y - 7, width: 120 }}
              className="text-center font-sans-bold text-[10px] uppercase tracking-[2px] text-forest/50"
            >
              {name ? l(name) : r.id}
            </Text>
          );
        })}

      {me && (
        <View pointerEvents="none" style={{ position: 'absolute', left: me.x - 9, top: me.y - 9 }}>
          <View className="h-[18px] w-[18px] rounded-full border-[3px] border-white bg-lagoon" />
          <Text className="absolute left-5 top-0 font-sans-bold text-[10px] text-lagoon">{t.explore.you}</Text>
        </View>
      )}

      {clusters.map((c) => {
        const p = toScreen(c.location.lat, c.location.lng);
        const single = c.items.length === 1;
        const box = single ? PIN : { w: CLUSTER_SIZE, h: CLUSTER_SIZE };
        return (
          <Pressable
            key={c.key}
            onPress={() => pressCluster(c)}
            accessibilityRole="button"
            accessibilityLabel={single ? c.items[0].name : `${c.items.length}: ${c.items.map((i) => i.name).join(', ')}`}
            style={{ position: 'absolute', left: p.x - box.w / 2, top: single ? p.y - box.h : p.y - box.h / 2 }}
          >
            {single ? <MapPinView item={c.items[0]} selected={false} /> : <ClusterView cluster={c} />}
          </Pressable>
        );
      })}
      {selected &&
        (() => {
          const p = toScreen(selected.location.lat, selected.location.lng);
          return (
            <View
              pointerEvents="none"
              style={{ position: 'absolute', left: p.x - PIN_SELECTED.w / 2, top: p.y - PIN_SELECTED.h }}
            >
              <MapPinView item={selected} selected />
            </View>
          );
        })()}
    </View>
  );
}
