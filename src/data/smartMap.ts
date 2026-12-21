import { getCategory, getSubcategory, type CategoryId, type SubcategoryId } from './categories';
import { data, normalize } from './index';
import { haversineKm, type LatLng } from './geo';
import { SPOTS, subOfCurated } from './spots';
import { regionShapes, unproject } from './togoMap';
import type { EntityKind, Hotel, Place, RegionId, Restaurant, Spot } from './types';

/**
 * A map layer is one kind of listing (spec pins: emerald places, amber food,
 * blue hotels; local spots take their category's colour).
 */
export type MapLayer = EntityKind;
export const MAP_LAYERS: MapLayer[] = ['place', 'restaurant', 'hotel', 'spot'];

/** Visible map area, in react-native-maps' Region shape. */
export interface MapRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

export type MapItem =
  | { kind: 'place'; key: string; id: string; name: string; city: string; region: RegionId; location: LatLng; sponsored: boolean; entity: Place }
  | { kind: 'restaurant'; key: string; id: string; name: string; city: string; region: RegionId; location: LatLng; sponsored: boolean; entity: Restaurant }
  | { kind: 'hotel'; key: string; id: string; name: string; city: string; region: RegionId; location: LatLng; sponsored: boolean; entity: Hotel }
  | { kind: 'spot'; key: string; id: string; name: string; city: string; region: RegionId; location: LatLng; sponsored: boolean; entity: Spot };

export const itemKey = (kind: EntityKind, id: string) => `${kind}:${id}`;

/** Every listing with a position, places first. */
export const MAP_ITEMS: MapItem[] = [
  ...data.places.map((p) => ({
    kind: 'place' as const,
    key: itemKey('place', p.id),
    id: p.id,
    name: p.title,
    city: p.city,
    region: p.region,
    location: p.location,
    sponsored: false,
    entity: p,
  })),
  ...data.restaurants.map((r) => ({
    kind: 'restaurant' as const,
    key: itemKey('restaurant', r.id),
    id: r.id,
    name: r.name,
    city: r.city,
    region: r.region,
    location: r.location,
    sponsored: r.isSponsored,
    entity: r,
  })),
  ...data.hotels.map((h) => ({
    kind: 'hotel' as const,
    key: itemKey('hotel', h.id),
    id: h.id,
    name: h.name,
    city: h.city,
    region: h.region,
    location: h.location,
    sponsored: h.isSponsored,
    entity: h,
  })),
  ...SPOTS.map((sp) => ({
    kind: 'spot' as const,
    key: itemKey('spot', sp.id),
    id: sp.id,
    name: sp.name,
    city: sp.city,
    region: sp.region,
    location: { lat: sp.lat, lng: sp.lng },
    sponsored: false,
    entity: sp,
  })),
];

/** The subcategory an item is filed under (spots always; curated listings when mapped). */
export const itemSub = (i: MapItem): SubcategoryId | undefined =>
  i.kind === 'spot' ? (i.entity.sub as SubcategoryId) : subOfCurated(i.kind, i.id);

export const layerCounts = () =>
  MAP_LAYERS.reduce((acc, k) => ({ ...acc, [k]: MAP_ITEMS.filter((i) => i.kind === k).length }), {} as Record<MapLayer, number>);

const haystack = (i: MapItem) => {
  const sub = getSubcategory(itemSub(i) ?? '');
  const subWords = sub ? [sub.label.en, sub.label.fr, getCategory(sub.category).label.en, getCategory(sub.category).label.fr] : [];
  const extra =
    i.kind === 'place'
      ? [i.entity.category, i.entity.tagline.en, i.entity.tagline.fr, i.entity.location.address]
      : i.kind === 'restaurant'
        ? [i.entity.cuisine, ...i.entity.specialties.flatMap((s) => [s.en, s.fr]), i.entity.location.address]
        : i.kind === 'hotel'
          ? [i.entity.type, ...i.entity.amenities, i.entity.location.address]
          : [i.entity.address ?? ''];
  return normalize([i.name, i.city, ...extra, ...subWords].join(' '));
};
const haystacks = new Map(MAP_ITEMS.map((i) => [i.key, haystack(i)]));

/** Optional category filter: a whole category or one subcategory. */
export type VibeFilter = { category: CategoryId; sub?: SubcategoryId } | null;

/** Items on the chosen layers that match the category filter and the search (every word must match). */
export function filterMapItems(layers: MapLayer[], query: string, vibe: VibeFilter = null) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return MAP_ITEMS.filter((i) => {
    if (!layers.includes(i.kind)) return false;
    if (vibe) {
      const sub = getSubcategory(itemSub(i) ?? '');
      if (!sub || sub.category !== vibe.category || (vibe.sub && sub.id !== vibe.sub)) return false;
    }
    return words.every((w) => haystacks.get(i.key)!.includes(w));
  });
}

// ---------------------------------------------------------------------------
// Geometry

const pad = (b: Bounds, ratio: number, min: number): MapRegion => {
  const latitudeDelta = Math.max((b.maxLat - b.minLat) * (1 + ratio), min);
  const longitudeDelta = Math.max((b.maxLng - b.minLng) * (1 + ratio), min);
  return {
    latitude: (b.minLat + b.maxLat) / 2,
    longitude: (b.minLng + b.maxLng) / 2,
    latitudeDelta,
    longitudeDelta,
  };
};

interface Bounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

const boundsOf = (points: LatLng[]): Bounds => ({
  minLat: Math.min(...points.map((p) => p.lat)),
  maxLat: Math.max(...points.map((p) => p.lat)),
  minLng: Math.min(...points.map((p) => p.lng)),
  maxLng: Math.max(...points.map((p) => p.lng)),
});

// Region outlines back to lat/lng (they are stored in map units).
const regionPoints = new Map(
  regionShapes.map((r) => {
    const nums = (r.d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    const pts: LatLng[] = [];
    for (let i = 0; i + 1 < nums.length; i += 2) pts.push(unproject(nums[i], nums[i + 1]));
    return [r.id, pts] as const;
  }),
);

/** The whole country, with a little margin. */
export const TOGO_REGION: MapRegion = pad(boundsOf([...regionPoints.values()].flat()), 0.08, 0);

/** One administrative region, with a margin. */
export const regionView = (id: RegionId): MapRegion => pad(boundsOf(regionPoints.get(id) ?? []), 0.15, 0.2);

/** A view that shows all these items (closer in for a single one). */
export const fitItems = (items: MapItem[]): MapRegion =>
  items.length === 0 ? TOGO_REGION : pad(boundsOf(items.map((i) => i.location)), 0.5, 0.04);

/** Close view of one point. */
export const focusView = (p: LatLng, delta = 0.06): MapRegion => ({
  latitude: p.lat,
  longitude: p.lng,
  latitudeDelta: delta,
  longitudeDelta: delta,
});

export const inView = (r: MapRegion, p: LatLng) =>
  Math.abs(p.lat - r.latitude) <= r.latitudeDelta / 2 && Math.abs(p.lng - r.longitude) <= r.longitudeDelta / 2;

/** Zoom in (factor < 1) or out (factor > 1) around the same centre, within sane limits. */
export const zoomed = (r: MapRegion, factor: number): MapRegion => {
  const f = Math.min(Math.max(factor, 0.005 / r.latitudeDelta), TOGO_REGION.latitudeDelta * 1.6 / r.latitudeDelta);
  return { ...r, latitudeDelta: r.latitudeDelta * f, longitudeDelta: r.longitudeDelta * f };
};

// ---------------------------------------------------------------------------
// Clustering

export interface MapCluster {
  key: string;
  location: LatLng;
  items: MapItem[];
}

/** Grid cells across the visible width: pins in the same cell merge. */
const CELLS_ACROSS = 7;
/** Below this zoom (degrees of longitude in view) every pin stands alone. */
const NO_CLUSTER_BELOW = 0.03;

/**
 * Groups pins that would overlap at the current zoom into numbered clusters.
 * The grid is anchored to fixed coordinates, so clusters stay put while panning.
 */
export function clusterItems(items: MapItem[], region: MapRegion): MapCluster[] {
  if (region.longitudeDelta < NO_CLUSTER_BELOW) {
    return items.map((i) => ({ key: i.key, location: i.location, items: [i] }));
  }
  const cell = region.longitudeDelta / CELLS_ACROSS;
  const groups = new Map<string, MapItem[]>();
  items.forEach((i) => {
    const k = `${Math.floor(i.location.lat / cell)}:${Math.floor(i.location.lng / cell)}`;
    groups.set(k, [...(groups.get(k) ?? []), i]);
  });
  // Neighbouring cells can still put two bubbles on top of each other: merge those.
  const merged: MapItem[][] = [];
  const centre = (g: MapItem[]) => ({
    lat: g.reduce((s, i) => s + i.location.lat, 0) / g.length,
    lng: g.reduce((s, i) => s + i.location.lng, 0) / g.length,
  });
  [...groups.values()].forEach((g) => {
    const c = centre(g);
    const near = merged.find((m) => {
      const mc = centre(m);
      return Math.abs(mc.lat - c.lat) < cell * 0.7 && Math.abs(mc.lng - c.lng) < cell * 0.7;
    });
    if (near) near.push(...g);
    else merged.push([...g]);
  });
  return merged.map((group) => ({
    key: group.length === 1 ? group[0].key : group.map((i) => i.key).sort().join('+'),
    location: centre(group),
    items: group,
  }));
}

/** View to open a cluster: fit its pins, or zoom in a lot if they share one spot. */
export function expandCluster(c: MapCluster, current: MapRegion): MapRegion {
  const fit = fitItems(c.items);
  return fit.longitudeDelta < current.longitudeDelta * 0.8 ? fit : { ...zoomed(current, 0.25), latitude: c.location.lat, longitude: c.location.lng };
}

/** Items in view, nearest the centre of the map first. */
export function itemsInView(items: MapItem[], r: MapRegion) {
  const centre = { lat: r.latitude, lng: r.longitude };
  return items
    .filter((i) => inView(r, i.location))
    .map((i) => ({ item: i, d: haversineKm(centre, i.location) }))
    .sort((a, b) => a.d - b.d)
    .map((x) => x.item);
}
