# User accounts — decisions and deferred items

Record of the build of `2026-12-23-user-accounts.md` (commits 9c75390..ee44db4). Rulings are decisions taken where the plan was silent, wrong, or in conflict with the spec; each says what it costs if wrong. Deferred items were found by reviewers and left for later; the final reviewer marked each one fix-before-build or can-wait (all remaining ones can wait, except the parked phone-number item).

## Rulings

- R1: `useDevBackend()` is renamed `shouldUseDevBackend()` — a `use` prefix makes the hooks lint treat a plain function as a hook — cost if wrong: a rename.
- R2: `AuthProvider.setName` updates `user.name` in state after the backend call succeeds, so `needsName` and the Profile name stay in step — cost if wrong: Name screen reappears after edit.
- R3: Sign-out (Task 6 UI) also resets the Afiwa conversation (`afiwa.reset()`), as "Erase all" did — spec: next person starts clean — cost if wrong: previous user's chat visible.
- R4: handle in T7 with an override if a fixed domutils exists — cost if wrong: audit stays red.
- R5: toE164 keeps the national leading 0 for +225 (Côte d'Ivoire, 10-digit since 2021) and +229 (Bénin, 10-digit since 2024); only strip it for other countries — plan's blanket rule would send codes to wrong numbers — cost if wrong: a few numbers rejected/misrouted for those two countries.
- R6: supabaseClient returns null (not throw) when URL or key is missing, with a console.warn in __DEV__ — a missing key must not crash the app at launch — cost if wrong: misconfig noticed later.
- R9: in verifyCode, `otp_expired` (GoTrue's answer for wrong OR expired token) maps to `invalid_code`; drop fictional invalid_otp/otp_invalid branches; `expired_code` stays in the type but is unused by Supabase verify; T4 copy for invalid_code = "Wrong or expired code" — spec wants clear errors and a fresh code only when needed — cost if wrong: genuinely expired codes get the combined message.
- R10: fold Minors 1 (stale toUser rewrites cache after sign-out — spec "next person starts clean"), 3 (setName 0-row update undetected), 4 (Google access_denied → null like cancel), 5 (window.location restore in finally), 6 (comment) into round 1 — cheap now, costly after T4/T5 build on it.
- R11: `Legal` screen is also registered in the signed-out stack so terms/privacy links on Welcome open before sign-in — spec Welcome shows privacy/terms — cost if wrong: one extra route.
- R12: on iOS the Apple option uses `AppleAuthentication.AppleAuthenticationButton` (App Store guideline 4.8 / HIG); Google button = brand-styled app button with "Continue with Google" text — cost if wrong: restyle.
- R13 (T5): Favorites/Reviews/Settings providers and I18n lang load from AsyncStorage asynchronously and merge on load; each data provider exposes `hydrated: boolean` and SyncProvider runs sign-in reconciliation only after all are hydrated — otherwise a late load could clobber pulled data — cost if wrong: one extra field.
- R14 (T5): display name is owned by auth (`setName` → profiles.display_name, `user.name`); sync never pushes display_name, and on pull/sign-in sets local profile.name from `user.name` — avoids two writers — cost if wrong: name edited offline is not synced until setName succeeds.
- R15 (I1): persist a "claimed by uid" marker when a signed-in person starts reconcile on an unowned device (before apply(merged)); owner null + claim = this uid → no re-merge, push dirty, setOwner, continue as owner path; claim = other uid → wipe like someone-else path; wipeLocal/eraseAll clear the claim. Test: merge push fails, user switches, nothing of A pushed to B; deleted favorite not resurrected on retry. — spec: never mix accounts — cost if wrong: one key.
- R16 (I2, plan-mandated): replace-as-set is amended — keep a persisted per-section baseline (last set pulled or pushed per user); push deletes only baseline − local and upserts local; baseline refreshed after successful push/pull. Spec "never lose a user's saved places/reviews" outranks the plan's set replacement — cost if wrong: items deleted on one device may survive until that device pulls.
- R17 (I3): Task 6 must remove "Erase all my data" and its eraseAll/resetAll path before any build; T6 dispatch says so explicitly; Settings "Clear saved places"/"Delete my reviews" remain intentional server deletes.
- R18 (T6): privacy/legal texts must not invent facts: do not state a hosting region (owner hasn't confirmed it); name Supabase as the account host; say sign-in codes are sent through an SMS/WhatsApp provider and the e-mail service, and Google/Apple sign-in shares name+e-mail from those services; keep existing Afiwa/Anthropic and location sentences; no new contact address.
- R19: domutils advisory (DoS on deeply nested docs) is only reachable via react-native-svg/css (css-select), which the app never imports, and rnsvg passes its own adapter → override domutils to ^4.1.2 in the final fix wave, verify rnsvg/css still works with its adapter and native export builds — owner asked earlier for 0 vulnerabilities — cost if wrong: SvgCss would break if ever used (it isn't).
- R20: single fix wave = I1, I2 (tokens `sms`,`whatsapp` in EXPO_PUBLIC_AUTH_METHODS; `phone` = both), I3 (offline only when isConnected === false, plus "Try anyway"), M4 (finish interrupted sign-out at launch via marker; reset Afiwa on uid change at provider level), M5 (timeout on backend signOut), M6 README gaps, M7 Profile pending text, M8 PGlite real client statements, T2 dial-code-without-plus doubling, R19 domutils override + README audit paragraph. Everything else triaged CAN-WAIT by the final reviewer.

## Parked finding (fix before phone sign-in is turned on)

- toE164 drops a typed dial code for 6–12-digit countries when the rest is ≥6 digits (Ghana '233456789' → '+233456789') — Ruling: real, load-bearing only once phone sign-in is enabled (first build is e-mail only); no second fix wave per process → surfaced to owner with the fix (strip only when remainder equals the country's national length) before `phone`/`sms` goes into EXPO_PUBLIC_AUTH_METHODS.

## Deferred minor items

- [Task 1] reviews.status/created_at user-writable — add status check + column grants before public reviews
- [Task 1] delete-account returns 401 for any getUser error (also network/5xx), no log; thrown error lacks CORS
- [Task 1] delete-account has no committed test
- [Task 1] no length limits on display_name/settings/comment/key; app_rating lacks 1-5 check
- [Task 1] updated_at not maintained by a trigger
- [Task 2] authMethods case-insensitive + fallback to ['email'] when filtered list empty (mandatory sign-in must never show zero buttons)
- [Task 2] PKCE downgrades to plain on native; polyfill crypto.subtle.digest/getRandomValues with expo-crypto
- [Task 2] no committed test for configured supabase client path
- [Task 2] phone: dial code typed without + doubled for 6–12 digit countries; parentheses rejected
- [Task 2] supabaseClient.test env restore sets '' instead of delete
- [Task 3] late load() null after 5 s timeout not propagated to listeners when no auth event fires
- [Task 3] every Google access_denied treated as cancel — GoTrue may send access_denied+error_code for server refusals (banned/signup disabled); consider null only when no error_code, verify on real project
- [Task 3] queued toUser after sign-out can fill in-memory profile cache with '' for that user id (very unlikely race)
- [Task 4] CodeInput hidden input drifts when a non-digit/7th digit typed (no re-render), Backspace appears dead
- [Task 4] code typed during a resend is dropped then wiped (CodeScreen.tsx:61,87)
- [Task 4] Back during send → navigate('Code') from removed screen (useSendCode.ts:27)
- [Task 4] offline check blocks forever on Android networks where isInternetReachable stays false — add "try anyway"
- [Task 4] change number + same target bypasses 30 s client resend throttle (server rate limit is real guard)
- [Task 4] aria-selected on role=button (PhoneScreen.tsx:83,112) → radio/aria-checked
- [Task 4] guard pattern duplicated 5× (useGuardedAction); TABLET_WIDTH 700 duplicated; maskTarget/cleanEmail in screen files; resend link lacks aria-disabled
- [Task 4] test gaps (expired_code msg, non-AuthError, Google/Apple errors, setName failure, Shell), fragile order test
- [Task 5] sync closure could be extracted to a plain engine module
- [Task 5] keep langPref through someone-else wipe
- [Task 5] reviews.status user-settable via API (dup of T1 minor)
- [Task 5] app killed in ms window after claim, before apply(merged) → claim path pushes unmerged profile (defaults over account settings); fix: re-merge profile in claim path or pre-mark only favorites/reviews
- [Task 5] pending over-counts while claimed-not-owned (account-only sections counted)
- [Task 5] favorites could upsert only local − baseline to stop cross-device resurrection
- [Task 6] README.md:477 + rating bullet still say no account (→ T7 README)
- [Task 6] RateCard.tsx:34 comment "saved on the phone"
- [Task 6] Profile name save has no busy state (ProfileScreen.tsx:78-92)
- [Task 6] AccountGroup busy guard per mount (re-entry during 15 s sign-out)
- [Task 6] Settings privacy summary + delete confirm omit app rating/start date (accountStrings.ts:126/366/74/314); FR "date de vos débuts" → "date de votre inscription" (:451)
- [Final] launch-time finish of an interrupted sign-out leaves previous person's language in memory → pushed to next account (signingOut.ts:44-47; call replaceLangPref('device'))
- [Final] signOut timeout can clear the signing-out mark while auth-js still holds the session (supabaseBackend.ts:134, SyncProvider.tsx:442)
- [Final] a throwing signOut in launch finish is swallowed (signingOut.ts:44)
- [Final] carried name kept in memory only when setName fails; not prefilled after restart
- [Final] server-ended session (e.g. 429 on refresh after expiry) wipes unsent changes
