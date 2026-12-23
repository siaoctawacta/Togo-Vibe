# TogoPulse User Accounts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every TogoPulse user signs in (Google, Apple on iOS, phone + WhatsApp/SMS code, e-mail + code) before using the app, and their saved places, reviews, settings and profile live in their Supabase account.

**Architecture:** An `AuthProvider` wraps a small `AuthBackend` interface (Supabase in builds, a dev-only fake locally, a fake in Jest). `RootNavigator` shows the sign-in stack or the app depending on auth state. Data stays offline-first in AsyncStorage; a `SyncProvider` tags local data with its owner, merges unowned data into the first account, and pushes dirty sections to Supabase tables protected by row-level security.

**Tech Stack:** Expo SDK 58, React Navigation 7, NativeWind 4, Reanimated 4, `@supabase/supabase-js` 2.121, Twilio Verify (via Supabase phone provider), Supabase Postgres + Edge Function (Deno), Jest + `@testing-library/react-native` 14 (`render` is async).

**Spec:** `docs/superpowers/specs/2026-12-22-user-accounts-design.md`

## Global Constraints

- Follow `AGENTS.md`: install with `EXPO_OFFLINE=1 npx expo install <pkg>`; React Navigation 7 (no Expo Router); palette tokens, no hex in app code; `boxShadow` from `src/theme/shadows.ts`; never create or edit `ios/` / `android/`; run `npx expo lint` and `npx tsc --noEmit` before a task is done.
- Only `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY` (public/publishable key) reach the bundle. Never the service key.
- `EXPO_PUBLIC_AUTH_METHODS` (comma list of `google,apple,phone,email`) decides which buttons show. Default when unset: `email`. `apple` only ever shows on iOS.
- The dev fake backend runs only when `__DEV__ === true` **and** `EXPO_PUBLIC_SUPABASE_URL` is unset. Accepted code: `000000`.
- No passwords. Codes are 6 digits. Phone numbers are stored and sent as E.164; default country Togo (+228).
- Every new string in EN and FR (`src/i18n/accountStrings.ts` for account/settings texts, a new `auth` section for sign-in screens).
- Commit messages end with the two trailers used in this repo (`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and the `Claude-Session:` line). Push to `main`.

## Review Focus

- **Offline at first launch:** welcome screen says a connection is needed and offers Retry; no button sends anything (Task 4 test `welcome shows offline notice`).
- **Phone typed many ways** (`90 12 34 56`, `90123456`, `+228 90123456`, `0022890123456`) all become `+22890123456`; too short/long numbers are rejected before any code is sent (Task 2 test `toE164 normalises Togo numbers`).
- **App killed mid-flow:** after "Send code" but before verifying, relaunch shows Welcome; after verifying but before the name step, relaunch shows the Name screen (Task 3 test `needsName survives restart`).
- **Pasted or autofilled code** (`123 456`, `123456`) fills all six boxes and verifies exactly once (Task 4 test `pasting a code verifies once`).
- **Double tap on Send code / Verify:** one request only; button disabled while busy (Task 4 test `send code is not sent twice`).

---

### Task 1: Supabase backend files (schema, delete function, e-mail template, setup guide)

**Files:**
- Create: `supabase/migrations/20261223000000_accounts.sql`
- Create: `supabase/functions/delete-account/index.ts`
- Create: `supabase/templates/otp-email.html`
- Create: `scripts/supabase/check-migration.mjs`
- Modify: `README.md` (new section "Accounts (Supabase)"), `package.json` (devDependency `@electric-sql/pglite`, script `"check:db": "node scripts/supabase/check-migration.mjs"`)

**Interfaces:**
- Produces tables used by Task 5:
  - `public.profiles(id uuid pk references auth.users on delete cascade, display_name text not null default '', role text not null default 'user' check (role in ('user','admin')), lang text, settings jsonb not null default '{}', member_since date, app_rating smallint, rated_at date, created_at timestamptz default now(), updated_at timestamptz default now())`
  - `public.favorites(user_id uuid references auth.users on delete cascade, key text, created_at timestamptz default now(), primary key (user_id, key))` — `key` is the app's `FavoriteKey` (`"place:koutammakou"`).
  - `public.reviews(user_id uuid references auth.users on delete cascade, id text, target_type text, target_id text, rating smallint check (rating between 1 and 5), comment text, lang text, date date, status text default 'pending', created_at timestamptz default now(), primary key (user_id, id))`
- Trigger `on_auth_user_created` inserts a profile with `display_name = coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', '')`.
- RLS on all three tables: select/insert/update/delete only where `user_id = auth.uid()` (`id = auth.uid()` for profiles; no insert/delete policy on profiles). `revoke update (role) on public.profiles from authenticated` — users can never change their role.
- Edge Function `delete-account`: POST with the user's `Authorization: Bearer <jwt>`; verifies with `auth.getUser(jwt)`, then `auth.admin.deleteUser(id)` using `SUPABASE_SERVICE_ROLE_KEY` (provided by Supabase at runtime). Responds `{ ok: true }` or 401/500 `{ error }`.

- [ ] **Step 1:** Write `scripts/supabase/check-migration.mjs`: starts PGlite, creates a stub `auth` schema (`auth.users(id uuid primary key, raw_user_meta_data jsonb)`, `auth.uid()` returning `current_setting('request.jwt.claim.sub', true)::uuid`, role `authenticated`), runs the migration, inserts a user with `{"full_name":"Ama"}`, and asserts: a profile row exists with `display_name = 'Ama'`; as role `authenticated` with `request.jwt.claim.sub` set to that user, inserting a favorite for another user id fails; updating own `role` fails; deleting the auth user deletes the profile. Exits 1 on any failed assertion.
- [ ] **Step 2:** `npm run check:db` → fails (migration file missing).
- [ ] **Step 3:** Write the migration, the Edge Function and the bilingual template (one e-mail, FR then EN, showing `{{ .Token }}` large, brand colours inline, no links needed).
- [ ] **Step 4:** `npm run check:db` → prints `migration OK` and exits 0.
- [ ] **Step 5:** README "Accounts (Supabase)": create project (EU region), copy URL + publishable key into EAS env (`preview` and `production`) and `.env.local`; redirect URL `togopulse://auth/callback` (plus the `exp://` one Expo Go prints, for dev); apply schema with `npx supabase login`, `npx supabase link --project-ref <ref>`, `npx supabase db push`, deploy with `npx supabase functions deploy delete-account`; paste `supabase/templates/otp-email.html` into the "Magic link" and "Confirm signup" templates; later: Twilio Verify as phone provider (enable WhatsApp channel once Meta approves the sender, Fraud Guard on, SMS geo-permissions limited), Google provider (web client ID + secret), Apple provider (iOS bundle id `com.togopulse.app`), custom SMTP; then add the method to `EXPO_PUBLIC_AUTH_METHODS`.
- [ ] **Step 6:** Commit `supabase/`, `scripts/supabase/`, `package.json`, `package-lock.json`, `README.md`.

### Task 2: Client, config and phone numbers

**Files:**
- Create: `src/auth/config.ts`, `src/auth/phone.ts`, `src/auth/supabaseClient.ts`
- Test: `src/__tests__/authConfig.test.ts`, `src/__tests__/phone.test.ts`
- Modify: `package.json` (deps via `EXPO_OFFLINE=1 npx expo install @supabase/supabase-js react-native-url-polyfill expo-apple-authentication expo-crypto expo-linking expo-network`), `app.json` (plugin `expo-apple-authentication`; `ios.usesAppleSignIn: true`)

**Interfaces:**
- Produces:
  - `type AuthMethod = 'google' | 'apple' | 'phone' | 'email'`
  - `authMethods(raw: string | undefined, os: 'ios' | 'android' | 'web' | string): AuthMethod[]` — keeps listed order, drops unknown names and duplicates, drops `apple` unless `os === 'ios'`, returns `['email']` for empty/undefined.
  - `useDevBackend(): boolean` — `__DEV__ && !process.env.EXPO_PUBLIC_SUPABASE_URL`.
  - `interface Country { iso: string; dial: string; flag: string; name: { en: string; fr: string } }`, `COUNTRIES: Country[]` with Togo first, then Ghana, Bénin, Burkina Faso, Côte d'Ivoire, Nigeria, France, Belgium, USA, UK, Germany, Canada.
  - `toE164(dial: string, input: string): string | null` — strips spaces, dashes, dots; accepts a leading `+<dial>` or `00<dial>`; drops one national leading `0`; national part must be 8 digits for `+228`, 6–12 digits otherwise; else `null`.
  - `formatPhone(e164: string): string` — `+228 90 12 34 56` for Togo, otherwise `+<dial> <rest>`.
  - `supabase: SupabaseClient | null` — `null` when the URL is unset. Created with `react-native-url-polyfill/auto` imported first, `auth: { storage: AsyncStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: Platform.OS === 'web', flowType: 'pkce' }`; an `AppState` listener calls `startAutoRefresh()` / `stopAutoRefresh()` on native.

- [ ] **Step 1: Write the failing tests**

```ts
test('authMethods filters and orders', () => {
  expect(authMethods('google,apple,phone,email', 'android')).toEqual(['google', 'phone', 'email']);
  expect(authMethods('email, apple, email, fax', 'ios')).toEqual(['email', 'apple']);
  expect(authMethods(undefined, 'ios')).toEqual(['email']);
  expect(authMethods('', 'web')).toEqual(['email']);
});

test('toE164 normalises Togo numbers', () => {
  for (const v of ['90 12 34 56', '90123456', '+228 90123456', '0022890123456', '90-12-34-56'])
    expect(toE164('228', v)).toBe('+22890123456');
  expect(toE164('228', '9012345')).toBeNull();
  expect(toE164('228', '901234567')).toBeNull();
  expect(toE164('33', '06 12 34 56 78')).toBe('+33612345678');
  expect(formatPhone('+22890123456')).toBe('+228 90 12 34 56');
});
```

- [ ] **Step 2:** `npx jest src/__tests__/authConfig.test.ts src/__tests__/phone.test.ts` → FAIL (modules missing).
- [ ] **Step 3:** Install the packages, implement the three files, add the plugin to `app.json`.
- [ ] **Step 4:** Same command → PASS. `npx tsc --noEmit` and `npx expo lint` clean.
- [ ] **Step 5:** Commit.

### Task 3: Auth backend and AuthProvider

**Files:**
- Create: `src/auth/backend.ts`, `src/auth/supabaseBackend.ts`, `src/auth/devBackend.ts`, `src/auth/AuthProvider.tsx`
- Test: `src/__tests__/authProvider.test.tsx` (with `src/__tests__/fakeBackend.ts`)

**Interfaces:**
- Consumes: `supabase`, `useDevBackend` (Task 2).
- Produces:
  - `type CodeChannel = 'whatsapp' | 'sms' | 'email'`
  - `interface AuthUser { id: string; method: 'google' | 'apple' | 'phone' | 'email'; phone?: string; email?: string; name: string }` (`name` from Google/Apple metadata or the profile, `''` if none)
  - `interface AuthBackend { current(): Promise<AuthUser | null>; onChange(cb: (u: AuthUser | null) => void): () => void; sendCode(channel: CodeChannel, target: string): Promise<void>; verifyCode(channel: CodeChannel, target: string, code: string): Promise<AuthUser>; signInWithGoogle(): Promise<AuthUser | null>; signInWithApple(): Promise<AuthUser | null>; setName(name: string): Promise<void>; signOut(): Promise<void>; deleteAccount(): Promise<void>; remote: SupabaseClient | null }` — `null` from Google/Apple means the person cancelled.
  - `class AuthError extends Error { code: 'invalid_code' | 'expired_code' | 'too_many_requests' | 'network' | 'unknown' }`
  - `supabaseBackend(client: SupabaseClient): AuthBackend` — phone: `signInWithOtp({ phone, options: { channel } })` / `verifyOtp({ phone, token, type: 'sms' })`; e-mail: `signInWithOtp({ email, options: { shouldCreateUser: true } })` / `verifyOtp({ email, token, type: 'email' })`; Google: `signInWithOAuth({ provider: 'google', options: { redirectTo: Linking.createURL('auth/callback'), skipBrowserRedirect: true } })` → `WebBrowser.openAuthSessionAsync(url, redirectTo)` → `exchangeCodeForSession(code from the returned URL)` (web: plain redirect); Apple: `AppleAuthentication.signInAsync({ requestedScopes: [FULL_NAME, EMAIL], nonce: sha256(raw) })` → `signInWithIdToken({ provider: 'apple', token: identityToken, nonce: raw })`, and on first sign-in sends Apple's full name to `setName`; `setName` updates `profiles.display_name`; `deleteAccount` → `client.functions.invoke('delete-account')` then `signOut()`; maps Supabase errors to `AuthError` codes.
  - `devBackend(): AuthBackend` — in-memory + AsyncStorage key `togopulse:dev-session:v1`; any `sendCode` succeeds; `verifyCode` accepts only `000000`; Google/Apple return a fake user; `remote: null`.
  - `AuthProvider({ children, backend?, methods? })` (`methods` defaults to `authMethods(process.env.EXPO_PUBLIC_AUTH_METHODS, Platform.OS)`; tests pass both) and `useAuth(): { status: 'loading' | 'signedOut' | 'signedIn'; user: AuthUser | null; needsName: boolean; methods: AuthMethod[]; backend: AuthBackend; sendCode; verifyCode; signInWithGoogle; signInWithApple; setName; signOut; deleteAccount }`. Default backend: dev when `useDevBackend()`, Supabase when the client exists, otherwise a backend whose calls throw `AuthError('unknown')`. `needsName` = signed in and `user.name.trim() === ''`.

- [ ] **Step 1: Write the failing tests** (fake backend records calls)

```ts
test('starts signedOut, verifies a code, then needs a name', async () => { /* status loading → signedOut; sendCode('sms','+22890123456'); verifyCode(...,'123456') → signedIn, needsName true; setName('Ama') → needsName false */ });
test('wrong code surfaces invalid_code and stays signedOut', async () => {});
test('needsName survives restart', async () => { /* fake.current() returns user with name '' → fresh provider: signedIn + needsName */ });
test('cancelled Google sign-in leaves status signedOut without error', async () => {});
test('dev backend accepts only 000000', async () => {});
```

- [ ] **Step 2:** `npx jest src/__tests__/authProvider.test.tsx` → FAIL.
- [ ] **Step 3:** Implement the four files.
- [ ] **Step 4:** Tests PASS; tsc + lint clean.
- [ ] **Step 5:** Commit.

### Task 4: Sign-in screens and gating

**Files:**
- Create: `src/screens/auth/WelcomeScreen.tsx`, `PhoneScreen.tsx`, `EmailScreen.tsx`, `CodeScreen.tsx`, `NameScreen.tsx`, `src/components/auth/CodeInput.tsx`, `src/i18n/authStrings.ts`
- Modify: `src/navigation/types.ts`, `src/navigation/RootNavigator.tsx`, `App.tsx` (`AuthProvider` outside `SettingsProvider`, inside `I18nProvider`; `LaunchIntro` waits for `status !== 'loading'`), `src/i18n/strings.ts` (merge `auth` like `account`)
- Test: `src/__tests__/authScreens.test.tsx`

**Interfaces:**
- Consumes: `useAuth`, `COUNTRIES`, `toE164`, `formatPhone`, `AuthError`.
- Produces: `AuthStackParamList = { Welcome: undefined; Phone: undefined; Email: undefined; Code: { channel: CodeChannel; target: string }; Name: undefined }`, added to the same native stack as conditional screens: `signedOut` → Welcome/Phone/Email/Code; `signedIn && needsName` → Name; otherwise the existing screens. `CodeInput({ value, onChange, onComplete, autoFocus })` — 6 boxes over one hidden `TextInput` (`textContentType="oneTimeCode"`, `autoComplete="sms-otp"`, digits only, paste of `"123 456"` fills all).
- Screen rules: Welcome shows the TogoPulse mark, a short line, one button per `methods` (Google, Apple, Phone, E-mail in that order) and the privacy/terms links; checks `expo-network` on mount and when Retry is tapped, and if offline shows the notice instead of buttons. Phone: country picker (sheet listing `COUNTRIES`), number field, segmented WhatsApp | SMS (WhatsApp default), Send code disabled until `toE164` succeeds and while sending. Code: masked target, `CodeInput`, auto-verify on 6 digits, resend link after 30 s countdown, "Change number/e-mail" goes back, inline errors per `AuthError.code`. Name: first-name field (max 40), Continue disabled when blank.

- [ ] **Step 1: Write the failing tests** (render `<App>`-like tree with a fake backend and `methods`)

```ts
test('signed-out user sees Welcome, not Home', async () => {});
test('only configured methods show', async () => { /* methods ['email','phone'] → no Google/Apple buttons */ });
test('welcome shows offline notice', async () => { /* mock expo-network isInternetReachable false → notice + Retry, no method buttons */ });
test('phone flow: send code, verify, name, then Home', async () => {});
test('send code is not sent twice', async () => { /* two quick presses → fake.sendCode called once */ });
test('pasting a code verifies once', async () => { /* changeText '123 456' → verifyCode called once with '123456' */ });
test('invalid code shows the message and clears the boxes', async () => {});
```

- [ ] **Step 2:** `npx jest src/__tests__/authScreens.test.tsx` → FAIL.
- [ ] **Step 3:** Implement screens, strings (EN/FR), navigation and `App.tsx` wiring.
- [ ] **Step 4:** Tests PASS; tsc + lint clean. Web check with the dev backend (needs `__DEV__`, so the dev server, not `expo export`): `EXPO_OFFLINE=1 npx expo start --web --port 8081`, then Playwright at 390×844 and 820×1180 walks Welcome → E-mail → code `000000` → Name → Home; screenshots match the brand, no page errors.
- [ ] **Step 5:** Commit.

### Task 5: Account sync

**Files:**
- Create: `src/sync/dirty.ts`, `src/sync/owner.ts`, `src/sync/remote.ts`, `src/sync/SyncProvider.tsx`
- Modify: `src/state/storage.ts` (keys `owner: 'togopulse:owner:v1'`, `dirty: 'togopulse:dirty:v1'`; `eraseAll` keeps working), `src/state/FavoritesProvider.tsx`, `ReviewsProvider.tsx`, `SettingsProvider.tsx` (each setter calls `markDirty(section)`; each provider gains `replace(...)`), `App.tsx` (`SyncProvider` inside the data providers)
- Test: `src/__tests__/sync.test.tsx`

**Interfaces:**
- Consumes: `useAuth().user`, `backend.remote`, tables from Task 1.
- Produces:
  - `type Section = 'favorites' | 'reviews' | 'profile'` (`profile` covers settings, profile and language)
  - `markDirty(s: Section): void`, `readDirty(): Promise<Section[]>`, `clearDirty(s: Section[]): Promise<void>`
  - `readOwner(): Promise<string | null>`, `setOwner(id: string | null): Promise<void>`
  - `interface AccountData { favorites: FavoriteKey[]; reviews: Review[]; settings: Settings; profile: Profile; lang: LangPref }`
  - `fetchAccount(client, userId): Promise<AccountData>`; `pushAccount(client, userId, data: AccountData, sections: Section[]): Promise<void>` — favorites and reviews are replaced as sets (upsert present, delete absent); profile upserts `display_name`, `lang`, `settings`, `member_since`, `app_rating`, `rated_at`.
  - Providers: `useFavorites().replace(keys: FavoriteKey[])`, `useReviews().replace(mine: Review[])`, `useSettings().replaceAll(settings: Settings, profile: Profile)`.
  - `SyncProvider({ children, remote? })` — `remote` defaults to `{ fetchAccount, pushAccount }` bound to `backend.remote`; does nothing when `backend.remote` is `null` and no `remote` is passed (dev backend).
  - `useSync(): { pending: number; flush(): Promise<boolean>; signOutAndWipe(force?: boolean): Promise<'done' | 'unsaved'> }` — `'unsaved'` when `flush()` fails and `force` is not set. — `pending` = dirty section count; `flush` pushes now, returns `false` when offline/failing.
- Rules (from the spec): on sign-in, owner `null` → merge device data into the account (favorites union, all reviews kept, server settings only if the device has defaults), push, set owner; owner = this user → push dirty, then pull and `replace`; owner = someone else → wipe local, pull. Changes push 2 s after the last edit and on app foreground when online. Sign-out = `signOutAndWipe`: `flush()`, then `backend.signOut()`, `eraseAll()`, `setOwner(null)`, providers reset.

- [ ] **Step 1: Write the failing tests** (fake remote object implementing `fetchAccount`/`pushAccount` in memory)

```ts
test('unowned device data merges into the first account', async () => {});
test('another account’s data is never merged', async () => {});
test('edits mark sections dirty and push after 2 s', async () => { /* jest fake timers */ });
test('offline push keeps sections dirty and pending > 0', async () => {});
test('pull replaces local data with the account’s data', async () => {});
```

- [ ] **Step 2:** `npx jest src/__tests__/sync.test.tsx` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** All Jest suites PASS (existing ones too); tsc + lint clean.
- [ ] **Step 5:** Commit.

### Task 6: Settings, Profile and privacy texts

**Files:**
- Modify: `src/screens/SettingsScreen.tsx`, `src/screens/ProfileScreen.tsx`, `src/i18n/accountStrings.ts`, `src/screens/LegalScreen.tsx` (only if it hard-codes the no-account text)
- Test: `src/__tests__/accountSettings.test.tsx`

**Interfaces:**
- Consumes: `useAuth`, `useSync`, `formatPhone`.
- Produces UI only: Settings group "Account" at the top: row with the method icon and identifier (`formatPhone(phone)` / e-mail / "Google" / "Apple"); **Sign out** (`signOutAndWipe()`; on `'unsaved'` confirm "N changes not saved yet. Sign out anyway?" then `signOutAndWipe(true)`); **Delete my account** (confirm, then `deleteAccount()`, wipe local, back to Welcome; errors shown, nothing wiped on failure). "Erase all my data" row removed. "Clear saved places" / "Delete my reviews" unchanged in UI (they now sync). Profile header: the name edit saves through `setName` too; `onDevice` text replaced by "Synced to your account" / "Synchronisé avec ton compte" (match the app's existing tu/vous register). Privacy summary and legal privacy section rewritten: account data stored by TogoPulse on Supabase (EU), what is stored (name, phone or e-mail, saved places, reviews, settings), deletion from Settings.

- [ ] **Step 1: Write the failing tests**

```ts
test('settings shows the signed-in phone number', async () => { /* +22890123456 → '+228 90 12 34 56' */ });
test('sign out with unsent changes asks first', async () => {});
test('delete account failure keeps local data', async () => {});
test('erase all row is gone', async () => {});
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** PASS; tsc + lint clean.
- [ ] **Step 5:** Commit.

### Task 7: End-to-end verification and docs

**Files:**
- Modify: `README.md` (sign-in section with screenshots, `EXPO_PUBLIC_AUTH_METHODS`, test steps on a phone), `docs/screenshots/` (welcome, phone, code, settings account group)

- [ ] **Step 1:** Full checks: `npm test`, `npx tsc --noEmit`, `npx expo lint`, `npm run check:db`, `cd server && npm test`, `npm audit` (0), web export, native export (`EXPO_OFFLINE=1 CI=1 npx expo export --platform android --platform ios`), `expo prebuild` in a scratch copy (Apple plugin adds the entitlement).
- [ ] **Step 2:** Playwright regression scripts for existing screens still pass after signing in with the dev backend (update them to sign in first).
- [ ] **Step 3:** README and screenshots; commit; push to `main`.
- [ ] **Step 4:** Report to the owner in French: what works, the exact EAS env values to set, the Supabase steps they run from their Mac, what stays off until Twilio/Google/Apple are ready.
