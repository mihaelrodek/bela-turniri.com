# Priprema za AppStore, Google Play i AppGallery

> **Naziv aplikacije (2026-10-12): Belot Games** (`games.bela.app`, web
> bela.games / belot.games). Raniji radni naziv "Bela Online" više se ne
> koristi. Gotovi tekstovi za trgovine — nazivi, podnaslovi, ključne riječi,
> opisi u hr/en/de/sl/sr, plan screenshotova, dobna oznaka i Data safety za
> games aplikaciju — su u paketu **[`store/aso/`](store/aso/)**:
>
> - [`store/aso/app-store.md`](store/aso/app-store.md) — App Store Connect, po lokalizaciji, s brojem znakova
> - [`store/aso/google-play.md`](store/aso/google-play.md) — Play Console listing, IARC, Data safety
> - [`store/aso/aso-strategy.md`](store/aso/aso-strategy.md) — ključne riječi, naziv, lokalizacije, prompt za ocjenu, lansiranje
>
> Gdje se ovaj dokument i paket razilaze, **vrijedi paket** (noviji je i
> provjeren u kodu).

## 1. Opis aplikacije

**Hrvatski:**
"Belot Games" je mobilna aplikacija za igru belota — tradicionalne kartaške igre bez ulaganja novca. Korisnici igraju s drugim igračima ili botima u javnom lobiju ili privatnim sobama s kodom. Aplikacija uključuje tablicu za ocjenjivanje ("blok"), fiksne emoji reakcije za komunikaciju, profil igrača, ocjenu pouzdanosti (karma) i nativne mogućnosti poput push obavijesti i haptic povratne informacije.

**English:**
"Belot Games" is a mobile app for playing belot — a traditional trick-taking card game with no money wagering. Users play against other players or bots in a public lobby or private code-protected rooms. The app includes a scorepad ("blok"), fixed emoji reactions for communication, player profiles, a reliability karma score, and native features such as push notifications and haptic feedback.

---

## 2. App Review Notes

**For Apple and Google reviewers:**

Belot Games is a free, multiplayer card game application based on belot, a traditional trick-taking card game. **No real money wagering occurs.** The app is purely recreational with no in-app purchases, no ads, and no tracking or analytics.

**Communication:** The app contains no text-based chat, user-generated content forums, or messaging. User-generated content is limited to a filtered display name (max 16 characters) and an avatar image; fixed emoji reactions only; no free-text communication. Room names are auto-generated unless the room creator types one. **Report and block (in the game):** in a room's lobby, every other human player's seat row has a "⋮" menu with "Prijavi igrača" (Report player — a reason and an optional note, reviewed by the operator in an admin queue) and "Blokiraj" (Block — the two players no longer see each other's reactions, the blocker no longer sees the other's uploaded photo, the blocked player's tables are hidden from the lobby and they cannot be seated at the same table; blocks can be undone in the game settings). This works for guests and signed-in players alike. Profiles can also be reported and blocked from the profile page. A typed room name passes the same word filter as player names.

**Account management:** Users can delete their account from the in-app profile section. A public account deletion page is available at https://bela.games/brisanje-racuna.

**Sign-in:** The app supports email/password (Firebase), Google Sign-In, Apple Sign-In, and guest play.

**Native features:** Push notifications (for game invitations and game starts), iOS Live Activity / Dynamic Island and Android 16 Live Updates (game in progress—visible when the phone is locked or the app is backgrounded; to see them: start a game against bots from the lobby and lock the phone or leave the app), haptic feedback, and deep linking for room invitations.

**Statistics note:** player statistics count only games with real people on both teams; a game against bots only (including a quick game against bots) does not change the statistics on the profile. This is intended, not a bug.

**Demo access:**  
No account is needed: on the first screen tap **"Igraj odmah kao gost"** (Play now as guest), enter any name and pick an avatar — that opens the full app (lobby, create a table, add bots, play a complete game, reactions, settings). Signing in is only needed to keep statistics across devices and to try account deletion (Profile → Settings → "Brisanje računa"); **Sign in with Apple** with any Apple ID works for that.  
To see **Report / Block**: create a table, then open it from a second device or browser as a second guest (share the 4-digit code) — the "⋮" menu appears next to the other player's seat row.  
[Owner: if you also want to give a demo email/password, put it only in the App Store Connect / Play Console reviewer fields — never in the repo.]

---

## 3. Apple App Store

| Smjernica | Tema | Odgovor / Dokaz | Status |
|-----------|------|-----------------|--------|
| 1.2 | Korisnici u nadzoru | Korisnički generirani sadržaj ograničen na filtrirano ime profila (maks 16 znakova) i sliku profila. Fiksne emoji reakcije samo, bez slobodnog teksta. **Prijava** („Prijavi igrača": razlog + napomena → administratorski red „Prijave") i **blokada** („Blokiraj": skriva reakcije i fotografiju, sobe blokiranog i sprječava zajednički stol) u ⋮ izborniku uz svakog drugog igrača u sobi, i za goste (2026-10-12); profil se prijavljuje/blokira i na stranici profila. Uvjeti korištenja zabranjuju neprimjeren sadržaj; kontakt /kontakt. | ☐ |
| 2.1 | Sigurnost korisnika (djeca) | Račun otvara samostalno osoba od 16 godina, mlađi uz privolu roditelja ili skrbnika (Uvjeti korištenja); igranje kao gost bez dobnog ograničenja; sadržaj 4+. Fiksne emoji reakcije, bez slobodnog teksta. | ☐ |
| 2.3 | Preciznost podataka | Sve informacije o igri su točne. Belot je tradicionalna kartaška igra. | ☐ |
| 2.5.1 | Privatnost — prikupljanje podataka | Prikupljamo: e-mail, ime, user ID, sliku profila, token za push. Samo za funkcionalnost aplikacije. | ☐ |
| 2.5.2 | Privatnost — korištenje podataka | Podaci se ne koriste za praćenje. Dostupna je Politika privatnosti: https://bela.games/privatnost | ☐ |
| 2.5.3 | Privatnost — treće strane | Brisanje računa dostupno javno: https://bela.games/brisanje-racuna | ☐ |
| 3.1.1 | Plaćanja | Nema IAP, nema plaćanja. Igra je potpuno besplatna. | ☐ |
| 4.2 | Minimalna funkcionalnost — nije samo web-omotač | Nativne funkcije: push obavijesti, Live Activity / Dynamic Island i Live Update za partiju u tijeku, haptika, duboke poveznice, rad bloka bez mreže. | ☐ |
| 4.5.4 | VPN i proxy | Aplikacija koristi standardne veze. Nema posebnih VPN zahtjeva. | ☐ |
| 4.8 | Zakonski zahtjevi | Dostupni su Uvjeti korištenja: https://bela.games/uvjeti | ☐ |
| 5.1.1 | Igranje / Igre | Nije igra na sreću. Nema novčanih uloga. | ☐ |
| 5.1.1(v) | Simulirana igra na sreću | Ne sadrži simuliranu igru na sreću ili klađenje. | ☐ |
| 5.1.2 | Контест и darivanja | Nema natjecanja ili darivanja. | ☐ |
| 5.3 | Ponašanje korisnika | Fiksne emoji reakcije samo, bez slobodnog teksta; igrača se može prijaviti i blokirati (blokada uklanja i njegove reakcije). | ☐ |
| **Upitnik o godinama** | | |
| Simulirana igra na sreću ili klađenje | Ne | | ☐ |
| Sadržaj koji stvaraju korisnici | Ograničeno — samo imena profila | | ☐ |
| Neograničen web pristup | Ne | | ☐ |
| Zdravlje i fitness (van edukativnog konteksta) | Ne | | ☐ |
| Konzumiranje alkohola, duhana ili droga | Ne | | ☐ |
| Nasilje ili užasavajući sadržaj | Ne | | ☐ |
| **Nutrition Label** | | |
| Tipovi podataka | E-mail, ime, user ID, slika profila, token za push | Samo za funkcionalnost | ☐ |
| Связана с identifikacijom | E-mail, ime, user ID | Funkcionalnost | ☐ |
| Povezana s komercijalnim informacijama | Ne | — | ☐ |
| Povezana s lokacijom | Ne | — | ☐ |
| Povezana s osjetljivošću | Ne | — | ☐ |
| Praćenje | Ne | — | ☐ |
| Kontakti | Ime, e-mail za podršku | https://bela.games/kontakt | ☐ |
| Izvozna sukladnost | provjeriti | | ☐ |

---

## 4. Google Play Store

| Tema | Zahtjev | Odgovor | Status |
|------|---------|---------|--------|
| **Target SDK** | Android 36 (minimum Google Play zahtjev od 2026-08-31) | targetSdk = 36 | ☐ |
| **Deklaracije dozvola** | Samo potrebne dozvole | Push obavijesti (POST_NOTIFICATIONS, POST_PROMOTED_NOTIFICATIONS). Kamera i fotografije samo preko sistemskog odabira slike za avatar. Nema lokacije ni mikrofona. | ☐ |
| **Sigurnost podataka** | Sve vrste podataka popunjene | E-mail, ime, user ID, slika profila, token za push. Namjena: samo funkcionalnost. | ☐ |
| **Brisanje računa** | URL dostupan | https://bela.games/brisanje-racuna | ☐ |
| **Sadržaj** | Upitnik završen | Bez nasilja, bez seksualnog sadržaja, bez droga, bez alkohola van konteksta | ☐ |
| **Igre na sreću** | Odgovor na pitanje | Nije igra na sreću. Nema novčanih uloga ili klađenja. | ☐ |
| **UGC politika** | Odgovor | User-generated content limited to filtered display name (max 16 characters) and avatar image; fixed emoji reactions only; no free-text communication. Room names auto-generated unless the creator types one. In-app Report and Block for every other player in a room (guests too) and on profiles; reports go to an operator queue. | ☐ |
| **Demo pristup** | Logiranje ili gostovanje | Da — „Igraj odmah kao gost" otvara cijelu igru bez računa (provjereno u kodu 2026-10-12: `frontend/src/game/components/GameIdentityGate.tsx`, gostov `hello` u `game/packages/server/src/auth.ts`). Račun samo za statistiku i probu brisanja računa. | ☐ |
| **Zatvoreno testiranje** | Za nove račune nakon 2023-11-13 | Ako je novi račun: 12+ testera, 14 dana prije proizvodnje | ☐ |
| **Provjera razvojnog računa** | Google Developer | Potrebna je provjera identiteta (Googlov odn. lokalnog tijela) | ☐ |

---

## 5. Materijali koje vlasnik mora pripremiti

### Screenshots, grafika i tekst

Zamijenjeno paketom `store/aso/`:
- screenshotovi (veličine, redoslijed, natpisi po jeziku): `store/aso/app-store.md` §8 i `store/aso/google-play.md` §6;
- ikona i feature graphic (brief): `store/aso/google-play.md` §6.1–6.2;
- naziv, podnaslov, kratki/dugi opis i ključne riječi (hr, en, de, sl, sr): `store/aso/app-store.md` §1–5 i `store/aso/google-play.md` §1–5.

### URL-ovi
- **Podrška**: https://bela.games/kontakt
- **Privatnost**: https://bela.games/privatnost
- **Uvjeti**: https://bela.games/uvjeti
- **Brisanje računa**: https://bela.games/brisanje-racuna

---

## 6. Česti razlozi odbijanja i zaštita

1. **Igre na sreću ili simulirana klađenja** — Aplikacija jasno nema novčanih uloga. Odmah je jasno u upitnicima.
2. **Nejasna privatnost** — Politika privatnosti je dostupna i opisuje samo potrebne podatke.
3. **Brisanje računa nije dostupno** — Dostupna je javna stranica i opcija u aplikaciji.
4. **Chat ili UGC rizik** — Nema chat-a, samo fiksne emoji reakcije, imena profila (filtrirana za nametljive nazive) i profilne slike. Svakog drugog igrača u sobi može se prijaviti i blokirati (⋮ uz red sjedala, i kao gost); prijave dolaze u administratorski red.
5. **Niskokvalitetni screenshot-i ili opis** — Trebaju biti professionalni i detaljni, bez marketinškog praznog teksta.

## 7. Huawei AppGallery

Za Huawei telefone bez Google servisa (od 2019., EMUI 12–15). Isti APK/AAB
ide i na Google Play i na AppGallery (bez product flavora); HMS SDK je u
paketu, a runtime bira Push Kit kad GMS nije dostupan. Koraci za vlasnika
su u `docs/HUAWEI.md §6`:

1. Huawei Developer račun + verifikacija identiteta
2. AGC projekt i aplikacija (`games.bela.app`)
3. SHA-256 upload ključa i lokacija obrade podataka: Njemačka
4. `agconnect-services.json` u `frontend/android-games/app/` (tajna, gitignored)
5. OAuth client ID i secret u `.env.prod` kao `HMS_CLIENT_ID` / `HMS_CLIENT_SECRET`
6. Push Kit: Enable now
7. `assembleRelease` APK za AppGallery
8. Drugi SHA-256 (upload ključ) u `ops/well-known-games/assetlinks.json`
9. Cloud Debugging test na pravom uređaju
10. Listing: ikona 216×216, screenshotovi, opis, privacy policy URL

Rizici pri recenziji: aplikacija ne smije srušiti na uređaju bez GMS-a (Google
gumb se na njemu ne prikazuje), a privacy policy URL mora biti dostupan
(`https://bela.games/privatnost`).

---

**Napomena:** Dokument je sastavljen iz zadanih činjenica; sve označeno 'provjeriti' treba potvrditi prije predaje.
