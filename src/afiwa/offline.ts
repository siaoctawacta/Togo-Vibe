import { getSubcategory, type SubcategoryId } from '../data/categories';
import { haversineKm, LOME, type LatLng } from '../data/geo';
import { data, formatXof, normalize } from '../data/index';
import { SPOTS } from '../data/spots';
import type { EntityKind, Lang } from '../data/types';
import {
  allEntries,
  formatDuration,
  getEntry,
  matchesMood,
  nearbyEntries,
  openLabel,
  priceLabel,
  qualityRank,
  roadEstimate,
  search,
  TOWNS,
  typeLabel,
  type Entry,
  type SearchOptions,
  type Session,
} from './catalog';

/**
 * Afiwa's offline guide: answers from the app's own catalogue with no network
 * and no model. It reads the intent from keywords (English and French), runs the
 * same searches as the model's tools, and writes a short reply with cards.
 * It is the whole guide when no backend is configured, and the fallback when
 * the backend cannot be reached.
 */
export interface LocalReply {
  text: string;
  refs: string[];
  suggestions: string[];
}

const has = (n: string, re: RegExp) => re.test(n);

// Keyword sets run on normalized text (no accents, lower case).
const RE = {
  greet: /^(hi|hello|hey|yo|bonjour|bonsoir|salut|coucou|woezo|akwaba|good (morning|afternoon|evening))\b/,
  thanks: /\b(thanks?|thank you|merci|akpe)\b/,
  help: /\b(help|aide|what can you do|que (peux|sais)[- ]tu faire|who are you|qui es[- ]tu|how does this work)\b/,
  plan: /\b(itinerar\w*|plan\w*|program\w*|trip|voyage|sejour|circuit|route|days?|jours?|journees?|week ?-?end|weekend)\b/,
  food: /\b(eat\w*|food|restaurants?|resto|maquis|hungry|faim|lunch|dinner|breakfast|brunch|manger|dejeuner|diner|cuisine|dish|plats?|fufu|foufou|akume|pate|ademe|fish|poisson|seafood|grill\w*|brochettes?|street food|snack|cafe|coffee|bakery|boulangerie|drinks?|boire)\b/,
  stay: /\b(hotels?|stay|sleep|lodges?|rooms?|chambres?|dormir|logement|hebergement|auberges?|guesthouses?|accommodation|resort|nuit|night)\b/,
  events: /\b(festivals?|events?|evenements?|fetes?|ceremon\w*|concerts?|live music|musique|party|parties|soirees?|clubs?|nightlife|sortir|bars?|dance|danse)\b/,
  shopping: /\b(shop\w*|markets?|marches?|buy|acheter|souvenirs?|crafts?|artisanat|wax|pagnes?|fabrics?|tissus?|tailors?|couturi\w*|pottery|poterie|sculpture|wood)\b/,
  near: /\b(near me|nearby|around me|close to me|pres de moi|autour de moi|a proximite|pas loin|around here|ici)\b/,
  open: /\b(open|ouverts?|ouvertes?|right now|en ce moment)\b(?![- ]?air)/,
  cheap: /\b(cheap\w*|budget|affordable|inexpensive|pas cher|bon marche|economique|petits? prix|low cost)\b/,
  luxury: /\b(luxury|luxe|luxueux|upscale|fancy|haut de gamme|chic|5 stars?|cinq etoiles)\b/,
  money: /\b(currency|money|cash|cfa|fcfa|xof|monnaie|argent|devise|exchange|change|euros?|dollars?|atm|distributeur|pay|payer)\b/,
  language: /\b(languages?|langues?|speak\w*|parle[rz]? (le |l')?(francais|anglais|ewe|kabye)|ewe|kabye|kabiye)\b/,
  season: /\b(weather|season|saisons?|climate|climat|rain\w*|pluie|meteo|when to (go|visit)|best time|meilleure? (periode|saison|moment)|quand (partir|venir|visiter))\b/,
  transport: /\b(taxis?|motos?|zemidjan|zem|transport|get around|getting around|bus|se deplacer|car rental|location de voiture|drive|driver|chauffeur)\b/,
  safety: /\b(safe|safety|secur\w*|danger\w*|risque|scam|arnaque|police|emergency|urgence)\b/,
  time: /\b(time zone|timezone|fuseau|what time|quelle heure)\b/,
};

const MOOD_WORDS: [RegExp, string][] = [
  [/\b(beach\w*|plages?|sea|mer|ocean|swim\w*|baignade|sand|sable)\b/, 'beach'],
  [/\b(hike|hiking|randonn\w*|trek\w*|mountains?|montagnes?|monts?|waterfalls?|cascades?|chutes?|climb\w*)\b/, 'hiking'],
  [/\b(nature|green|vert|forest|foret|outdoors?|plein air|countryside|campagne)\b/, 'nature'],
  [/\b(peace\w*|calm\w*|quiet|relax\w*|repos|paisible|tranquil\w*|detente|zen|rest)\b/, 'peace'],
  [/\b(history|histoire|historic\w*|histori\w*|heritage|patrimoine|colonial|slave|esclaves?|monuments?|unesco)\b/, 'history'],
  [/\b(culture\w*|cultur\w*|traditions?|tradition\w*|local life|vie locale)\b/, 'culture'],
  [/\b(spiritual\w*|spirituel\w*|vodou|vodun|voodoo|vaudou|fetish\w*|fetiche\w*|sacred|sacre\w*|shrines?|temples?)\b/, 'spiritual'],
  [/\b(adventure\w*|aventure\w*|caves?|grottes?|wild|sauvage)\b/, 'adventure'],
  [/\b(wildlife|animals?|animaux|faune|safari|elephants?|monkeys?|singes?|birds?|oiseaux|national park|parc national)\b/, 'wildlife'],
  [/\b(lakes?|lacs?|lagoon|lagune|boats?|bateaux?|pirogues?|canoes?|river|riviere)\b/, 'water'],
  [/\b(art|arts|gallery|galleries|galeries?|museums?|musees?|design|exhibitions?|expositions?)\b/, 'art'],
];

// Everyday needs that map straight onto one subcategory ("supermarché", "salle de sport", "jeux vidéo").
// Order matters: the first match wins, and the bare word "market" comes last.
const SUB_WORDS: [RegExp, SubcategoryId][] = [
  [/\b(supermarch\w*|supermarkets?|grocer\w*|groceries|epiceries?|superettes?|(faire|fais|do) (les |des |mes |my |the )?(courses|groceries))\b/, 'supermarkets'],
  [/\b(malls?|centres? commerciaux|centre commercial|shopping (centres?|centers?))\b/, 'malls'],
  [/\b(gyms?|fitness|musculation|salles? de (sport|gym)|work ?outs?|boxing|boxe|karate|crossfit|bodybuilding)\b/, 'gyms'],
  [/\b(video ?games?|jeux? video|gaming|gamers?|playstation|ps[345]|fifa|e-?sports?|arcades?|salles? de jeux?|consoles?)\b/, 'gaming'],
  [/\b(cinemas?|cine|movies?|films?|bowling|karting|go-?karts?|paintball|amusement parks?|parcs? d.attractions?|theme parks?)\b/, 'cinemas-fun'],
  [/\b(stades?|stadiums?|tennis|golf|football pitch|terrains? de (foot|basket)|public pools?|swimming pools?|piscines? publiques?|horse riding|equitation)\b/, 'pools-sports'],
  [/\b(phones?|telephones?|portables?|smartphones?|electroni\w*|computers?|ordinateurs?|laptops?|opticiens?|lunettes|glasses|chaussures|shoes|jouets?|toys?|meubles|furniture|bijoux|jewel\w*)\b/, 'stores'],
  [/\b(markets?|marches?)\b/, 'local-markets'],
];
// Craft words keep "market" questions on the craft markets (Akodessewa, Village artisanal).
const CRAFT = /\b(souvenirs?|crafts?|artisan\w*|fetiche\w*|fetish\w*|wax|pagnes?|tissus?|fabrics?|tailors?|couturi\w*|pottery|poterie|sculpture|wood)\b/;

const AMENITY_WORDS: [RegExp, string][] = [
  [/\b(pool|piscine|swimming)\b/, 'pool'],
  [/\b(wifi|wi-fi|internet)\b/, 'wifi'],
  [/\b(spa|massage)\b/, 'spa'],
  [/\b(breakfast|petit[- ]dejeuner)\b/, 'breakfast'],
  [/\b(airport|aeroport|shuttle|navette)\b/, 'airport-shuttle'],
  [/\b(parking)\b/, 'parking'],
  [/\b(air ?con\w*|clim\w*|ac)\b/, 'ac'],
];

const CUISINE_WORDS: [RegExp, string][] = [
  [/\b(seafood|fish|poissons?|fruits de mer|tilapia|crab|crabes?|shrimps?|crevettes?)\b/, 'seafood'],
  [/\b(grill\w*|brochettes?|bbq|barbecue|meat|viandes?|chicken|poulet)\b/, 'grill'],
  [/\b(fufu|foufou|akume|pate|ademe|togolese|togolais\w*|african|africain\w*|local food|cuisine locale|gboma)\b/, 'local'],
  [/\b(pizza|burgers?|international|european|europeen\w*|french food|cuisine francaise|asian|asiatique)\b/, 'international'],
];

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, sept: 7,
};

const REGION_WORDS: [RegExp, 'maritime' | 'plateaux' | 'centrale' | 'kara' | 'savanes'][] = [
  [/\b(maritime|coast|cote|littoral|south|sud)\b/, 'maritime'],
  [/\bplateaux?\b/, 'plateaux'],
  [/\b(centrale|central|centre)\b/, 'centrale'],
  [/\b(kara region|region (de la )?kara)\b/, 'kara'],
  [/\b(savanes?|far north|extreme nord|north|nord)\b/, 'savanes'],
];

/** Town named in the message, e.g. "kpalime" -> "Kpalimé". Longest match wins ("Lomé" inside "Lomé Beach" is fine). */
function townIn(n: string) {
  let best: string | undefined;
  for (const [key, name] of TOWNS) {
    if (key.length >= 3 && new RegExp(`\\b${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(n) && (!best || key.length > normalize(best).length)) best = name;
  }
  return best;
}

/** A listing named in the message ("tell me about Womé Falls"). */
function entityIn(n: string) {
  let best: Entry | undefined;
  let bestLen = 0;
  for (const e of allEntries()) {
    // Curated places also answer to their French-ish id: "lac togo", "mont agou", "grand marche".
    const names = [e.nameN.replace(/^(the|le|la|les|l')\s*/, ''), ...(e.kind === 'place' ? [e.id.replace(/-/g, ' ')] : [])];
    for (const name of names) {
      if (name.length < 6 || !n.includes(name) || TOWNS.has(name)) continue;
      if (name.length > bestLen || (name.length === bestLen && best && qualityRank(e) < qualityRank(best))) {
        best = e;
        bestLen = name.length;
      }
    }
  }
  return best;
}

function maxPriceIn(n: string) {
  const m = n.match(/\b(under|less than|below|max\w*|up to|moins de|sous|jusqu'?a|pas plus de)\s*(\d[\d\s.,]*)\s*(k\b|mille|000)?/);
  if (!m) return undefined;
  let v = Number(m[2].replace(/[\s.,]/g, ''));
  if (m[3] && (m[3].startsWith('k') || m[3] === 'mille')) v *= 1000;
  if (v > 0 && v < 1000) v *= 1000; // "under 50" in a hotel question means 50 000 FCFA
  return v || undefined;
}

function daysIn(n: string) {
  const m = n.match(/\b(\d{1,2})\s*(days?|jours?|journees?|nights?|nuits?)\b/);
  if (m) return Math.min(7, Math.max(1, Number(m[1])));
  const w = n.match(/\b(one|two|three|four|five|six|seven|un|une|deux|trois|quatre|cinq|six|sept)\s+(days?|jours?|journees?)\b/);
  if (w) return NUMBER_WORDS[w[1]] ?? 3;
  if (/\bweek ?-?end\b/.test(n)) return 2;
  if (/\b(a week|une semaine|one week)\b/.test(n)) return 7;
  if (/\b(a day|une journee|one day|day trip|aujourd'?hui|today|demain|tomorrow)\b/.test(n)) return 1;
  return undefined;
}

// ---------------------------------------------------------------------------
// Writing.
// ---------------------------------------------------------------------------

const T = {
  en: {
    stars: (r: number) => `★ ${r.toFixed(1)}`,
    hello: "Woezɔ! I'm **Afiwa**, your guide to Togo. Tell me a mood, a town or what you feel like doing, and I'll find places, food and stays from the app, or plan your days.",
    help: "I can:\n- find places, food, stays, events and local spots (\"cheap eats in Lomé\", \"hotel with a pool\")\n- answer \"what's open now?\" and \"what's near me?\"\n- find everyday places: supermarkets, local markets, malls, gyms, game rooms, cinemas\n- plan a trip (\"3 days in Kpalimé\", \"a beach weekend\")\n- tell you about a place (\"tell me about Koutammakou\")",
    thanks: "With pleasure! Anything else for your trip? 😊",
    nothing: (q: string) => `I couldn't find anything for “${q}” in the app yet. Try a town (Lomé, Kpalimé, Aného, Kara), a mood (beach, nature, culture) or a kind of place (food, stay, festival).`,
    sample: ' _(sample listing)_',
    approx: ' _(approximate pin)_',
    openData: 'Some of these come from open map data, so check before a special trip.',
    away: (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${Math.round(km)} km`),
    foodIn: (where: string) => `Here's where to eat${where}:`,
    topPicks: (where: string) => `Top picks${where}:`,
    found: "Here's what I found:",
    staysIn: (where: string) => `Stays${where} from the app:`,
    eventsIn: (where: string) => `Events and nights out${where}:`,
    shopIn: (where: string) => `Markets and makers${where}:`,
    subIn: (label: string, where: string) => `${label}${where}:`,
    subElsewhere: (label: string, town: string) => `I have no ${label.toLowerCase()} listed in ${town} yet. The closest ones in the app:`,
    moodIn: (mood: string, where: string) => `For a ${mood} mood${where}, I'd go for:`,
    openNow: (where: string) => `Open right now${where} (Togo time):`,
    noneOpen: 'Nothing with listed hours is open right now. Beaches and monuments are always open:',
    nearYou: 'Closest to you:',
    nearLome: "You haven't shared your location, so here's what's closest to central Lomé:",
    near: (name: string) => ` near ${name}`,
    inTown: (t: string) => ` in ${t}`,
    under: (v: number) => ` under ${formatXof(v)}`,
    about: (e: Entry) => `**${e.name}** · ${typeLabel(e, 'en')} in ${e.city}.`,
    planTitle: (d: number, area: string) => `Here's a ${d}-day plan${area}. Drive times are rough estimates.`,
    day: (i: number, town: string) => `### Day ${i} · ${town}`,
    drive: (from: string, t: string) => `Drive from ${from}: about ${t}`,
    morning: 'Morning',
    lunch: 'Lunch',
    afternoon: 'Afternoon',
    evening: 'Evening',
    night: 'Night',
    stayIn: (t: string) => `stay in ${t}`,
    colon: ':',
    sights: 'Sights',
    moods: { beach: 'beach', hiking: 'hiking', nature: 'nature', peace: 'peaceful', history: 'history', culture: 'culture', spiritual: 'spiritual', adventure: 'adventure', wildlife: 'wildlife', water: 'lake & river', art: 'art', nightlife: 'night-out', food: 'foodie', shopping: 'shopping' } as Record<string, string>,
    faq: {
      money:
        "Togo uses the **CFA franc** (FCFA, XOF), pegged to the euro at 655.957 FCFA per euro. Cash is king in markets, maquis and moto-taxis; card payment is common in bigger hotels and restaurants in Lomé. Carry small notes and coins.",
      language:
        "**French** is the official language. **Ewe** is widely spoken in the south and **Kabye** in the north. A few words go a long way: *Woezɔ* (welcome, Ewe) and *Akpé* (thank you, Ewe).",
      season:
        "The dry months, roughly **November to March**, are the easiest for travel, with the Harmattan haze around December–February. The south has two rainy seasons (about April–July and September–October); the north has one long rainy season mid-year. Waterfalls are fullest after the rains.",
      transport:
        "In towns, **zémidjans** (moto-taxis) are the quickest way around: agree the fare before you hop on and ask for a helmet. Shared and private taxis link towns; for day trips to Kpalimé or the north, a car with a driver is the comfortable option.",
      safety:
        "Togo is generally welcoming to travelers. Use common sense: keep valuables out of sight in markets, avoid isolated beaches at night, and use known drivers after dark. For current advice, check your government's travel advisory and keep your embassy's contacts handy.",
      time: 'Togo runs on **GMT** (UTC+0) all year, with no daylight saving.',
    },
    sug: {
      start: ['Plan 3 days in Kpalimé', 'Cheap eats in Lomé', 'Hotel with a pool', "What's open now?"],
      food: ['Seafood in Lomé', 'Street food near me', 'Where to stay nearby?'],
      stay: ['Eco-lodges', 'Hotels under 50 000 FCFA', 'Best food nearby'],
      plan: ['Where to eat on day 1?', 'Make it a beach weekend', 'Hotels in Kpalimé'],
      place: (name: string) => [`Food near ${name}`, `Stays near ${name}`, 'Plan a day around it'],
      events: ['Festivals', 'Live music in Lomé', 'Traditional ceremonies'],
      general: ['Beach day', 'Culture & history', 'Nature & peace'],
      daily: ['Supermarkets in Lomé', 'Gyms near me', 'Video game rooms', 'Local markets'],
    },
  },
  fr: {
    stars: (r: number) => `★ ${r.toFixed(1).replace('.', ',')}`,
    hello: "Woezɔ ! Je suis **Afiwa**, votre guide du Togo. Dites-moi une envie, une ville ou ce que vous aimeriez faire : je trouve les lieux, restos et hébergements de l'app, ou je planifie vos journées.",
    help: "Je peux :\n- trouver lieux, restos, hébergements, événements et bons plans (« manger pas cher à Lomé », « hôtel avec piscine »)\n- répondre à « qu'est-ce qui est ouvert ? » et « qu'y a-t-il près de moi ? »\n- trouver le quotidien : supermarchés, marchés locaux, centres commerciaux, salles de sport, salles de jeux, cinémas\n- planifier un voyage (« 3 jours à Kpalimé », « un week-end plage »)\n- vous présenter un lieu (« parle-moi de Koutammakou »)",
    thanks: 'Avec plaisir ! Autre chose pour votre voyage ? 😊',
    nothing: (q: string) => `Je n'ai rien trouvé pour « ${q} » dans l'app. Essayez une ville (Lomé, Kpalimé, Aného, Kara), une envie (plage, nature, culture) ou un type de lieu (resto, hôtel, festival).`,
    sample: ' _(exemple fictif)_',
    approx: ' _(position approximative)_',
    openData: 'Certaines adresses viennent de données cartographiques ouvertes : vérifiez avant un déplacement important.',
    away: (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${Math.round(km)} km`),
    foodIn: (where: string) => `Où manger${where} :`,
    topPicks: (where: string) => `Nos coups de cœur${where} :`,
    found: "Voici ce que j'ai trouvé :",
    staysIn: (where: string) => `Hébergements${where} :`,
    eventsIn: (where: string) => `Événements et sorties${where} :`,
    shopIn: (where: string) => `Marchés et créateurs${where} :`,
    subIn: (label: string, where: string) => `${label}${where} :`,
    subElsewhere: (label: string, town: string) => `Je n'ai pas encore d'adresse « ${label} » à ${town}. Les plus proches dans l'appli :`,
    moodIn: (mood: string, where: string) => `Pour une envie ${mood}${where}, je vous propose :`,
    openNow: (where: string) => `Ouvert en ce moment${where} (heure du Togo) :`,
    noneOpen: "Aucun lieu avec horaires n'est ouvert en ce moment. Plages et monuments sont toujours accessibles :",
    nearYou: 'Au plus près de vous :',
    nearLome: "Vous n'avez pas partagé votre position, voici le plus proche du centre de Lomé :",
    near: (name: string) => ` près de ${name}`,
    inTown: (t: string) => ` à ${t}`,
    under: (v: number) => ` à moins de ${formatXof(v)}`,
    about: (e: Entry) => `**${e.name}** · ${typeLabel(e, 'fr')} à ${e.city}.`,
    planTitle: (d: number, area: string) => `Voici un programme de ${d} jour${d > 1 ? 's' : ''}${area}. Les temps de route sont approximatifs.`,
    day: (i: number, town: string) => `### Jour ${i} · ${town}`,
    drive: (from: string, t: string) => `Route depuis ${from} : environ ${t}`,
    morning: 'Matin',
    lunch: 'Déjeuner',
    afternoon: 'Après-midi',
    evening: 'Soirée',
    night: 'Nuit',
    stayIn: (t: string) => `nuit à ${t}`,
    colon: ' :',
    sights: 'À voir',
    moods: { beach: 'plage', hiking: 'randonnée', nature: 'nature', peace: 'calme', history: 'histoire', culture: 'culture', spiritual: 'spirituelle', adventure: 'aventure', wildlife: 'faune', water: 'lac & rivière', art: 'art', nightlife: 'sortie', food: 'gourmande', shopping: 'shopping' } as Record<string, string>,
    faq: {
      money:
        "Le Togo utilise le **franc CFA** (FCFA, XOF), arrimé à l'euro : 655,957 FCFA pour 1 €. Le liquide reste roi dans les marchés, maquis et zémidjans ; la carte passe dans les grands hôtels et restaurants de Lomé. Prévoyez de la petite monnaie.",
      language:
        "Le **français** est la langue officielle. L'**éwé** est très parlé au sud et le **kabyè** au nord. Quelques mots font plaisir : *Woezɔ* (bienvenue, en éwé) et *Akpé* (merci, en éwé).",
      season:
        "La saison sèche, environ **de novembre à mars**, est la plus simple pour voyager, avec l'harmattan vers décembre–février. Le sud connaît deux saisons des pluies (environ avril–juillet et septembre–octobre), le nord une seule en milieu d'année. Les cascades sont au plus beau après les pluies.",
      transport:
        "En ville, les **zémidjans** (motos-taxis) sont le plus rapide : fixez le prix avant de monter et demandez un casque. Taxis collectifs et privés relient les villes ; pour Kpalimé ou le nord, une voiture avec chauffeur est le plus confortable.",
      safety:
        "Le Togo est en général accueillant. Restez prudent : objets de valeur hors de vue dans les marchés, pas de plage isolée la nuit, chauffeurs connus après la tombée du jour. Pour les consignes à jour, consultez les conseils aux voyageurs de votre pays et gardez le contact de votre ambassade.",
      time: "Le Togo est à l'heure **GMT** (UTC+0) toute l'année, sans heure d'été.",
    },
    sug: {
      start: ['3 jours à Kpalimé', 'Manger pas cher à Lomé', 'Hôtel avec piscine', "Qu'est-ce qui est ouvert ?"],
      food: ['Poisson à Lomé', 'Street food près de moi', 'Où dormir à côté ?'],
      stay: ['Écolodges', 'Hôtels à moins de 50 000 FCFA', 'Bien manger à côté'],
      plan: ['Où manger le jour 1 ?', 'Plutôt un week-end plage', 'Hôtels à Kpalimé'],
      place: (name: string) => [`Manger près de ${name}`, `Dormir près de ${name}`, 'Une journée autour'],
      events: ['Festivals', 'Concerts à Lomé', 'Cérémonies traditionnelles'],
      general: ['Journée plage', 'Culture & histoire', 'Nature & calme'],
      daily: ['Supermarchés à Lomé', 'Salle de sport près de moi', 'Salles de jeux vidéo', 'Marchés locaux'],
    },
  },
};

type Copy = (typeof T)['en'];

function line(e: Entry, s: Session, c: Copy, km?: number) {
  const bits = [typeLabel(e, s.lang), e.city];
  if (e.rating) bits.push(c.stars(e.rating));
  const price = priceLabel(e, s.lang);
  if (price) bits.push(price);
  if (e.when) bits.push(e.when[s.lang]);
  const open = openLabel(e, s);
  if (open) bits.push(open);
  if (km !== undefined) bits.push(c.away(km));
  const flag = e.sample ? c.sample : e.approx ? c.approx : '';
  return `- **${e.name}** · ${bits.join(' · ')}${flag}`;
}

function listReply(intro: string, entries: { e: Entry; km?: number }[], s: Session, c: Copy, suggestions: string[]): LocalReply {
  const openData = entries.some((x) => x.e.source === 'overture');
  return {
    text: [intro, ...entries.map((x) => line(x.e, s, c, x.km)), ...(openData ? ['', c.openData] : [])].join('\n'),
    refs: entries.map((x) => x.e.ref),
    suggestions,
  };
}

// ---------------------------------------------------------------------------
// Trip planner: day by day, each day in one area, sights paired with lunch and a bed.
// ---------------------------------------------------------------------------

function planTrip(days: number, o: { town?: string; region?: SearchOptions['region']; moods: string[] }, s: Session, c: Copy): LocalReply {
  const anchorEntry = o.town ? search({ town: o.town, limit: 1 }, s).results[0]?.e : undefined;
  let here: LatLng = anchorEntry?.location ?? (s.located ? s.origin : LOME);
  let hereName = o.town ?? (s.located ? (s.lang === 'fr' ? 'votre position' : 'where you are') : 'Lomé');

  // Sights: curated places first (they have hours and tips), then good spots in the same subcategories.
  const fits = (e: Entry) =>
    (e.kind === 'place' || (e.kind === 'spot' && e.source !== 'sample' && !e.approx && (e.source === 'editorial' || ['markets-crafts', 'galleries-museums', 'sacred-historic', 'beaches', 'waterfalls-hikes', 'lakes-eco', 'parks-viewpoints'].includes(e.sub ?? '')))) &&
    !e.when &&
    (!o.region || e.region === o.region) &&
    (!o.moods.length || o.moods.some((m) => matchesMood(e, m)));

  const score = (e: Entry) => (e.kind === 'place' ? 2 : 0) + (e.rating ?? 3.8) + (o.moods.filter((m) => e.moods.includes(m)).length ? 1 : 0);
  let pool = allEntries().filter(fits);
  if (o.town) {
    const close = pool.filter((e) => haversineKm(here, e.location) <= 60);
    if (close.length >= 2) pool = close;
  }
  if (pool.length < days) pool = allEntries().filter((e) => e.kind === 'place');

  const used = new Set<string>();
  const out: string[] = [c.planTitle(days, o.town ? c.inTown(o.town) : '')];
  const refs: string[] = [];

  for (let d = 1; d <= days; d++) {
    // Next sight: best mix of quality and closeness to where the day starts.
    const candidates = pool.filter((e) => !used.has(e.ref));
    if (!candidates.length) break;
    const pick = (from: LatLng, maxKm: number) =>
      candidates
        .filter((e) => !used.has(e.ref) && haversineKm(from, e.location) <= maxKm)
        .sort((a, b) => score(b) - haversineKm(from, b.location) / 40 - (score(a) - haversineKm(from, a.location) / 40))[0];

    const first = pick(here, d === 1 && o.town ? 60 : 400) ?? candidates[0];
    used.add(first.ref);
    const second = pick(first.location, 30);
    if (second) used.add(second.ref);

    const town = first.city;
    out.push('', c.day(d, town));
    const km = haversineKm(here, first.location);
    if (km > 15) out.push(`_${c.drive(hereName, formatDuration(roadEstimate(km).minutes, s.lang))}_`);
    out.push(`- ${c.morning}${c.colon} **${first.name}**${first.sample ? c.sample : ''}`);

    // A different lunch each day when the area has more than one.
    const eats = [
      ...nearbyEntries(first.location, { kinds: ['restaurant'], radiusKm: 40, limit: 4 }),
      ...nearbyEntries(first.location, { sub: 'street-food', radiusKm: 15, limit: 4 }).filter((x) => !x.e.approx),
    ].map((x) => x.e);
    const lunch = eats.find((e) => !used.has(e.ref)) ?? eats[0];
    if (lunch) used.add(lunch.ref);
    if (lunch) out.push(`- ${c.lunch}${c.colon} **${lunch.name}**${lunch.sample ? c.sample : ''}`);
    if (second) out.push(`- ${c.afternoon}${c.colon} **${second.name}**${second.sample ? c.sample : ''}`);

    const last = second ?? first;
    const bed = nearbyEntries(last.location, { kinds: ['hotel'], radiusKm: 50, limit: 1 })[0]?.e;
    out.push(`- ${c.night}${c.colon} ${bed ? `**${bed.name}**${bed.sample ? c.sample : ''}` : c.stayIn(last.city)}`);

    for (const e of [first, lunch, second, bed]) if (e && !refs.includes(e.ref)) refs.push(e.ref);
    here = last.location;
    hereName = last.city;
  }

  return { text: out.join('\n'), refs: refs.slice(0, 10), suggestions: c.sug.plan };
}

// ---------------------------------------------------------------------------
// Entry point.
// ---------------------------------------------------------------------------

export function localReply(input: string, s: Session): LocalReply {
  const c: Copy = T[s.lang];
  const n = normalize(input).replace(/[’`]/g, "'");
  const words = n.split(/\s+/).filter(Boolean);

  if (!n) return { text: c.hello, refs: [], suggestions: c.sug.start };
  if (has(n, RE.greet) && words.length <= 4) return { text: c.hello, refs: [], suggestions: c.sug.start };
  if (has(n, RE.thanks) && words.length <= 6) return { text: c.thanks, refs: [], suggestions: c.sug.general };
  if (has(n, RE.help)) return { text: c.help, refs: [], suggestions: c.sug.start };

  const town = townIn(n);
  const region = REGION_WORDS.find(([re]) => re.test(n))?.[1];
  const moods = MOOD_WORDS.filter(([re]) => re.test(n)).map(([, m]) => m);
  const amenities = AMENITY_WORDS.filter(([re]) => re.test(n)).map(([, a]) => a);
  const cuisine = CUISINE_WORDS.find(([re]) => re.test(n))?.[1];
  const maxPrice = maxPriceIn(n);
  const cheap = has(n, RE.cheap);
  const luxury = has(n, RE.luxury);
  const near = has(n, RE.near);
  const openNow = has(n, RE.open);
  const entity = entityIn(n);
  const wantsFood = has(n, RE.food) || !!cuisine;
  const wantsStay = has(n, RE.stay) || amenities.some((a) => a !== 'wifi' && a !== 'spa');
  const wantsEvents = has(n, RE.events);
  const wantsShopping = has(n, RE.shopping);
  const crafty = CRAFT.test(n);
  const daily = SUB_WORDS.find(([re, id]) => re.test(n.replace(/\bbon marche\b/g, '')) && !(id === 'local-markets' && crafty))?.[1];
  const days = daysIn(n);
  const wantsPlan = has(n, RE.plan) && (days !== undefined || /\b(plan|itinerar|program|circuit|trip|voyage|sejour)/.test(n));
  const where = town ? c.inTown(town) : '';

  // Practical questions first, unless the message is clearly about places.
  if (!wantsFood && !wantsStay && !wantsPlan && !entity) {
    const topic = (['money', 'language', 'season', 'transport', 'safety', 'time'] as const).find((k) => has(n, RE[k]));
    if (topic) return { text: c.faq[topic], refs: [], suggestions: c.sug.general };
  }

  if (wantsPlan && !entity) return planTrip(days ?? 3, { town, region, moods }, s, c);

  // A named listing: either what's around it, or about it.
  if (entity) {
    if (wantsFood || wantsStay) {
      const kinds: EntityKind[] = wantsStay ? ['hotel'] : ['restaurant'];
      let list = nearbyEntries(entity.location, { kinds, radiusKm: 40, limit: 4, exclude: entity.ref });
      if (wantsFood && list.length < 3) list = [...list, ...nearbyEntries(entity.location, { sub: 'street-food', radiusKm: 10, limit: 3 - list.length })];
      const intro = (wantsStay ? c.staysIn : c.foodIn)(c.near(entity.name));
      return listReply(intro, list.map((x) => ({ e: x.e, km: x.km })), s, c, wantsStay ? c.sug.stay : c.sug.food);
    }
    if (wantsPlan) return planTrip(days ?? 1, { town: entity.city, region, moods }, s, c);
    return describe(entity, s, c);
  }

  const base: SearchOptions = { town, region, openNow, maxPriceXof: maxPrice, limit: 5 };
  const sortNear = near ? { sort: 'nearest' as const, from: s.origin } : {};

  // "Supermarché à Kara", "salle de sport près de moi"… unless it is about a stay or a meal.
  // ("Game rooms" is not a hotel question.)
  if (daily && !has(n.replace(/\b(game|gaming|video ?game)s? rooms?\b/g, ''), RE.stay) && !wantsFood) {
    const label = getSubcategory(daily)!.label[s.lang];
    const r = search({ ...base, ...sortNear, subcategory: daily, openNow: false }, s).results;
    if (r.length || !town) return listReply(c.subIn(label, where), r.map((x) => ({ e: x.e, km: near ? x.km : undefined })), s, c, c.sug.daily);
    const nearTown = search({ ...base, town: undefined, region: undefined, sort: 'nearest', from: allEntries().find((e) => e.city === town)?.location ?? s.origin, subcategory: daily, openNow: false }, s).results;
    return listReply(c.subElsewhere(label, town), nearTown.map((x) => ({ e: x.e, km: x.km })), s, c, c.sug.daily);
  }

  if (wantsStay) {
    const hotelTypes = /\b(eco|lodge|ecolodge|nature)\b/.test(n) ? ['eco-lodge'] : luxury ? ['luxury', 'boutique'] : undefined;
    const r = search({ ...base, ...sortNear, kinds: ['hotel'], amenities: amenities.length ? amenities : undefined, hotelTypes, maxPriceXof: maxPrice ?? (cheap ? 30000 : undefined), openNow: false }, s);
    const list = r.results.length ? r.results : search({ ...base, ...sortNear, kinds: ['hotel'], openNow: false }, s).results;
    const intro = c.staysIn(`${where}${maxPrice ? c.under(maxPrice) : ''}`);
    return listReply(intro, list.map((x) => ({ e: x.e, km: near ? x.km : undefined })), s, c, c.sug.stay);
  }

  if (wantsFood) {
    let r = search({ ...base, ...sortNear, kinds: ['restaurant'], cuisine, maxPriceTier: cheap ? 1 : undefined, openNow: false }, s);
    if (r.results.length < 3) {
      // Fill with open-data cafés and maquis in the same town.
      const subs: SubcategoryId[] = cheap ? ['street-food'] : ['street-food', 'local-tastings', 'cafes-bakeries'];
      const more = search({ ...base, ...sortNear, kinds: ['spot'], subs, openNow: false, limit: 5 - r.results.length }, s);
      r = { total: r.total + more.total, results: [...r.results, ...more.results] };
    }
    if (luxury) r.results.sort((a, b) => (b.e.priceTier ?? 0) - (a.e.priceTier ?? 0));
    return listReply(c.foodIn(where), r.results.map((x) => ({ e: x.e, km: near ? x.km : undefined })), s, c, c.sug.food);
  }

  if (wantsEvents) {
    const r = search({ ...base, ...sortNear, category: 'events', openNow: false }, s);
    // The kind of event asked for goes first.
    const first: SubcategoryId | undefined = /\b(ceremon|tradition|vodou|voodoo)/.test(n)
      ? 'ceremonies'
      : /\bfestival/.test(n)
        ? 'festivals'
        : /\b(concert|live|musi)/.test(n)
          ? 'live-music'
          : /\b(club|party|parties|soiree|dance|danse|nightlife|sortir)/.test(n)
            ? 'club-nights'
            : undefined;
    const lead = first ? search({ ...base, subcategory: first, openNow: false }, s).results : [];
    const list = [...lead, ...r.results.filter((x) => !lead.some((l) => l.e.ref === x.e.ref))].slice(0, 5);
    return listReply(c.eventsIn(where), list.map((x) => ({ e: x.e })), s, c, c.sug.events);
  }

  if (wantsShopping) {
    const r = search({ ...base, ...sortNear, category: 'shopping', openNow: false }, s);
    const markets = search({ ...base, subcategory: 'markets-crafts', openNow: false, limit: 2 }, s).results;
    const list = [...markets, ...r.results.filter((x) => !markets.some((m) => m.e.ref === x.e.ref))].slice(0, 5);
    return listReply(c.shopIn(where), list.map((x) => ({ e: x.e })), s, c, c.sug.general);
  }

  if (moods.length) {
    const mood = moods[0];
    let list = search({ ...base, ...sortNear, mood, kinds: ['place'] }, s).results;
    if (list.length < 3) list = [...list, ...search({ ...base, ...sortNear, mood, kinds: ['spot'], limit: 4 - list.length }, s).results.filter((x) => !x.e.sample)];
    if (list.length) return listReply(c.moodIn(c.moods[mood] ?? mood, where), list.map((x) => ({ e: x.e, km: near ? x.km : undefined })), s, c, c.sug.general);
  }

  if (openNow) {
    const r = search({ ...base, kinds: ['place'], ...sortNear }, s);
    if (r.results.length) return listReply(c.openNow(where), r.results.map((x) => ({ e: x.e })), s, c, c.sug.general);
    const always = allEntries().filter((e) => e.hours?.type === 'always').slice(0, 4);
    return listReply(c.noneOpen, always.map((e) => ({ e })), s, c, c.sug.general);
  }

  if (near) {
    const list = nearbyEntries(s.origin, { kinds: ['place', 'restaurant', 'hotel'], radiusKm: 400, limit: 5 });
    return listReply(s.located ? c.nearYou : c.nearLome, list.map((x) => ({ e: x.e, km: x.km })), s, c, c.sug.general);
  }

  if (town || region) {
    const r = search({ town, region, limit: 5 }, s);
    if (r.results.length) return listReply(c.topPicks(where), r.results.map((x) => ({ e: x.e })), s, c, town ? c.sug.place(town) : c.sug.general);
  }

  // Free text: search names, dishes, amenities.
  const r = search({ query: input, limit: 5 }, s);
  if (r.results.length) {
    const top = r.results[0];
    if (r.results.length === 1 || top.score >= 3) return describe(top.e, s, c);
    return listReply(c.found, r.results.map((x) => ({ e: x.e })), s, c, c.sug.general);
  }
  return { text: c.nothing(input.trim()), refs: [], suggestions: c.sug.start };
}

function describe(e: Entry, s: Session, c: Copy): LocalReply {
  const lines = [c.about(e)];
  const facts = [e.rating ? c.stars(e.rating) : undefined, priceLabel(e, s.lang), openLabel(e, s), e.when?.[s.lang]].filter(Boolean);
  if (facts.length) lines.push(facts.join(' · '));
  const full = getEntry(e.ref)!;
  const blurb = blurbFor(full, s.lang);
  if (blurb) lines.push('', blurb);
  if (e.sample) lines.push('', s.lang === 'fr' ? '_Exemple fictif : cette adresse illustre le type de lieu, ce n’est pas une entreprise confirmée._' : '_Sample listing: it illustrates the kind of place and is not a confirmed business._');
  else if (e.source === 'overture') lines.push('', c.openData);
  return { text: lines.join('\n'), refs: [e.ref], suggestions: c.sug.place(e.name) };
}

function blurbFor(e: Entry, lang: Lang) {
  if (e.kind === 'place') return data.places.find((p) => p.id === e.id)?.description[lang];
  if (e.kind === 'hotel') return data.hotels.find((h) => h.id === e.id)?.description[lang];
  if (e.kind === 'restaurant') {
    const r = data.restaurants.find((x) => x.id === e.id);
    return r ? (lang === 'fr' ? 'Spécialités : ' : 'Specialties: ') + r.specialties.map((x) => x[lang]).join(', ') : undefined;
  }
  return SPOTS.find((x) => x.id === e.id)?.about?.[lang];
}
