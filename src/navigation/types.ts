import type { NavigatorScreenParams } from '@react-navigation/native';
import type { CodeChannel } from '../auth/backend';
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

/**
 * Sign-in screens, in the same root stack. Signed out: Welcome, Phone, Email, Code (and Legal).
 * Signed in without a first name: Name only. RootNavigator picks the group.
 */
export type AuthStackParamList = {
  Welcome: undefined;
  Phone: undefined;
  Email: undefined;
  /** `target`: the E.164 number or the e-mail address the code went to. */
  Code: { channel: CodeChannel; target: string };
  Name: undefined;
};

/** Every screen the root stack can hold. */
export type AppStackParamList = RootStackParamList & AuthStackParamList;

declare global {
  // Types every useNavigation() call in the app (React Navigation's documented pattern).
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList, AuthStackParamList {}
  }
}
