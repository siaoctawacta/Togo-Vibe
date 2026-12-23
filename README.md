# TogoPulse · Discover Togo

A tourism app for Togo built with React Native (Expo), NativeWind and Reanimated. It covers places to visit, restaurants, hotels and an AI local guide (Afiwa). Everyone [signs in](#sign-in) before using it. The visual direction is "Modern Afro-Chic": warm white space, the flag's forest green and gold, and a kente-inspired motif.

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
| ![Rest & Retreat with region chips and sections](docs/screenshots/hotels-top.png) | ![Stars, price per night, amenities, town](docs/screenshots/hotels-filters.png) | ![Dates, guests and estimated total](docs/screenshots/hotels-booking.png) | ![Hotel gallery and quick facts](docs/screenshots/hotel-detail.png) | ![Amenities grid and direct contact](docs/screenshots/hotel-amenities.png) |

| Hotels by region | Markets & Stores | A local market | Sport & Leisure |
| --- | --- | --- | --- |
| ![Kara region with curated and open-data hotels](docs/screenshots/hotels-region.png) | ![Local markets, malls, supermarkets and shops](docs/screenshots/markets-category.png) | ![Marché Hédzranawoé with its description](docs/screenshots/markets-detail.png) | ![Gaming rooms in Lomé](docs/screenshots/leisure-gaming.png) |

| Smart Map | In view | Zoomed in | Pin preview |
| --- | --- | --- | --- |
| ![All listings with layer chips and clusters](docs/screenshots/smartmap-overview.png) | ![List of what is in view](docs/screenshots/smartmap-list.png) | ![Restaurant preview with WhatsApp](docs/screenshots/smartmap-zoomed.png) | ![Hotel preview with booking](docs/screenshots/smartmap-preview.png) |

| Explore by vibe | Category | Event | Open-data spot | On the map |
| --- | --- | --- | --- | --- |
| ![Category tiles on Home](docs/screenshots/vibes-home.png) | ![Culture & Heritage with subcategory chips](docs/screenshots/vibes-category.png) | ![Evala, with its season](docs/screenshots/vibes-event.png) | ![A bakery from open data](docs/screenshots/vibes-spot.png) | ![Smart Map filtered to one category](docs/screenshots/vibes-map.png) |

| Profile | Saved places | Settings | About |
| --- | --- | --- | --- |
| ![Profile with stats and the Rate TogoPulse card](docs/screenshots/profile.png) | ![Saved places with kind filters](docs/screenshots/profile-saved.png) | ![Settings with the account group](docs/screenshots/settings-account.png) | ![About, counts and data sources](docs/screenshots/about.png) |

| Afiwa | Day-by-day plan | Cards and follow-ups | AI mode at work | Backend down |
| --- | --- | --- | --- | --- |
| ![Afiwa welcome with moods and starter questions](docs/screenshots/afiwa-welcome.png) | ![A 3-day Kpalimé plan](docs/screenshots/afiwa-plan.png) | ![Listing cards and suggestion chips](docs/screenshots/afiwa-cards.png) | ![Tool status while the AI searches](docs/screenshots/afiwa-tools.png) | ![Fallback to the offline guide](docs/screenshots/afiwa-fallback.png) |

> The Smart Map screenshots show the web build, which uses the offline vector map. Phones show Apple Maps (iOS) or Google Maps (Android) under the same pins and controls.

> Cards without a verified photo show the branded fallback artwork. See [Images](#images).
>
> The "AI mode at work" screenshot was taken against a scripted test backend, not the live model. See [Afiwa](#afiwa-ai-guide).

## Status

**Built so far: navigation structure, the Home screen, the Places (Explore) screen, Place Details, Restaurants, Hotels, the Smart Map, nine categories with 700 local spots, a directory of 218 hotels by region, Afiwa, the AI guide, Profile with full settings, and required user accounts with sync.**

| Area | State |
| --- | --- |
| Sign-in (required): Google, Apple (iOS), phone code by WhatsApp or SMS, e-mail code; sync with the account | Done in the app. Needs a Supabase project; phone, Google and Apple also need their providers set up. See [Sign-in](#sign-in) |
| Bottom tabs: Home · Explore · Afiwa (AI guide) · Profile | Done (custom floating tab bar) |
| Root stack: Detail · Restaurants · Hotels · Vibe (category) · Smart Map | Routes wired. Places, hotels and spots open full details screens; restaurants use a basic page with WhatsApp / call / directions |
| Home: hero slider, universal search, category chips, featured places, Afiwa CTA, trending in Lomé, Flavors of Togo, Rest & Retreat, hidden gems | Done |
| EN/FR switch (phone language, or English / French chosen in Settings) | Done for every screen |
| Favourites (heart on any card) | Saved on the phone and synced to the account; listed in Profile › Saved places |
| Places (Explore tab): search, filter drawer (sort, region, type), list/map toggle, distance badges | Done. See [Places screen](#places-screen) |
| Place Details: carousel + full-screen viewer, audio guide, hours, admission, tips, mini map + directions, reviews, save | Done. See [Place Details](#place-details) |
| Restaurants ("Flavors of Togo"): cuisine chips, $–$$$$ price selector, city filter, featured listings, WhatsApp / call / directions | Done. See [Restaurants](#restaurants) |
| Hotels ("Rest & Retreat"): every named hotel in Togo grouped by region, region and type chips, filter sheet (stars, price per night, amenities, town), swipeable galleries, partner booking redirect, call / directions, hotel details | Done. See [Hotels](#hotels) |
| Smart Map: native map, layer chips, custom pins, clusters, search, region shortcuts, locate me, in-view list, pin previews | Done. See [Smart Map](#smart-map) |
| Categories: 9 categories, 36 subcategories (now with markets, malls, supermarkets, shops, gyms, game rooms, cinemas and sports grounds), animated icons, category pages, spot details, 700 spots from open data and editorial entries | Done. See [Categories and local spots](#categories-and-local-spots) |
| Afiwa (AI tab): chat with Claude over the app's own listings, offline guide, listing cards, trip plans, read-aloud, stop, EN/FR | Done. AI mode needs the backend in `server/` deployed. See [Afiwa](#afiwa-ai-guide) |
| Profile: name, stats, saved places, my reviews, Rate TogoPulse (Play Store / App Store), share, list your business, settings, help, about, legal | Done. See [Profile & Settings](#profile--settings) |
| Restaurant details page (dish photos, menu, reviews), push notifications service, admin portal | Next phases |

## Run it

Requires Node 22.13 or later (Expo SDK 58 needs it).

```bash
npm install
```

```bash
npx expo start
```

Then press `i` (iOS simulator), `a` (Android emulator) or `w` (web), or scan the QR code with Expo Go.

The app opens on the sign-in screen. Without a Supabase project, development uses a fake sign-in: enter any e-mail or phone number, then the code `000000`. See [Sign-in](#sign-in).

Checks:

```bash
npx tsc --noEmit
```

```bash
npx expo lint
```

```bash
npm test
```

`npm install` also re-applies the patch in `patches/` (see [Phones and tablets](#phones-and-tablets)); keep the `postinstall` script.

`overrides` in `package.json` force patched versions of a few packages that Expo's build tools, Jest and `react-native-svg` pull in (`plist`, `parse5`, `css-what`, `glob`, `minimatch`, `test-exclude`, `domutils`). Never run `npm audit fix --force`: it "fixes" them by downgrading Expo to SDK 52. Once Expo, Jest and `react-native-svg` ship the fixed versions themselves, the overrides can go.

`domutils` (4 high findings: slow or crashing processing of deeply nested documents) is only used by `css-select`, which `react-native-svg` loads for its `react-native-svg/css` entry (`SvgCss`), not for the icons. The app never imports that entry, and `react-native-svg` passes `css-select` its own adapter instead of `domutils`, so the override to `domutils` 4.1.2 changes nothing the app runs. If you ever import `react-native-svg/css`, check that `SvgCss` still renders its styles. As of December 2026, `npm audit` reports 0 vulnerabilities here and in `server/`, which has its own.

The app uses `expo-location`, `expo-speech`, `expo-web-browser`, `expo-splash-screen` and `react-native-maps`, which Expo Go already includes, so Expo Go is enough for development. To try the real app, with its icon and splash screen, see [Install on a phone](#install-on-a-phone-eas-build).

Afiwa answers from the offline guide until you point the app at its backend. See [Afiwa](#afiwa-ai-guide) to switch on AI mode.

For Android builds (not Expo Go), the Smart Map needs a Google Maps SDK for Android key. Put it in `.env.local` or an EAS environment variable as `GOOGLE_MAPS_ANDROID_API_KEY`; `app.config.js` passes it to the `react-native-maps` config plugin. A build made without the key still works: the Smart Map falls back to the offline vector map instead of crashing. iOS uses Apple Maps and needs no key.

## Install on a phone (EAS Build)

`eas.json` has two build profiles:

| Profile | Gives you | For |
| --- | --- | --- |
| `preview` | Android `.apk` (iOS: ad hoc build) | installing straight on your own phone to test |
| `production` | Android `.aab`, iOS store build; build numbers go up by themselves | Google Play and the App Store |

A preview build is the real app: it has the TogoPulse icon and splash screen, and runs without your computer or Expo Go.

First time only (needs a free Expo account):

```bash
npx eas-cli@latest login
```

```bash
npx eas-cli@latest init
```

`init` links the project to your account and saves its project ID under `expo.extra.eas` in `app.json`. If it warns that it can't edit the dynamic config, add the ID it prints there yourself; `app.config.js` keeps `extra` as it is. Commit the change.

Build the Android test app (runs on Expo's servers, about 10 to 20 minutes):

```bash
npx eas-cli@latest build --platform android --profile preview
```

When it finishes, open the link or scan the QR code it prints with your Android phone, download the `.apk` and install it. Android will ask you to allow installs from your browser the first time.

**Settings for the build.** `.env.local` stays on your computer and is not sent to EAS. Give the build its values as EAS environment variables for the `preview` (and later `production`) environment, either on expo.dev (project → Environment variables) or from the command line:

```bash
npx eas-cli@latest env:create --environment preview --name GOOGLE_MAPS_ANDROID_API_KEY --value <your key> --visibility sensitive
```

The same goes for `EXPO_PUBLIC_AFIWA_URL`, `EXPO_PUBLIC_SUPPORT_EMAIL` and the other `EXPO_PUBLIC_…` settings below, which can be `plaintext`; they end up inside the app anyway. Sign-in is the exception: a build without `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY` cannot sign anyone in, so set those first (see [Sign-in](#test-sign-in-on-a-phone)). Without the others the app still runs: the map is the offline one, Afiwa uses its offline guide, and empty contact rows are hidden.

**iPhone.** Installing a build on an iPhone outside the App Store needs a paid Apple Developer account. Register the phone first with `npx eas-cli@latest device:create`, then run the same build command with `--platform ios`.

## Sign-in

Everyone signs in before using the app. There are no passwords.

| Welcome | Phone | Code | Account settings |
| --- | --- | --- | --- |
| ![Welcome screen with the sign-in buttons](docs/screenshots/signin-welcome.png) | ![Phone number with WhatsApp or SMS choice](docs/screenshots/signin-phone.png) | ![Six-box code entry](docs/screenshots/signin-code.png) | ![Settings with sign out and delete account](docs/screenshots/settings-account.png) |

> Taken on the web build with the development fake sign-in and all methods listed. The Apple button only appears on iPhone and iPad.

What the person sees:

1. **Welcome:** one button per sign-in method, with links to the terms and the privacy policy. When the phone reports no connection it says so, with **Try again** and **Try anyway** (a code that cannot go out then says there is no connection).
2. **Phone** (Togo, +228, by default), with the choice of WhatsApp or SMS when both are turned on, or **e-mail**. A 6-digit code is sent. Google and Apple skip these two steps.
3. **Code:** it is checked as soon as the sixth digit is in, and can be sent again after 30 seconds.
4. **First name**, if the account has none yet. Then the app opens.

Saved places, reviews, settings, language, profile and app rating are kept on the phone, so the app works offline after sign-in, and synced to the account when there is a connection. What was on the phone before the first sign-in, first name included, moves into that account. Profile says how many changes are still waiting to sync. The Afiwa conversation is not synced, and it ends when the person signs out. **Settings → Account** shows who is signed in, with **Sign out** (erases the data from the phone, and warns first if some changes were not sent) and **Delete my account**. A session that ends another way (expired, or revoked on the server) erases the phone's copy too, and a sign-out cut short by the app closing is finished at the next launch.

### Which buttons show

`EXPO_PUBLIC_AUTH_METHODS` is a comma-separated list of `google`, `apple`, `sms`, `whatsapp`, `phone` and `email` (any letter case). `sms` and `whatsapp` each turn on the phone button with that one channel; `phone` means both, and then the phone screen offers WhatsApp first. The default is `email`, and `apple` only shows on iOS. Each method must be configured in Supabase first: see [Accounts (Supabase)](#accounts-supabase).

### Fake sign-in for development

In development (`__DEV__`) with no `EXPO_PUBLIC_SUPABASE_URL` set, a fake backend stands in: nothing is sent, the code is always `000000`, the Google and Apple buttons sign in a test person at once, and nothing is synced. Release builds never use it. To see every button:

```bash
EXPO_PUBLIC_AUTH_METHODS=google,apple,phone,email npx expo start
```

### Test sign-in on a phone

1. [Set up the Supabase project](#set-up-the-project).
2. Give EAS the three settings. For the `preview` environment:

   ```bash
   npx eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL --value https://<ref>.supabase.co --visibility plaintext
   npx eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_SUPABASE_KEY --value <publishable key> --visibility plaintext
   npx eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_AUTH_METHODS --value email --visibility plaintext
   ```

   Do the same with `--environment production` before a store build.
3. Build and install the app (see [Install on a phone](#install-on-a-phone-eas-build)):

   ```bash
   npx eas-cli@latest build --platform android --profile preview
   ```

The settings are built into the app, so make a new build after changing one.

## Accounts (Supabase)

User accounts, saved places, reviews and settings live in [Supabase](https://supabase.com). The server side is in `supabase/`:

- `migrations/`: the `profiles`, `favorites` and `reviews` tables. Row-level security lets each person read and write only their own rows, and nobody can change their own `role`.
- `functions/delete-account/`: deletes the signed-in account and its data.
- `templates/otp-email.html`: the e-mail with the 6-digit code, in French and English.

`npm run check:db` applies the migrations to an in-memory Postgres and checks those rules, with no Supabase project needed. It also runs, as a signed-in person, the statements the app's sync sends (the upserts of saved places and reviews, the profile update and the deletes) and checks that they work on that person's rows and reach nobody else's.

> **Not tested for real yet.** Everything above is checked with fakes and the in-memory database only. Nothing has been tried against a real Supabase project, Twilio, Google or Apple, or on a phone. Before letting testers in, try these yourself:
>
> 1. E-mail sign-in on a phone (preview build).
> 2. Delete the account in the app, then check in the Supabase dashboard that its rows are gone from `profiles`, `favorites` and `reviews`.
> 3. Sign out, then have a second person sign in on the same phone: they must see none of the first person's data.
> 4. Launch the app offline while signed in: it opens with your data, and syncs once back online.

### Set up the project

1. Create a project on supabase.com in an EU region.
2. Copy its URL and **publishable** key into `.env.local`:

   ```
   EXPO_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
   EXPO_PUBLIC_SUPABASE_KEY=<publishable key>
   ```

   Add the same two as EAS environment variables for `preview` and `production` (see [Install on a phone](#install-on-a-phone-eas-build)). Never put the secret or `service_role` key in the app or in EAS: everything named `EXPO_PUBLIC_…` can be read from the app.
3. Under Authentication → URL Configuration, add the redirect URL `togopulse://auth/callback`. For development in Expo Go, also add the `exp://…/--/auth/callback` address that matches the one Expo Go prints. If Google sign-in is used on the web build, add the site's origin too (for example `https://togopulse.example`, or `http://localhost:8081` for development): on the web, Google sends the person back there.
4. Under Authentication → Providers → Email, set the code (OTP) length to 6.
5. Create the tables and deploy the function:

   ```bash
   npx supabase login
   npx supabase link --project-ref <ref>
   npx supabase db push
   npx supabase functions deploy delete-account
   ```

   This keeps the gateway's JWT check on. Try one account deletion on the real project: if it fails because the project uses the new JWT signing keys and the gateway rejects the token, redeploy with `npx supabase functions deploy delete-account --no-verify-jwt`. The function checks the token itself (`auth.getUser`), so it stays closed to anyone not signed in.

6. Under Authentication → Email Templates, paste `supabase/templates/otp-email.html` into both **Magic link** and **Confirm signup**.

E-mail sign-in now works with Supabase's test mailer, which only allows a few messages an hour and may only deliver to your own team's addresses.

### Turn on the other sign-in methods

`EXPO_PUBLIC_AUTH_METHODS` is a comma-separated list of the buttons to show: `google`, `apple`, `sms`, `whatsapp`, `phone` (both phone channels), `email`. It defaults to `email`, and `apple` only shows on iOS. Add a method only once it is configured, for example `google,apple,sms,email`:

- **Phone (WhatsApp/SMS):** set Twilio Verify as the phone provider. Turn on Fraud Guard and limit SMS geo-permissions to the countries you expect, and set a low SMS limit under Authentication → Rate Limits (SMS sent per hour), so bots can't run up the bill. List `sms` first; add `whatsapp` (or use `phone` for both) only once Meta has approved your WhatsApp sender and the channel is on in Twilio, so testers never get a button that cannot send.
- **Google:** create a web OAuth client in Google Cloud with the redirect URI `https://<ref>.supabase.co/auth/v1/callback`, then give its client ID and secret to the Google provider. On iOS, turn on Apple as well whenever Google is on (App Store guideline 4.8).
- **Apple:** enable the Apple provider with the iOS bundle id `com.togopulse.app`.
- **E-mail for real users:** set up your own SMTP provider under Authentication → SMTP.

Before submitting to the stores (not done yet):

- Apple: when an account that signed in with Apple is deleted, its Apple tokens must be revoked too.
- Google Play: publish a web page where people can ask for their account to be deleted, and give its address in the Play Console.

## Stack

- **Expo SDK 58** · React Native 0.88 · React 19 · TypeScript
- **React Navigation 7**: native stack + bottom tabs with a custom tab bar
- **NativeWind 4** (Tailwind 3.4) for styling, with brand tokens in `src/theme/palette.js`
- **Reanimated 4** for UI-thread animation: hero parallax, pagination, staggered section entrances, springy presses, the tab capsule and the Afiwa pulse ring
- **lucide-react-native** icons (the React Native build of Lucide; `lucide-react` only targets the web DOM)
- **react-native-svg** for the offline map of Togo and its pins
- **expo-location** (when-in-use only) for "distance from you"
- **expo-speech** for the offline audio guide and Afiwa's read-aloud (the device's own text-to-speech voice)
- **Claude API** (`@anthropic-ai/sdk`) behind a small Node relay in `server/`, for Afiwa's AI mode
- **expo-image** for disk-cached photos, which the offline mode will build on
- **Supabase** for accounts and sync (auth, Postgres with row-level security, one Edge Function)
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
    smartMap.ts              map items from all listings, layers, category filter, search, clustering, region views
    categories.ts            the 9 categories and 36 subcategories (EN/FR), and where curated listings belong
    spots.json               700 local spots (generated by scripts/spots/, do not edit by hand)
    hotelsDirectory.json     210 open-data hotels (generated by scripts/spots/build_hotels.py, do not edit by hand)
    spots.ts                 spot selectors: listings per category, search, nearby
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
    CategoryScreen.tsx       one category: subcategory chips, search, listings
    SpotDetailScreen.tsx     details for a local spot
    AfiwaScreen.tsx          Afiwa chat (AI tab)
    auth/                    sign-in screens: Welcome, Phone, Email, Code, Name
    ProfileScreen.tsx        Profile tab: name, stats, Rate TogoPulse, menus
    SavedScreen.tsx          saved places and my reviews
    SettingsScreen.tsx       account, language, currency, voice, notifications, location, data, privacy, reset
    HelpScreen.tsx           FAQ, contact, report a problem
    AboutScreen.tsx          version, counts, data sources
    LegalScreen.tsx          privacy summary, terms summary, licences and photo credits
  components/
    home/                    HeroSlider, HomeHeader, UniversalSearch, CategoryChips, FeedCards, AfiwaCta
    explore/                 PlaceListCard, FilterSheet, ViewToggle, TogoMap
    place/                   PhotoCarousel, PhotoViewer, AudioGuide, HoursCard, LocationCard, ReviewsSection, ReviewComposer
    restaurants/             RestaurantCard, FeaturedRestaurantCard, PriceSelector, ContactActions
    hotels/                  HotelCard, HotelGallery, HotelFilterSheet, BookingSheet, amenity icons
    map/                     MapCanvas (native) + MapCanvas.web (offline SVG), MapPin, MapSheet, MapPreviewCard
    afiwa/                   MessageBubble, ListingCards, Markdown, Welcome
    profile/                 RateCard, AccountGroup, SettingsUI (page shell, groups, rows, toggles, segmented choices)
    auth/                    sign-in page shell, buttons, fields, code boxes
    vibes/                   category icons and colours, VibeBadge (animated icon), VibeGrid, VibeStrip, VibeRow, SpotThumb
    BottomSheet.tsx          animated slide-up sheet
    SmartImage.tsx           cached photo with branded gradient fallback
    AfroPattern.tsx          kente-inspired SVG motif
    PressableScale.tsx       springy press feedback
    BrandMark.tsx            the TogoPulse logo (same shape as the app icon)
    ui.tsx                   Rating, SaveButton, SectionHeader, PriceTier, FlagStripe
  auth/                      sign-in state and backends (Supabase, development fake), phone numbers
  sync/                      keeps the data on the phone and in the account in step
  afiwa/                     Afiwa's brain: tool specs + system prompt, catalogue tools, offline guide, backend client, provider
  i18n/                      EN/FR strings + provider (ready for Éwé / Kabiyè)
  state/                     Favorites, Reviews, Settings and Location providers, storage, rating, contact links
  config/app.ts              app version and the support / privacy settings read from env
  theme/                     palette, brand mark geometry, shadows, NativeWind interop for Reanimated
server/                      Afiwa's backend: holds the API key and relays chat turns to Claude
scripts/brand/               render the app icons from src/theme/brandMark.js
scripts/spots/               fetch Togo's places from Overture Maps and build spots.json and hotelsDirectory.json
scripts/supabase/            check the database migration (npm run check:db)
supabase/                    accounts backend: database schema, delete-account function, e-mail template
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

- **Every named hotel, region by region:** 218 stays, the 8 curated ones plus 210 from open data, listed under sticky region headers (Maritime 161, Plateaux 30, Centrale 7, Kara 17, Savanes 3). Region chips with counts narrow the list to one region.
- **Type chips:** Hotels, Luxury, Boutique, Eco-lodges, Guesthouses and Residences (furnished apartments).
- **Search** matches names and towns, plus type and amenity words in English and French ("pool", "piscine", "auberge", "airport").
- **Filter sheet:** sort (Top picks, Lowest price, Best rated, Nearest), minimum stars, price per night (under 30 000 F, 30 000–80 000 F, 80 000 F and up), amenities (Wi-Fi, pool, air conditioning, parking, airport shuttle, breakfast, beach) and town. The button shows the live result count; applied filters show as removable pills, and the filter button shows how many are on.
- **Cards** have a swipeable gallery, the type, stars, rating, top amenities, nightly price and distance, then **Check availability**, **Call** and **Directions**.
- **Check availability** opens a sheet with check-in dates (next 60 days), nights, adults and rooms, and an estimated total in FCFA and euros. **Continue** opens the partner's booking page in the in-app browser (`expo-web-browser`) with the dates and guests filled in.
- **Hotel details:** gallery, quick facts (stars, price with ≈ €, distance), description, amenities grid, contact with Call, offline mini map with Google Maps and Waze, reviews (with "Write a review"), and a pinned **Check availability** bar.

**Booking and commission:** the app never takes payment. If a hotel has a `bookingUrl` (its partner or affiliate link), Continue opens it with `checkin`, `checkout`, `adults` and `rooms` added. Otherwise it opens a Booking.com search for the hotel. To earn commission on those links, set your Booking.com affiliate id in `.env` as `EXPO_PUBLIC_BOOKING_AID`. Every booking screen tells users the app may earn a commission.

**Photos:** none of the hotels has a photo yet, so each gallery shows artwork slides for what the hotel offers (building, room, pool, beach, dining), labelled as artwork on the details page. Put photo references (`"local:<name>"` or `https://` URLs) in a hotel's `images` and the galleries use them.

**Phone numbers:** all hotel numbers are placeholders, including those of the two real hotels. Call asks for confirmation until `contactVerified` is `true`. The details page also says the number is unconfirmed.

**Curated hotels:** 8. Radisson Blu Hotel 2 Février and Hôtel Sarakawa are real Lomé hotels; their prices are placeholders. The other six are samples (`"sample": true`), including a furnished residence in Lomé, a guesthouse in Atakpamé and a lodge near Fazao-Malfakassa park. They come first in each region and keep the full cards.

**Open-data hotels:** 210 more come from Overture Maps (the same source as the local spots). `scripts/spots/build_hotels.py` keeps named lodging with enough confidence, drops closed places, businesses that aren't hotels and duplicates of the curated ones, works out the town and region from the coordinates, and guesses the type from the name (auberge, résidence, lodge…). Nothing is invented: price, stars, rating, amenities and photos are unknown, so these hotels show **Price on request**, **Not rated** and an **Open data** badge on a compact card. They keep everything the source has: 186 phone numbers (confirmed before calling), 97 websites and the social page. Booking still works through the Booking.com search; the estimate in the sheet is replaced by "price on request". 25 hotels have only an approximate position and say so.

```bash
python3 scripts/spots/build_hotels.py /tmp/overture-tg.pkl 2026-12-16.0
```

Run it from the repository root after `fetch_overture.py` (see [Categories and local spots](#categories-and-local-spots)).

## Smart Map

The map button on Home (top right), "Smart Map" on the Explore map, and the mini map on Place and Hotel details all open it. From a details page, that listing is already selected.

- **One map for everything:** 14 places, 12 restaurants, 218 stays and 700 local spots, with the spec's pin colours: emerald places, amber food, blue stays. Spots take their category's colour. Each pin carries its icon (the place's category, cutlery or a bed); sponsored listings get a gold dot.
- **Layer chips** (All, Places, Food, Stays, Local spots) with counts, a category filter when opened from a category page, and **search** across names, towns, dishes, place types and amenities.
- **Clusters:** pins that would overlap merge into a numbered bubble, with coloured dots for the layers inside. Tapping a bubble zooms in until its pins separate.
- **Pin preview:** tapping a pin turns it gold and shows a card with the photo, rating, distance and the key facts (open now and admission for places, price tier for restaurants, stars and nightly price for stays). The buttons are Directions, then WhatsApp for restaurants or Book for stays (the same booking sheet as the Hotels screen), then Details.
- **Bottom sheet:** lists what is currently in view, closest to the centre of the map first, or all search results. Drag it or tap its header to expand it. "Jump to" chips fly to all of Togo or one of the five regions.
- **Controls:** locate me (asks for location the first time), show all of Togo, zoom in and out.

**Platforms:** on phones the base map is native: Apple Maps on iOS, Google Maps on Android, with a quiet custom style so the pins stand out (see the Android key note under [Run it](#run-it)). `react-native-maps` has no web version, so the web build (and an Android build made without a Maps key) uses the offline vector map instead (drag to move, scroll or the buttons to zoom), with the same pins, clusters, sheet and previews. Only the web version has been tested so far; the native map has been compiled but not yet run on a device.

## Categories and local spots

Nine categories, each with four subcategories:

| Category | Subcategories |
| --- | --- |
| Food & Drink | Street Food & Maquis · Cafés & Bakeries · Bars & Lounges · Local Tastings |
| Nature & Outdoors | Beaches · Waterfalls & Hikes · Lakes & Eco-Tours · Parks & Viewpoints |
| Culture & Heritage | Markets & Craft Hubs · Sacred & Historic Sites · Galleries & Museums · Traditional Ceremonies |
| Experiences | Art & Craft Workshops · Guided Walks & Tours · Cooking Classes · Boat & Canoe Trips |
| Events & Nightlife | Live Music & Concerts · Weekend Markets & Pop-Ups · Festivals · Open-Air & Club Nights |
| Shopping & Crafts | Textiles & Wax Print · Local Fashion & Tailors · Wood & Pottery · Natural Cosmetics & Spices |
| Markets & Stores | Local Markets · Malls & Shopping Centres · Supermarkets & Groceries · Shops & Boutiques |
| Sport & Leisure | Gyms & Fitness · Gaming & Arcades · Cinemas & Fun · Pools & Sports Grounds |
| Chill & Wellness | Work-Friendly Cafés · Spas & Massage · Yoga & Retreats · Quiet Reading Spots |

Hotels have their own screen (Rest & Retreat). Bars and lounges are under Food & Drink, and night clubs under Events & Nightlife.

Each category has a colour (`palette.vibe`) and an icon, and each subcategory has its own Lucide icon (`src/components/vibes/icons.ts`).

**Where they show up**

- **Home:** "Explore by vibe", a grid of the nine categories plus "All on the map". The tiles slide in one after another; each icon pops in with a spring and a small wiggle, then drifts gently.
- **Explore:** a "Browse by vibe" strip above the places list.
- **Category page:** a coloured header with the category's icon (it floats and pulses a halo), chips for the four subcategories (the chosen chip's icon pops again), a search box, and the listings. "Show on map" opens the Smart Map filtered to that category or subcategory.
- **Spot details:** the subcategory icon in the header (spots have no photos), the season for events, an "About" text, Directions, Call, Website and the social page when known, the mini map, and more of the same kind nearby.
- **Search:** the Home search and the Smart Map search also find spots, by name, town or subcategory ("festival", "pagne", "bakery"…).
- **Smart Map:** a "Local spots" layer.

All motion respects the system's reduce-motion setting.

**Where the 700 spots come from**

Google Maps and TripAdvisor don't allow scraping, so the data comes from open sources instead:

- **680 from Overture Maps** (places theme, release 2026-12-16, licence CDLA-Permissive-2.0). Overture merges place data from Meta and Microsoft. `scripts/spots/fetch_overture.py` downloads only the parts of the dataset that cover Togo. `scripts/spots/build_spots.py` then sorts each place into a subcategory, drops low-confidence and closed places and anything miscategorised (a manual review of every subcategory: travel-ticket agencies filed as tours, cosmetics shops filed as spas…), and merges duplicates. Phone numbers, websites and social pages are kept when Overture has them.
- **15 editorial entries** for things that aren't businesses: Evala, Epe Ekpe, Dzawuwu-Za, Ayiza, Agbogbo-Za, Gadao-Adossa, the Festival des Divinités Noires, the Vogan Friday market, the Foire Internationale de Lomé, the pirogue crossing to Togoville, the Maison des Esclaves in Agbodrafo, and the town markets of Kara, Atakpamé, Aného and Tsévié. Each has a short text in English and French, and events have their usual season. Communities set the exact dates each year, and the app says so.
- **Market descriptions:** the main markets from the open data (Hédzranawoé, Bè, Agoè-Assiyéyé, the fishing port, the Gbossimé livestock market, the central markets of Kpalimé, Sokodé and Dapaong…) also get a short description in English and French. The texts stick to what each market sells; market days are only given where they are well known (Vogan, Fridays). The town-market pins mark the town centre and say "Approx. location".
- **5 samples** (`"sample": true`, badged "Sample") where open data has nothing: cooking classes, yoga and retreats, and a pottery workshop. They show partners what a listing looks like.
- The app's own places, restaurants and hotels are also filed under subcategories (`CURATED` in `categories.ts`) and are listed first, as "TogoPulse picks".

**Limits to know**

- About 89% of the open-data spots are in Lomé, because that is where Meta and Microsoft have data. Kara, Sokodé, Kpalimé and the north need local research.
- 161 open-data spots have only a neighbourhood-level position (several businesses share one point in the source). They are marked "Approx. location", and their pins are fanned out slightly so each can be tapped.
- Nobody has visited or called these businesses. Phone numbers ask for confirmation before calling, the source is shown on every spot page, and details may be out of date. Verify the listings you feature before launch.
- **Attribution:** keep "© Overture Maps Foundation" (shown in the category footer and on each spot page).

To refresh the data:

```bash
pip install pyarrow requests
```

```bash
python3 scripts/spots/fetch_overture.py 2026-12-16.0 /tmp/overture-tg.pkl
```

```bash
python3 scripts/spots/build_spots.py /tmp/overture-tg.pkl 2026-12-16.0
```

Use the latest release name from `https://overturemaps-us-west-2.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/`, then review the new names (the exclusion lists in `build_spots.py` were written for this release).

## Afiwa (AI guide)

Afiwa is the AI tab. Travellers can ask anything about Togo in English or French: where to go, eat or stay, what's on, what's open now or nearby. She can also plan a trip day by day. Answers come with tappable listing cards (each opens its full page and can be saved) and follow-up suggestions, and can be read aloud. Home's "What's your vibe?" chips open Afiwa with that mood already asked.

### Two engines

- **AI mode** (when `EXPO_PUBLIC_AFIWA_URL` is set): Claude answers, using five tools that run **on the phone** over the app's own catalogue (places, restaurants, 218 hotels and the 700 spots). Because the tools run locally, Afiwa knows the traveller's location (when they allow it), the local time in Togo and which places are open, and she can only recommend listings that exist in the app. Afiwa is told never to invent places, prices, hours, phone numbers or booking links, and to say when a listing is a sample, approximate or from open data.
- **Offline guide** (no backend configured, no network, or the backend fails): a rule-based guide answers from the same catalogue. It understands moods, trip plans ("3 days in Kpalimé", "beach weekend"), food, stays, events, shopping, everyday needs ("supermarché à Lomé", "gym near me", "video game rooms", "cinéma"), "near me", "open now", price limits, amenities, cuisines, regions, towns and named places, plus short answers on money, language, seasons, transport, safety and time. If the AI can't be reached, the answer says so and comes from this guide, so the traveller always gets an answer.

| Tool | What it does |
| --- | --- |
| `search_listings` | Search by words, kind, category, subcategory, town, region, mood, max price, open now; sort by best or nearest |
| `get_listing` | Full details of one listing (hours, prices, amenities, description) |
| `nearby` | What's around a listing or the traveller, within a radius |
| `route_estimate` | Rough road distance and drive time between two points |
| `show_listings` | The cards to show under the answer (1–8) |

### How it fits together

```
App (AfiwaProvider)                         server/ (Node relay)            Claude API
  holds the conversation  ── POST /chat ──▶   checks it, adds the key,  ──▶  claude-opus-5-5
  runs the tools locally  ◀── NDJSON ─────    model, prompt, tools       ◀── streaming
  loops up to 6 steps per question            streams text back line by line
```

The key never ships in the app. The relay fixes the model, system prompt, tools and limits, so a modified app can't turn it into a general-purpose proxy. It also rate-limits per IP and can require an app key. Each question carries a short context block (language, Togo time, the traveller's location or Lomé). Adaptive thinking is on with effort `low` for quick chat answers (`AFIWA_EFFORT` changes it). Prompt caching and server-side fallbacks for declined requests are on.

The chat lives in memory: it survives tab switches and opening listings, but not an app restart. **New chat** clears it. Stop keeps what has arrived and Afiwa remembers it for the next question.

### Switch on AI mode

1. Deploy `server/` (see [server/README.md](server/README.md)) with your `ANTHROPIC_API_KEY`.
2. Point the app at it in `.env.local` (or an EAS environment variable):

   ```bash
   EXPO_PUBLIC_AFIWA_URL=https://your-afiwa-backend.example.com
   ```

3. Optional: set the same random string as `AFIWA_APP_KEY` on the server and `EXPO_PUBLIC_AFIWA_KEY` in the app. It filters casual abuse but is **not a secret** (it ships in the app); the rate limit is the real guard.

Restart `npx expo start` after changing `.env.local`. The header shows "AI guide · online" in AI mode and "Offline guide" otherwise.

**Tested:** the relay has tests against a fake Claude API (`cd server && npm test`). The full app-to-relay loop (tool calls, cards, Stop, refusal, fallback when the backend is down) was checked on web against a scripted fake API. It has not yet run against the live model.

## Profile & Settings

The Profile tab shows the signed-in person's data: the first name, saved places, the reviews written, settings and the language. It is kept on the phone with AsyncStorage and synced to their account (see [Sign-in](#sign-in)).

- **Header:** editable first name, "exploring since" date, and counts of saved items, reviews and regions covered.
- **Rate TogoPulse:** five animated stars. The rating is saved with the account. Every rating, low or high, gets the same "Rate us on Google Play / App Store" button. A rating of 3 or less also offers "Tell us what to improve" (email to support, or Help when no email is set).
- **Saved places:** everything saved, newest first, with kind filters, remove, clear all and a "My reviews" tab.
- **Share TogoPulse** (system share sheet, with the store link once it exists) and **List your business** (email to partners).
- **Settings:** the account (sign out, delete my account), language (phone / English / Français), the second currency shown next to FCFA (euro, dollar or none; applied to admission fees, hotel prices and booking totals), Afiwa's voice speed with a test button, auto-read of Afiwa's answers, notifications with topics, location, offline data, clear image cache, clear the Afiwa chat, clear saved places or reviews, privacy and reset settings.
- **Help & support:** FAQ, Ask Afiwa, email, WhatsApp, report a problem (pre-filled with the app version and platform), suggest a place.
- **About / Legal:** version, counts, data sources, privacy and terms summaries, open-source licences and the photo credits that CC BY / CC BY-SA require.

### Store reviews

`src/state/rating.ts` uses `expo-store-review`:

- The **Rate** button opens the store page. Add the link to `app.json` once the app is published (the package name is already `com.togopulse.app`):

  ```json
  "android": { "playStoreUrl": "https://play.google.com/store/apps/details?id=com.togopulse.app" },
  "ios": { "appStoreUrl": "https://apps.apple.com/app/id<your-app-id>" }
  ```

  Until then, the button says the app is not on the store yet.
- The **in-app review sheet** (Google Play / Apple) appears on its own after the 5th and the 15th saved item, at most once every 120 days. Google and Apple decide whether it actually shows.
- No review gating: the app never sends only happy users to the store. Google Play and the App Store forbid that, so every rating gets the same store button.

### Contact settings

Support details are not hard-coded. Set them in `.env.local` or as EAS environment variables:

```bash
EXPO_PUBLIC_SUPPORT_EMAIL=support@your-domain
EXPO_PUBLIC_SUPPORT_WHATSAPP=228XXXXXXXX
EXPO_PUBLIC_PARTNERS_EMAIL=partners@your-domain
EXPO_PUBLIC_PRIVACY_URL=https://your-domain/privacy
```

Rows whose setting is empty are hidden. Help then points to Afiwa. Without `EXPO_PUBLIC_PRIVACY_URL`, the in-app privacy summary opens.

### Before launch

- The privacy and terms texts are plain-language summaries of what the app does. Have them reviewed, and publish a full privacy policy at a public URL (Google Play requires one).
- Notifications: the app asks for permission and stores the chosen topics. Sending alerts needs a push service (for example Expo push notifications with EAS), which is not built yet.

## App icon

![TogoPulse icon: iOS, Android adaptive, Android themed](docs/screenshots/app-icon.png)

A gold map pin standing on a pulse line, with the white star on red from the Togolese flag, on the forest green and faint kente motif of the app. The shape lives in `src/theme/brandMark.js`. `scripts/brand/build-icons.js` renders every icon from it, and `BrandMark` draws the same shape inside the app (About page).

| File | Use |
| --- | --- |
| `assets/icon.png` | iOS and store icon, 1024 px (prebuild removes the transparency iOS refuses) |
| `assets/android-icon-background.png` / `-foreground.png` | Android adaptive icon; the pin and pulse stay inside the 66/108 safe zone |
| `assets/android-icon-monochrome.png` | Android 13+ themed icon |
| `assets/favicon.png` | web, 48 px, without the pulse line |
| `assets/brand/play-store-icon-512.png` | Google Play listing icon, 512 px |
| `assets/brand/togopulse-icon.svg` | vector version for the store listing and print |

To change the icon, edit `brandMark.js` (or the colours in `palette.js`) and run `node scripts/brand/build-icons.js` (needs Playwright with Chromium).

## Launch screen

![Launch intro: splash frame, pin lands on the pulse, name rises, Home](docs/screenshots/launch-intro.png)

Two parts that hand over without a seam:

1. **Native splash** (`expo-splash-screen` in `app.json`): the mark on forest green (`palette.forest[900]`), 200 pt wide. `assets/splash-icon.png` comes from `scripts/brand/build-icons.js`; the mark is drawn at 78 % of the image so Android 12+'s round splash mask never clips it.
2. **`LaunchIntro`** (`src/components/LaunchIntro.tsx`): draws that same frame, hides the native splash under it, then animates. The pin hops onto the line, a heartbeat runs along the pulse with two ripples, and "TogoPulse" rises in. The app mounts underneath while it plays. The intro fades out once fonts are loaded and about 2.3 s have passed. With the system's reduce-motion setting on, it shows a still logo for 0.7 s.

The native splash only appears in a development or store build (`eas build`). Expo Go shows its own loading screen first, then the animated intro.

## Phones and tablets

![iPad: Explore, Profile and a place page](docs/screenshots/tablet.png)

- **Layouts on phones.** NativeWind 0.2.7 (react-native-css-interop) merged an element's classes into the same object as a Reanimated animated style. Reanimated 4 then threw that whole object away, along with the classes. Every pressable card, the hero, the bottom sheets and the Afiwa composer lost their layout on phones, while web looked fine. `patches/react-native-css-interop+0.2.7.patch` keeps animated styles separate. `src/__tests__/nativeClassName.test.tsx` renders through NativeWind's native runtime and fails without the patch. When upgrading NativeWind, run `npm test`; drop the patch once the upstream fix ships.
- **Tablets.** Lists, Profile, Settings, Afiwa and the place, hotel and spot pages keep a readable column (`readable` and `gutterFor` in `src/theme/layout.ts`, 720 pt max). Bottom sheets stop at 640 pt. Photos and the Home hero stay full width.
- **Small phones.** Checked down to 320 × 568 (iPhone SE 1st gen).

## Brand palette

From the spec, section 5.1:

| Token | Hex | Use |
| --- | --- | --- |
| `forest` | `#006A4E` | Primary actions, active icons, place pins |
| `gold` | `#FFCE00` | Stars, featured badges, accents |
| `scarlet` | `#D21034` | Favourites, alerts |
| `ink` | `#121212` / `#1F2937` | Text, dark mode background |
| `amber` / `lagoon` | `#F59E0B` / `#2563EB` | Food and hotel map pins |
| `vibe.*` | one per category | Category icons, tints and spot pins (e.g. `vibe.food` `#E8590C`, `vibe.nature` `#2B8A3E`) |

## Mock data

`src/data/togo.json` holds real Togolese sites (Koutammakou, Womé Falls, Mount Agou, Lake Togo & Togoville, Akodésséwa, Palais de Lomé, Fazao-Malfakassa, Nok Caves…) and the restaurants listed in the spec. Coordinates are approximate. Prices, hours, phone numbers and ratings are placeholders. Entries marked `"sample": true` are invented businesses, and **all reviews are invented samples**, so remove or replace them before launch. Each place also has a longer history text, visit tips and structured opening hours, in English and French. Check these locally before launch, along with the prices and hours.

To move to a real API, replace `src/data/index.ts` with calls to the spec's endpoints (`GET /api/v1/places`, `/restaurants`, `/hotels`, `/search`). Screens only use its selectors.

## Images

13 openly licensed photos from Wikimedia Commons are bundled in `assets/photos/` (resized to 1080 px, 1.8 MB in total), so they also work offline. The dataset refers to them as `"local:<name>"`, and `src/data/localImages.ts` maps each name to its file. Any `https://` URL works as well.

Places with no verified photo (Womé Falls, Aného Beach, Mount Agou, Grand Marché, Château Viale, Nok Caves), most restaurants and all hotels keep an empty `images` array. `SmartImage` then draws a gradient in the category's colour with the kente motif. Hotels get several artwork slides instead of one.

**Licences:** the photos are CC BY, CC BY-SA or CC0. `assets/photos/CREDITS.md` lists each author and licence, and Profile › About › Open-source licences shows them in the app. CC BY-SA images must stay under that licence if edited. Replace them with commissioned photography whenever you can.

## Monetisation hooks already in the model

- `isSponsored` on restaurants and hotels: sponsored listings sort first and show a gold "Sponsored" badge (Featured Listings revenue).
- `bookingUrl` on hotels is the partner redirect for booking commissions. Without one, the app sends users to Booking.com, with your affiliate id from `EXPO_PUBLIC_BOOKING_AID` when set.
- Profile shows a "Pro Pass, coming soon" card (offline audio and maps, no ads, early access) and a "List your business" row that emails partners.
