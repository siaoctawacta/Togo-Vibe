import { CATEGORIES, getSubcategory, type CategoryId, type SubcategoryId } from '../data/categories';
import { haversineKm, LOME, type LatLng } from '../data/geo';
import { hoursStatus, weekSchedule } from '../data/hours';
import { data, formatXof, normalize } from '../data/index';
import { SPOTS, subOfCurated } from '../data/spots';
import type { EntityKind, Lang, Localized, OpeningHours, RegionId } from '../data/types';
import { strings } from '../i18n/strings';
import { CATEGORY_IDS, KINDS, MOODS, REGION_IDS, SUBCATEGORY_IDS, TOOL_SPECS, type ToolName } from './spec';

// The spec lists ids as plain strings so the backend can import it. This fails to
// compile if they drift from the app's own types.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
export const SPEC_IN_STEP: [
  Same<(typeof SUBCATEGORY_IDS)[number], SubcategoryId>,
  Same<(typeof CATEGORY_IDS)[number], CategoryId>,
  Same<(typeof REGION_IDS)[number], RegionId>,
  Same<(typeof KINDS)[number], EntityKind>,
] = [true, true, true, true];

/**
 * Afiwa's view of the catalogue: one flat list of every place, restaurant,
 * hotel and spot, with a search text and the facts the tools report. The same
 * functions back the model's tools and the offline guide.
 */
export interface Entry {
  ref: string;
  kind: EntityKind;
  id: string;
  name: string;
  city: string;
  region: RegionId;
  sub?: SubcategoryId;
  location: LatLng;
  image?: string;
  rating?: number;
  reviews?: number;
  /** Hotels: lowest nightly rate. */
  nightly?: number;
  /** Places: null = varies, 0 = free. */
  entryFee?: number | null;
  priceTier?: 1 | 2 | 3 | 4;
  hours?: OpeningHours;
  moods: string[];
  source: 'curated' | 'overture' | 'editorial' | 'sample';
  sample?: boolean;
  approx?: boolean;
  when?: Localized;
  cuisine?: string;
  hotelType?: string;
  amenities?: string[];
  /** Normalized name and search text. */
  nameN: string;
  hay: string;
}

const subText = (sub?: string) => {
  const s = sub ? getSubcategory(sub) : undefined;
  return s ? `${s.label.en} ${s.label.fr}` : '';
};

const ENTRIES: Entry[] = [
  ...data.places.map((p): Entry => ({
    ref: `place:${p.id}`,
    kind: 'place',
    id: p.id,
    name: p.title,
    city: p.city,
    region: p.region,
    sub: subOfCurated('place', p.id),
    location: p.location,
    image: p.images[0],
    rating: p.ratingAvg,
    reviews: p.reviewCount,
    entryFee: p.entryFeeXof,
    hours: p.hours,
    moods: p.moods,
    source: 'curated',
    nameN: normalize(p.title),
    hay: normalize(
      [p.title, p.city, p.region, p.category, p.tagline.en, p.tagline.fr, ...p.moods, subText(subOfCurated('place', p.id))].join(' '),
    ),
  })),
  ...data.restaurants.map((r): Entry => ({
    ref: `restaurant:${r.id}`,
    kind: 'restaurant',
    id: r.id,
    name: r.name,
    city: r.city,
    region: r.region,
    sub: subOfCurated('restaurant', r.id),
    location: r.location,
    image: r.images[0],
    rating: r.ratingAvg,
    reviews: r.reviewCount,
    priceTier: r.priceTier,
    moods: ['food'],
    source: 'curated',
    sample: r.sample,
    cuisine: r.cuisine,
    nameN: normalize(r.name),
    hay: normalize(
      [r.name, r.city, r.region, r.cuisine, 'restaurant food eat manger', ...r.specialties.flatMap((s) => [s.en, s.fr]), subText(subOfCurated('restaurant', r.id))].join(' '),
    ),
  })),
  ...data.hotels.map((h): Entry => ({
    ref: `hotel:${h.id}`,
    kind: 'hotel',
    id: h.id,
    name: h.name,
    city: h.city,
    region: h.region,
    sub: subOfCurated('hotel', h.id),
    location: h.location,
    image: h.images[0],
    rating: h.reviewCount > 0 ? h.ratingAvg : undefined,
    reviews: h.reviewCount,
    nightly: h.pricePerNightXof ?? undefined,
    moods: [],
    source: h.source === 'overture' ? 'overture' : 'curated',
    approx: h.approx,
    sample: h.sample,
    hotelType: h.type,
    amenities: h.amenities,
    nameN: normalize(h.name),
    hay: normalize([h.name, h.city, h.region, h.type, 'hotel stay sleep hôtel dormir', ...h.amenities, h.description.en, h.description.fr].join(' ')),
  })),
  ...SPOTS.map((s): Entry => ({
    ref: `spot:${s.id}`,
    kind: 'spot',
    id: s.id,
    name: s.name,
    city: s.city,
    region: s.region,
    sub: s.sub as SubcategoryId,
    location: { lat: s.lat, lng: s.lng },
    moods: [],
    source: s.source,
    sample: s.sample,
    approx: s.approx,
    when: s.when,
    nameN: normalize(s.name),
    hay: normalize([s.name, s.city, s.region, subText(s.sub), s.about?.en ?? '', s.about?.fr ?? ''].join(' ')),
  })),
];

const byRef = new Map(ENTRIES.map((e) => [e.ref, e]));
export const getEntry = (ref: string) => byRef.get(ref);
export const allEntries = () => ENTRIES;

/** Towns that appear in the catalogue, normalized -> display name. */
export const TOWNS = new Map(ENTRIES.map((e) => [normalize(e.city), e.city]));

/** Where the traveler is, in their language, at what time. Built fresh for every message. */
export interface Session {
  lang: Lang;
  origin: LatLng;
  located: boolean;
  now: Date;
}

export const defaultSession = (lang: Lang): Session => ({ lang, origin: LOME, located: false, now: new Date() });

// Moods also reach listings that have no mood tags, through their subcategory.
const MOOD_SUBS: Record<string, SubcategoryId[]> = {
  nature: ['beaches', 'waterfalls-hikes', 'lakes-eco', 'parks-viewpoints'],
  peace: ['lakes-eco', 'spas', 'yoga', 'reading', 'parks-viewpoints'],
  hiking: ['waterfalls-hikes', 'guided-tours'],
  culture: ['markets-crafts', 'sacred-historic', 'galleries-museums', 'ceremonies', 'workshops'],
  history: ['sacred-historic', 'galleries-museums'],
  adventure: ['waterfalls-hikes', 'boat-trips', 'guided-tours'],
  water: ['beaches', 'lakes-eco', 'boat-trips'],
  spiritual: ['sacred-historic', 'ceremonies'],
  beach: ['beaches'],
  nightlife: ['bars-lounges', 'live-music', 'club-nights'],
  food: ['street-food', 'cafes-bakeries', 'local-tastings', 'cooking-classes'],
  shopping: ['markets-crafts', 'local-markets', 'malls', 'textiles', 'fashion-tailors', 'wood-pottery', 'cosmetics-spices', 'pop-ups'],
  art: ['galleries-museums', 'workshops', 'wood-pottery'],
  wildlife: ['lakes-eco', 'parks-viewpoints'],
};

export const matchesMood = (e: Entry, mood: string) => e.moods.includes(mood) || (!!e.sub && (MOOD_SUBS[mood] ?? []).includes(e.sub));

const categoryOf = (sub?: SubcategoryId) => CATEGORIES.find((c) => c.subs.some((s) => s.id === sub))?.id;

// Curated first (photos, reviews), then editorial, open data, samples last.
const sourceRank = { curated: 0, editorial: 1, overture: 2, sample: 3 } as const;
export const qualityRank = (e: Entry) => (e.sample ? 3 : sourceRank[e.source]);

const STOPWORDS = new Set(
  'the a an and or of in at to for with on near me my best good top where what whats which some any find show i want looking is are there can do you how tell about please get go le la les un une des de du et ou a au aux en dans pour avec sur pres moi mon ma mes meilleur meilleurs bon bons bonne quel quelle quels trouver je veux cherche qu est ce qui que quoi il elle on peut parle dis montre svp stp'.split(
    ' ',
  ),
);

/** Query words worth matching ("best fufu in Lomé" -> ["fufu", "lome"]). */
export const queryWords = (q: string) =>
  normalize(q)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));

/** How well an entry matches the words: 3 per word in the name, 1 per word elsewhere. */
export function textScore(e: Entry, words: string[]) {
  let score = 0;
  for (const w of words) {
    const stem = w.length > 4 && w.endsWith('s') ? w.slice(0, -1) : w;
    if (e.nameN.includes(stem)) score += 3;
    else if (e.hay.includes(stem)) score += 1;
  }
  return score;
}

export const distanceKm = (from: LatLng, e: Entry) => haversineKm(from, e.location);

const round1 = (n: number) => Math.round(n * 10) / 10;

// ---------------------------------------------------------------------------
// Facts as the tools report them (in the traveler's language where the data has both).
// ---------------------------------------------------------------------------

export function typeLabel(e: Entry, lang: Lang) {
  const sub = e.sub ? getSubcategory(e.sub)?.label[lang] : undefined;
  if (e.kind === 'restaurant') return sub ?? `${e.cuisine} restaurant`;
  if (e.kind === 'hotel') return strings[lang].hotels.typeShort[e.hotelType as keyof (typeof strings)['en']['hotels']['typeShort']] ?? e.hotelType!;
  return sub ?? e.kind;
}

export function priceLabel(e: Entry, lang: Lang) {
  if (e.nightly !== undefined) return lang === 'fr' ? `dès ${formatXof(e.nightly)}/nuit` : `from ${formatXof(e.nightly)}/night`;
  if (e.priceTier) return '$'.repeat(e.priceTier);
  if (e.entryFee === 0) return lang === 'fr' ? 'entrée gratuite' : 'free entry';
  if (e.entryFee) return lang === 'fr' ? `entrée ${formatXof(e.entryFee)}` : `entry ${formatXof(e.entryFee)}`;
  if (e.entryFee === null) return lang === 'fr' ? 'prix variable (guide)' : 'price varies (guide)';
  return undefined;
}

export function openLabel(e: Entry, s: Session) {
  if (!e.hours) return undefined;
  const st = hoursStatus(e.hours, s.now);
  const fr = s.lang === 'fr';
  if (st.state === 'always') return fr ? 'toujours ouvert' : 'always open';
  if (st.state === 'open') return fr ? `ouvert jusqu'à ${st.closes}` : `open until ${st.closes}`;
  const when = st.inDays === 0 ? (fr ? "aujourd'hui" : 'today') : st.inDays === 1 ? (fr ? 'demain' : 'tomorrow') : fr ? `dans ${st.inDays} jours` : `in ${st.inDays} days`;
  return fr ? `fermé, ouvre ${when} à ${st.opens}` : `closed, opens ${when} at ${st.opens}`;
}

export const isOpenNow = (e: Entry, now: Date) => {
  if (!e.hours) return false;
  const st = hoursStatus(e.hours, now).state;
  return st === 'open' || st === 'always';
};

function trustNote(e: Entry) {
  if (e.sample) return 'sample listing: illustrative, not a confirmed real business';
  if (e.source === 'overture') return e.approx ? 'open data (Overture Maps), approximate pin' : 'open data (Overture Maps), not verified by TogoPulse';
  if (e.source === 'editorial') return 'TogoPulse editorial entry';
  return undefined;
}

function compact(e: Entry, s: Session) {
  return {
    ref: e.ref,
    name: e.name,
    kind: e.kind,
    type: typeLabel(e, s.lang),
    town: e.city,
    region: e.region,
    rating: e.rating,
    reviews: e.reviews,
    price: priceLabel(e, s.lang),
    open: openLabel(e, s),
    distance_km: round1(distanceKm(s.origin, e)),
    season: e.when?.[s.lang],
    note: trustNote(e),
  };
}

// ---------------------------------------------------------------------------
// Searches shared by the tools and the offline guide.
// ---------------------------------------------------------------------------

export interface SearchOptions {
  query?: string;
  kinds?: EntityKind[];
  category?: CategoryId;
  subcategory?: SubcategoryId;
  subs?: SubcategoryId[];
  town?: string;
  region?: RegionId;
  mood?: string;
  maxPriceXof?: number;
  maxPriceTier?: number;
  openNow?: boolean;
  sort?: 'best' | 'nearest';
  /** Centre for "nearest" and for distances. */
  from?: LatLng;
  cuisine?: string;
  amenities?: string[];
  hotelTypes?: string[];
  limit?: number;
}

export function search(o: SearchOptions, s: Session) {
  const words = o.query ? queryWords(o.query) : [];
  const town = o.town ? normalize(o.town) : '';
  const from = o.from ?? s.origin;

  const scored = ENTRIES.flatMap((e) => {
    if (o.kinds?.length && !o.kinds.includes(e.kind)) return [];
    if (o.category && categoryOf(e.sub) !== o.category) return [];
    if (o.subcategory && e.sub !== o.subcategory) return [];
    if (o.subs?.length && !(e.sub && o.subs.includes(e.sub))) return [];
    if (town && !normalize(e.city).includes(town) && !town.includes(normalize(e.city))) return [];
    if (o.region && e.region !== o.region) return [];
    if (o.mood && !matchesMood(e, o.mood)) return [];
    if (o.maxPriceXof !== undefined) {
      // A price limit only keeps hotels whose price is known.
      if (e.kind === 'hotel' && (e.nightly === undefined || e.nightly > o.maxPriceXof)) return [];
      if (e.entryFee && e.entryFee > o.maxPriceXof) return [];
    }
    if (o.maxPriceTier !== undefined && e.priceTier !== undefined && e.priceTier > o.maxPriceTier) return [];
    if (o.openNow && !isOpenNow(e, s.now)) return [];
    if (o.cuisine && e.cuisine !== o.cuisine) return [];
    if (o.amenities?.length && !o.amenities.every((a) => e.amenities?.includes(a))) return [];
    if (o.hotelTypes?.length && !(e.hotelType && o.hotelTypes.includes(e.hotelType))) return [];
    const score = words.length ? textScore(e, words) : 0;
    if (words.length && score === 0) return [];
    return [{ e, score, km: distanceKm(from, e) }];
  });

  scored.sort((a, b) =>
    o.sort === 'nearest'
      ? a.km - b.km
      : b.score - a.score || qualityRank(a.e) - qualityRank(b.e) || (b.e.rating ?? 0) - (a.e.rating ?? 0) || (b.e.reviews ?? 0) - (a.e.reviews ?? 0) || a.km - b.km,
  );
  return { total: scored.length, results: scored.slice(0, o.limit ?? 6) };
}

export function nearbyEntries(center: LatLng, o: { kinds?: EntityKind[]; sub?: SubcategoryId; radiusKm?: number; limit?: number; exclude?: string }) {
  const radius = o.radiusKm ?? 25;
  return ENTRIES.filter((e) => e.ref !== o.exclude && (!o.kinds?.length || o.kinds.includes(e.kind)) && (!o.sub || e.sub === o.sub))
    .map((e) => ({ e, km: haversineKm(center, e.location) }))
    .filter((x) => x.km <= radius)
    .sort((a, b) => a.km - b.km || qualityRank(a.e) - qualityRank(b.e))
    .slice(0, o.limit ?? 6);
}

/** Rough road distance and drive time from straight-line distance (Togo's roads wind; towns and checkpoints slow things down). */
export function roadEstimate(km: number) {
  const road = km * 1.35;
  const minutes = road < 15 ? (road / 22) * 60 : 20 + (road / 55) * 60;
  return { roadKm: Math.max(1, Math.round(road)), minutes: Math.max(5, Math.round(minutes / 5) * 5) };
}

export const formatDuration = (min: number, lang: Lang) => {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return lang === 'fr' ? `${h} h${m ? ` ${String(m).padStart(2, '0')}` : ''}` : `${h} h${m ? ` ${m} min` : ''}`;
};

// ---------------------------------------------------------------------------
// Tool input validation. Inputs stream from the model as they are generated, so
// every input is checked against the tool's schema before it runs.
// ---------------------------------------------------------------------------

type Schema = { type?: string; enum?: readonly unknown[]; items?: Schema; minimum?: number; maximum?: number; minItems?: number; maxItems?: number };

function checkValue(v: unknown, sch: Schema, path: string): string | null {
  switch (sch.type) {
    case 'string':
      if (typeof v !== 'string') return `${path} must be a string`;
      break;
    case 'integer':
      if (typeof v !== 'number' || !Number.isInteger(v)) return `${path} must be an integer`;
      break;
    case 'number':
      if (typeof v !== 'number' || !Number.isFinite(v)) return `${path} must be a number`;
      break;
    case 'boolean':
      if (typeof v !== 'boolean') return `${path} must be true or false`;
      break;
    case 'array': {
      if (!Array.isArray(v)) return `${path} must be an array`;
      if (sch.minItems !== undefined && v.length < sch.minItems) return `${path} needs at least ${sch.minItems} items`;
      if (sch.maxItems !== undefined && v.length > sch.maxItems) return `${path} takes at most ${sch.maxItems} items`;
      for (const [i, item] of v.entries()) {
        const err = sch.items ? checkValue(item, sch.items, `${path}[${i}]`) : null;
        if (err) return err;
      }
      break;
    }
  }
  if (sch.enum && !sch.enum.includes(v)) return `${path} must be one of ${sch.enum.join(', ')}`;
  if (typeof v === 'number' && sch.minimum !== undefined && v < sch.minimum) return `${path} must be at least ${sch.minimum}`;
  if (typeof v === 'number' && sch.maximum !== undefined && v > sch.maximum) return `${path} must be at most ${sch.maximum}`;
  return null;
}

export function validateToolInput(name: string, input: unknown): string | null {
  const spec = TOOL_SPECS.find((t) => t.name === name);
  if (!spec) return `Unknown tool ${name}`;
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return 'Input must be an object';
  const schema = spec.input_schema as { properties: Record<string, Schema>; required?: string[] };
  for (const key of schema.required ?? []) if (!(key in input)) return `Missing ${key}`;
  for (const [key, value] of Object.entries(input)) {
    const sch = schema.properties[key];
    if (!sch) return `Unknown field ${key}`;
    const err = checkValue(value, sch, key);
    if (err) return err;
  }
  return null;
}

// ---------------------------------------------------------------------------
// The tools.
// ---------------------------------------------------------------------------

export interface ToolOutcome {
  content: string;
  isError?: boolean;
  /** show_listings: the cards to put under the message. */
  show?: string[];
}

const ok = (value: unknown): ToolOutcome => ({ content: JSON.stringify(value) });
const fail = (message: string): ToolOutcome => ({ content: JSON.stringify({ error: message }), isError: true });

const unknownRef = (ref: string) =>
  fail(`Unknown ref "${ref}". Use a ref exactly as search_listings or nearby returned it.`);

function details(e: Entry, s: Session) {
  const l = (v?: Localized) => v?.[s.lang];
  const base = compact(e, s);
  if (e.kind === 'place') {
    const p = data.places.find((x) => x.id === e.id)!;
    return {
      ...base,
      tagline: l(p.tagline),
      description: l(p.description),
      history: l(p.story)?.slice(0, 700),
      best_time: l(p.tips.bestTime),
      what_to_wear: l(p.tips.wear),
      good_to_know: l(p.tips.goodToKnow),
      weekly_hours: p.hours.type === 'always' ? 'always open' : weekSchedule(p.hours).map((d) => `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.day]} ${d.closed ? 'closed' : d.range}`).join(', '),
      moods: p.moods,
    };
  }
  if (e.kind === 'restaurant') {
    const r = data.restaurants.find((x) => x.id === e.id)!;
    return {
      ...base,
      cuisine: r.cuisine,
      specialties: r.specialties.map((x) => x[s.lang]),
      price_tier: `${r.priceTier} of 4`,
      contact: r.contact.verified
        ? 'Call and WhatsApp buttons on the card (verified number).'
        : 'Call and WhatsApp buttons on the card; the number is not yet verified with the business.',
      sponsored: r.isSponsored || undefined,
    };
  }
  if (e.kind === 'hotel') {
    const h = data.hotels.find((x) => x.id === e.id)!;
    return {
      ...base,
      stars: h.stars || undefined,
      stay_type: h.type,
      amenities: h.amenities.length ? h.amenities : undefined,
      price: h.pricePerNightXof === null ? 'not known: price on request, the traveller should ask the hotel' : base.price,
      address: h.location.address,
      has_phone: !!h.contactPhone || undefined,
      has_website: !!h.website || undefined,
      description: l(h.description),
      booking: h.bookingUrl
        ? 'Book button on the card opens the partner booking page.'
        : 'Book button on the card opens a Booking.com search for this hotel; availability is not known to the app.',
      contact_verified: !!h.contactVerified,
      sponsored: h.isSponsored || undefined,
    };
  }
  const spot = SPOTS.find((x) => x.id === e.id)!;
  return {
    ...base,
    address: spot.address,
    has_phone: !!spot.phone || undefined,
    has_website: !!spot.website || undefined,
    has_social_page: !!spot.social || undefined,
    about: l(spot.about),
  };
}

export function runTool(name: ToolName | string, input: unknown, s: Session): ToolOutcome {
  const invalid = validateToolInput(name, input);
  if (invalid) return fail(`Invalid input: ${invalid}`);
  const i = input as Record<string, never>;

  switch (name as ToolName) {
    case 'search_listings': {
      const o = input as {
        query?: string; kinds?: EntityKind[]; category?: CategoryId; subcategory?: SubcategoryId; town?: string; region?: RegionId;
        mood?: (typeof MOODS)[number]; max_price_xof?: number; max_price_tier?: number; open_now?: boolean; sort?: 'best' | 'nearest'; limit?: number;
      };
      const { total, results } = search(
        {
          query: o.query, kinds: o.kinds, category: o.category, subcategory: o.subcategory, town: o.town, region: o.region, mood: o.mood,
          maxPriceXof: o.max_price_xof, maxPriceTier: o.max_price_tier, openNow: o.open_now, sort: o.sort, limit: o.limit,
        },
        s,
      );
      return ok({
        total_matches: total,
        distances_from: s.located ? 'traveler' : 'Lomé centre (traveler location not shared)',
        results: results.map((r) => compact(r.e, s)),
        ...(total === 0 ? { hint: 'No match. Try fewer filters, a nearby town, or another subcategory.' } : {}),
      });
    }
    case 'get_listing': {
      const e = getEntry(i.ref);
      return e ? ok(details(e, s)) : unknownRef(i.ref);
    }
    case 'nearby': {
      const o = input as { ref?: string; kinds?: EntityKind[]; subcategory?: SubcategoryId; radius_km?: number; limit?: number };
      const center = o.ref ? getEntry(o.ref) : undefined;
      if (o.ref && !center) return unknownRef(o.ref);
      const list = nearbyEntries(center?.location ?? s.origin, { kinds: o.kinds, sub: o.subcategory, radiusKm: o.radius_km, limit: o.limit, exclude: center?.ref });
      return ok({
        center: center ? center.name : s.located ? 'traveler' : 'Lomé centre (traveler location not shared)',
        results: list.map(({ e, km }) => ({ ...compact(e, s), distance_km: round1(km) })),
        ...(list.length === 0 ? { hint: 'Nothing in that radius. Try a larger radius_km.' } : {}),
      });
    }
    case 'route_estimate': {
      const to = getEntry(i.to);
      if (!to) return unknownRef(i.to);
      const fromEntry = i.from === 'traveler' ? undefined : getEntry(i.from);
      if (i.from !== 'traveler' && !fromEntry) return unknownRef(i.from);
      const km = haversineKm(fromEntry?.location ?? s.origin, to.location);
      const est = roadEstimate(km);
      return ok({
        from: fromEntry?.name ?? (s.located ? 'traveler' : 'Lomé centre'),
        to: to.name,
        straight_line_km: round1(km),
        road_km_estimate: est.roadKm,
        drive_time_estimate: formatDuration(est.minutes, s.lang),
        note: 'Rough estimate from distance; traffic, road works and checkpoints change it.',
      });
    }
    case 'show_listings': {
      const refs = [...new Set(i.refs as string[])];
      const found = refs.filter((r) => byRef.has(r));
      const missing = refs.filter((r) => !byRef.has(r));
      if (!found.length) return fail(`None of these refs exist: ${missing.join(', ')}`);
      return {
        content: JSON.stringify({ shown: found.length, ...(missing.length ? { unknown_refs: missing } : {}) }),
        show: found,
      };
    }
  }
  return fail(`Unknown tool ${name}`);
}
