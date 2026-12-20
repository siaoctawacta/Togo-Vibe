# TogoPulse · Discover Togo

A tourism app for Togo built with React Native (Expo), NativeWind and Reanimated. It covers places to visit, restaurants, hotels and an AI local guide (Afiwa). The visual direction is "Modern Afro-Chic": warm white space, the flag's forest green and gold, and a kente-inspired motif.

| Home | Feeds | Eats & stays | Français |
| --- | --- | --- | --- |
| ![Home hero](docs/screenshots/home-hero.png) | ![Featured, Afiwa, trending](docs/screenshots/home-feeds.png) | ![Restaurants and hotels](docs/screenshots/home-eats-stays.png) | ![French UI](docs/screenshots/home-fr.png) |

> Cards without a verified photo show the branded fallback artwork. See [Images](#images).

## Status

**Phase 1 (this build): navigation structure and a complete Home screen.**

| Area | State |
| --- | --- |
| Bottom tabs: Home · Explore · Afiwa (AI guide) · Profile | Done (custom floating tab bar) |
| Root stack: Detail · Restaurants · Hotels · Smart Map | Routes wired. Detail is a basic page; the other three are placeholders listing their scope |
| Home: hero slider, universal search, category chips, featured places, Afiwa CTA, trending in Lomé, Flavors of Togo, Rest & Retreat, hidden gems | Done |
| EN/FR switch (follows the device language) | Done for Home and tabs |
| Favourites (heart on any card) | In memory, shown as a count on Profile |
| Places, restaurants, hotels, map, Afiwa chat, profile, admin portal | Next phases |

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

## Stack

- **Expo SDK 58** · React Native 0.88 · React 19 · TypeScript
- **React Navigation 7**: native stack + bottom tabs with a custom tab bar
- **NativeWind 4** (Tailwind 3.4) for styling, with brand tokens in `src/theme/palette.js`
- **Reanimated 4** for UI-thread animation: hero parallax, pagination, staggered section entrances, springy presses, the tab capsule and the Afiwa pulse ring
- **lucide-react-native** icons (the React Native build of Lucide; `lucide-react` only targets the web DOM)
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
  navigation/
    RootNavigator.tsx        stack + tabs
    TabBar.tsx               floating pill tab bar
    types.ts                 typed route params (global ReactNavigation types)
  screens/
    HomeScreen.tsx           the Home screen
    DetailScreen.tsx         shared detail page for place / restaurant / hotel
    placeholders.tsx         Explore, Afiwa, Profile, Restaurants, Hotels, Smart Map
  components/
    home/                    HeroSlider, HomeHeader, UniversalSearch, CategoryChips, FeedCards, AfiwaCta
    SmartImage.tsx           cached photo with branded gradient fallback
    AfroPattern.tsx          kente-inspired SVG motif
    PressableScale.tsx       springy press feedback
    ui.tsx                   Rating, SaveButton, SectionHeader, PriceTier, FlagStripe
  i18n/                      EN/FR strings + provider (ready for Éwé / Kabiyè)
  state/FavoritesProvider.tsx
  theme/                     palette, shadows, NativeWind interop for Reanimated
```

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

`src/data/togo.json` holds real Togolese sites (Koutammakou, Womé Falls, Mount Agou, Lake Togo & Togoville, Akodésséwa, Palais de Lomé, Fazao-Malfakassa, Nok Caves…) and the restaurants listed in the spec. Coordinates are approximate. Prices, hours, phone numbers and ratings are placeholders. Entries marked `"sample": true` are invented businesses, so remove or replace them before launch.

To move to a real API, replace `src/data/index.ts` with calls to the spec's endpoints (`GET /api/v1/places`, `/restaurants`, `/hotels`, `/search`). Screens only use its selectors.

## Images

13 openly licensed photos from Wikimedia Commons are bundled in `assets/photos/` (resized to 1080 px, 1.8 MB in total), so they also work offline. The dataset refers to them as `"local:<name>"`, and `src/data/localImages.ts` maps each name to its file. Any `https://` URL works as well.

Places with no verified photo (Womé Falls, Aného Beach, Mount Agou, Grand Marché, Château Viale, Nok Caves), most restaurants and all hotels keep an empty `images` array. `SmartImage` then draws a gradient in the category's colour with the kente motif.

**Licences:** the photos are CC BY, CC BY-SA or CC0. `assets/photos/CREDITS.md` lists each author and licence. The app needs an in-app credits screen before release, and CC BY-SA images must stay under that licence if edited. Replace them with commissioned photography whenever you can.

## Monetisation hooks already in the model

- `isSponsored` on restaurants and hotels: sponsored listings sort first and show a gold "Sponsored" badge (Featured Listings revenue).
- `bookingUrl` on hotels is the partner redirect for booking commissions.
- The Profile placeholder lists the Pro Pass scope (offline audio and maps, no ads).
