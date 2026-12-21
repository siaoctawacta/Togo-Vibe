import type { Ref } from 'react';
import type { LatLng } from '../../data/geo';
import type { MapItem, MapRegion } from '../../data/smartMap';

export interface MapCanvasHandle {
  /** Move the camera so this region fills the area between the overlays. */
  animateTo: (region: MapRegion) => void;
}

export interface MapCanvasProps {
  ref?: Ref<MapCanvasHandle>;
  items: MapItem[];
  selectedKey: string | null;
  onSelect: (item: MapItem) => void;
  /** Tap on empty map. */
  onMapPress: () => void;
  initialRegion: MapRegion;
  /** Called when the camera settles. */
  onRegionChange: (region: MapRegion) => void;
  /** The user's position, when they shared it. */
  user: LatLng | null;
  /** Screen space covered by the top bar and the bottom sheet. */
  insets: { top: number; bottom: number };
}
