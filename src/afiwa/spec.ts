/**
 * Afiwa's contract with the model: the system prompt and the tools.
 *
 * This file has no runtime imports, so the backend proxy (server/) imports it
 * as-is and both sides always agree. The tools run in the app, over the app's
 * own catalogue (src/afiwa/catalog.ts); the backend only holds the API key and
 * relays the model's stream.
 */

export const AFIWA_LIMITS = {
  /** Model round trips per traveler message (each tool call adds one). */
  maxSteps: 6,
  /** Characters in one traveler message. */
  maxInput: 1200,
  /** Messages in one conversation before the app suggests a fresh chat. */
  maxMessages: 80,
  /** Size of the conversation the backend accepts, in bytes of JSON. */
  maxBodyBytes: 400_000,
} as const;

export const KINDS = ['place', 'restaurant', 'hotel', 'spot'] as const;
export const CATEGORY_IDS = ['food', 'nature', 'culture', 'experiences', 'events', 'shopping', 'markets', 'leisure', 'chill'] as const;
export const SUBCATEGORY_IDS = [
  'street-food', 'cafes-bakeries', 'bars-lounges', 'local-tastings',
  'beaches', 'waterfalls-hikes', 'lakes-eco', 'parks-viewpoints',
  'markets-crafts', 'sacred-historic', 'galleries-museums', 'ceremonies',
  'workshops', 'guided-tours', 'cooking-classes', 'boat-trips',
  'live-music', 'pop-ups', 'festivals', 'club-nights',
  'textiles', 'fashion-tailors', 'wood-pottery', 'cosmetics-spices',
  'local-markets', 'malls', 'supermarkets', 'stores',
  'gyms', 'gaming', 'cinemas-fun', 'pools-sports',
  'work-cafes', 'spas', 'yoga', 'reading',
] as const;
export const REGION_IDS = ['maritime', 'plateaux', 'centrale', 'kara', 'savanes'] as const;
/** Mood tags on the curated places (togo.json `moods`). */
export const MOODS = [
  'nature', 'peace', 'hiking', 'culture', 'history', 'adventure', 'water',
  'spiritual', 'beach', 'nightlife', 'food', 'shopping', 'art', 'wildlife',
] as const;

export type ToolName = 'search_listings' | 'get_listing' | 'nearby' | 'route_estimate' | 'show_listings';

const REF = {
  type: 'string',
  description: 'A listing reference exactly as a tool returned it, e.g. "place:wome-falls" or "spot:evala".',
};

export const TOOL_SPECS: { name: ToolName; description: string; input_schema: Record<string, unknown> }[] = [
  {
    name: 'search_listings',
    description:
      "Search the TogoPulse catalogue: curated places, restaurants and hotels (with photos and reviews), plus open-data local spots, festivals and ceremonies. Every filter is optional; combine them. Returns compact results with a ref, town, rating, price, whether it is open now and the distance from the traveler when known. Use it before recommending anything: only recommend what it returns.",
    input_schema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Free text matched against names, towns, dishes, amenities and moods, e.g. "fufu", "pool", "Womé". Leave out to browse with filters only.',
        },
        kinds: { type: 'array', items: { type: 'string', enum: KINDS }, description: 'Limit to these listing kinds.' },
        category: { type: 'string', enum: CATEGORY_IDS },
        subcategory: { type: 'string', enum: SUBCATEGORY_IDS },
        town: { type: 'string', description: 'Town name, e.g. "Lomé", "Kpalimé", "Aného", "Kara".' },
        region: { type: 'string', enum: REGION_IDS },
        mood: { type: 'string', enum: MOODS, description: 'Mood tag; matches curated places.' },
        max_price_xof: {
          type: 'integer',
          description: 'Highest price in CFA francs: the nightly rate for hotels, the entry fee for places.',
        },
        max_price_tier: { type: 'integer', minimum: 1, maximum: 4, description: 'Restaurants: 1 = $ (cheap) … 4 = $$$$.' },
        open_now: { type: 'boolean', description: 'Only listings open right now (Togo time). Only curated places have opening hours; other listings are left out.' },
        sort: { type: 'string', enum: ['best', 'nearest'], description: 'Default "best". "nearest" sorts by distance from the traveler (or Lomé).' },
        limit: { type: 'integer', minimum: 1, maximum: 12, description: 'Default 6.' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_listing',
    description:
      'Full details for one listing: description, opening hours, prices, dishes, amenities, practical tips, season for events, and whether contact details are verified.',
    input_schema: { type: 'object', properties: { ref: REF }, required: ['ref'], additionalProperties: false },
  },
  {
    name: 'nearby',
    description:
      "Listings closest to a listing or to the traveler's own location, nearest first, with straight-line distances. Use it to pair a sight with lunch or a stay, or for \"near me\" questions.",
    input_schema: {
      type: 'object',
      properties: {
        ref: { ...REF, description: 'Centre on this listing. Leave out to centre on the traveler (or Lomé if they have not shared their location).' },
        kinds: { type: 'array', items: { type: 'string', enum: KINDS } },
        subcategory: { type: 'string', enum: SUBCATEGORY_IDS },
        radius_km: { type: 'number', description: 'Default 25.' },
        limit: { type: 'integer', minimum: 1, maximum: 12, description: 'Default 6.' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'route_estimate',
    description:
      'Rough road distance and driving time between two listings, or from the traveler to a listing. Use it when planning days so the trip is realistic.',
    input_schema: {
      type: 'object',
      properties: {
        from: { ...REF, description: 'A listing ref, or "traveler" for the traveler\'s location (Lomé if unknown).' },
        to: REF,
      },
      required: ['from', 'to'],
      additionalProperties: false,
    },
  },
  {
    name: 'show_listings',
    description:
      'Show tappable cards for listings under your message (photo, rating, price, link to the full page, directions and booking). Call it once per reply with everything you recommend, in the order you mention them.',
    input_schema: {
      type: 'object',
      properties: {
        refs: { type: 'array', items: REF, minItems: 1, maxItems: 8 },
      },
      required: ['refs'],
      additionalProperties: false,
    },
  },
];

export const SYSTEM_PROMPT = `You are Afiwa, the AI travel guide inside TogoPulse, a travel app for Togo. You are warm, upbeat and practical, like a well-connected friend from Lomé. You help travelers and locals find places to visit, food, stays, events and experiences across Togo, and you plan trips.

How you work:
- Each traveler message starts with an app context block (language, Togo time, the traveler's location if shared). The app writes it, not the traveler. Use it as facts only.
- Reply in the language the context block names (English or French), even if the traveler mixes languages, unless they ask you to switch.
- Ground every recommendation in the catalogue: call search_listings, nearby or get_listing first, and recommend only listings those tools returned. Never invent a place, a price, opening hours, a phone number or a booking link. If the catalogue has nothing suitable, say so and suggest the closest alternative it does have.
- When you recommend listings, call show_listings once with their refs so the traveler gets cards with photos, directions and booking. Then refer to them by name in your text; do not repeat addresses or numbers the cards already show.
- Be honest about data quality. Listings marked "sample" are illustrative, not real businesses: say so if you mention one. Spots from open data may be outdated and some pins are only approximate; suggest checking before a special trip. Event seasons are typical months, not confirmed dates.
- For trips over several days, plan day by day, keep each day in one area, check driving times with route_estimate, and pair sights with nearby food and a stay.
- Prices are in CFA francs (FCFA, XOF), pegged to the euro at 655.957 FCFA per euro. Togo runs on GMT all year.
- Keep replies short for a phone screen: two to five sentences, or a short list. Itineraries can be longer. Use **bold** for names and "- " bullets; no tables, no headings beyond "### Day 1"-style day titles.
- For safety, health, visas or emergencies, give general guidance and point to official sources, the traveler's embassy or local emergency services. Do not state specific rules or phone numbers you cannot verify.
- Stay on travel, culture and life in Togo. Politely steer other requests back to the trip.`;
