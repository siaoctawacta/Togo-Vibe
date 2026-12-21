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

| Hotels | Filters | Booking | Hotel details | Amenities & contact |
| --- | --- | --- | --- | --- |
| ![Rest & Retreat with swipeable galleries](docs/screenshots/hotels-top.png) | ![Stars, price per night, amenities, town](docs/screenshots/hotels-filters.png) | ![Dates, guests and estimated total](docs/screenshots/hotels-booking.png) | ![Hotel gallery and quick facts](docs/screenshots/hotel-detail.png) | ![Amenities grid and direct contact](docs/screenshots/hotel-amenities.png) |

| Smart Map | In view | Zoomed in | Pin preview |
| --- | --- | --- | --- |
| ![All listings with layer chips and clusters](docs/screenshots/smartmap-overview.png) | ![List of what is in view](docs/screenshots/smartmap-list.png) | ![Restaurant preview with WhatsApp](docs/screenshots/smartmap-zoomed.png) | ![Hotel preview with booking](docs/screenshots/smartmap-preview.png) |

> The Smart Map screenshots show the web build, which uses the offline vector map. Phones show Apple Maps (iOS) or Google Maps (Android) under the same pins and controls.

> Cards without a verified photo show the branded fallback artwork. See [Images](#images).

## Status

**Built so far: navigation structure, the Home screen, the Places (Explore) screen, Place Details, Restaurants, Hotels and the Smart Map.**

| Area | State |
| --- | --- |
| Bottom tabs: Home · Explore · Afiwa (AI guide) · Profile | Done (custom floating tab bar) |
| Root stack: Detail · Restaurants · Hotels · Smart Map | Routes wired. Places and hotels open full details screens; restaurants use a basic page with WhatsApp / call / directions |
| Home: hero slider, universal search, category chips, featured places, Afiwa CTA, trending in Lomé, Flavors of Togo, Rest & Retreat, hidden gems | Done |
| EN/FR switch (follows the device language) | Done for Home, Explore, Place Details, Restaurants, Hotels, Smart Map and tabs |
| Favourites (heart on any card) | In memory, shown as a count on Profile |
| Places (Explore tab): search, filter drawer (sort, region, type), list/map toggle, distance badges | Done. See [Places screen](#places-screen) |
| Place Details: carousel + full-screen viewer, audio guide, hours, admission, tips, mini map + directions, reviews, save | Done. See [Place Details](#place-details) |
| Restaurants ("Flavors of Togo"): cuisine chips, $–$$$$ price selector, city filter, featured listings, WhatsApp / call / directions | Done. See [Restaurants](#restaurants) |
| Hotels ("Rest & Retreat"): type chips, filter sheet (stars, price per night, amenities, town), swipeable galleries, partner booking redirect, call / directions, hotel details | Done. See [Hotels](#hotels) |
| Smart Map: native map, layer chips, custom pins, clusters, search, region shortcuts, locate me, in-view list, pin previews | Done. See [Smart Map](#smart-map) |
| Restaurant details page (dish photos, menu, reviews), Afiwa chat, profile, admin portal | Next phases |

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

The app uses `expo-location`, `expo-speech`, `expo-web-browser` and `react-native-maps`, which Expo Go already includes, so no development build is needed yet.

For Android builds (not Expo Go), the Smart Map needs a Google Maps SDK for Android key. Put it in `.env.local` or an EAS environment variable as `GOOGLE_MAPS_ANDROID_API_KEY`; `app.config.js` passes it to the `react-native-maps` config plugin. iOS uses Apple Maps and needs no key.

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
    hotels.ts                hotel filters (type, stars, price band, amenities, town), sorting, booking links
    smartMap.ts              map items from all listings, layers, search, clustering, region views
    contact.ts               tel: and WhatsApp click-to-chat links
    togoMap.ts               generated region outlines + projection for the map
  navigation/
    RootNavigator.tsx        stack + tabs
    TabBar.tsx               floating pill tab bar
    types.ts                 typed route params (global ReactNavigation types)
  screens/
    HomeScreen.tsx           the Home screen
    DetailScreen.tsx         detail route: Place Details, Hotel Details, or the basic restaurant page
    ExploreScreen.tsx        the Places screen (Explore tab)
    PlaceDetailScreen.tsx    Place Details
    RestaurantsScreen.tsx    Flavors of Togo (restaurants)
    HotelsScreen.tsx         Rest & Retreat (hotels)
    HotelDetailScreen.tsx    Hotel details
    SmartMapScreen.tsx       Smart Map
    placeholders.tsx         Afiwa, Profile
  components/
    home/                    HeroSlider, HomeHeader, UniversalSearch, CategoryChips, FeedCards, AfiwaCta
    explore/                 PlaceListCard, FilterSheet, ViewToggle, TogoMap
    place/                   PhotoCarousel, PhotoViewer, AudioGuide, HoursCard, LocationCard, ReviewsSection, ReviewComposer
    restaurants/             RestaurantCard, FeaturedRestaurantCard, PriceSelector, ContactActions
    hotels/                  HotelCard, HotelGallery, HotelFilterSheet, BookingSheet, amenity icons
    map/                     MapCanvas (native) + MapCanvas.web (offline SVG), MapPin, MapSheet, MapPreviewCard
    BottomSheet.tsx          animated slide-up sheet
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

**Why not Google Maps here:** an SVG map needs no API key or native build, works offline (which the spec asks for) and renders the same on iOS, Android and web. For street-level detail there is the [Smart Map](#smart-map), which the "Smart Map" button on this view opens.

**Map data:** region outlines come from [Natural Earth](https://www.naturalearthdata.com/) 1:10m admin-1 boundaries (public domain), simplified and projected into `src/data/togoMap.ts`.

## Place Details

Tapping a place anywhere in the app opens its details page.

- **Photo carousel:** full-width and swipeable, with dots and a counter. The photo moves with a parallax effect as you scroll, and stretches when you pull down past the top on iOS. Tapping a photo opens a full-screen viewer that shows the photographer and licence, as the Commons licences require. Pinch-to-zoom in the viewer works on iOS only.
- **Audio guide:** a play/stop toggle reads the place's history aloud in English or French, using the phone's own voice through `expo-speech`. It works offline and needs no audio files. A live caption follows the sentence being read, with a progress bar. Audio stops when you leave the screen or switch language. Recorded tours are left for Pro Pass, as in the spec.
- **History & culture** and **visit tips:** best time to visit, what to wear, and good to know.
- **Opening hours:** a live "Open now / Closed · Opens …" status in Togo time (GMT, no daylight saving), plus the week's hours with today highlighted. Sites with no fixed hours show daylight hours.
- **Admission:** shown in FCFA with EUR and USD. EUR uses the fixed peg (1 € = 655.957 FCFA). USD uses an approximate rate in `src/data/currency.ts`, so replace it with a live rate before launch.
- **Location:** an offline mini map centred on the place, with its region highlighted and other places shown as dots. Below it are the address and distance, and **Google Maps** and **Waze** directions. Tapping the map opens the Smart Map with this place selected.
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

## Hotels

"View all" next to **Rest & Retreat** on Home opens the hotel directory (spec section 3.4).

- **Type chips:** Luxury, Boutique, Eco-lodges, Guesthouses and Residences (furnished apartments).
- **Search** matches names and towns, plus type and amenity words in English and French ("pool", "piscine", "auberge", "airport").
- **Filter sheet:** sort (Top picks, Lowest price, Best rated, Nearest), minimum stars, price per night (under 30 000 F, 30 000–80 000 F, 80 000 F and up), amenities (Wi-Fi, pool, air conditioning, parking, airport shuttle, breakfast, beach) and town. The button shows the live result count; applied filters show as removable pills, and the filter button shows how many are on.
- **Cards** have a swipeable gallery, the type, stars, rating, top amenities, nightly price and distance, then **Check availability**, **Call** and **Directions**.
- **Check availability** opens a sheet with check-in dates (next 60 days), nights, adults and rooms, and an estimated total in FCFA and euros. **Continue** opens the partner's booking page in the in-app browser (`expo-web-browser`) with the dates and guests filled in.
- **Hotel details:** gallery, quick facts (stars, price with ≈ €, distance), description, amenities grid, contact with Call, offline mini map with Google Maps and Waze, reviews (with "Write a review"), and a pinned **Check availability** bar.

**Booking and commission:** the app never takes payment. If a hotel has a `bookingUrl` (its partner or affiliate link), Continue opens it with `checkin`, `checkout`, `adults` and `rooms` added. Otherwise it opens a Booking.com search for the hotel. To earn commission on those links, set your Booking.com affiliate id in `.env` as `EXPO_PUBLIC_BOOKING_AID`. Every booking screen tells users the app may earn a commission.

**Photos:** none of the hotels has a photo yet, so each gallery shows artwork slides for what the hotel offers (building, room, pool, beach, dining), labelled as artwork on the details page. Put photo references (`"local:<name>"` or `https://` URLs) in a hotel's `images` and the galleries use them.

**Phone numbers:** all hotel numbers are placeholders, including those of the two real hotels. Call asks for confirmation until `contactVerified` is `true`. The details page also says the number is unconfirmed.

There are 8 hotels. Radisson Blu Hotel 2 Février and Hôtel Sarakawa are real Lomé hotels; their prices are placeholders. The other six are samples (`"sample": true`), including a furnished residence in Lomé, a guesthouse in Atakpamé and a lodge near Fazao-Malfakassa park.

## Smart Map

The map button on Home (top right), "Smart Map" on the Explore map, and the mini map on Place and Hotel details all open it. From a details page, that listing is already selected.

- **One map for everything:** 14 places, 12 restaurants and 8 stays, with the spec's pin colours: emerald places, amber food, blue stays. Each pin carries its icon (the place's category, cutlery or a bed); sponsored listings get a gold dot.
- **Layer chips** (All, Places, Food, Stays) with counts, and **search** across names, towns, dishes, place types and amenities.
- **Clusters:** pins that would overlap merge into a numbered bubble, with coloured dots for the layers inside. Tapping a bubble zooms in until its pins separate.
- **Pin preview:** tapping a pin turns it gold and shows a card with the photo, rating, distance and the key facts (open now and admission for places, price tier for restaurants, stars and nightly price for stays). The buttons are Directions, then WhatsApp for restaurants or Book for stays (the same booking sheet as the Hotels screen), then Details.
- **Bottom sheet:** lists what is currently in view, closest to the centre of the map first, or all search results. Drag it or tap its header to expand it. "Jump to" chips fly to all of Togo or one of the five regions.
- **Controls:** locate me (asks for location the first time), show all of Togo, zoom in and out.

**Platforms:** on phones the base map is native: Apple Maps on iOS, Google Maps on Android, with a quiet custom style so the pins stand out (see the Android key note under [Run it](#run-it)). `react-native-maps` has no web version, so the web build uses the offline vector map instead (drag to move, scroll or the buttons to zoom), with the same pins, clusters, sheet and previews. Only the web version has been tested so far; the native map has been compiled but not yet run on a device.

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

Places with no verified photo (Womé Falls, Aného Beach, Mount Agou, Grand Marché, Château Viale, Nok Caves), most restaurants and all hotels keep an empty `images` array. `SmartImage` then draws a gradient in the category's colour with the kente motif. Hotels get several artwork slides instead of one.

**Licences:** the photos are CC BY, CC BY-SA or CC0. `assets/photos/CREDITS.md` lists each author and licence. The app needs an in-app credits screen before release, and CC BY-SA images must stay under that licence if edited. Replace them with commissioned photography whenever you can.

## Monetisation hooks already in the model

- `isSponsored` on restaurants and hotels: sponsored listings sort first and show a gold "Sponsored" badge (Featured Listings revenue).
- `bookingUrl` on hotels is the partner redirect for booking commissions. Without one, the app sends users to Booking.com, with your affiliate id from `EXPO_PUBLIC_BOOKING_AID` when set.
- The Profile placeholder lists the Pro Pass scope (offline audio and maps, no ads).
