// Single source of truth for brand colours.
// Plain CommonJS so tailwind.config.js (Node) and the app (TS) can both import it.
// Core hues come from the Discover Togo spec, section 5.1.

const palette = {
  forest: {
    50: '#E9F4F0',
    100: '#CFE7DE',
    200: '#9FCFBD',
    500: '#0B7D5D',
    DEFAULT: '#006A4E', // Primary: actions, active icons, place pins
    700: '#00543E',
    800: '#0A3F31',
    900: '#082B22',
  },
  gold: {
    50: '#FFF9DB',
    100: '#FFF1A8',
    DEFAULT: '#FFCE00', // Secondary: stars, featured badges, accents
    600: '#E0B400',
    700: '#A88700',
  },
  scarlet: {
    50: '#FDE8EC',
    DEFAULT: '#D21034', // Accent: favourites, alerts
  },
  amber: {
    DEFAULT: '#F59E0B', // Food pins
    50: '#FEF3C7',
    700: '#B45309', // "closing soon" text (AA contrast on white)
  },
  lagoon: {
    DEFAULT: '#2563EB', // Hotel pins
    50: '#DBEAFE',
  },
  // Third-party brand colour for the WhatsApp button only.
  whatsapp: {
    DEFAULT: '#25D366',
    700: '#128C4B', // text/icons on white (AA)
    50: '#E7F9EE',
  },
  ink: {
    DEFAULT: '#121212',
    800: '#1F2937',
    600: '#4B5563',
    500: '#6B7280',
    400: '#9CA3AF',
    200: '#E5E7EB',
    100: '#F3F4F6',
  },
  // One colour per category (Food & Drink, Nature…), used for icons, pins and tints.
  // DEFAULT carries white icons; 50 is the soft background; 700 is text on 50 (AA).
  vibe: {
    food: '#E8590C',
    'food-50': '#FFF0E6',
    'food-700': '#B23F04',
    nature: '#2B8A3E',
    'nature-50': '#EBFBEE',
    'nature-700': '#1E6B2F',
    culture: '#862E9C',
    'culture-50': '#F8F0FC',
    'culture-700': '#6B2380',
    experiences: '#0C8599',
    'experiences-50': '#E3FAFC',
    'experiences-700': '#08697A',
    events: '#C2255C',
    'events-50': '#FFF0F6',
    'events-700': '#A01C4A',
    shopping: '#B0721A',
    'shopping-50': '#FFF4E0',
    'shopping-700': '#8A5810',
    markets: '#E03131',
    'markets-50': '#FFF5F5',
    'markets-700': '#B32424',
    leisure: '#5F3DC4',
    'leisure-50': '#F3F0FF',
    'leisure-700': '#4B2FA0',
    chill: '#4263EB',
    'chill-50': '#EDF2FF',
    'chill-700': '#3049C2',
  },
  sand: {
    DEFAULT: '#FAF8F3', // warm off-white page background
    100: '#F3EFE6',
    200: '#E8E1D2',
  },
};

module.exports = { palette };
