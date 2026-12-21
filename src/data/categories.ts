import type { EntityKind, Localized } from './types';

/**
 * The app's nine categories and 36 subcategories. Every spot (and every
 * curated place, restaurant and hotel, via CURATED below) belongs to one subcategory.
 * Icons live in src/components/vibes/icons.ts; colours in palette.vibe.
 */
export type CategoryId = 'food' | 'nature' | 'culture' | 'experiences' | 'events' | 'shopping' | 'markets' | 'leisure' | 'chill';

export type SubcategoryId =
  | 'street-food' | 'cafes-bakeries' | 'bars-lounges' | 'local-tastings'
  | 'beaches' | 'waterfalls-hikes' | 'lakes-eco' | 'parks-viewpoints'
  | 'markets-crafts' | 'sacred-historic' | 'galleries-museums' | 'ceremonies'
  | 'workshops' | 'guided-tours' | 'cooking-classes' | 'boat-trips'
  | 'live-music' | 'pop-ups' | 'festivals' | 'club-nights'
  | 'textiles' | 'fashion-tailors' | 'wood-pottery' | 'cosmetics-spices'
  | 'local-markets' | 'malls' | 'supermarkets' | 'stores'
  | 'gyms' | 'gaming' | 'cinemas-fun' | 'pools-sports'
  | 'work-cafes' | 'spas' | 'yoga' | 'reading';

export interface Subcategory {
  id: SubcategoryId;
  category: CategoryId;
  label: Localized;
}

export interface Category {
  id: CategoryId;
  label: Localized;
  tagline: Localized;
  subs: Subcategory[];
}

const sub = (category: CategoryId, id: SubcategoryId, en: string, fr: string): Subcategory => ({
  id,
  category,
  label: { en, fr },
});

export const CATEGORIES: Category[] = [
  {
    id: 'food',
    label: { en: 'Food & Drink', fr: 'Manger & boire' },
    tagline: { en: 'Maquis, bakeries and rooftop bars', fr: 'Maquis, boulangeries et rooftops' },
    subs: [
      sub('food', 'street-food', 'Street Food & Maquis', 'Street food & maquis'),
      sub('food', 'cafes-bakeries', 'Cafés & Bakeries', 'Cafés & boulangeries'),
      sub('food', 'bars-lounges', 'Bars & Lounges', 'Bars & lounges'),
      sub('food', 'local-tastings', 'Local Tastings', 'Dégustations locales'),
    ],
  },
  {
    id: 'nature',
    label: { en: 'Nature & Outdoors', fr: 'Nature & plein air' },
    tagline: { en: 'Beaches, falls and green hills', fr: 'Plages, cascades et collines' },
    subs: [
      sub('nature', 'beaches', 'Beaches', 'Plages'),
      sub('nature', 'waterfalls-hikes', 'Waterfalls & Hikes', 'Cascades & randonnées'),
      sub('nature', 'lakes-eco', 'Lakes & Eco-Tours', 'Lacs & écotourisme'),
      sub('nature', 'parks-viewpoints', 'Parks & Viewpoints', 'Parcs & points de vue'),
    ],
  },
  {
    id: 'culture',
    label: { en: 'Culture & Heritage', fr: 'Culture & patrimoine' },
    tagline: { en: 'Markets, shrines and living traditions', fr: 'Marchés, sanctuaires et traditions' },
    subs: [
      sub('culture', 'markets-crafts', 'Markets & Craft Hubs', 'Marchés & artisanat'),
      sub('culture', 'sacred-historic', 'Sacred & Historic Sites', 'Sites sacrés & historiques'),
      sub('culture', 'galleries-museums', 'Galleries & Museums', 'Galeries & musées'),
      sub('culture', 'ceremonies', 'Traditional Ceremonies', 'Cérémonies traditionnelles'),
    ],
  },
  {
    id: 'experiences',
    label: { en: 'Experiences', fr: 'Expériences' },
    tagline: { en: 'Learn, make and set off with locals', fr: 'Apprendre, créer, partir avec des locaux' },
    subs: [
      sub('experiences', 'workshops', 'Art & Craft Workshops', "Ateliers d'art & d'artisanat"),
      sub('experiences', 'guided-tours', 'Guided Walks & Tours', 'Balades & visites guidées'),
      sub('experiences', 'cooking-classes', 'Cooking Classes', 'Cours de cuisine'),
      sub('experiences', 'boat-trips', 'Boat & Canoe Trips', 'Bateau & pirogue'),
    ],
  },
  {
    id: 'events',
    label: { en: 'Events & Nightlife', fr: 'Événements & nuits' },
    tagline: { en: 'Festivals, live music and late nights', fr: 'Festivals, concerts et nuits blanches' },
    subs: [
      sub('events', 'live-music', 'Live Music & Concerts', 'Musique live & concerts'),
      sub('events', 'pop-ups', 'Weekend Markets & Pop-Ups', 'Marchés du week-end & pop-up'),
      sub('events', 'festivals', 'Festivals', 'Festivals'),
      sub('events', 'club-nights', 'Open-Air & Club Nights', 'Soirées plein air & clubs'),
    ],
  },
  {
    id: 'shopping',
    label: { en: 'Shopping & Crafts', fr: 'Shopping & artisanat' },
    tagline: { en: 'Wax prints, tailors and makers', fr: 'Pagnes wax, couturiers et créateurs' },
    subs: [
      sub('shopping', 'textiles', 'Textiles & Wax Print', 'Textiles & pagnes wax'),
      sub('shopping', 'fashion-tailors', 'Local Fashion & Tailors', 'Mode locale & couturiers'),
      sub('shopping', 'wood-pottery', 'Wood & Pottery', 'Bois & poterie'),
      sub('shopping', 'cosmetics-spices', 'Natural Cosmetics & Spices', 'Cosmétiques naturels & épices'),
    ],
  },
  {
    id: 'markets',
    label: { en: 'Markets & Stores', fr: 'Marchés & commerces' },
    tagline: { en: 'Local markets, malls and supermarkets', fr: 'Marchés locaux, centres commerciaux et supermarchés' },
    subs: [
      sub('markets', 'local-markets', 'Local Markets', 'Marchés locaux'),
      sub('markets', 'malls', 'Malls & Shopping Centres', 'Centres commerciaux'),
      sub('markets', 'supermarkets', 'Supermarkets & Groceries', 'Supermarchés & épiceries'),
      sub('markets', 'stores', 'Shops & Boutiques', 'Boutiques & magasins'),
    ],
  },
  {
    id: 'leisure',
    label: { en: 'Sport & Leisure', fr: 'Sport & loisirs' },
    tagline: { en: 'Gyms, gaming rooms, cinemas and pools', fr: 'Salles de sport, jeux vidéo, cinémas et piscines' },
    subs: [
      sub('leisure', 'gyms', 'Gyms & Fitness', 'Salles de sport & fitness'),
      sub('leisure', 'gaming', 'Gaming & Arcades', 'Jeux vidéo & salles de jeux'),
      sub('leisure', 'cinemas-fun', 'Cinemas & Fun', 'Cinéma & divertissement'),
      sub('leisure', 'pools-sports', 'Pools & Sports Grounds', 'Piscines & terrains de sport'),
    ],
  },
  {
    id: 'chill',
    label: { en: 'Chill & Wellness', fr: 'Détente & bien-être' },
    tagline: { en: 'Slow mornings, spas and quiet corners', fr: 'Matins lents, spas et coins calmes' },
    subs: [
      sub('chill', 'work-cafes', 'Work-Friendly Cafés', 'Cafés pour travailler'),
      sub('chill', 'spas', 'Spas & Massage', 'Spas & massages'),
      sub('chill', 'yoga', 'Yoga & Retreats', 'Yoga & retraites'),
      sub('chill', 'reading', 'Quiet Reading Spots', 'Coins lecture au calme'),
    ],
  },
];

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id);
export const SUBCATEGORIES = CATEGORIES.flatMap((c) => c.subs);

const categoryMap = new Map(CATEGORIES.map((c) => [c.id, c]));
const subMap = new Map(SUBCATEGORIES.map((s) => [s.id, s]));

export const getCategory = (id: CategoryId) => categoryMap.get(id)!;
export const getSubcategory = (id: string) => subMap.get(id as SubcategoryId);
export const isSubcategory = (id: string): id is SubcategoryId => subMap.has(id as SubcategoryId);

/** The app's hand-written listings, filed under the new subcategories. */
export const CURATED: Partial<Record<SubcategoryId, { kind: Exclude<EntityKind, 'spot'>; id: string }[]>> = {
  'street-food': [
    { kind: 'restaurant', id: 'tantie-ademe' },
    { kind: 'restaurant', id: 'maquis-kozah' },
    { kind: 'restaurant', id: 'maquis-le-baobab' },
    { kind: 'restaurant', id: 'chez-ahoma' },
    { kind: 'restaurant', id: 'le-top-kpalime' },
    { kind: 'restaurant', id: 'grillade-du-nord' },
  ],
  'cafes-bakeries': [{ kind: 'restaurant', id: 'cafe-des-collines' }],
  'local-tastings': [
    { kind: 'restaurant', id: 'pecheurs-de-be' },
    { kind: 'restaurant', id: 'ponton-du-lac' },
    { kind: 'restaurant', id: 'le-jardin' },
    { kind: 'restaurant', id: 'la-table-du-golfe' },
    { kind: 'restaurant', id: 'alt-munchen' },
  ],
  beaches: [
    { kind: 'place', id: 'lome-beach' },
    { kind: 'place', id: 'aneho-beach' },
  ],
  'waterfalls-hikes': [
    { kind: 'place', id: 'kpime-falls' },
    { kind: 'place', id: 'wome-falls' },
    { kind: 'place', id: 'mont-agou' },
    { kind: 'place', id: 'nok-caves' },
  ],
  'lakes-eco': [
    { kind: 'place', id: 'lac-togo' },
    { kind: 'place', id: 'fazao-malfakassa' },
    { kind: 'hotel', id: 'campement-fazao' },
  ],
  'parks-viewpoints': [{ kind: 'place', id: 'independence-monument' }],
  'markets-crafts': [{ kind: 'place', id: 'akodessewa' }],
  'local-markets': [{ kind: 'place', id: 'grand-marche' }],
  'sacred-historic': [
    { kind: 'place', id: 'koutammakou' },
    { kind: 'place', id: 'chateau-viale' },
  ],
  'galleries-museums': [{ kind: 'place', id: 'palais-de-lome' }],
  spas: [{ kind: 'hotel', id: 'radisson-2-fevrier' }],
  yoga: [{ kind: 'hotel', id: 'kloto-eco-lodge' }],
};
