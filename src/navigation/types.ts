import type { NavigatorScreenParams } from '@react-navigation/native';
import type { CategoryId, SubcategoryId } from '../data/categories';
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
  /** One of the categories, optionally opened on a subcategory. */
  Vibe: { category: CategoryId; sub?: SubcategoryId };
  /**
   * `focus`: a listing to show selected; `layer`: open on one layer;
   * `vibe`: only listings in this category (or subcategory).
   */
  SmartMap:
    | { focus?: { kind: EntityKind; id: string }; layer?: MapLayer; vibe?: { category: CategoryId; sub?: SubcategoryId } }
    | undefined;
  /** Profile pages. `tab`: open Saved on "My reviews". */
  Saved: { tab?: 'saved' | 'reviews' } | undefined;
  Settings: undefined;
  Help: undefined;
  About: undefined;
  Legal: { doc: 'privacy' | 'terms' | 'licenses' };
};

declare global {
  // Types every useNavigation() call in the app (React Navigation's documented pattern).
  namespace ReactNavigation {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface RootParamList extends RootStackParamList {}
  }
}
