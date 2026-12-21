import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { ChevronLeft, LocateFixed, Maximize, Minus, Plus, Search, X, type LucideIcon } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookingSheet } from '../components/hotels/BookingSheet';
import { MapCanvas } from '../components/map/MapCanvas';
import { layerColor } from '../components/map/MapPin';
import { MapPreviewCard } from '../components/map/MapPreviewCard';
import { MapSheet, SHEET_PEEK } from '../components/map/MapSheet';
import { categoryIcons, subIcons, vibeColors } from '../components/vibes/icons';
import { getCategory, getSubcategory } from '../data/categories';
import type { MapCanvasHandle } from '../components/map/types';
import { haversineKm } from '../data/geo';
import {
  filterMapItems,
  fitItems,
  type VibeFilter,
  focusView,
  itemKey,
  itemsInView,
  layerCounts,
  MAP_ITEMS,
  MAP_LAYERS,
  regionView,
  TOGO_REGION,
  zoomed,
  type MapItem,
  type MapLayer,
  type MapRegion,
} from '../data/smartMap';
import type { Hotel } from '../data/types';
import { useI18n } from '../i18n/I18nProvider';
import type { RootStackParamList } from '../navigation/types';
import { useLocation } from '../state/LocationProvider';
import { palette } from '../theme/palette';
import { shadows } from '../theme/shadows';

/** Top bar (search) plus layer chips, below the safe area. */
const TOP_BAR_H = 118;
const COUNTS = layerCounts();

/**
 * Smart Map: every place, restaurant, hotel and local spot on one native map,
 * with the spec's pin colours (emerald places, amber food, blue stays; spots
 * in their category's colour), an optional category filter, zoom-aware
 * clusters, layer chips, search, region shortcuts, "locate me", a list of
 * what is in view, and a preview card with the next step for each listing.
 */
export function SmartMapScreen() {
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'SmartMap'>>();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { t } = useI18n();
  const m = t.smartMap;
  const { origin, isUserLocation, status, request } = useLocation();
  const map = useRef<MapCanvasHandle>(null);
  const chipRow = useRef<ComponentRef<typeof ScrollView>>(null);
  const chipRowPlaced = useRef(false);

  const focusKey = params?.focus ? itemKey(params.focus.kind, params.focus.id) : null;
  const focusItem = MAP_ITEMS.find((i) => i.key === focusKey);
  // A category opened from its screen frames its own listings rather than all of Togo.
  const [initialRegion] = useState<MapRegion>(() =>
    focusItem
      ? focusView(focusItem.location, 0.1)
      : params?.vibe
        ? fitItems(filterMapItems(MAP_LAYERS, '', params.vibe))
        : TOGO_REGION,
  );
  const [region, setRegion] = useState<MapRegion>(initialRegion);
  const [layer, setLayer] = useState<MapLayer | 'all'>(focusItem?.kind ?? params?.layer ?? 'all');
  const [query, setQuery] = useState('');
  const [vibe, setVibe] = useState<VibeFilter>(params?.vibe ?? null);
  const [selectedKey, setSelectedKey] = useState<string | null>(focusItem?.key ?? null);
  const [expanded, setExpanded] = useState(false);
  const [bookingHotel, setBookingHotel] = useState<Hotel | null>(null);
  const [bookingOpen, setBookingOpen] = useState(false);

  const items = useMemo(() => filterMapItems(layer === 'all' ? MAP_LAYERS : [layer], query, vibe), [layer, query, vibe]);
  const searching = query.trim() !== '';
  const listItems = useMemo(
    () =>
      searching
        ? [...items].sort((a, b) => haversineKm(origin, a.location) - haversineKm(origin, b.location))
        : itemsInView(items, region),
    [items, region, searching, origin],
  );
  // A selection hidden by the layer or search simply closes.
  const selected = items.find((i) => i.key === selectedKey) ?? null;

  const topH = insets.top + TOP_BAR_H;
  const mapInsets = useMemo(() => ({ top: topH, bottom: SHEET_PEEK + insets.bottom }), [topH, insets.bottom]);
  const sheetH = Math.round(Math.min(height * 0.58, height - topH - 24));

  // "Locate me" waits for the permission prompt, then flies to the user.
  const wantsLocate = useRef(false);
  useEffect(() => {
    if (wantsLocate.current && isUserLocation) {
      wantsLocate.current = false;
      map.current?.animateTo(focusView(origin, 0.12));
    }
  }, [isUserLocation, origin]);

  const locate = () => {
    if (isUserLocation) map.current?.animateTo(focusView(origin, 0.12));
    else {
      wantsLocate.current = true;
      request();
    }
  };

  const select = (item: MapItem) => {
    setSelectedKey(item.key);
    setExpanded(false);
    // Zoom to town level from far out; otherwise just recentre.
    const next =
      region.longitudeDelta > 0.6
        ? focusView(item.location, 0.12)
        : { ...region, latitude: item.location.lat, longitude: item.location.lng };
    map.current?.animateTo(next);
  };

  const onSearch = (q: string) => {
    if (q.trim() && !searching) setExpanded(true);
    setSelectedKey(null);
    setQuery(q);
  };

  const openDetails = (item: MapItem) => navigation.navigate('Detail', { kind: item.kind, id: item.id });

  const title = searching
    ? listItems.length === 1
      ? m.resultsOne
      : m.results.replace('{n}', String(listItems.length))
    : listItems.length === 1
      ? m.inViewOne
      : m.inView.replace('{n}', String(listItems.length));

  return (
    <View className="flex-1 bg-sand-100">
      <StatusBar style="dark" />

      <MapCanvas
        ref={map}
        items={items}
        selectedKey={selected?.key ?? null}
        onSelect={select}
        onMapPress={() => {
          setSelectedKey(null);
          setExpanded(false);
        }}
        initialRegion={initialRegion}
        onRegionChange={setRegion}
        user={isUserLocation ? origin : null}
        insets={mapInsets}
      />

      {/* Top bar: back, search, layers */}
      <View style={{ paddingTop: insets.top + 8 }} className="absolute left-0 right-0 top-0" pointerEvents="box-none">
        <View className="flex-row items-center gap-2.5 px-4">
          <Pressable
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel={m.back}
            style={shadows.card}
            className="h-12 w-12 items-center justify-center rounded-full bg-white"
          >
            <ChevronLeft size={22} color={palette.ink.DEFAULT} />
          </Pressable>
          <View style={shadows.card} className="h-12 flex-1 flex-row items-center rounded-full bg-white pl-4 pr-1.5">
            <Search size={17} color={palette.ink[500]} />
            <TextInput
              value={query}
              onChangeText={onSearch}
              onSubmitEditing={() => {
                setExpanded(false);
                map.current?.animateTo(fitItems(items));
              }}
              placeholder={m.searchPlaceholder}
              placeholderTextColor={palette.ink[400]}
              autoCorrect={false}
              returnKeyType="search"
              accessibilityLabel={m.searchPlaceholder}
              className="ml-2 h-full flex-1 font-sans-medium text-[14px] text-ink"
              style={{ outlineStyle: 'none' } as object}
            />
            {searching && (
              <Pressable
                onPress={() => onSearch('')}
                accessibilityRole="button"
                accessibilityLabel={m.clearSearch}
                hitSlop={8}
                className="h-8 w-8 items-center justify-center rounded-full bg-ink-100"
              >
                <X size={15} color={palette.ink[600]} />
              </Pressable>
            )}
          </View>
        </View>

        <ScrollView
          ref={chipRow}
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mt-2.5"
          contentContainerClassName="gap-2 px-4 pb-2"
          // Opened on the last layer (local spots): start with that chip in view.
          onContentSizeChange={() => {
            if (chipRowPlaced.current) return;
            chipRowPlaced.current = true;
            if (layer === 'spot') chipRow.current?.scrollToEnd({ animated: false });
          }}
        >
          {vibe && <VibeChip vibe={vibe} onClear={() => setVibe(null)} label={m.clearCategory} />}
          {(['all', ...MAP_LAYERS] as const).map((id) => {
            const on = layer === id;
            return (
              <Pressable
                key={id}
                onPress={() => {
                  setLayer(id);
                  if (selected && id !== 'all' && selected.kind !== id) setSelectedKey(null);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={shadows.card}
                className={`h-10 flex-row items-center gap-2 rounded-full px-3.5 ${on ? 'bg-forest-900' : 'bg-white'}`}
              >
                {id === 'all' ? (
                  <View className="flex-row gap-0.5">
                    {MAP_LAYERS.map((k) => (
                      <View key={k} style={{ backgroundColor: layerColor[k] }} className="h-2 w-2 rounded-full" />
                    ))}
                  </View>
                ) : (
                  <View style={{ backgroundColor: layerColor[id] }} className="h-2.5 w-2.5 rounded-full border border-white" />
                )}
                <Text className={`font-sans-semibold text-[13px] ${on ? 'text-white' : 'text-ink-800'}`}>{m.layers[id]}</Text>
                {!vibe && (
                  <Text className={`font-sans-bold text-[11px] ${on ? 'text-gold' : 'text-ink-400'}`}>
                    {id === 'all' ? MAP_ITEMS.length : COUNTS[id]}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </ScrollView>
        {Platform.OS === 'web' && (
          <Text className="ml-4 self-start rounded-full bg-white/85 px-2.5 py-1 font-sans text-[10px] text-ink-500">{m.webNote}</Text>
        )}
      </View>

      {/* Map controls */}
      <View style={{ top: topH + 12 }} className="absolute right-4 gap-2" pointerEvents="box-none">
        <ControlButton label={status === 'locating' ? m.locating : m.locate} onPress={locate} active={isUserLocation}>
          {status === 'locating' ? (
            <ActivityIndicator size="small" color={palette.lagoon.DEFAULT} />
          ) : (
            <LocateFixed size={19} color={isUserLocation ? palette.lagoon.DEFAULT : palette.ink.DEFAULT} />
          )}
        </ControlButton>
        <ControlButton label={m.fitTogo} onPress={() => map.current?.animateTo(TOGO_REGION)} Icon={Maximize} />
        <View style={shadows.card} className="overflow-hidden rounded-full bg-white">
          <ControlButton label={m.zoomIn} onPress={() => map.current?.animateTo(zoomed(region, 0.5))} Icon={Plus} flat />
          <View className="mx-2.5 h-px bg-sand-200" />
          <ControlButton label={m.zoomOut} onPress={() => map.current?.animateTo(zoomed(region, 2))} Icon={Minus} flat />
        </View>
      </View>

      <MapSheet
        hidden={!!selected}
        expanded={expanded}
        onExpandedChange={setExpanded}
        height={sheetH}
        bottomInset={insets.bottom}
        title={title}
        subtitle={searching ? m.resultsHint : m.nearestCentre}
        emptyText={searching ? m.noResults : m.noneInView}
        items={listItems}
        distanceKm={(i) => haversineKm(origin, i.location)}
        onPick={select}
        onJump={(id) => {
          setExpanded(false);
          setSelectedKey(null);
          map.current?.animateTo(id === 'all' ? TOGO_REGION : regionView(id));
        }}
      />

      {selected && (
        <Animated.View
          key={selected.key}
          entering={FadeInDown.duration(260)}
          exiting={FadeOutDown.duration(180)}
          style={{ bottom: insets.bottom + 12 }}
          className="absolute left-3 right-3"
        >
          <MapPreviewCard
            item={selected}
            distanceKm={haversineKm(origin, selected.location)}
            isUserLocation={isUserLocation}
            onClose={() => setSelectedKey(null)}
            onDetails={() => openDetails(selected)}
            onBook={() => {
              if (selected.kind !== 'hotel') return;
              setBookingHotel(selected.entity);
              setBookingOpen(true);
            }}
          />
        </Animated.View>
      )}

      {bookingHotel && <BookingSheet hotel={bookingHotel} visible={bookingOpen} onClose={() => setBookingOpen(false)} />}
    </View>
  );
}

/** The active category filter, with its icon and colour; tap to show everything again. */
function VibeChip({ vibe, onClear, label }: { vibe: NonNullable<VibeFilter>; onClear: () => void; label: string }) {
  const { lang } = useI18n();
  const c = vibeColors(vibe.category);
  const Icon = vibe.sub ? subIcons[vibe.sub] : categoryIcons[vibe.category];
  const name = vibe.sub ? getSubcategory(vibe.sub)?.label[lang] : getCategory(vibe.category).label[lang];
  return (
    <Pressable
      onPress={onClear}
      accessibilityRole="button"
      accessibilityLabel={`${name}. ${label}`}
      style={[shadows.card, { backgroundColor: c.solid }]}
      className="h-10 flex-row items-center gap-1.5 rounded-full pl-2 pr-3"
    >
      <View className="h-7 w-7 items-center justify-center rounded-full bg-white/25">
        <Icon size={15} color="#FFFFFF" />
      </View>
      <Text numberOfLines={1} className="max-w-[160px] font-sans-semibold text-[13px] text-white">
        {name}
      </Text>
      <X size={14} color="#FFFFFF" />
    </Pressable>
  );
}

function ControlButton({
  label,
  onPress,
  Icon,
  active,
  flat,
  children,
}: {
  label: string;
  onPress: () => void;
  Icon?: LucideIcon;
  active?: boolean;
  flat?: boolean;
  children?: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={flat ? undefined : shadows.card}
      className={`h-11 w-11 items-center justify-center ${flat ? '' : 'rounded-full'} ${active ? 'bg-lagoon-50' : 'bg-white'}`}
    >
      {children ?? (Icon && <Icon size={19} color={palette.ink.DEFAULT} />)}
    </Pressable>
  );
}
