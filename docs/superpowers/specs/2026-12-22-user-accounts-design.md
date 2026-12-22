# TogoPulse user accounts: design

Status: for owner approval · 2026-12-22

## Intent

Every TogoPulse user has an account. The owner wants to know who uses the app,
keep each person's data (saved places, reviews, settings) across phones, and
prepare an admin dashboard (next project) that will list users, add and edit
content, and show statistics. Accounts come first; the dashboard reads the same
database later.

## Goals

- **Account required.** After the launch animation, a person without a session
  sees the welcome screen and cannot reach the rest of the app until signed in.
  (Owner's decision. Known risk: Apple guideline 5.1.1(v) can reject apps that
  force sign-up for content that doesn't need an account. If review rejects it,
  the fallback is a guest mode; not built now.)
- **Four ways in, no passwords anywhere:**
  1. **Google**: "Continue with Google".
  2. **Apple**: "Continue with Apple", on iPhone only (Apple guideline 4.8
     requires it once Google sign-in is offered on iOS).
  3. **Phone number + code**: the person types their number, picks **WhatsApp**
     or **SMS**, receives a 6-digit code and types it. Every phone sign-in uses
     a code (first time and later ones); sessions last long, so returning users
     rarely see it.
  4. **E-mail + code**: the person types their e-mail, receives a 6-digit
     confirmation code by e-mail and types it. Same rule: a code each sign-in.
- **First sign-in asks for a first name** (prefilled from Google/Apple when
  they give one). Nothing else is asked.
- **Existing on-device data moves into the account** at first sign-in: saved
  places, reviews, settings, profile name, member-since date. Nobody loses what
  they already saved.
- **Stays signed in** across launches, offline included, until sign-out.
- **Settings gains:** the signed-in method and identifier (e.g. "+228 90 …" or
  "ama@…"), **Sign out**, **Delete my account** (required by Apple and Google
  Play). Deleting removes the account and its server data, then returns to the
  welcome screen.
- **Ready for the dashboard:** every profile has a `role` (`user` or `admin`).
  Tables are shaped so an admin can list users and read counts later.
- EN and FR for every new string, same tone as the rest of the app.

## Non-goals (this project)

- The admin dashboard itself, analytics events, content editing.
- Linking several sign-in methods into one account (Google and phone used by
  the same person make two accounts for now).
- Requiring sign-in for the Afiwa backend (follow-up once accounts exist).
- Sharing reviews between users (reviews stay private to their author as
  today; a public review wall belongs with moderation in the dashboard).
- Passwords, magic links, social logins other than Google/Apple.

## Anti-goals

- A sign-in that can be bypassed by killing the app or going offline before
  the first sign-in.
- Losing a user's saved places or reviews during the move to the account.
- Shipping any secret in the app: only the Supabase URL and its public
  (anon/publishable) key go in the bundle; the service key never does.
- An SMS bill run up by bots (SMS pumping): see Constraints.
- A fake or test login reachable in a store build.

## Constraints

- Expo SDK 58, React Navigation 7, NativeWind, Reanimated: see AGENTS.md.
  Testing on phones is via EAS `preview` builds (Expo Go may not cover every
  native piece; see below).
- **Backend: Supabase** (owner's choice over Firebase and a custom server).
  `@supabase/supabase-js` 2.121 is confirmed to support:
  `signInWithOtp({ phone, options: { channel: 'whatsapp' | 'sms' } })`,
  `signInWithOtp({ email })`, `verifyOtp({ type: 'sms' | 'email' })`,
  `signInWithIdToken({ provider: 'google' | 'apple' })`.
- **Phone codes go through Twilio Verify**, configured as Supabase's phone
  provider. WhatsApp sending needs a Meta-approved WhatsApp sender (days of
  lead time, owner's action). Turn on Twilio's fraud protection and limit SMS
  to the countries expected (Togo and neighbours, plus where visitors come
  from: owner to confirm the list at setup).
- **E-mail codes:** Supabase's built-in mailer is rate-limited and for testing
  only. Production needs an SMTP provider set in Supabase (owner's account).
  The e-mail templates are changed to show the 6-digit code (`{{ .Token }}`)
  in EN and FR, with the TogoPulse look.
- **First sign-in needs internet.** Offline at first launch: the welcome
  screen says a connection is needed to create the account, with a retry.
- Owner accounts needed before real use: Supabase project, Twilio (+ WhatsApp
  sender), Google Cloud OAuth client IDs, Apple Developer (Sign in with Apple),
  SMTP provider. The README gets a step-by-step setup section.

## Approaches considered

1. **Supabase**: auth with all four methods (WhatsApp/SMS through Twilio
   Verify), Postgres for user data and the future dashboard, security of
   sessions and codes handled by the service. Free to start, then a monthly
   plan, plus Twilio per code. **Picked by the owner.**
2. **Firebase**: Google/Apple/SMS built in, but no WhatsApp and no e-mail
   code (link only), so those would be custom; its document database suits a
   stats dashboard less well.
3. **Own server** (extend the Afiwa server): full control, but all account
   security written and maintained by us; slowest and riskiest.

## How it's built (decided)

- **App flow:** `App` → launch intro → an `AuthProvider` (holds the Supabase
  session, persisted in AsyncStorage) decides between the **sign-in stack**
  and today's app, using React Navigation's conditional-screens pattern in
  `RootNavigator`. Sign-in screens: Welcome, Phone, Email, Code, Name.
- **Phone entry:** country code picker defaulting to Togo (+228), numbers
  normalised to E.164; the WhatsApp/SMS choice sits next to the "Send code"
  button. **Code screen:** 6 boxes with paste and SMS autofill, resend after a
  countdown, "change number/e-mail" link, clear errors (wrong code, expired,
  too many tries).
- **Google sign-in:** Supabase OAuth in the system browser
  (`signInWithOAuth` + `expo-web-browser` auth session, redirect
  `togopulse://auth/callback`). One code path for iOS, Android and web, no
  extra native module. **Apple:** native `expo-apple-authentication` on iOS
  → `signInWithIdToken({ provider: 'apple' })`.
- **Database** (SQL migrations in `supabase/migrations/`, row-level security on
  every table, each user reads and writes only their own rows; `admin` role
  reserved for the dashboard):
  - `profiles`: id (= auth user), display_name, role, lang, settings (jsonb),
    member_since, created_at, updated_at. Created by a trigger on sign-up.
  - `favorites`: user_id, entity_kind, entity_id, created_at.
  - `reviews`: user_id, target_type, target_id, rating, text, created_at.
- **Sync:** the app stays offline-first: AsyncStorage remains the local copy
  the screens read; the providers push changes to Supabase when online and pull
  on sign-in. First sign-in merges device data into the account (union of
  favorites, all reviews kept, server settings win only if the device has
  none).
- **Whose data is on the phone** *(builder's call)*: local data is tagged with
  the id of the account it belongs to. Data from before accounts existed has
  no owner; it is merged into the **first account that signs in on this
  phone**, then tagged with it. Data tagged with another account is never
  merged. **Sign-out** sends pending changes first; if offline with unsent
  changes, it warns ("N changes not saved yet") and lets the person cancel.
  It then wipes the account's data from the phone, so the next person starts
  clean.
- **Existing delete buttons in Settings** *(builder's call)*: "Clear saved
  places" and "Delete my reviews" now delete from the account too (deletions
  are recorded and sent like any change). "Erase all my data" is replaced by
  **Delete my account**. The privacy texts drop "TogoPulse has no account" and
  explain what is stored on the server.
- **Delete account:** a Supabase Edge Function (`supabase/functions/
  delete-account`) using the service key server-side; the app calls it with
  the user's session, then signs out and wipes local data.
- **Config:** `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY` (EAS
  environment variables / `.env.local`).
- **Testing on the phone (owner's decision):** the owner creates the Supabase
  project now. The first `preview` build uses the real project: **e-mail
  sign-in** works from day one through Supabase's built-in test mailer; Google,
  Apple, SMS and WhatsApp are switched on as the owner's Twilio, Google and
  Apple accounts come in. Until a method is configured, its button is hidden
  (driven by `EXPO_PUBLIC_AUTH_METHODS`, e.g. `email,google`), so testers never
  hit a dead button.
- **Database setup:** the SQL migrations live in the repo; the owner applies
  them from their computer (`npx supabase link` then `npx supabase db push`) or
  pastes them into the Supabase SQL editor. The README walks through it.
- **Development without a network:** a development-only fake backend (code
  `000000`) runs only when `__DEV__` is true and no Supabase URL is set, for
  local web checks; Jest tests use a fake Supabase client. Neither can run in
  an EAS build.

## Left to the builder

Screen layout and copy within the brand (Modern Afro-Chic, palette tokens),
the country list for the phone picker, how sync batches and retries, file
names, test breakdown.
