import { BedDouble, UtensilsCrossed, type LucideProps } from 'lucide-react-native';
import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { SubcategoryId } from '../../data/categories';
import type { MapCluster, MapItem, MapLayer } from '../../data/smartMap';
import { palette } from '../../theme/palette';
import { PIN_PATH } from '../explore/TogoMap';
import { categoryIcons } from '../home/CategoryChips';
import { subColors, subIcons } from '../vibes/icons';

/** Spec pin colours: emerald places, amber food, blue hotels; violet marks the local-spots layer. */
export const layerColor: Record<MapLayer, string> = {
  place: palette.forest.DEFAULT,
  restaurant: palette.amber.DEFAULT,
  hotel: palette.lagoon.DEFAULT,
  spot: palette.vibe.culture,
};

/** A pin's own colour: local spots use their category's colour. */
export const itemColor = (item: MapItem) =>
  item.kind === 'spot' ? subColors(item.entity.sub as SubcategoryId).solid : layerColor[item.kind];

/** The listing's glyph: its category for places, cutlery for food, a bed for stays, the subcategory for spots. */
export function ItemIcon({ item, ...props }: { item: MapItem } & LucideProps) {
  if (item.kind === 'place') {
    const Icon = categoryIcons[item.entity.category];
    return <Icon {...props} />;
  }
  if (item.kind === 'spot') {
    const Icon = subIcons[item.entity.sub as SubcategoryId];
    return <Icon {...props} />;
  }
  return item.kind === 'restaurant' ? <UtensilsCrossed {...props} /> : <BedDouble {...props} />;
}

/** Pin sizes; the tip of the pin is the exact location. */
export const PIN = { w: 34, h: 43 };
export const PIN_SELECTED = { w: 46, h: 58 };
export const CLUSTER_SIZE = 44;

/** Drop pin with the listing's icon. Selected pins grow and turn gold. */
export function MapPinView({ item, selected }: { item: MapItem; selected: boolean }) {
  const { w, h } = selected ? PIN_SELECTED : PIN;
  const fill = selected ? palette.gold.DEFAULT : itemColor(item);
  return (
    <View style={{ width: w, height: h }}>
      <Svg width={w} height={h} viewBox="-2 -2 36 44">
        <Path d={PIN_PATH} fill={fill} stroke="#FFFFFF" strokeWidth={2.5} />
      </Svg>
      <View style={{ position: 'absolute', left: 0, right: 0, top: h * 0.2, alignItems: 'center' }}>
        <ItemIcon item={item} size={selected ? 20 : 15} color={selected ? palette.forest[900] : '#FFFFFF'} strokeWidth={2.4} />
      </View>
      {item.sponsored && !selected && (
        <View
          style={{ position: 'absolute', right: 1, top: 1, width: 10, height: 10, borderRadius: 5 }}
          className="border-2 border-white bg-gold"
        />
      )}
    </View>
  );
}

/** Numbered bubble for pins that overlap at this zoom; ring colours show which layers are inside. */
export function ClusterView({ cluster }: { cluster: MapCluster }) {
  // One colour per kind, except local spots, which show their categories' colours.
  const kinds = [...new Set(cluster.items.map(itemColor))].slice(0, 5);
  const bg = kinds.length === 1 ? kinds[0] : palette.forest[900];
  return (
    <View style={{ width: CLUSTER_SIZE, height: CLUSTER_SIZE, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{ width: CLUSTER_SIZE - 4, height: CLUSTER_SIZE - 4, borderRadius: CLUSTER_SIZE, backgroundColor: bg }}
        className="items-center justify-center border-[3px] border-white"
      >
        <Text className="font-sans-bold text-[14px] text-white">{cluster.items.length}</Text>
      </View>
      {kinds.length > 1 && (
        <View className="absolute bottom-0 flex-row gap-0.5 rounded-full bg-white px-1 py-0.5">
          {kinds.map((k) => (
            <View key={k} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: k }} />
          ))}
        </View>
      )}
    </View>
  );
}
