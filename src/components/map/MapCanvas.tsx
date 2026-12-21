import { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform, StyleSheet } from 'react-native';
import MapView, { Marker, type MapStyleElement, type Region } from 'react-native-maps';
import { clusterItems, expandCluster, type MapCluster, type MapItem, type MapRegion } from '../../data/smartMap';
import { ClusterView, MapPinView } from './MapPin';
import { OfflineMapCanvas } from './OfflineMapCanvas';
import type { MapCanvasProps } from './types';

/**
 * Google Maps on Android needs a key baked into the build (GOOGLE_MAPS_ANDROID_API_KEY, see
 * app.config.js); without one it crashes the app as soon as a map opens. Expo Go ships its own key.
 * A build made without the key gets the offline vector map instead.
 */
const HAS_NATIVE_MAP =
  Platform.OS !== 'android' ||
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
  Constants.expoConfig?.extra?.googleMapsAndroid === true;

/**
 * Native map: Apple Maps on iOS (no key needed), Google Maps on Android. Custom SVG pins,
 * zoom-aware clusters. The web build, and Android builds without a Maps key, use OfflineMapCanvas.
 */
export const MapCanvas = HAS_NATIVE_MAP ? NativeMapCanvas : OfflineMapCanvas;

function NativeMapCanvas({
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
  const map = useRef<MapView>(null);
  const [region, setRegion] = useState<MapRegion>(initialRegion);
  // Marker presses also reach the map's onPress on some platforms; ignore those.
  const markerPressed = useRef(false);
  const noteMarkerPress = () => {
    markerPressed.current = true;
    setTimeout(() => {
      markerPressed.current = false;
    }, 400);
  };

  useImperativeHandle(ref, () => ({
    animateTo: (r) => map.current?.animateToRegion(r, 450),
  }));

  // The selected pin always stands alone, outside any cluster.
  const selected = items.find((i) => i.key === selectedKey);
  const clusters = useMemo(
    () => clusterItems(selectedKey ? items.filter((i) => i.key !== selectedKey) : items, region),
    [items, region, selectedKey],
  );

  const pressCluster = (c: MapCluster) => {
    noteMarkerPress();
    if (c.items.length === 1) onSelect(c.items[0]);
    else map.current?.animateToRegion(expandCluster(c, region), 450);
  };

  return (
    <MapView
      ref={map}
      style={StyleSheet.absoluteFill}
      initialRegion={initialRegion}
      onRegionChangeComplete={(r: Region) => {
        setRegion(r);
        onRegionChange(r);
      }}
      onPress={(e) => {
        if (e.nativeEvent.action === 'marker-press' || markerPressed.current) return;
        onMapPress();
      }}
      mapPadding={{ top: insets.top, bottom: insets.bottom, left: 0, right: 0 }}
      showsUserLocation={!!user}
      showsMyLocationButton={false}
      showsPointsOfInterests={false}
      showsCompass={false}
      toolbarEnabled={false}
      pitchEnabled={false}
      rotateEnabled={false}
      moveOnMarkerPress={false}
      mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
      customMapStyle={MAP_STYLE}
      userInterfaceStyle="light"
    >
      {clusters.map((c) =>
        c.items.length === 1 ? (
          <ItemMarker key={c.key} item={c.items[0]} selected={false} onPress={() => pressCluster(c)} />
        ) : (
          <ClusterMarker key={c.key} cluster={c} onPress={() => pressCluster(c)} />
        ),
      )}
      {selected && (
        <ItemMarker
          key={`${selected.key}:selected`}
          item={selected}
          selected
          onPress={noteMarkerPress}
        />
      )}
    </MapView>
  );
}

/**
 * Custom marker views are snapshotted: track changes only until the SVG has
 * drawn, then freeze for smooth panning. Markers remount when they change.
 */
function useFirstFrames() {
  const [track, setTrack] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setTrack(false), 600);
    return () => clearTimeout(t);
  }, []);
  return track;
}

function ItemMarker({ item, selected, onPress }: { item: MapItem; selected: boolean; onPress: () => void }) {
  const track = useFirstFrames();
  return (
    <Marker
      coordinate={{ latitude: item.location.lat, longitude: item.location.lng }}
      anchor={{ x: 0.5, y: 1 }}
      onPress={onPress}
      stopPropagation
      tracksViewChanges={track}
      zIndex={selected ? 1000 : item.sponsored ? 2 : 1}
      accessibilityLabel={item.name}
    >
      <MapPinView item={item} selected={selected} />
    </Marker>
  );
}

function ClusterMarker({ cluster, onPress }: { cluster: MapCluster; onPress: () => void }) {
  const track = useFirstFrames();
  return (
    <Marker
      coordinate={{ latitude: cluster.location.lat, longitude: cluster.location.lng }}
      anchor={{ x: 0.5, y: 0.5 }}
      onPress={onPress}
      stopPropagation
      tracksViewChanges={track}
      zIndex={5}
      accessibilityLabel={`${cluster.items.length}`}
    >
      <ClusterView cluster={cluster} />
    </Marker>
  );
}

/** Google Maps (Android) style: warm, quiet base map so the brand pins stand out. */
const MAP_STYLE: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#F4F1E8' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#6B7280' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#FAF8F3' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#FFFFFF' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#FCE7A8' }] },
  { featureType: 'road', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#CFE8EE' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#4B8A99' }] },
  { featureType: 'landscape.natural', elementType: 'geometry', stylers: [{ color: '#E9EEDC' }] },
  { featureType: 'administrative.country', elementType: 'geometry.stroke', stylers: [{ color: '#006A4E' }, { weight: 1.2 }] },
];
