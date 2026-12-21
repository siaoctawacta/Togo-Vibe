import type { NavigatorScreenParams } from '@react-navigation/native';
import type { MapLayer } from '../data/smartMap';
import type { EntityKind, PlaceCategory, RegionId } from '../data/types';

/** Bottom tabs: Home, Explore, AI Guide (Afiwa), Profile. */
export type TabParamList = {
  Home: undefined;
  /** `focus`: a place id to show selected on the map (from Place Details). */
  Explore: { category?: PlaceCategory; region?: RegionId; focus?: string } | undefined;
  Guide: { mood?: string } | undefined;
  Profile: undefined;
};

/** Root stack: the tab shell plus full-screen pages pushed over it. */
export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList>;
  Detail: { kind: EntityKind; id: string };
  Restaurants: undefined;
  Hotels: undefined;
  /** `focus`: a listing to show selected; `layer`: open on one layer. */
  SmartMap: { focus?: { kind: EntityKind; id: string }; layer?: MapLayer } | undefined;
};

declare global {
  // Types every useNavigation() call in the app (React Navigation's documented pattern).
  namespace ReactNavigation {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface RootParamList extends RootStackParamList {}
  }
}
