# App Store Connect — Belot Games (iOS, `games.bela.app`)

Paket teksta spreman za lijepljenje u App Store Connect, po lokalizaciji.
Sve brojke znakova izračunate su skriptom (Python `len()` = Unicode znakovi,
isto kako broji App Store Connect); kod polja *Keywords* naveden je i broj
UTF-8 bajtova, jer ASC kod dijakritika i ćirilice zna brojati bajtove — svako
polje je ispod 100 **i** po bajtovima, pa prolazi u oba slučaja.

Povezano: [`google-play.md`](google-play.md), [`aso-strategy.md`](aso-strategy.md),
privatnost [`../app-store-privacy.md`](../app-store-privacy.md), dobna oznaka
[`../age-rating.md`](../age-rating.md), napomene za recenziju
[`../review-notes.md`](../review-notes.md).

> **Pravila koja vrijede za sve tekstove ispod** (provjereno pri pisanju):
> - nema "najbolji", "#1", "top", "br. 1" ni usporedbe s konkurencijom;
> - nema riječi *casino, poker, bet, chips, jackpot, ulog za novac* (v.
>   `BELA-GAMES-NATIVE.md` §7.2);
> - App Store tekst **ne spominje Android** (Apple 2.3.10) — Live Updates na
>   Androidu spominju se samo u `google-play.md`;
> - Live Activity radi samo **prijavljenim** igračima (server ga ne šalje gostu,
>   `game/README.md` §3.4) — tekst to kaže, da recenzent ne prijavi "ne radi";
> - riječi iz naziva i podnaslova **ne ponavljaju se** u Keywords (Apple ih već
>   indeksira i kombinira među poljima: "Bela" iz naziva + "blok" iz
>   podnaslova = pokriva upit "bela blok").

---

## 0. Zajednička polja (nisu po jeziku)

| Polje | Vrijednost |
|---|---|
| Bundle ID | `games.bela.app` |
| SKU | `bela-games-ios` |
| Primarni jezik | **Croatian** (v. `aso-strategy.md` §3 — zašto hrvatski, a ne engleski) |
| Primary category | **Games** → podkategorija **Card** |
| Secondary category | **Games** → **Board** |
| Cijena | Free |
| Dostupnost (Pricing and Availability) | **sve zemlje** — odluka vlasnika 2026-10-12 (revidirana: Bugarska se ne isključuje, vidi `aso-strategy.md` §1) |
| In-App Purchases | nema |
| Copyright | `2026 Mihael Rodek` (ili ime pravne osobe koja objavljuje) |
| Support URL | `https://bela.games/kontakt` |
| Marketing URL | `https://bela.games` |
| Privacy Policy URL | `https://bela.games/privatnost` |
| Uvjeti (u opis/EULA po želji) | `https://bela.games/uvjeti` |
| Brisanje računa (za recenziju) | u aplikaciji: Profil → Obriši račun; web: `https://bela.games/brisanje-racuna` |

> Support/Privacy URL moraju odgovarati na **bela.games** (ne bela-turniri.com):
> prije predaje otvori sva tri u pregledniku i provjeri da games ljuska vraća
> stranicu, a ne preusmjerenje na glavni site.

---

## 1. Hrvatski (primarni jezik)

**Naziv (Name)** · limit 30 · **24/30** znakova
```
Belot Games: Bela online
```

**Podnaslov (Subtitle)** · limit 30 · **30/30** znakova
```
Kartanje s prijateljima i blok
```

**Ključne riječi (Keywords)** · limit 100 · **87/100** znakova, 94 B UTF-8
```
belote,belotte,mađarice,madjarice,karte,kartaška,igre,botovi,zapisnik,bodovi,adut,белот
```
Pokriveno nazivom/podnaslovom i zato izostavljeno: *belot, games, bela, online,
kartanje, prijateljima, blok*.

**Promotivni tekst (Promotional Text)** · limit 170 · **140/170** znakova
```
Bela s ekipom u par dodira: otvori privatnu sobu, pošalji šifru i kartajte. Prazna mjesta popune botovi. Besplatno, bez oglasa i bez kupnji.
```

**Opis (Description)** · limit 4000 · **1980/4000** znakova
```
Belot Games je bela (belot) na mobitelu: besplatno, bez oglasa i bez kupnji u aplikaciji. Otvori stol, pošalji prijateljima šifru i kartajte kao za pravim stolom. Ako fali igrač, prazno mjesto popuni bot pa partija kreće odmah.

IGRAJ S PRIJATELJIMA
• Privatna soba sa šifrom ili poveznicom — sjedaju samo oni koje pozoveš
• Javni lobi kad tražiš društvo
• Botovi popune prazna sjedala; možeš igrati i sam protiv tri bota
• Ako ti pukne veza, sjedalo te čeka da se vratiš za stol

BELA KAKVA SE IGRA KOD NAS
• Mađarice kao za stolom — klasične, moderne ili vektorske; po želji i francuske karte
• Igra se do 501, 701 ili 1001, na prolaz ili na dosta; za kratku partiju tu je Brza 163
• Zvanja, bela i belot po pravilima koja se igraju u Hrvatskoj
• Brze emoji reakcije za stolom umjesto chata

BLOK ZA PARTIJU UŽIVO
• Digitalni blok za bodovanje kad kartate za pravim stolom
• Radi bez interneta i bez prijave
• Upisuješ bodove, zvanja i štiglje, a blok zbraja i pamti tko dijeli
• Zapisnik podijeliš poveznicom s ostalima za stolom

PARTIJA NA ZAKLJUČANOM ZASLONU
• Prijavljeni igrači vide rezultat i tko je na potezu u Live Activityju i na Dynamic Islandu, bez otvaranja aplikacije

NAUČI KARTATI BELU
• Kratke lekcije: boje, jačina karata, adut, zvanja i bodovanje
• Probna partija s botovima dok ne uhvatiš ritam

STATISTIKA I KARMA
• Partije i pobjede protiv drugih igrača, po kategoriji (partije sa samim botovima se ne broje)
• Karma pokazuje koliko pouzdano netko odigra partiju do kraja, pa znaš s kim sjedaš

BEZ NOVCA I BEZ OGLASA
Belot Games je društvena kartaška igra. Nema uloga, žetona, kupnji ni oglasa. Igraj kao gost ili se prijavi (Apple, Google ili e-mail) da ti se statistika čuva na svim uređajima. Račun možeš obrisati u profilu, u aplikaciji.

Isti račun vrijedi i na bela-turniri.com, gdje se objavljuju turniri u beli.

Jezici: hrvatski, slovenski i engleski.

Pitanja i prijedlozi: https://bela.games/kontakt
Uvjeti korištenja: https://bela.games/uvjeti
```

**Što je novo (What's New) — 1.0** · limit 4000 · **255/4000** znakova
```
Prva verzija Belot Gamesa: online bela s prijateljima i botovima, privatne sobe sa šifrom, mađarice i francuske karte, blok koji radi bez interneta, lekcije za početnike i Live Activity za partiju u tijeku. Javi nam što ti fali: https://bela.games/kontakt
```

---

## 2. English (U.K.) — i English (U.S.), Australia, Canada

Isti tekst kopiraj u **sve četiri** engleske lokalizacije (U.K., U.S.,
Australia, Canada). Razlog: lokalizacija koje nema pada na **primarni jezik
(hrvatski)**, pa bi korisnik u Kanadi ili Australiji inače vidio hrvatski
opis. Jedino se **Keywords razlikuju** između U.K. i U.S. (v. dolje) — U.K. je
lokalizacija koju čitaju balkanski storefrontovi, U.S. je dijaspora u SAD-u.

**Name** · limit 30 · **27/30** znakova
```
Belot Games: Bela Card Game
```

**Subtitle** · limit 30 · **28/30** znakova
```
Online with friends and bots
```

**Keywords — English (U.K.)** (balkanski storefrontovi, Irska) · limit 100 · **84/100** znakova, 99 B UTF-8
```
belote,belotte,blok,karte,kartanje,kartaska,igra,madjarice,mađarice,белот,бела,карте
```

**Keywords — English (U.S.), Australia, Canada** (dijaspora) · limit 100 · **92/100** znakova, 97 B UTF-8
```
belote,belotte,blok,scorepad,score,madjarice,hungarian,deck,multiplayer,karte,kartanje,белот
```
Izostavljeno jer je u nazivu/podnaslovu: *belot, games, bela, card, game,
online, with, friends, and, bots*.

**Promotional Text** · limit 170 · **149/170** znakova
```
Open a private room, send your friends the code and deal. Bots fill any empty seat, so the game starts right away. Free, no ads, no in-app purchases.
```

**Description** · limit 4000 · **2143/4000** znakova
```
Belot Games brings Bela (Belot, Belote) to your phone: free, with no ads and no in-app purchases. Open a table, send your friends the code and play the way you do at a real table. Missing a fourth player? A bot takes the empty seat and the game starts right away.

PLAY WITH FRIENDS
• Private rooms with a code or a link, so only the people you invite can sit down
• A public lobby when you are looking for a game
• Bots fill empty seats, or play on your own against three bots
• Lost your connection? Your seat is held while you come back

BELA AS IT IS PLAYED IN THE BALKANS
• Hungarian-pattern cards (mađarice) in classic, modern or vector style, or a French deck if you prefer
• Play to 501, 701 or 1001, with the play-out or cutoff rule, or a short Quick 163 game
• Declarations, bela and belot scored the Croatian way
• Quick emoji reactions at the table instead of a chat

SCORE PAD FOR REAL-LIFE GAMES
• A digital score pad (blok) for the game you play at a real table
• Works offline and without an account
• Enter points, declarations and capots; the pad adds them up and tracks who deals
• Share the score sheet with the table as a link

YOUR GAME ON THE LOCK SCREEN
• Signed-in players see the score and whose turn it is in a Live Activity and on the Dynamic Island, without opening the app

LEARN TO PLAY BELA
• Short lessons: suits, card strength, trumps, declarations and scoring
• A practice game against bots until you get the hang of it

STATS AND KARMA
• Games and wins against other players, per category (games against bots only do not count)
• Karma shows how reliably a player finishes their games, so you know who you are sitting down with

NO MONEY, NO ADS
Belot Games is a social card game. There are no stakes, no chips, no purchases and no ads. Play as a guest, or sign in with Apple, Google or email to keep your stats on every device. You can delete your account from your profile inside the app.

The same account works on bela-turniri.com, where Bela tournaments are listed.

Languages: Croatian, Slovenian and English.

Questions and feedback: https://bela.games/kontakt
Terms of use: https://bela.games/uvjeti
```

**What's New — 1.0** · limit 4000 · **265/4000** znakova
```
The first release of Belot Games: online Bela with friends and bots, private rooms with a code, Hungarian and French decks, an offline score pad, lessons for beginners and a Live Activity for the game in progress. Tell us what is missing: https://bela.games/kontakt
```

---

## 3. German (Deutsch)

Dijaspora u Njemačkoj, Austriji i Švicarskoj ima telefon najčešće na
njemačkom; njemački storefront indeksira njemačku i (prema javnim ASO
tablicama) U.K. englesku lokalizaciju, pa njemački Keywords nosi i hrvatske
riječi koje ljudi tamo tipkaju.

**Name** · limit 30 · **29/30** znakova
```
Belot Games: Bela Kartenspiel
```

**Subtitle** · limit 30 · **28/30** znakova
```
Online mit Freunden und Bots
```

**Keywords** · limit 100 · **91/100** znakova, 98 B UTF-8
```
belote,belotte,blok,karten,kartanje,karte,madjarice,mađarice,ungarische,punkte,zähler,белот
```
Izostavljeno (u nazivu/podnaslovu): *belot, games, bela, kartenspiel, online,
mit, freunden, und, bots*.

**Promotional Text** · limit 170 · **136/170** znakova
```
Privaten Raum öffnen, Code an Freunde schicken, los geht’s. Freie Plätze übernehmen Bots. Kostenlos, ohne Werbung und ohne In-App-Käufe.
```

**Description** · limit 4000 · **2184/4000** znakova
```
Belot Games bringt Bela (Belot, Belote) aufs Handy: kostenlos, ohne Werbung und ohne In-App-Käufe. Tisch öffnen, Freunden den Code schicken und spielen wie am echten Kartentisch. Fehlt ein vierter Spieler, setzt sich ein Bot auf den freien Platz und die Partie beginnt sofort.

MIT FREUNDEN SPIELEN
• Private Räume mit Code oder Link – nur wer eingeladen ist, kann sich setzen
• Öffentliche Lobby, wenn du Mitspieler suchst
• Bots füllen freie Plätze; du kannst auch allein gegen drei Bots spielen
• Verbindung weg? Dein Platz bleibt reserviert, bis du zurück bist

BELA WIE AUF DEM BALKAN
• Ungarische Karten (mađarice) im klassischen, modernen oder Vektor-Stil, auf Wunsch auch französisches Blatt
• Gespielt wird bis 501, 701 oder 1001, mit Ausspiel- oder Abbruchregel, oder kurz als Schnell 163
• Ansagen, Bela und Belot nach kroatischen Regeln
• Schnelle Emoji-Reaktionen am Tisch statt Chat

BLOCK FÜR DIE RUNDE AM ECHTEN TISCH
• Digitaler Punkteblock (blok) für Partien im echten Leben
• Funktioniert offline und ohne Konto
• Punkte, Ansagen und Durchmärsche eintragen; der Block rechnet und merkt sich, wer gibt
• Den Spielbericht als Link mit dem Tisch teilen

DEINE PARTIE AUF DEM SPERRBILDSCHIRM
• Angemeldete Spieler sehen Spielstand und wer am Zug ist als Live-Aktivität und in der Dynamic Island, ohne die App zu öffnen

BELA LERNEN
• Kurze Lektionen: Farben, Kartenwert, Trumpf, Ansagen und Zählung
• Eine Übungspartie gegen Bots, bis du den Dreh raus hast

STATISTIK UND KARMA
• Partien und Siege gegen andere Spieler je Kategorie (Partien nur gegen Bots zählen nicht)
• Karma zeigt, wie zuverlässig jemand Partien zu Ende spielt

KEIN GELD, KEINE WERBUNG
Belot Games ist ein geselliges Kartenspiel. Keine Einsätze, keine Chips, keine Käufe, keine Werbung. Spiele als Gast oder melde dich mit Apple, Google oder E-Mail an, damit deine Statistik auf allen Geräten bleibt. Dein Konto kannst du im Profil in der App löschen.

Dasselbe Konto gilt auch auf bela-turniri.com, wo Bela-Turniere veröffentlicht werden.

Die App ist auf Kroatisch, Slowenisch und Englisch verfügbar.

Fragen und Feedback: https://bela.games/kontakt
Nutzungsbedingungen: https://bela.games/uvjeti
```

> Napomena: aplikacija nema njemački UI (hr/sl/en). Opis to kaže izričito
> (predzadnji odlomak), da njemački korisnik ne očekuje njemačko sučelje i ne
> ostavi lošu ocjenu zbog toga.

**What's New — 1.0** · limit 4000 · **246/4000** znakova
```
Die erste Version von Belot Games: Bela online mit Freunden und Bots, private Räume mit Code, ungarische und französische Karten, ein Punkteblock, der offline funktioniert, Lektionen für Einsteiger und eine Live-Aktivität für die laufende Partie.
```

---

## 4. Slovenian (Slovenščina)

Slovenski je u App Store Connectu dostupan od 2025. Ako ga u izborniku ipak
nema, preskoči ovaj odjeljak — slovenski storefront tada pada na engleski
(U.K.), koji već nosi riječi *karte, kartanje, blok*.

**Name** · limit 30 · **24/30** znakova
```
Belot Games: Bela online
```

**Subtitle** · limit 30 · **28/30** znakova
```
Igraj s prijatelji in z boti
```

**Keywords** · limit 100 · **89/100** znakova, 97 B UTF-8
```
belote,belotte,madžarske,karte,kartanje,blok,zapisnik,točke,mađarice,madjarice,adut,белот
```
Izostavljeno (u nazivu/podnaslovu): *belot, games, bela, online, igraj,
prijatelji, boti*.

**Promotional Text** · limit 170 · **140/170** znakova
```
Odpri zasebno sobo, prijateljem pošlji kodo in igrajte. Prazne sedeže zapolnijo boti. Brezplačno, brez oglasov in brez nakupov v aplikaciji.
```

**Description** · limit 4000 · **1944/4000** znakova
```
Belot Games je bela (belot) na telefonu: brezplačno, brez oglasov in brez nakupov v aplikaciji. Odpri mizo, prijateljem pošlji kodo in igrajte kot za pravo mizo. Če manjka četrti igralec, prazen sedež zasede bot in igra se začne takoj.

IGRAJ S PRIJATELJI
• Zasebna soba s kodo ali povezavo — sedejo lahko samo povabljeni
• Javni lobi, ko iščeš družbo
• Boti zapolnijo prazne sedeže; lahko igraš tudi sam proti trem botom
• Če izgubiš povezavo, te sedež počaka, da se vrneš

BELA, KOT SE IGRA PRI NAS
• Madžarske karte (mađarice) v klasičnem, modernem ali vektorskem slogu, po želji tudi francoske
• Igra se do 501, 701 ali 1001, skozi ali dovolj, za kratko partijo pa Hitra 163
• Napovedi, bela in belot po hrvaških pravilih
• Hitri emoji odzivi za mizo namesto klepeta

BLOK ZA IGRO V ŽIVO
• Digitalni blok za beleženje rezultatov, ko igrate za pravo mizo
• Deluje brez interneta in brez prijave
• Vpisuješ točke, napovedi in štiglje, blok sešteva in si zapomni, kdo deli
• Zapisnik deliš s povezavo

PARTIJA NA ZAKLENJENEM ZASLONU
• Prijavljeni igralci vidijo rezultat in kdo je na potezi v Live Activity in na Dynamic Islandu, ne da bi odprli aplikacijo

NAUČI SE IGRATI BELO
• Kratke lekcije: barve, moč kart, adut, napovedi in štetje
• Poskusna partija z boti, dokler ne ujameš ritma

STATISTIKA IN KARMA
• Partije in zmage proti drugim igralcem po kategorijah (partije samo z boti se ne štejejo)
• Karma pokaže, kako zanesljivo nekdo odigra partijo do konca

BREZ DENARJA IN BREZ OGLASOV
Belot Games je družabna igra s kartami. Ni vložkov, žetonov, nakupov ne oglasov. Igraj kot gost ali se prijavi (Apple, Google ali e-pošta), da se ti statistika shrani na vseh napravah. Račun lahko izbrišeš v profilu v aplikaciji.

Isti račun velja tudi na bela-turniri.com, kjer so objavljeni turnirji v beli.

Jeziki: hrvaščina, slovenščina in angleščina.

Vprašanja in predlogi: https://bela.games/kontakt
Pogoji uporabe: https://bela.games/uvjeti
```

**What's New — 1.0** · limit 4000 · **201/4000** znakova
```
Prva različica Belot Games: bela online s prijatelji in boti, zasebne sobe s kodo, madžarske in francoske karte, blok, ki deluje brez interneta, lekcije za začetnike in Live Activity za partijo v teku.
```

---

## 5. Srbija, BiH, Crna Gora, Sjeverna Makedonija — što vide i kako ih pokrivamo

App Store Connect **nema** srpsku, bosansku, crnogorsku ni makedonsku
lokalizaciju metapodataka. Posljedice i plan:

| Tržište | Koju lokalizaciju korisnik vidi | Kako ga pokrivaju ključne riječi |
|---|---|---|
| Srbija, BiH, Crna Gora, S. Makedonija | Storefront nema vlastiti jezik → App Store prikazuje lokalizaciju koja odgovara jeziku uređaja ako postoji (iPhone na hrvatskom → hrvatski opis), inače englesku. Indeksirana je, prema javnim ASO tablicama, **English (U.K.)** (Apple ne objavljuje službenu tablicu — provjeri jednom u alatu poput AppFigures/AppTweak nakon objave). | Zato **English (U.K.) Keywords** nose balkanske riječi: latinicu *karte, kartanje, kartaska, igra, madjarice, mađarice* i ćirilicu *белот, бела, карте* (srpska i makedonska ćirilica pišu "белот" isto). "belot" i "bela" već su u nazivu. |
| Hrvatska | hrvatski (primarni) | hrvatski Keywords |
| Slovenija | slovenski ako je dodan, inače U.K. engleski | slovenski Keywords |

### Bosna i Hercegovina posebno (odluka vlasnika 2026-10-12)

App Store **nema bosansku lokalizaciju** (ni iOS nema bosanski kao jezik
sustava), pa korisnik u BiH vidi:
- **hrvatski** listing ako mu je iPhone na hrvatskom (česta postavka u BiH, jer
  bosanskog nema) — tada pretragu nose **hr Keywords**;
- inače **English (U.K.)** listing i njegove Keywords.

Bosanski pojmovi za pretragu su isti kao hrvatski i srpski latinični: *bela,
belot* (u nazivu), *karte, kartanje, mađarice, madjarice* (hr i/ili U.K.
Keywords), *kartaška/kartaska* (oba). Nijedna bosanska riječ koju ljudi
tipkaju za ovu igru nije izostavljena, pa **nema potrebe mijenjati Keywords**.
Leksičke razlike (*hiljada* / tisuća, *sedmica* / tjedan, *historija* /
povijest, *reklame* / oglasi, *uslovi* / uvjeti) nisu riječi koje se traže za
kartašku igru — važne su za ton teksta, ne za pretragu; zato postoji
bosanski tekst za Google Play (`google-play.md` §5a), a na App Storeu ne
treba ništa dodatno.

Što **ne** raditi: ne dodavati lažnu "srpsku" lokalizaciju pod nekim drugim
jezikom (npr. upisati srpski tekst u *Croatian* ili *Russian*) — Apple to
smatra netočnim metapodacima (2.3.7), a i ruski storefront bi dobio srpski
tekst. Kad aplikacija dobije srpski UI (radi se), u opis svih lokalizacija
dopiši "srpski" u red s jezicima.

---

## 6. Dobna oznaka (Age Rating) — App Store Connect upitnik

Appleov upitnik je 2025. proširen (nove oznake 4+/9+/13+/16+/18+ i nova pitanja
o mogućnostima aplikacije). Odgovori za **games** aplikaciju — nema cjenika pića
ni turnira, pa ni alkoholnih referenci iz `../age-rating.md`:

| Pitanje | Odgovor | Zašto |
|---|---|---|
| Cartoon or Fantasy Violence / Realistic Violence / Prolonged Graphic Violence | None | — |
| Profanity or Crude Humor | None | imena prolaze filter uvredljivih imena (`settings.gameNameOffensive`) |
| Mature or Suggestive Themes / Sexual Content or Nudity / Graphic Sexual Content | None | — |
| Horror/Fear Themes | None | — |
| Medical or Treatment Information | None | — |
| Alcohol, Tobacco, or Drug Use or References | None | games build nema cjenik pića (`site.ts`, samo `/igra` i `/blok`) |
| Simulated Gambling | **None** | bela bez uloga, bez žetona, bez kupnji; nema loot boxova |
| Gambling (real money) | **No** | |
| Contests | **No** | nema nagrada ni natječaja |
| Loot Boxes | **No** | |
| Unrestricted Web Access | **No** | nema in-app preglednika; vanjski linkovi idu u sistemski preglednik |
| User-Generated Content | **Yes** | ime za igru, profilna slika i naziv sobe vidljivi su drugim igračima; postoje prijava profila i blokiranje korisnika (`ReportDialog`, `BlockedUsersCard`) |
| Messaging and Chat | **No** | chat je isključen (`chatEnabled.ts`); samo 6 fiksnih emoji reakcija |
| Advertising | **No** | |
| Parental Controls / Age Assurance | No / No | vlasnik 2026-10-12: bez dobne provjere (`../open-questions.md` §8) |
| Made for Kids | **No** | uvjeti korištenja: račun od 16 godina ili uz privolu roditelja; gost bez dobnog ograničenja; sadržaj 4+ (vlasnik 2026-10-30) |

Očekivani rezultat: **4+** (vlasnik 2026-10-30; ASC ga izračuna sam iz odgovora). Ako
Apple zbog UGC-a ponudi višu oznaku, prihvati je — niža oznaka se ne može
"izboriti" a da odgovori ostanu točni.

## 7. App Privacy — razlika games aplikacije u odnosu na `../app-store-privacy.md`

`app-store-privacy.md` je pisan za Bela Turniri. Za `games.bela.app`:

- **Makni**: Location (nema ga u games buildu), Photos za postere turnira
  (ostaje samo profilna slika), "Other User Content" za turnire/parove.
- **Ostaje**: Name, Email Address, Phone Number (neobavezan, polje je u
  uređivanju profila i u games buildu), User ID, Device ID (FCM + Live
  Activity token), Other ID (gost), Photos (profilna slika, neobavezno), Other
  User Content (ime za igru, ime gosta, naziv sobe, tekst prijave, poruka s
  kontakt obrasca).
- **Dodaj**: **User Content → Gameplay Content** — Yes, Linked to user, Not
  tracking; svrha **App Functionality** (statistika, karma) **i Analytics**
  (puni zapis odigranih partija — ruke, zvanja, štihovi — sprema se za
  ugađanje botova, `game/README.md` §8.7–8.8). Ovo je iskrena deklaracija;
  ako se zapisi partija ikad prestanu koristiti za bota, Analytics se može
  maknuti.
- Tracking: **No** za sve; ATT prompt se ne prikazuje (GA4 se u nativnoj
  ljusci ne učitava — `index.html` provjerava hostname).

---

## 8. Screenshotovi

### 8.1 Veličine (2026)

| Uređaj | Rezolucija (portret) | Obavezno? |
|---|---|---|
| iPhone 6.9" | 1320 × 2868 (ili 1290 × 2796) | **Da** — iz njega se skaliraju manji iPhonei |
| iPhone 6.5" | 1284 × 2778 ili 1242 × 2688 | Ne, ako postoji 6.9" |
| iPad 13" | 2064 × 2752 (ili 2048 × 2732) | **Da** — projekt cilja iPhone **i** iPad (`TARGETED_DEVICE_FAMILY = "1,2"`); ako iPad ne želiš, makni ga iz targeta prije uploada |

Do 10 slika po veličini; plan ispod koristi 8. PNG ili JPEG, bez prozirnosti.
App Preview video (do 30 s) nije obavezan; ako ga radiš, neka bude snimka
stvarne partije (Apple odbija preview koji nije snimka aplikacije).

### 8.2 Redoslijed, ekran i natpis

Natpis = kratki tekst iznad uređaja na slici (≤ ~30 znakova da stane u
dva reda na 6.9"). Prve **tri** slike vide se u rezultatima pretrage — one
nose odluku o preuzimanju.

| # | Što snimiti (ekran) | Stanje za snimku |
|---|---|---|
| 1 | Soba prije starta (`/igra/soba/<id>`, RoomPanel) | 4 sjedala: 2–3 prijatelja s profilnim slikama + šifra sobe vidljiva |
| 2 | Stol tijekom podjele, mađarice (klasične) | ruka od 8 karata, adut označen, štih na sredini, rezultat gore |
| 3 | Blok (`/blok`) | partija u tijeku, 6–8 upisanih podjela, zvanja i jedna štiglja; ikona "bez mreže" (snimi u zrakoplovnom načinu) |
| 4 | Soba s botovima (gumb za bota na praznom sjedalu u sobi) | jedno sjedalo bot, ostala ljudi |
| 5 | Zaključani zaslon s Live Activityjem + Dynamic Island | stvarna partija prijavljenog igrača, rezultat npr. 412 : 389 |
| 6 | Ulazak u privatnu sobu: dodir na privatnu sobu u lobiju → dijalog za šifru | dijalog sa šifrom napola upisanom (ne snimaj red prečaca u lobiju — uklanja se iz aplikacije) |
| 7 | Lekcija ili probna partija (`learn`; otvara se iz postavki igre ili ponude "Znaš li kartati belu?") | lekcija "jačina karata" s mini stolom |
| 8 | Profil: statistika + karma | stvarne brojke iz partija s ljudima (partije sa samim botovima se ne broje), karma 10/10 "Pouzdan" |

Natpisi po jeziku (broj = znakovi):

| # | Hrvatski | zn. | English | zn. | Deutsch | zn. | Slovenščina | zn. |
|---|---|---|---|---|---|---|---|---|
| 1 | Kartaj s prijateljima online | 28 | Play Bela with your friends | 27 | Bela mit Freunden spielen | 25 | Igraj belo s prijatelji | 23 |
| 2 | Mađarice, kao za pravim stolom | 30 | Real Hungarian-pattern cards | 28 | Echte ungarische Karten | 23 | Prave madžarske karte | 21 |
| 3 | Blok radi i bez interneta | 25 | Score pad that works offline | 28 | Punkteblock, auch offline | 25 | Blok deluje brez interneta | 26 |
| 4 | Fali četvrti? Dodaj bota | 24 | Missing a player? Add a bot | 27 | Einer fehlt? Bot dazu | 21 | Manjka igralec? Dodaj bota | 26 |
| 5 | Bodovi na zaključanom zaslonu | 29 | Your score on the lock screen | 29 | Spielstand am Sperrbildschirm | 29 | Točke na zaklenjenem zaslonu | 28 |
| 6 | Privatna soba sa šifrom | 23 | Private rooms with a code | 25 | Private Räume mit Code | 22 | Zasebna soba s kodo | 19 |
| 7 | Nauči belu u par minuta | 23 | Learn Bela in minutes | 21 | Bela in Minuten lernen | 22 | Nauči se bele v nekaj minutah | 29 |
| 8 | Besplatno. Bez oglasa. | 22 | Free. No ads. No purchases. | 27 | Gratis. Ohne Werbung. | 21 | Brezplačno. Brez oglasov. | 25 |

Napomene za snimanje:
- Snimaj s **pravim imenima** (hrvatska imena, npr. Ivan, Marija, Josip, Ana)
  — nikad lažne slavne osobe ni tuđe brendove.
- Slika 8 tvrdi "bez kupnji" samo dok je to istina; ako se ikad doda IAP,
  slika se mora zamijeniti.
- Isti set za sve jezike, samo natpisi drukčiji; UI na slikama za njemački i
  engleski snimi na **engleskom** UI-ju (njemačkog UI-ja nema), za slovenski
  na slovenskom.
- Nijedna slika ne smije biti ista kao u aplikaciji Bela Turniri (rizik 4.3,
  `BELA-GAMES-NATIVE.md` §7.1) — Bela Turniri set neka vodi s turnirima, ne s
  blokom.
