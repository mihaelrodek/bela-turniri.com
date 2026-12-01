# Huawei: AppGallery + Push Kit (HMS)

Analiza i ugovor za podršku Huawei uređajima **bez Google Mobile Services**
(2026-10-29). Tiče se obje Android aplikacije — `frontend/android`
(Bela Turniri, `com.belaturniri.app`) i `frontend/android-games`
(Belot Games, `games.bela.app`) — jer je games projekt kopija prvog
(`scripts/create-games-native.sh`); native kod živi u `frontend/android/`
i rsync-a se u games. Backend je zajednički.

Tko je pogođen: Huawei telefoni od 2019. (P40, Mate 30+, nova/Pura/Mate
60–80 globalno, EMUI 12–15) — Android bez GMS-a. Stariji Huawei (P30 i
ranije) imaju GMS i rade kao svaki drugi Android. Kineski HarmonyOS NEXT
ne pokreće APK uopće — izvan dosega. Ne-Huawei telefon s instaliranim HMS
Core (APK) iz AppGalleryja tehnički prima Push Kit, ali Huawei sam kaže
„compatibility issues” — ne ciljamo ga.

## 1. Odluke

| # | Odluka | Zašto |
|---|--------|-------|
| D1 | **Jedan APK/AAB za Play i AppGallery**, bez product flavora. FCM + HMS SDK oba u paketu; runtime detekcija bira transport. | Flavori bi se tukli s `cap sync` (`capacitor.build.gradle` se prepisuje), sa `create-games-native.sh` i s CI-jem. Standardna praksa (Airship, OneSignal). Oba trgovišta prihvaćaju paket s „tuđim” SDK-om; AppGallery traži samo da app radi bez GMS-a. |
| D2 | Redoslijed: **GMS dostupan → FCM**; inače **HMS dostupan → Push Kit**; inače ništa. | P30 s oba servisa ostaje na FCM-u (ništa se ne mijenja za postojeće korisnike). |
| D3 | HMS token ide na **isti** `PUT /push/device` s `platform: "huawei"`. Bez migracije: `push_devices.platform` je varchar(16) i namjerno nije enum. | Minimalan churn; `AccountDeletionService` već briše po uid-u. |
| D4 | Backend šalje preko **Push Kit REST v1** (`/v1/{clientId}/messages:send`) s OAuth2 *client credentials* tokenom; JDK `HttpClient`, bez nove ovisnosti. | Huawei nema Java admin SDK na Mavenu koji bi vrijedio ovisnosti; REST je dokumentiran i stabilan. |
| D5 | Tap na HMS notifikaciju ide kroz `click_action.type=1` + `intent` URI s `scheme=https` na našu App-Links rutu, pa završava u postojećem `appUrlOpen` handleru (`NativeShell.tsx`). | Ne treba novi JS event za tap; isti deep-link kod kao Universal/App Links. |
| D6 | Google prijava se **skriva** na uređaju bez GMS-a (gumb se ne renderira). E-mail/lozinka i Apple (browser OAuth) ostaju. | Firebase Auth 20+ ne treba Play servise; Google Sign-In ih treba. |
| D7 | `agconnect-services.json` je **tajna** (sadrži `client_secret`) → gitignore u oba Android projekta; skripta ga briše iz kopije kao i `google-services.json`. | Isti `client_secret` backend koristi za OAuth — curenje = slanje pusheva u naše ime. |
| D8 | AGC Gradle plugin se **meko** primjenjuje samo kad datoteka postoji (isti uzorak kao google-services). SDK ovisnost je uvijek tu. | Build bez AGC datoteke i dalje prolazi (CI, emulator). Bez datoteke `getToken` baca → tiho „nema HMS-a”. |

## 2. Što danas ovisi o Googleu (Android)

| Funkcija | Gdje | Bez GMS-a | Rješenje |
|----------|------|-----------|----------|
| FCM push + Live Update push | `BelaMessagingService.kt`, `@capacitor-firebase/messaging`, `PushBootstrap.tsx`, backend `FcmSender`/`LiveActivitySender` | **ne radi** (`getToken` odbija, tiho progutano) | Push Kit transport (ovaj dokument) |
| Native Google prijava | `AuthContext.tsx` `signInWithGoogle` → `FirebaseAuthentication.signInWithGoogle()` (Credential Manager / Play Services) | **ne radi** | sakriti gumb (D6) |
| Apple prijava na Androidu | plugin `AppleAuthProviderHandler` = Firebase `startActivityForSignInWithProvider` (Custom Tab) | radi (browser OAuth; neprovjereno na uređaju) | — |
| E-mail prijava | JS SDK | radi | — |
| Native Firebase SDK init | `google-services.json` (vrijednosti, ne servisi); firebase-auth 24 ne treba GMS | radi | — |
| In-app review | `@capacitor-community/in-app-review` → Play Core | **ne radi** (plugin odbija, već progutano u `appReview.ts`) | preskočiti na HMS-u; po želji kasnije `appmarket://details?id=<paket>` |
| App Links `autoVerify` | manifest + `ops/well-known-games/assetlinks.json` | radi (verifikaciju radi AOSP `statementservice`, ne GMS) — ali **SHA-256 potpisa drugačiji** od Play builda | drugi fingerprint u `assetlinks.json` (§6) |
| Google Places REST | `utils/places.ts` (HTTPS + ključ) | radi | — |
| Karte (Leaflet/MapLibre, CARTO/OpenFreeMap) | — | radi | — |
| GA4 | web-only | n/a | — |
| Foldable (`androidx.window`) | — | radi | — |

Kompilacijska posljedica: `firebase-messaging` ostaje tvrda ovisnost
(`BelaMessagingService` nasljeđuje plugin servis) i njegove Play
ovisnosti su `runtime` scope u POM-u (`play-services-base` 18.1.0), pa
`GoogleApiAvailability` **nije** na compile classpathu bez eksplicitne
ovisnosti — vidi §4.2.

## 3. Huawei činjenice (provjereno 2026-10-29)

Izvori: Huawei docs preko `documentPortal/getDocumentById` servleta
(HTML SPA ne daje tekst), Maven metapodaci s `developer.huawei.com/repo/`.

**Verzije (maven-metadata `<release>`)**
- `com.huawei.hms:push` **6.13.0.301** (2025-11-26; changelog 2025-12-24, „only bump the version”). Od 6.1.0.300 `<queries>` za HMS Core je u SDK-u. Preporučen HMS Core (APK) ≥ 6.12.0.300.
- `com.huawei.agconnect:agcp` **1.9.6.300** i `agconnect-core` 1.9.6.300 (2026-05-20). Plugin id `com.huawei.agconnect`; može `apply plugin` ili `plugins {}`.
- `com.huawei.hms:base` 6.13.0.304 (tranzitivno kroz push; `HuaweiApiAvailability`).
- `com.huawei.hms:hmscoreinstaller` 6.13.0.304 — **ne dodajemo** (prompt za instalaciju HMS Core; Huawei kaže preskočiti ako app ide i na druge trgovine).
- Maven repo: `maven { url 'https://developer.huawei.com/repo/' }` — u `buildscript.repositories` i `allprojects.repositories`, **zadnji** po redu.

**Klijent**
- `agconnect-services.json` u `app/` (AGC → Project settings → General information). Ključevi: `client/app_id`, `client/client_id`, `client/client_secret`, `client/package_name`, `client/project_id`, `agcgw`, `region`.
- Token: `HmsInstanceId.getInstance(ctx).getToken(appId, "HCM")` na **radnoj niti** (`ApiException` pri neuspjehu, `null`/prazno moguće); `appId` = `client/app_id` → `AGConnectOptionsBuilder().build(ctx).getString("client/app_id")`. Rotacija: `HmsMessageService.onNewToken(token: String, bundle: Bundle)`. Token se mijenja samo nakon brisanja podataka/reinstalacije; „ne tražiti često”.
- Servis: `<service android:name=".X" android:exported="false"><intent-filter><action android:name="com.huawei.push.action.MESSAGING_EVENT"/></intent-filter></service>`; `onMessageReceived(RemoteMessage)` → `message.dataOfMap` / `message.data`. Notifikacija s `foreground_show=false` dolazi u `onMessageReceived` dok je app u prednjem planu (EMUI 9.1+).
- Detekcija: `HuaweiApiAvailability.getInstance().isHuaweiMobileServicesAvailable(ctx) == com.huawei.hms.api.ConnectionResult.SUCCESS`.
- ProGuard (Huawei službeno): `-ignorewarnings`, `-keepattributes *Annotation*,Exceptions,InnerClasses,Signature,SourceFile,LineNumberTable`, `-keep class com.huawei.hianalytics.**{*;}`, `-keep class com.huawei.updatesdk.**{*;}`, `-keep class com.huawei.hms.**{*;}` (minify je kod nas isključen; pravila ipak dodati).
- Android 13+: `POST_NOTIFICATIONS` runtime dozvola — već deklarirana.

**Server (REST)**
- Token: `POST https://oauth-login.cloud.huawei.com/oauth2/v3/token`, `application/x-www-form-urlencoded`, `grant_type=client_credentials&client_id=<OAuth client ID>&client_secret=<client secret>` → `{access_token, expires_in: 3600, token_type: "Bearer"}`. Flow control: 1000 tokena / 5 min — **cache-irati** i obnoviti ~60 s prije isteka.
- Slanje: `POST https://push-api.cloud.huawei.com/v1/[clientid]/messages:send`, `Content-Type: application/json; charset=UTF-8`, `Authorization: Bearer <access_token>`. `[clientid]` = OAuth 2.0 **client ID** (ne app_id). TLS ≥ 1.2.
- Tijelo: `{ "validate_only": false, "message": { "data": "<string, smije biti JSON>", "notification": {"title","body"}, "android": { "collapse_key": -1|0|1..100, "ttl": "86400s", "notification": { "title","body","channel_id","tag","notify_id":int,"importance":"LOW|NORMAL|HIGH","foreground_show":bool,"image","click_action":{"type":1|2|3,"intent":"intent://…;end","url":"https://…","action":"…"} } }, "token": ["…"] } }`. `click_action` je **obvezan** za Android notifikaciju; `type 1` = intent/action (barem jedno), `2` = HTTPS URL, `3` = otvori app. Data poruka = `data` bez `notification` i bez `android.notification`. Limiti: tijelo ≤ 4096 B (bez tokena), ≤ 1000 tokena po pozivu.
- Vjerodajnice su **po AGC aplikaciji**: token izdan aplikaciji A ne prolazi s OAuth klijentom aplikacije B (odgovor `80300007`). Zato backend ima dva para (§4.4) i bira ga po `push_devices.app_id`.
- Odgovor (HTTP 200): `{"code":"80000000","msg":"Success","requestId":"…"}`. `80100000` = djelomično, `msg` je JSON string `{"success":n,"failure":m,"illegal_tokens":["…"]}` → token u `illegal_tokens` je mrtav. `80300007` = svi tokeni nevažeći — **ili** token druge aplikacije / krivi par vjerodajnica; mrtav tek kad je nesklad isključen (§4.4). `80200001` OAuth greška / `80200003` token istekao → obnoviti access token, FAILED. `80300002` app nema pravo slanja, `80300008` prevelika poruka, `80300010` previše tokena, `80100001/80100003` loši parametri → FAILED (log). HTTP 401 → obnoviti token; 503 = flow control.
- Data poruke bez posebnog „high priority” odobrenja u AGC-u nisu zajamčene dok je app ubijen (EMUI power management). Live Update preko HMS-a je **best-effort** — zabilježiti, ne obećavati.

## 4. Arhitektura

### 4.1 Tok tokena (HMS)
1. `NativeShell`/`PushBootstrap` (Android, nakon prijave) zove `BelaHmsPush.isAvailable()` → `{ gms: boolean, hms: boolean }` (jedan poziv, rezultat u `platform/mobileServices.ts`).
2. `gms` → postojeća FCM grana nepromijenjena. `!gms && hms` → `BelaHmsPush.requestPermissions()` (`POST_NOTIFICATIONS`), `BelaHmsPush.getToken()` → `registerPushDevice({ token, platform: "huawei", locale })`. Listener `tokenReceived` ponovno registrira; sign-out briše po tokenu (postojeći `unregisterPushDevice`).
3. Backend `PushDeviceService` prihvaća `huawei`; red ostaje u `push_devices`.
4. `PushService.sendToUser` → `sendOneNative` grana po `platform`: `huawei` → `HmsSender.send`, inače `FcmSender.send`. Red čiji sender nije konfiguriran se **preskače** (ne briše). `canDeliver()` = web || fcm || hms.
5. `HmsSender` bira par vjerodajnica po `appId` reda (§4.4): `OK` → `markSeen`; `DEAD_TOKEN` → `deleteById`; `FAILED`/`DISABLED` → ostavi. Red aplikacije bez vlastitog para → `DISABLED` (preskače se, ne briše).
6. `LiveActivitySender`: `huawei` redovi dobivaju data poruku `{type:"bela_live_update", event, state}` preko `HmsSender.sendData(token, appId, data)`; Android/iOS grane nepromijenjene.

### 4.2 Native (Kotlin, `frontend/android/app/src/main/java/com/belaturniri/app/`)
- `HmsPushPlugin.kt` — `@CapacitorPlugin(name="BelaHmsPush", permissions=[POST_NOTIFICATIONS alias "notifications"])`: `isAvailable()`, `getToken()` (worker thread, `appId` iz AGConnectOptions; vraća `{token: string|null}`, nikad ne baca prema JS-u osim kad HMS nije dostupan → reject), `deleteToken()`, `checkPermissions`/`requestPermissions` (Capacitor obrazac), eventi `tokenReceived {token}` i `notificationReceived {title, body, data}`. Statički relay (`companion object` + `@Volatile` instanca) da servis može emitirati event kad plugin živi.
- `BelaHmsMessageService.kt : HmsMessageService` — `onNewToken` → relay; `onMessageReceived` → ako `data.type == "bela_live_update"` → ista logika kao u `BelaMessagingService` (izvući u zajednički `LiveUpdateMessages.kt` objekt koji oba servisa zovu), inače relay `notificationReceived` (foreground slučaj, `foreground_show=false`).
- GMS detekcija: `GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(ctx) == ConnectionResult.SUCCESS` — treba `implementation "com.google.android.gms:play-services-base:18.11.1"` (runtime-scope tranzitiv nije na compile classpathu). HMS: `HuaweiApiAvailability` iz `com.huawei.hms:base` (tranzitivno kroz `push`).
- `MainActivity.java`: `registerPlugin(HmsPushPlugin.class)`.
- Manifest: servis (gore) + bez `push_kit_auto_init_enabled` (eksplicitni `getToken`).
- Gradle: root repo + `classpath 'com.huawei.agconnect:agcp:1.9.6.300'`; app `implementation 'com.huawei.hms:push:6.13.0.301'`, `play-services-base`, meko `apply plugin: 'com.huawei.agconnect'` iza google-services bloka. `proguard-rules.pro`: Huawei pravila + keep za nove klase.
- `.gitignore` (oba projekta): `agconnect-services.json`. `create-games-native.sh`: `rm -f android-games/app/agconnect-services.json` + stavka u „leftovers”.
- `android-games/` nije u gitu i ne regenerira se bez `--force`: nove/izmijenjene datoteke **ručno** kopirati uz `sed` paketa (`com.belaturniri.app`→`games.bela.app`), inače games build nema HMS.

### 4.3 Frontend (`frontend/src/`)
- `platform/hmsPushPlugin.ts` — `registerPlugin<BelaHmsPushPlugin>("BelaHmsPush")`, default export, lazy kroz `native.ts` `nativeHmsPush()` (isti uzorak kao `liveActivityPlugin.ts`).
- `platform/mobileServices.ts` — `{ gms, hms }` store: default `{gms:true,hms:false}` na webu/iOS-u; na Androidu se puni jednim pozivom (`probeMobileServices()` iz `NativeShell`), `useMobileServices()` na `useSyncExternalStore`, `hasGoogleServices()` za ne-React kod.
- `PushBootstrap.tsx` — HMS grana (§4.1), `api/push.ts` platform union `"ios" | "android" | "huawei"`.
- `NativeShell.tsx` — na Androidu bez GMS-a: `createChannel` ne ide kroz Firebase plugin (plugin bi mogao raditi, ali kanal radi i `LiveGameNotification.ensureChannel`); `notificationReceived` s HMS plugina → isti toast. Tap → postojeći `appUrlOpen` (D5).
- `SocialAuthButtons.tsx` — Google gumb se ne renderira kad `isNative && platform==="android" && !gms`. Pokriva LoginPage, RegisterPage, GuestOnboarding.
- Nema novih korisničkih stringova.

### 4.4 Backend (`backend/`)
- `services/HmsSender.java` — `@ApplicationScoped`, **dva para vjerodajnica** (`Optional<String>`, kao VAPID): `push.hms.client-id`/`client-secret` za Bela Turniri (`com.belaturniri.app`) i za svaki red s `app_id` null/nepoznat (ponašanje prije podjele), `push.hms.games.client-id`/`client-secret` za Belot Games (`games.bela.app`, **bez** fallbacka na glavni par — games token s glavnim parom ionako pada). Svaki par ima svoj access-token cache, backoff i send URL (`/v1/{clientId}/…`). `isEnabled()` = barem jedan par postavljen; red aplikacije bez para → `DISABLED`. Vraća `FcmSender.Result` (reuse). `send(token, appId, PushPayload)` → notifikacija; `sendData(token, appId, Map<String,String>)` → data poruka. `HttpClient` 8 s, token cache (`expires_in` − 60 s), jedan refresh na 401/80200001/80200003, nikad ne baca. Transport iza package-private sučelja radi unit testa bez mreže.
- **`80300007` ne briše naslijepo** (2026-11-11): Huawei ga vraća i za mrtav token i za token druge aplikacije / krivi par (npr. games par upisan u `HMS_CLIENT_*`) — brisanje bi tada svakim pushom brisalo sve redove te aplikacije, a oni se pri sljedećem startu ponovno registriraju. `DEAD_TOKEN` samo kad je red s poznatim paketom (`KNOWN_APP_IDS`, dakle poslan s parom svoje aplikacije) **i** taj par je u ovom JVM-u već imao uspješno slanje (`80000000`) — tada nesklad nije moguć. Inače `FAILED` + WARN s `requestId`, red ostaje. Posljedica: mrtav token reda bez `app_id` se ne čisti preko `80300007` (samo odjava/brisanje računa/`illegal_tokens`).
- `PushService`, `LiveActivitySender`, `PushDevice.PLATFORM_HUAWEI`, `PushDeviceService.PLATFORMS`.
- Config: `push.hms.client-id=${HMS_CLIENT_ID:}`, `push.hms.client-secret=${HMS_CLIENT_SECRET:}`, `push.hms.games.client-id=${HMS_GAMES_CLIENT_ID:}`, `push.hms.games.client-secret=${HMS_GAMES_CLIENT_SECRET:}`, `push.hms.android-channel-id` = isti `bela` (reuse `push.fcm.android-channel-id`), `push.hms.deep-link-base=${APP_PUBLIC_BASE_URL}`-derived za intent URI. `docker-compose.prod.yaml`, `.env.example`, `DEPLOY.md` §„Native push (Huawei Push Kit)”.
- Testovi: `HmsSenderTest` (stub transport: OK / 80100000 s našim tokenom / 80300007 / 80200003 pa refresh / timeout), `PushDeviceControllerTest` (`huawei` prolazi, `windows` i dalje 400), `PushServiceHmsRoutingTest` ili proširenje `FcmSenderTest` uzorka s `QuarkusMock` (huawei red ide u HMS stub, android red u FCM stub, mrtav HMS token briše red).

## 5. Intent URI za tap (D5) i `app_id`

Backend mora znati **koji paket** drži token da bi složio intent. Zato
`PUT /push/device` dobiva opcionalno polje `appId` (max 64; Capacitor
`App.getInfo().id`, tj. `games.bela.app` ili `com.belaturniri.app`) i
`push_devices` novi nullable stupac `app_id varchar(64)` (changeset
`2026-10-29-push-devices-app-id`). Frontend ga šalje za **sve** native
registracije (ios/android/huawei); FCM ga danas ne koristi.

`HmsSender` gradi `click_action` ovako:
- `app_id` poznat i `payload.url` je SPA put → `{ "type": 1, "intent":
  "intent://<host><url>#Intent;scheme=https;package=<app_id>;end" }`,
  gdje je `<host>` `bela.games` za `games.bela.app`, inače host iz
  `APP_PUBLIC_BASE_URL` (`bela-turniri.com`). `MainActivity` već ima
  `VIEW` + `BROWSABLE` + `https` filter za te hostove, pa Android otvara
  aktivnost s `Intent.data` = puni URL → Capacitor `appUrlOpen` →
  `NativeShell.openInApp` (i `leavesThisApp` preusmjerava rute koje taj
  shell nema).
- inače → `{ "type": 3 }` (samo otvori app).

## 6. AppGallery objava — koraci za vlasnika

1. **Huawei Developer račun** (developer.huawei.com): registracija + verifikacija identiteta (osobna iskaznica, 1–2 dana; za „Individual” račun objava igara je dopuštena).
2. **AGC projekt** „Belot Games”: My projects → Add project → Add app: paket `games.bela.app`, kategorija Game → Card, zadani jezik en, zemlje: sve. Po želji i `com.belaturniri.app` kao druga app u istom projektu.
3. **Project settings → General information**: *Data processing location* = **Germany** (EU korisnici; mijenja se samo uz gašenje Push Kita); **SHA-256 certificate fingerprint** = `keytool -list -v -keystore <release keystore>` (naš upload ključ — AppGallery build potpisujemo **sami**, APK bez AppGallery App Signinga). Preuzeti `agconnect-services.json` → `frontend/android-games/app/` (gitignored!). Zapisati **OAuth 2.0 client ID + client secret** (isti ekran) → `.env.prod` `HMS_GAMES_CLIENT_ID`, `HMS_GAMES_CLIENT_SECRET` (**ne** `HMS_CLIENT_*` — taj par je za Bela Turniri, korak 10).
4. **Grow → Push Kit → Enable now**; u *Settings* ostaviti receipt isključen.
5. Build: `cd frontend && npm run build:native:games && cd android-games && ./gradlew assembleRelease -PbelaVersionCode=N -PbelaVersionName=x.y.z` → `app/build/outputs/apk/release/app-release.apk` (isti `versionCode` kao Play; AppGallery traži monotoni rast po trgovini).
6. **assetlinks.json** (`ops/well-known-games/`): drugi unos u `sha256_cert_fingerprints` = SHA-256 upload ključa (Play koristi Play App Signing ključ, AppGallery naš upload ključ — dva različita otiska).
7. **Testiranje bez emulatora**: AGC → Quality → **Cloud Debugging** (besplatni udaljeni pravi Huawei uređaji, 60 min sesije) — jedini način da se vidi HMS put; Android emulator nema HMS Core. Provjeriti: prijava e-mailom, Apple prijava, Google gumb skriven, token stigne (`push_devices.platform='huawei'`), test push iz AGC konzole (Push Kit → Add notification → token) i iz backenda, tap otvara sobu, Live Update notifikacija.
8. **Listing**: ikona 216×216 PNG, 4–8 screenshotova po jeziku (hr/en/sl/sr), opis (reuse `docs/store/aso/`), privacy policy URL, dobna oznaka (AppGallery ima vlastiti upitnik: kartaška igra bez stvarnog novca → 3+/12+ ovisno o „simulated gambling” odgovoru; vidi `docs/store/age-rating.md`), *App Review Notes* kao za Play (`docs/store/review-notes.md`).
9. **Review**: Huawei traži da app radi bez GMS-a (gumb Google prijave ne smije se pojaviti ili ne smije pucati), da privacy policy postoji, da nema Play-only poveznica. Odbijanja su obično zbog crash-a bez GMS-a i nedostajuće politike privatnosti.
10. Bela Turniri (`com.belaturniri.app`) na AppGallery: isti postupak, drugi `agconnect-services.json` u `frontend/android/app/`; njegov OAuth client ID + secret → `.env.prod` `HMS_CLIENT_ID`, `HMS_CLIENT_SECRET`.

## 7. Rizici / ograničenja

- **Nema HMS-a u emulatoru** → runtime se provjerava samo Cloud Debuggingom (§6.7). Emulator pokriva: regresija FCM grane, `isAvailable()` → `{gms:true,hms:false}`.
- `@capacitor-firebase/authentication` pri initu gradi `GoogleAuthProviderHandler` (`GoogleSignIn.getClient`) — na uređaju bez GMS-a ne bi smjelo baciti pri konstrukciji, ali **nije provjereno**; ako puca, `providers` u `capacitor.config.ts` mora postati runtime odluka (plugin to ne podržava → fork plugina). Provjeriti prvi na Cloud Debuggingu.
- HMS data poruke dok je app ubijen: best-effort bez „high priority” odobrenja → Live Update preko HMS-a može kasniti.
- Dva otiska potpisa (Play App Signing vs. naš upload ključ) → `assetlinks.json` s oba; iOS nema ekvivalent.
- `android-games/` nije u gitu: svaka native izmjena mora se ručno prenijeti (ili `--force` regeneracija + ručni leftovers).
- Huawei token nema rok, ali `80300007` dolazi i kad **paket/app_id** u AGC-u ne odgovara — zato se na njega briše tek nakon prvog uspješnog slanja istim parom (§4.4); do tada WARN s `code` + `requestId`, red ostaje.
- `client_secret` u `agconnect-services.json` ulazi u APK (kao i kod svih HMS appova) — Huawei to zna; ne koristiti ga ni za što drugo osim Push Kita.

## 8. Verifikacija (što mora proći prije commita)

- `cd frontend && npx tsc -b && npm run lint` — 0 grešaka (5 postojećih upozorenja).
- `cd frontend/android && ./gradlew assembleDebug -q` i isto u `android-games` (nakon ručnog prijenosa datoteka).
- `cd backend && ./mvnw test -Dtest='HmsSenderTest,PushDeviceControllerTest,FcmSenderTest,LiveActivitySenderTest,PushEndpointValidatorTest'` (docker Postgres mora biti gore).
- Emulator (BelaTablet36, Google APIs): app se diže, `BelaHmsPush.isAvailable()` vraća `{gms:true, hms:false}`, PushBootstrap ide FCM granom (bez `google-services.json` i dalje tiho).
