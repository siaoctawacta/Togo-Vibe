# TogoPulse · Discover Togo

A tourism app for Togo built with React Native (Expo), NativeWind and Reanimated. It covers places to visit, restaurants, hotels and an AI local guide (Afiwa). The visual direction is "Modern Afro-Chic": warm white space, the flag's forest green and gold, and a kente-inspired motif.

| Home | Feeds | Eats & stays | Français |
| --- | --- | --- | --- |
| ![Home hero](docs/screenshots/home-hero.png) | ![Featured, Afiwa, trending](docs/screenshots/home-feeds.png) | ![Restaurants and hotels](docs/screenshots/home-eats-stays.png) | ![French UI](docs/screenshots/home-fr.png) |

| Explore list | Filters | Map |
| --- | --- | --- |
| ![Places list with distance badges](docs/screenshots/explore-list.png) | ![Filter drawer](docs/screenshots/explore-filters.png) | ![Offline map with pins](docs/screenshots/explore-map.png) |

| Place details | Audio guide | Hours & admission | Map & reviews |
| --- | --- | --- | --- |
| ![Photo carousel and title](docs/screenshots/place-top.png) | ![Audio guide playing](docs/screenshots/place-audio.png) | ![Opening hours and admission](docs/screenshots/place-hours.png) | ![Mini map, directions and reviews](docs/screenshots/place-map-reviews.png) |

| Restaurants | Filtered | Direct contact |
| --- | --- | --- |
| ![Flavors of Togo with featured listings](docs/screenshots/restaurants-top.png) | ![Seafood at $$](docs/screenshots/restaurants-filtered.png) | ![Cards with WhatsApp, call and directions](docs/screenshots/restaurants-list.png) |

> Cards without a verified photo show the branded fallback artwork. See [Images](#images).

## Status

**Built so far: navigation structure, the Home screen, the Places (Explore) screen, Place Details and Restaurants.**

| Area | State |
| --- | --- |
| Bottom tabs: Home · Explore · Afiwa (AI guide) · Profile | Done (custom floating tab bar) |
| Root stack: Detail · Restaurants · Hotels · Smart Map | Routes wired. Places open the full Place Details screen; restaurants and hotels use a basic page (restaurants with WhatsApp / call / directions); Hotels and Smart Map are placeholders listing their scope |
| Home: hero slider, universal search, category chips, featured places, Afiwa CTA, trending in Lomé, Flavors of Togo, Rest & Retreat, hidden gems | Done |
| EN/FR switch (follows the device language) | Done for Home, Explore, Place Details, Restaurants and tabs |
| Favourites (heart on any card) | In memory, shown as a count on Profile |
| Places (Explore tab): search, filter drawer (sort, region, type), list/map toggle, distance badges | Done. See [Places screen](#places-screen) |
| Place Details: carousel + full-screen viewer, audio guide, hours, admission, tips, mini map + directions, reviews, save | Done. See [Place Details](#place-details) |
| Restaurants ("Flavors of Togo"): cuisine chips, $–$$$$ price selector, city filter, featured listings, WhatsApp / call / directions | Done. See [Restaurants](#restaurants) |
| Restaurant details page (dish photos, menu, reviews), hotels, full Smart Map, Afiwa chat, profile, admin portal | Next phases |

## Run it

Requires Node 20+.

```bash
npm install
```

```bash
npx expo start
```

Then press `i` (iOS simulator), `a` (Android emulator) or `w` (web), or scan the QR code with Expo Go.

Checks:

```bash
npx tsc --noEmit
```

```bash
npx expo lint
```

The app uses `expo-location` and `expo-speech`, which Expo Go already includes, so no development build is needed yet.

## Stack

- **Expo SDK 58** · React Native 0.88 · React 19 · TypeScript
- **React Navigation 7**: native stack + bottom tabs with a custom tab bar
- **NativeWind 4** (Tailwind 3.4) for styling, with brand tokens in `src/theme/palette.js`
- **Reanimated 4** for UI-thread animation: hero parallax, pagination, staggered section entrances, springy presses, the tab capsule and the Afiwa pulse ring
- **lucide-react-native** icons (the React Native build of Lucide; `lucide-react` only targets the web DOM)
- **react-native-svg** for the offline map of Togo and its pins
- **expo-location** (when-in-use only) for "distance from you"
- **expo-speech** for the offline audio guide (the device's own text-to-speech voice)
- **expo-image** for disk-cached photos, which the offline mode will build on
- Fraunces (display) + Plus Jakarta Sans (UI) via `@expo-google-fonts`

## Project layout

```
App.tsx                      fonts, providers, navigator
src/
  data/
    togo.json                mock backend: regions, hero slides, places, restaurants, hotels
    index.ts                 typed selectors + accent-insensitive universal search
    types.ts                 data model (mirrors the spec's collections)
    explore.ts               Places filters, sorting and counts
    geo.ts                   haversine distance, Google Maps / Waze links
    hours.ts                 open-now status and weekly hours in Togo time (GMT)
    currency.ts              FCFA to EUR (fixed peg) and USD (approximate)
    photoCredits.ts          author and licence per bundled photo
    restaurants.ts           restaurant filters (cuisine, price, city), sorting, cities
    contact.ts               tel: and WhatsApp click-to-chat links
    togoMap.ts               generated region outlines + projection for the map
  navigation/
    RootNavigator.tsx        stack + tabs
    TabBar.tsx               floating pill tab bar
    types.ts                 typed route params (global ReactNavigation types)
  screens/
    HomeScreen.tsx           the Home screen
    DetailScreen.tsx         shared detail page for place / restaurant / hotel
    ExploreScreen.tsx        the Places screen (Explore tab)
    PlaceDetailScreen.tsx    Place Details
    RestaurantsScreen.tsx    Flavors of Togo (restaurants)
    placeholders.tsx         Afiwa, Profile, Hotels, Smart Map
  components/
    home/                    HeroSlider, HomeHeader, UniversalSearch, CategoryChips, FeedCards, AfiwaCta
    explore/                 PlaceListCard, FilterSheet, ViewToggle, TogoMap
    place/                   PhotoCarousel, PhotoViewer, AudioGuide, HoursCard, LocationCard, ReviewsSection, ReviewComposer
    restaurants/             RestaurantCard, FeaturedRestaurantCard, PriceSelector, ContactActions
    SmartImage.tsx           cached photo with branded gradient fallback
    AfroPattern.tsx          kente-inspired SVG motif
    PressableScale.tsx       springy press feedback
    ui.tsx                   Rating, SaveButton, SectionHeader, PriceTier, FlagStripe
  i18n/                      EN/FR strings + provider (ready for Éwé / Kabiyè)
  state/                     FavoritesProvider, LocationProvider, ReviewsProvider
  theme/                     palette, shadows, NativeWind interop for Reanimated
```

## Places screen

The Explore tab lists the 14 places with a search bar, a filter drawer and a List/Map toggle.

- **Search** is accent-insensitive and matches name, town, region, type, short description and moods. Every word must match, so "kpalime falls" finds Kpimé Falls and Womé Falls.
- **Filter drawer:** sort by top rated, nearest or most reviewed; filter by region (Maritime, Plateaux, Centrale, Kara, Savanes) and type, with a count per region. Changes stay in a draft until you tap "Show N places". Active filters appear as removable pills, and the filter button shows how many are on.
- **Distance badges** are straight-line distances from Lomé. "Use my location" asks for when-in-use permission and switches them to distances from you. If permission was already granted, this happens on its own.
- **Map view** is an offline SVG map of Togo's five regions. The regions you filter on are highlighted, and pins use the spec's colours (forest green for places, gold when selected). Nearby pins merge into a numbered cluster. Tapping a pin opens a preview with **Directions** (Google Maps) and **Details**; tapping a cluster lists its places.
- **"View all"** on Home opens Explore already filtered to that category.

**Why not Google Maps here:** an SVG map needs no API key or native build, works offline (which the spec asks for) and renders the same on iOS, Android and web. The Smart Map screen can still use `react-native-maps` with Google tiles if you want street-level detail; directions already open Google Maps.

**Map data:** region outlines come from [Natural Earth](https://www.naturalearthdata.com/) 1:10m admin-1 boundaries (public domain), simplified and projected into `src/data/togoMap.ts`.

## Place Details

Tapping a place anywhere in the app opens its details page.

- **Photo carousel:** full-width and swipeable, with dots and a counter. The photo moves with a parallax effect as you scroll, and stretches when you pull down past the top on iOS. Tapping a photo opens a full-screen viewer that shows the photographer and licence, as the Commons licences require. Pinch-to-zoom in the viewer works on iOS only.
- **Audio guide:** a play/stop toggle reads the place's history aloud in English or French, using the phone's own voice through `expo-speech`. It works offline and needs no audio files. A live caption follows the sentence being read, with a progress bar. Audio stops when you leave the screen or switch language. Recorded tours are left for Pro Pass, as in the spec.
- **History & culture** and **visit tips:** best time to visit, what to wear, and good to know.
- **Opening hours:** a live "Open now / Closed · Opens …" status in Togo time (GMT, no daylight saving), plus the week's hours with today highlighted. Sites with no fixed hours show daylight hours.
- **Admission:** shown in FCFA with EUR and USD. EUR uses the fixed peg (1 € = 655.957 FCFA). USD uses an approximate rate in `src/data/currency.ts`, so replace it with a live rate before launch.
- **Location:** an offline mini map centred on the place, with its region highlighted and other places shown as dots. Below it are the address and distance, and **Google Maps** and **Waze** directions. Tapping the map opens the Explore map with this place selected.
- **Reviews:** the rating summary and the latest reviews. "Write a review" takes 1–5 stars and a comment. New reviews show to their author as "Awaiting moderation", matching the spec's moderation queue. They are kept in memory until the backend (`POST /api/v1/reviews`, signed-in users) exists.
- **Nearby** places, with **Save** and **Directions** pinned at the bottom of the screen and **Share** in the header.

## Restaurants

"View all" next to **Flavors of Togo** on Home opens the restaurant directory.

- **Search** matches restaurant names, dishes (in English and French, so "fufu" and "foufou" both work), towns and cuisine words such as "poisson" or "grill".
- **Cuisine chips:** Local & fufu, Seafood, Grills and International.
- **Price selector:** $ to $$$$. You can pick several tiers; picking one shows what it means (for example "$$ · Casual").
- **City chips** with counts, plus the "Use my location" chip for distances.
- **Featured:** a carousel of sponsored restaurants, shown when no filters are on (Featured Listings revenue). Sponsored places also come first under "Top picks". You can also sort by Nearest or Cheapest.
- **Every card** has **WhatsApp** (click-to-chat with a "book a table" message in the user's language), **Call** and **Directions** (Google Maps). The restaurant detail page has the same buttons.

**Sample phone numbers:** the restaurant numbers in the mock data are placeholders and could belong to real people. Until a restaurant's `contact.verified` is `true`, WhatsApp and Call ask for confirmation before opening. Set `verified: true` only after you have confirmed the number with the business.

The directory has 12 restaurants. Five more sample entries (marked `"sample": true`) were added to cover fine dining, seafood in Lomé, and Sokodé, Dapaong and Kpalimé. Restaurants without a photo show artwork in their cuisine's colour.

## Brand palette

From the spec, section 5.1:

| Token | Hex | Use |
| --- | --- | --- |
| `forest` | `#006A4E` | Primary actions, active icons, place pins |
| `gold` | `#FFCE00` | Stars, featured badges, accents |
| `scarlet` | `#D21034` | Favourites, alerts |
| `ink` | `#121212` / `#1F2937` | Text, dark mode background |
| `amber` / `lagoon` | `#F59E0B` / `#2563EB` | Food and hotel map pins |

## Mock data

`src/data/togo.json` holds real Togolese sites (Koutammakou, Womé Falls, Mount Agou, Lake Togo & Togoville, Akodésséwa, Palais de Lomé, Fazao-Malfakassa, Nok Caves…) and the restaurants listed in the spec. Coordinates are approximate. Prices, hours, phone numbers and ratings are placeholders. Entries marked `"sample": true` are invented businesses, and **all reviews are invented samples**, so remove or replace them before launch. Each place also has a longer history text, visit tips and structured opening hours, in English and French. Check these locally before launch, along with the prices and hours.

To move to a real API, replace `src/data/index.ts` with calls to the spec's endpoints (`GET /api/v1/places`, `/restaurants`, `/hotels`, `/search`). Screens only use its selectors.

## Images

13 openly licensed photos from Wikimedia Commons are bundled in `assets/photos/` (resized to 1080 px, 1.8 MB in total), so they also work offline. The dataset refers to them as `"local:<name>"`, and `src/data/localImages.ts` maps each name to its file. Any `https://` URL works as well.

Places with no verified photo (Womé Falls, Aného Beach, Mount Agou, Grand Marché, Château Viale, Nok Caves), most restaurants and all hotels keep an empty `images` array. `SmartImage` then draws a gradient in the category's colour with the kente motif.

**Licences:** the photos are CC BY, CC BY-SA or CC0. `assets/photos/CREDITS.md` lists each author and licence. The app needs an in-app credits screen before release, and CC BY-SA images must stay under that licence if edited. Replace them with commissioned photography whenever you can.

## Monetisation hooks already in the model

- `isSponsored` on restaurants and hotels: sponsored listings sort first and show a gold "Sponsored" badge (Featured Listings revenue).
- `bookingUrl` on hotels is the partner redirect for booking commissions.
- The Profile placeholder lists the Pro Pass scope (offline audio and maps, no ads).
