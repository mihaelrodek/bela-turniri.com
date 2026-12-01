# Open questions / submission blockers (N6.1)

Ordered by how likely each is to cause an App Review rejection or a policy
strike. The first three are near-certain blockers for iOS specifically and
should be resolved before any submission attempt.

## 1. BLOCKER — No in-app account deletion path (Apple 5.1.1(v))

> **Status 2026-10-12: DONE (code).** `DELETE /api/user/me` —
> `backend/src/main/java/hr/mrodek/apps/bela_turniri/controller/UserMeController.java:325-328` →
> `backend/src/main/java/hr/mrodek/apps/bela_turniri/services/AccountDeletionService.java`; UI card
> `frontend/src/pages/profile/DeleteAccountCard.tsx`, rendered at
> `frontend/src/pages/PublicProfilePage.tsx:484` (Profil → Postavke, also on
> the games site — `/profil` is not in `FULL_SITE_ONLY_PREFIXES`); Apple token
> revocation `frontend/src/auth/appleRevocation.ts`; public page
> `frontend/src/pages/AccountDeletionPage.tsx` (`/brisanje-racuna`). Full flow:
> `docs/ACCOUNT-DELETION.md`. **Owner action:** confirm
> `FIREBASE_SERVICE_ACCOUNT_JSON`/`_FILE` is set in prod `.env` (otherwise the
> Firebase user is deleted only client-side — see ACCOUNT-DELETION.md §6).
> The text below is the original finding, kept for history.

Grepped the entire backend and frontend for any delete-account flow
(`deleteAccount`, `account.?delet`, `deleteUser`, "obriši račun", etc.) — **no
hits anywhere.** `backend/.../controller/UserMeController.java` has `DELETE`
endpoints only for a push-device token and for an avatar image; there is no
`DELETE /user/me` or equivalent that removes the Firebase account and its
`UserProfile`/`Pairs`/`PushDevice`/`GameResultPlayer` rows.
`frontend/src/pages/ProfilePage.tsx` is a dead stub file ("Replaced by
PublicProfilePage… nothing imports from here"); no delete-account UI exists
on `PublicProfilePage.tsx` or `EditProfileDialog.tsx` either.

Apple's guideline 5.1.1(v) requires apps that support account creation to
also offer in-app account deletion, not just a web form or an email request.
**This needs a real feature (backend endpoint + confirmation UI + Firebase
user deletion) before iOS submission, not just a documentation fix.**

## 2. BLOCKER — No "Sign in with Apple" alongside Google Sign-In (Apple 4.8)

> **Status 2026-10-12: PARTIAL — code DONE, console setup is owner work.**
> `frontend/src/auth/AuthContext.tsx:221` (`signInWithApple`, native plugin +
> web popup), Apple button `frontend/src/pages/LoginPage.tsx:163-165`,
> `frontend/capacitor.config.ts:147` (`providers: ["apple.com", "google.com"]`),
> entitlement `com.apple.developer.applesignin` in
> `frontend/ios/App/App/App.entitlements` (copied into the games app by
> `frontend/scripts/create-games-native.sh`, bundle id `games.bela.app`).
> **Owner action:** Apple Developer (App ID `games.bela.app` → Sign in with
> Apple capability) + Firebase Apple provider (Services ID, Team ID, Key ID,
> .p8) — `DEPLOY.md` "Sign in with Apple / native Google" and
> `docs/BELA-GAMES-NATIVE.md` §2. Until then the button fails with
> `auth/operation-not-allowed`, which a reviewer will hit.

The app offers Google sign-in via Firebase (`frontend/src/auth/AuthContext.tsx`
`signInWithGoogle` / `signInWithPopup(auth, googleProvider)`). Grepped for any
Sign in with Apple implementation (`SignInWithApple`, `OAuthProvider("apple...")`)
— none found outside an unrelated string inside the bundled Firebase vendor
chunk. Apple guideline 4.8 requires offering "Sign in with Apple" as an
equivalent option whenever a third-party/social login (like Google) is
offered, unless a narrow exemption applies (enterprise-only account systems,
government ID systems, or being a client for a specific pre-existing
account) — **none of which apply to this consumer app.** This is one of the
most common, near-automatic App Review rejections for exactly this
combination (email/password + Google, no Apple) and should be added before
submission.

## 3. Likely rejection risk — No UGC moderation/reporting mechanism (Apple 1.2)

> **Status 2026-10-12: DONE (code), needs a device check.**
> Report + block existed for profiles since 2026-09-13
> (`backend/src/main/java/hr/mrodek/apps/bela_turniri/controller/ReportController.java`, `UserBlockService`,
> `AdminReportController` + "Prijave" queue in
> `frontend/src/components/AdminDashboardTab.tsx`). Added 2026-10-12 for the
> **game app**, guests included: `player.report` / `player.block` /
> `player.unblock` over the game socket (`game/README.md` §3.5) →
> `backend/src/main/java/hr/mrodek/apps/bela_turniri/controller/GameModerationInternalController.java` → same
> `content_reports` (new target type `GAME_PLAYER`) and `user_blocks` tables;
> UI = "⋮" menu next to every other human in the room's seat rows
> (`frontend/src/game/components/PlayerModerationMenu.tsx`, used in
> `RoomPanel.tsx`) + "Blokirani igrači" in the game settings sheet. A block
> hides the other's reactions (server-side) and uploaded photo (client-side),
> hides tables they sit at from the lobby list and refuses a join with
> `BLOCKED` (`game/packages/server/src/ws.ts#assertNotBlockedFrom`) — there is
> no auto-matchmaking, so this is "never seated together". One open report per
> reporter/target → 409 `ALREADY_REPORTED`; 10/hour → 429. Also fixed: web
> profile reports sent the slug and the backend looked it up as a uid, so every
> profile report 404'd. Typed room names now pass the name word filter.
> Not covered: reporting from the felt during a running game (only from the
> room lobby, before/after a game) — acceptable for 1.2, noted for later.

The app has genuine public user-generated content: tournament posters and
names, pair/team names, public profiles with photos and optional phone
numbers, and in-game/guest display names — all visible to other users or
the public without any signed-in relationship. Grepped for any
report-content, block-user, or moderation flow (`report`, `blokiraj`, admin
moderation queue beyond the tournament creator's own content) — **none
found.** Apple 1.2 generally expects, for apps with user-generated content:
(a) a EULA/ToS prohibiting objectionable content, (b) a mechanism to report
objectionable content, (c) a mechanism to block abusive users, (d) published
contact info for reporting concerns. Only (a) and (d) clearly exist today
(`frontend/src/pages/TermsPage.tsx`, `/kontakt`). Recommend adding at least a
lightweight "report this tournament/profile" action wired to the existing
admin surface before submission, or be prepared for a reviewer to ask for it.

## 4. Google Places API key is checked into git and shipped in the native bundle

> **Status 2026-10-12: PARTIAL — removed from the tree, still in git history.**
> `frontend/.env.native` at HEAD has `VITE_GOOGLE_MAPS_API_KEY=` empty; the
> real value now lives in the untracked `frontend/.env.native.local`
> (`*.local` is git-ignored). The games app ships **no** key
> (`frontend/.env.native-games` is empty by design — no map/tournament pages).
> The old key is still readable in git history, so it must be rotated.
> **Owner action — exact steps:**
> 1. Google Cloud Console → APIs & Services → Credentials → **Create
>    credentials → API key**. Restrict it: *API restrictions* → only
>    **Places API (New)**; *Application restrictions* → **Websites** with
>    `https://bela-turniri.com/*`, `https://www.bela-turniri.com/*`,
>    `capacitor://localhost/*`, `https://localhost/*` (the calls are browser
>    `fetch`es from the WebView, so Android/iOS *app* restrictions do not
>    apply to them). Set a daily quota cap on Places API (New).
> 2. Put the new value in `frontend/.env.native.local` (and in the web
>    build's untracked env if the website uses it). Never in `.env.native`.
> 3. Rebuild: `cd frontend && npm run build:native`, then archive/upload new
>    iOS + Android builds — the old bundles carry the old key.
> 4. Back in Credentials, **delete** the old key (or "Regenerate key").
>    Revoking is the fix; rewriting git history is optional after that.
> 5. Check the Places API metrics for the old key for unexpected traffic.

`frontend/.env.native` (tracked in git — it does not match the `*.env`
`.gitignore` pattern, only exact `.env`/`.env.local`/etc. do) contains a real
`VITE_GOOGLE_MAPS_API_KEY` value, baked into both the iOS and Android release
bundles. The code's own comments (`frontend/src/utils/places.ts`) say this is
by design and the only mitigation is the HTTP-referrer/bundle-ID restriction
set in Google Cloud Console. **Please confirm with the owner** that this
specific key's restrictions in Google Cloud actually include the app's real
bundle IDs (`com.belaturniri.app` for both iOS and Android) and the
`capacitor://localhost` / `https://localhost` origins the comment mentions —
this could not be verified from the repo alone, and an unrestricted key
found in a decompiled APK is both an abuse and a store-policy risk.

## 5. Location (updated 2026-09-29)

> **Status 2026-10-12: unchanged — owner decision (full app only).** The
> games app declares no location at all (`create-games-native.sh` strips it
> and fails the build if any survives), so this does not block the games
> submission.

The FINE-vs-COARSE question is settled: the full app's manifest declares
`ACCESS_COARSE_LOCATION` only, iOS has `NSLocationWhenInUseUsageDescription`,
and the games app declares neither (`create-games-native.sh`). Still open:

- **Android 7–11**: Capacitor's `BridgeWebChromeClient` asks for COARSE+FINE
  and only accepts "COARSE alone" on Android 12+. On API 24–30 the WebView
  geolocation request is therefore refused and the pages show their normal
  "location denied" state. Fix options: declare
  `ACCESS_FINE_LOCATION` with `android:maxSdkVersion="30"` (then Play's form
  must say "Precise location" too), or accept the gap.
- **Map tiles**: centring the map on the user makes the tile requests reveal
  the rough area to the tile provider. Not "collection" by either store's
  definition, but decide whether to mention it in the privacy policy.

## 6. Privacy policy is Croatian-only

> **Status 2026-10-12: DONE.** `frontend/src/pages/PrivacyPage.tsx:81-85`
> renders through `useTranslation()`, with `legal` dictionaries in
> `frontend/src/i18n/{hr,sl,en}/legal.ts` — the policy follows the app's
> language, English included.

`https://bela-turniri.com/privatnost` (`frontend/src/pages/PrivacyPage.tsx`,
sourced from `frontend/src/i18n/hr/legal.ts`) has no English (or Slovenian —
oddly, given the app itself is bilingual hr/sl) rendering; it is not gated by
the app's own i18n `useTranslation()` the way normal UI copy is (the page
pulls from the `legal` namespace directly, and it was not verified whether
`sl/legal.ts` exists and is wired to this page — worth confirming). Apple and
Google generally accept a policy in the app's primary language, but if the
store listing itself will be presented in English it is worth having at
least an English privacy policy variant. **OPEN**: ask the owner whether an
English version is planned.

## 7. Demo account for reviewers

> **Status 2026-10-12: DONE for the games app.** Reviewers need no account:
> "Igraj odmah kao gost" (`frontend/src/game/components/GameIdentityGate.tsx`,
> guest `hello` in `game/packages/server/src/auth.ts`) opens the full game.
> Written into `docs/STORE-SUBMISSION.md` §2 "Demo access", including how to
> see Report/Block (two devices/browsers in one room). A demo email/password
> is optional (account deletion can be tried with Sign in with Apple); if
> given, only in the store consoles. The full tournaments app still needs the
> populated demo tournament described below.

`review-notes.md` has a placeholder — the owner needs to create a real
Firebase email/password account with at least one populated STARTED
tournament (pairs, a played round, a drink tally) so reviewers see real
screens instead of empty states, and supply those credentials in App Store
Connect / Play Console's reviewer-notes fields (not committed to the repo).

## 8. No technical age gate despite a stated 16+ minimum in the ToS

> **RESOLVED 2026-10-30 (owner decision): ToS wording changed, still no age gate.**
> Novi tekst uvjeta (hr): "Sadržaj usluge prikladan je za sve uzraste (4+).
> Račun smiju samostalno otvoriti osobe od 16 godina; mlađi račun otvaraju uz
> privolu roditelja ili skrbnika. Igranje kao gost, bez računa, nema dobnog
> ograničenja." Posljedice za store: Apple dobna oznaka **4+** (upitnik
> odgovoren iskreno; "Made for Kids" ostaje **No**); Google Play IARC upitnik
> (očekivano PEGI 3 / Everyone); Play ciljne dobne skupine: preporuka ostaviti
> **samo 13+ i starije** (označavanje skupina ispod 13 uključuje Families
> program) — odluka vlasnika. Starija "16–17 i 18+" rješenja iz dolje navedene
> odluke od 2026-10-12 time su zamijenjena. Tekst ispod ostaje kao povijest.

> **RESOLVED (owner decision 2026-10-12): no age gate will be added.** The
> 16+ line stays a Terms-of-Service statement (with parental consent below
> 16), not a technical check. Store answers stay consistent with it: no
> "Made for Kids", Play target audience 16–17 and 18+ only, no age-assurance
> claim in Apple's questionnaire (`aso/app-store.md` §6,
> `aso/google-play.md` §8). The text below is kept as the original finding.

> **Status 2026-10-12: OPEN — owner/policy decision.** Still no birthdate or
> age check in sign-up or the guest gate.

See `age-rating.md` — `frontend/src/i18n/hr/legal.ts` states the service is
not intended for under-16s without parental consent, but `AuthContext.tsx`'s
sign-up flow collects no birthdate and enforces nothing. This is a policy/ToS
question for the owner, not something this audit can resolve from code: does
the intended store age rating (commonly influenced by the mild alcohol
references — see `age-rating.md`) need to be reconciled with, or does it make
moot, the ToS's stated 16+ line?

## 9. Diagnostics/crash reporting could be added later without updating these docs

> **Status 2026-10-12: still accurate** — no Sentry/Crashlytics/Bugsnag in
> `frontend/package.json`. Informational.

Confirmed today: no Crashlytics/Sentry/Bugsnag dependency exists anywhere in
`frontend/package.json` or the native projects, so `app-store-privacy.md` and
`play-data-safety.md` correctly say "not collected." Whoever adds crash
reporting later must re-run this audit's Diagnostics section — flagging this
so it is not silently missed.

## 10. Contact-form IP address retention

> **Status 2026-10-12: DONE (retention).**
> `backend/src/main/java/hr/mrodek/apps/bela_turniri/services/ContactMessageRetentionJob.java` nightly: IP nulled after 30
> days, row deleted after 12 months (quoted in the privacy policy; see
> `DEPLOY.md` "Contact-form retention"). The App Privacy bucket choice is
> still the owner's.

`backend/.../model/ContactMessage.java` persists the submitter's IP address
(`ip` column, first hop of `X-Forwarded-For`) indefinitely, for abuse triage
per its own comment. This has no clean Apple/Google App Privacy category
(closest is "Identifiers" or "Diagnostics" depending on interpretation) and
no automatic expiry was found. Not necessarily a blocker, but the owner
should decide (a) which App Privacy bucket to declare it under, matching
what `app-store-privacy.md` currently proposes under Identifiers, and
(b) whether it needs a retention policy for GDPR purposes independent of the
store submission.

## 11. Public profile phone-number exposure to any signed-in user

> **DONE (code) 2026-10-30.** Telefon na javnom profilu sada je skriven zadano.
> Nova postavka `phonePublic` (zadano: **isključeno**) u "Uredi profil"
> (`frontend/src/pages/profile/EditProfileDialog.tsx`, oznaka "Prikaži broj na
> javnom profilu"). Kad je uključena, broj vide prijavljeni posjetitelji; anonimni
> posjetitelji ga i dalje nikada ne vide (redigirano, uz `hasPhone`). Pohrana:
> `UserProfile.phonePublic`, changeset `2026-10-30-user-profiles-phone-public`;
> redakcija u `backend/.../services/PublicProfileService.java`. Store odgovori za
> "telefonski broj" ostaju "neobavezno, korisnik unosi", uz dodatak da je
> dijeljenje s drugima **opt-in** (samo ako korisnik uključi postavku).

> **Status 2026-10-12: OPEN — owner decision, unchanged.**
> `backend/src/main/java/hr/mrodek/apps/bela_turniri/services/PublicProfileService.java:194-195` still redacts the phone
> only for anonymous callers. Blocking now hides the profile both ways.

Confirmed in `backend/.../dtos/PublicProfileDto.java`: if a user sets a phone
number on their own profile, it is shown to **any signed-in visitor**, not
just to a tournament organiser with a legitimate reason to contact them
(anonymous visitors get it redacted server-side). This is presumably an
intentional product decision (the code comment says "profiles are publicly
visible… deliberately exposed"), but it is worth the owner explicitly
re-confirming before the store disclosures go live, since it is broader
sharing than a reviewer might assume from "contact info for the organiser."

## 12. AppGallery (Huawei)

> **Status: planirano 2026-10-29, kod u grani.**
> HMS put (Push Kit, skriveni Google gumb bez GMS-a) je u kodu; provjera samo na pravom uređaju.

Vlasnik mora napraviti (koraci u `docs/HUAWEI.md §6`):
- Huawei Developer račun (uz verifikaciju identiteta) i AGC projekt za `games.bela.app`
- `agconnect-services.json` u `frontend/android-games/app/` (tajna, gitignored)
- `HMS_CLIENT_ID` / `HMS_CLIENT_SECRET` u `.env.prod`
- Cloud Debugging test (AGC → Quality): jedini način da se vidi HMS put, emulator nema HMS Core

Neprovjereno: `@capacitor-firebase/authentication` pri initu gradi Google
handler; nije potvrđeno da na uređaju bez GMS-a ne baca (`docs/HUAWEI.md §7`).
Prvo to provjeriti na Cloud Debugging uređaju.
