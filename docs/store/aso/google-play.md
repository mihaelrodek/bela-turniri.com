# Google Play — Belot Games (Android, `games.bela.app`)

Paket teksta za Play Console → **Grow → Store presence → Main store listing**
(i *Translations*), plus odgovori za *Content rating*, *Data safety* i *App
content*. Brojke znakova izračunate su skriptom (Python `len()`, isto kako
broji Play Console).

Povezano: [`app-store.md`](app-store.md), [`aso-strategy.md`](aso-strategy.md),
izvorni audit podataka [`../play-data-safety.md`](../play-data-safety.md)
(pisan za Bela Turniri — razlike za games aplikaciju su u §5 ovdje).

> **Play pravila za metapodatke** (provjereno u tekstovima ispod):
> - naslov **bez** "free", "besplatno", "bez oglasa", "#1", "top", emojija i
>   VELIKIH SLOVA — cijena/promocija u naslovu je zabranjena; u kratkom i
>   dugom opisu "bez oglasa" smije;
> - nema iPhone/Dynamic Island u Play tekstu (opisuje se Android obavijest);
> - nema ponavljanja ključnih riječi u nizu ni popisa ključnih riječi na dnu
>   opisa (Play to kažnjava kao *keyword stuffing*). Play nema polje za ključne
>   riječi — indeksira **naslov, kratki opis i dugi opis**, pa su ključni
>   pojmovi (bela, belot, mađarice, blok, karte, kartanje, online, botovi)
>   prirodno upleteni u rečenice.

---

## 0. Zajednička polja

| Polje | Vrijednost |
|---|---|
| Package | `games.bela.app` |
| App or game | **Game** |
| Category | **Card** |
| Free / Paid | Free |
| Countries / regions | **sve zemlje** — odluka vlasnika 2026-10-12 (revidirana: Bugarska se ne isključuje, vidi `aso-strategy.md` §1) |
| Default language | **Croatian – hr** (v. `aso-strategy.md` §3) |
| Contact email | adresa koju zaista čitaš (javno se prikazuje) |
| Website | `https://bela.games` |
| Privacy policy | `https://bela.games/privatnost` |
| Account deletion URL (Data safety) | `https://bela.games/brisanje-racuna` |
| Contains ads | **No** |
| In-app products | nema |

**Prijevodi u Play Consoleu**: dodaj *English (United States) – en-US*,
*English (United Kingdom) – en-GB* (isti tekst), *German – de-DE*,
*Slovenian – sl*, *Serbian – sr*. Play **nema bosanski** ni crnogorski kao
jezik listinga (provjereno na službenom popisu, Play Console Help 9844778,
2026-10-12) — bosanski/crnogorski uređaj pada na zadani (hrvatski); za BiH
postoji bosanski tekst kao *custom store listing* (§5a). Makedonski
(*mk-MK*) Play ima — vidi `aso-strategy.md` §3 (niski prioritet, faza 2).

---

## 1. Hrvatski — hr (zadani)

**Naslov (App name)** · limit 30 · **24/30** znakova
```
Belot Games: Bela online
```

**Kratki opis (Short description)** · limit 80 · **75/80** znakova
```
Bela s prijateljima ili botovima. Mađarice, blok bez interneta, bez oglasa.
```

**Dugi opis (Full description)** · limit 4000 · **1967/4000** znakova
```
Belot Games je bela (belot) na mobitelu: besplatno, bez oglasa i bez kupnji u aplikaciji. Otvori stol, pošalji prijateljima šifru i kartajte kao za pravim stolom. Ako fali igrač, prazno mjesto popuni bot pa partija kreće odmah.

IGRAJ BELU ONLINE S PRIJATELJIMA
• Privatna soba sa šifrom ili poveznicom — sjedaju samo oni koje pozoveš
• Javni lobi kad tražiš društvo za kartanje
• Botovi popune prazna sjedala; možeš igrati i sam protiv tri bota
• Ako ti pukne veza, sjedalo te čeka da se vratiš za stol

BELA KAKVA SE IGRA KOD NAS
• Mađarice kao za stolom — klasične, moderne ili vektorske; po želji i francuske karte
• Igra se do 501, 701 ili 1001, na prolaz ili na dosta; za kratku partiju tu je Brza 163
• Zvanja, bela i belot po pravilima koja se igraju u Hrvatskoj
• Brze emoji reakcije za stolom umjesto chata

BELA BLOK ZA PARTIJU UŽIVO
• Digitalni blok za bodovanje kad kartate za pravim stolom
• Radi bez interneta i bez prijave
• Upisuješ bodove, zvanja i štiglje, a blok zbraja i pamti tko dijeli
• Zapisnik podijeliš poveznicom s ostalima za stolom

PARTIJA U OBAVIJESTI
• Kad izađeš iz aplikacije usred partije, prijavljeni igrači vide rezultat i tko je na potezu u obavijesti; na Androidu 16 kao Live Update

NAUČI KARTATI BELU
• Kratke lekcije: boje, jačina karata, adut, zvanja i bodovanje
• Probna partija s botovima dok ne uhvatiš ritam

STATISTIKA I KARMA
• Partije i pobjede protiv drugih igrača, po kategoriji (partije sa samim botovima se ne broje)
• Karma pokazuje koliko pouzdano netko odigra partiju do kraja, pa znaš s kim sjedaš

BEZ NOVCA I BEZ OGLASA
Belot Games je društvena kartaška igra. Nema uloga, žetona, kupnji ni oglasa. Igraj kao gost ili se prijavi (Google ili e-mail) da ti se statistika čuva na svim uređajima. Račun možeš obrisati u profilu, u aplikaciji.

Isti račun vrijedi i na bela-turniri.com, gdje se objavljuju turniri u beli.

Jezici: hrvatski, slovenski i engleski.

Pitanja i prijedlozi: https://bela.games/kontakt
```

---

## 2. English — en-US i en-GB

**App name** · limit 30 · **27/30** znakova
```
Belot Games: Bela Card Game
```

**Short description** · limit 80 · **73/80** znakova
```
Play Bela (Belot) online with friends or bots. Offline score pad. No ads.
```

**Full description** · limit 4000 · **2131/4000** znakova
```
Belot Games brings Bela (Belot, Belote) to your phone: free, with no ads and no in-app purchases. Open a table, send your friends the code and play the way you do at a real table. Missing a fourth player? A bot takes the empty seat and the game starts right away.

PLAY BELA ONLINE WITH FRIENDS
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
• A digital Bela score pad (blok) for the game you play at a real table
• Works offline and without an account
• Enter points, declarations and capots; the pad adds them up and tracks who deals
• Share the score sheet with the table as a link

YOUR GAME IN A NOTIFICATION
• Leave the app mid-game and signed-in players still see the score and whose turn it is in a notification, shown as a Live Update on Android 16

LEARN TO PLAY BELA
• Short lessons: suits, card strength, trumps, declarations and scoring
• A practice game against bots until you get the hang of it

STATS AND KARMA
• Games and wins against other players, per category (games against bots only do not count)
• Karma shows how reliably a player finishes their games, so you know who you are sitting down with

NO MONEY, NO ADS
Belot Games is a social card game. There are no stakes, no chips, no purchases and no ads. Play as a guest, or sign in with Google or email to keep your stats on every device. You can delete your account from your profile inside the app.

The same account works on bela-turniri.com, where Bela tournaments are listed.

Languages: Croatian, Slovenian and English.

Questions and feedback: https://bela.games/kontakt
```

---

## 3. Deutsch — de-DE

**App-Name** · limit 30 · **29/30** znakova
```
Belot Games: Bela Kartenspiel
```

**Kurzbeschreibung** · limit 80 · **78/80** znakova
```
Bela (Belot) online mit Freunden oder Bots. Punkteblock offline. Ohne Werbung.
```

**Vollständige Beschreibung** · limit 4000 · **2172/4000** znakova
```
Belot Games bringt Bela (Belot, Belote) aufs Handy: kostenlos, ohne Werbung und ohne In-App-Käufe. Tisch öffnen, Freunden den Code schicken und spielen wie am echten Kartentisch. Fehlt ein vierter Spieler, setzt sich ein Bot auf den freien Platz und die Partie beginnt sofort.

BELA ONLINE MIT FREUNDEN
• Private Räume mit Code oder Link – nur wer eingeladen ist, kann sich setzen
• Öffentliche Lobby, wenn du Mitspieler suchst
• Bots füllen freie Plätze; du kannst auch allein gegen drei Bots spielen
• Verbindung weg? Dein Platz bleibt reserviert, bis du zurück bist

BELA WIE AUF DEM BALKAN
• Ungarische Karten (mađarice) im klassischen, modernen oder Vektor-Stil, auf Wunsch auch französisches Blatt
• Gespielt wird bis 501, 701 oder 1001, mit Ausspiel- oder Abbruchregel, oder kurz als Schnell 163
• Ansagen, Bela und Belot nach kroatischen Regeln
• Schnelle Emoji-Reaktionen am Tisch statt Chat

BELA-BLOCK FÜR DIE RUNDE AM ECHTEN TISCH
• Digitaler Punkteblock (blok) für Partien im echten Leben
• Funktioniert offline und ohne Konto
• Punkte, Ansagen und Durchmärsche eintragen; der Block rechnet und merkt sich, wer gibt
• Den Spielbericht als Link mit dem Tisch teilen

DEINE PARTIE IN DER BENACHRICHTIGUNG
• Verlässt du die App mitten in der Partie, sehen angemeldete Spieler Spielstand und wer am Zug ist in einer Benachrichtigung, unter Android 16 als Live-Update

BELA LERNEN
• Kurze Lektionen: Farben, Kartenwert, Trumpf, Ansagen und Zählung
• Eine Übungspartie gegen Bots, bis du den Dreh raus hast

STATISTIK UND KARMA
• Partien und Siege gegen andere Spieler je Kategorie (Partien nur gegen Bots zählen nicht)
• Karma zeigt, wie zuverlässig jemand Partien zu Ende spielt

KEIN GELD, KEINE WERBUNG
Belot Games ist ein geselliges Kartenspiel. Keine Einsätze, keine Chips, keine Käufe, keine Werbung. Spiele als Gast oder melde dich mit Google oder E-Mail an, damit deine Statistik auf allen Geräten bleibt. Dein Konto kannst du im Profil in der App löschen.

Dasselbe Konto gilt auch auf bela-turniri.com, wo Bela-Turniere veröffentlicht werden.

Die App ist auf Kroatisch, Slowenisch und Englisch verfügbar.

Fragen und Feedback: https://bela.games/kontakt
```

---

## 4. Slovenščina — sl

**Ime aplikacije** · limit 30 · **24/30** znakova
```
Belot Games: Bela online
```

**Kratek opis** · limit 80 · **79/80** znakova
```
Bela s prijatelji ali boti. Madžarske karte, blok brez interneta, brez oglasov.
```

**Polni opis** · limit 4000 · **1914/4000** znakova
```
Belot Games je bela (belot) na telefonu: brezplačno, brez oglasov in brez nakupov v aplikaciji. Odpri mizo, prijateljem pošlji kodo in igrajte kot za pravo mizo. Če manjka četrti igralec, prazen sedež zasede bot in igra se začne takoj.

IGRAJ BELO ONLINE S PRIJATELJI
• Zasebna soba s kodo ali povezavo — sedejo lahko samo povabljeni
• Javni lobi, ko iščeš družbo
• Boti zapolnijo prazne sedeže; lahko igraš tudi sam proti trem botom
• Če izgubiš povezavo, te sedež počaka, da se vrneš

BELA, KOT SE IGRA PRI NAS
• Madžarske karte (mađarice) v klasičnem, modernem ali vektorskem slogu, po želji tudi francoske
• Igra se do 501, 701 ali 1001, skozi ali dovolj, za kratko partijo pa Hitra 163
• Napovedi, bela in belot po hrvaških pravilih
• Hitri emoji odzivi za mizo namesto klepeta

BELA BLOK ZA IGRO V ŽIVO
• Digitalni blok za beleženje rezultatov, ko igrate za pravo mizo
• Deluje brez interneta in brez prijave
• Vpisuješ točke, napovedi in štiglje, blok sešteva in si zapomni, kdo deli
• Zapisnik deliš s povezavo

PARTIJA V OBVESTILU
• Ko med partijo zapustiš aplikacijo, prijavljeni igralci vidijo rezultat in kdo je na potezi v obvestilu; v Androidu 16 kot Live Update

NAUČI SE IGRATI BELO
• Kratke lekcije: barve, moč kart, adut, napovedi in štetje
• Poskusna partija z boti, dokler ne ujameš ritma

STATISTIKA IN KARMA
• Partije in zmage proti drugim igralcem po kategorijah (partije samo z boti se ne štejejo)
• Karma pokaže, kako zanesljivo nekdo odigra partijo do konca

BREZ DENARJA IN BREZ OGLASOV
Belot Games je družabna igra s kartami. Ni vložkov, žetonov, nakupov ne oglasov. Igraj kot gost ali se prijavi (Google ali e-pošta), da se ti statistika shrani na vseh napravah. Račun lahko izbrišeš v profilu v aplikaciji.

Isti račun velja tudi na bela-turniri.com, kjer so objavljeni turnirji v beli.

Jeziki: hrvaščina, slovenščina in angleščina.

Vprašanja in predlogi: https://bela.games/kontakt
```

---

## 5. Srpski — sr (latinica, ekavica)

Play-ov `sr` jezik ne propisuje pismo; srpski korisnici većinom pretražuju
latinicom, pa je listing na **latinici**, a jedan red na kraju opisa nosi
**ćirilični** naziv igre (prirodna rečenica, ne popis ključnih riječi) da
ćirilična pretraga "белот" nađe aplikaciju. U Srbiji se igra zove pretežno
**belot**, pa naslov vodi s njim.

> Dok aplikacija nema srpski UI, opis to kaže iskreno (red "Jezici"). Kad
> srpski UI izađe, dopiši "srpski" u taj red **u svim jezicima**.

**Naziv aplikacije** · limit 30 · **25/30** znakova
```
Belot Games: Belot i bela
```

**Kratak opis** · limit 80 · **75/80** znakova
```
Belot sa drugarima ili botovima. Mađarice, blok bez interneta, bez reklama.
```

**Pun opis** · limit 4000 · **1980/4000** znakova
```
Belot Games je belot (bela) na telefonu: besplatno, bez reklama i bez kupovine u aplikaciji. Otvori sto, pošalji drugarima šifru i igrajte kao za pravim stolom. Ako fali igrač, prazno mesto popuni bot i partija počinje odmah.

IGRAJ BELOT ONLINE SA DRUGARIMA
• Privatna soba sa šifrom ili linkom — sedaju samo oni koje pozoveš
• Javni lobi kad tražiš društvo za kartanje
• Botovi popune prazna mesta; možeš da igraš i sam protiv tri bota
• Ako ti pukne veza, mesto te čeka da se vratiš za sto

BELOT KAKAV SE IGRA KOD NAS
• Mađarice kao za stolom — klasične, moderne ili vektorske; po želji i francuske karte
• Igra se do 501, 701 ili 1001, na prolaz ili na dosta; za kratku partiju tu je Brza 163
• Zvanja, bela i belot po hrvatskim pravilima
• Brze emoji reakcije za stolom umesto četa

BLOK ZA PARTIJU UŽIVO
• Digitalni blok za upisivanje poena kad igrate za pravim stolom
• Radi bez interneta i bez prijave
• Upisuješ poene, zvanja i štiglje, a blok sabira i pamti ko deli
• Zapisnik podeliš linkom sa ostalima za stolom

PARTIJA U OBAVEŠTENJU
• Kad izađeš iz aplikacije usred partije, prijavljeni igrači vide rezultat i ko je na potezu u obaveštenju; na Androidu 16 kao Live Update

NAUČI DA IGRAŠ BELOT
• Kratke lekcije: boje, jačina karata, adut, zvanja i bodovanje
• Probna partija sa botovima dok ne uhvatiš ritam

STATISTIKA I KARMA
• Partije i pobede protiv drugih igrača, po kategoriji (partije sa samim botovima se ne broje)
• Karma pokazuje koliko pouzdano neko odigra partiju do kraja, pa znaš sa kim sedaš

BEZ NOVCA I BEZ REKLAMA
Belot Games je društvena igra kartama. Nema uloga, žetona, kupovine ni reklama. Igraj kao gost ili se prijavi (Google ili e-mail) da ti se statistika čuva na svim uređajima. Nalog možeš da obrišeš u profilu, u aplikaciji.

Isti nalog važi i na bela-turniri.com, gde se objavljuju turniri u beli.

Jezici aplikacije: hrvatski, slovenački i engleski — razumljivo svima koji igraju белот.

Pitanja i predlozi: https://bela.games/kontakt
```

---

## 5a. Bosanski — bs (ijekavica, latinica) — kao custom store listing za BiH

**Play Console ne nudi bosanski** kao jezik listinga (nema `bs` na popisu
jezika; ima hr, sr, sl, mk). Bez ičega, korisnik u BiH vidi listing prema
jeziku uređaja: Android na bosanskom → **zadani listing (hrvatski)**, na
srpskom → `sr`, na engleskom → en. Svi su razumljivi, ali nijedan nije
"njegov".

**Kako ih pokriti:** *Grow → Store presence → Custom store listings →
Create* → ciljanje **po zemlji: Bosnia and Herzegovina**. Custom listing ima
vlastite tekstove i grafiku; u **zadani jezik** (hr) tog listinga upiši
bosanski tekst ispod, a en/sr prijevode ostavi kao u glavnom listingu. Tako
svatko u BiH čiji uređaj nije na srpskom ili engleskom vidi bosanski tekst.
(Play indeksira i tekst custom listinga za korisnike te zemlje.)

Leksik prilagođen bosanskom standardu i govoru: *reklame* (ne oglasi),
*link* (ne poveznica), *sto* (ne stol), *obavještenje* (ne obavijest), *raja*
(ekipa, društvo), *para* (novac), *ko* (ne tko), *sabira* (ne zbraja). *Hiljada* / *sedmica* / *historija*
nisu potrebni jer tekst piše brojke (501, 701, 1001) i ne spominje tjedne ni
povijest partija.

**Naziv aplikacije** · limit 30 · **25/30** znakova
```
Belot Games: Bela i belot
```

**Kratki opis** · limit 80 · **71/80** znakova
```
Bela s rajom ili s botovima. Mađarice, blok bez interneta, bez reklama.
```

**Puni opis** · limit 4000 · **1938/4000** znakova
```
Belot Games je bela (belot) na mobitelu: besplatno, bez reklama i bez kupovine u aplikaciji. Otvori sto, pošalji raji šifru i igrajte kao za pravim stolom. Ako fali igrač, prazno mjesto popuni bot i partija kreće odmah.

IGRAJ BELU ONLINE S RAJOM
• Privatna soba sa šifrom ili linkom — sjedaju samo oni koje pozoveš
• Javni lobi kad tražiš društvo za kartanje
• Botovi popune prazna mjesta; možeš igrati i sam protiv tri bota
• Ako ti pukne veza, mjesto te čeka da se vratiš za sto

BELA KAKVA SE IGRA KOD NAS
• Mađarice kao za stolom — klasične, moderne ili vektorske; po želji i francuske karte
• Igra se do 501, 701 ili 1001, na prolaz ili na dosta; za kratku partiju tu je Brza 163
• Zvanja, bela i belot po hrvatskim pravilima
• Brze emoji reakcije za stolom umjesto chata

BELA BLOK ZA PARTIJU UŽIVO
• Digitalni blok za bodovanje kad kartate za pravim stolom
• Radi bez interneta i bez prijave
• Upisuješ bodove, zvanja i štiglje, a blok sabira i pamti ko dijeli
• Zapisnik podijeliš linkom s ostalima za stolom

PARTIJA U OBAVJEŠTENJU
• Kad izađeš iz aplikacije usred partije, prijavljeni igrači vide rezultat i ko je na potezu u obavještenju; na Androidu 16 kao Live Update

NAUČI KARTATI BELU
• Kratke lekcije: boje, jačina karata, adut, zvanja i bodovanje
• Probna partija s botovima dok ne uhvatiš ritam

STATISTIKA I KARMA
• Partije i pobjede protiv drugih igrača, po kategoriji (partije sa samim botovima se ne broje)
• Karma pokazuje koliko pouzdano neko odigra partiju do kraja, pa znaš s kim sjedaš

BEZ PARA I BEZ REKLAMA
Belot Games je društvena igra kartama. Nema uloga, žetona, kupovine ni reklama. Igraj kao gost ili se prijavi (Google ili e-mail) da ti se statistika čuva na svim uređajima. Račun možeš obrisati u profilu, u aplikaciji.

Isti račun vrijedi i na bela-turniri.com, gdje se objavljuju turniri u beli.

Jezici aplikacije: hrvatski, slovenski i engleski.

Pitanja i prijedlozi: https://bela.games/kontakt
```

Natpisi screenshotova za BiH custom listing (≤ 30 znakova): 1 "Igraj belu s rajom online",
2 "Mađarice, kao za pravim stolom", 3 "Blok radi i bez interneta", 4 "Fali
četvrti? Dodaj bota", 5 "Rezultat u obavještenju", 6 "Privatna soba sa
šifrom", 7 "Nauči belu za par minuta", 8 "Besplatno. Bez reklama."

---

## 6. Grafika

### 6.1 Feature graphic (obavezno) — 1024 × 500 px, JPG ili 24-bit PNG, bez prozirnosti

Brief za dizajnera:
- **Poruka u jednoj sekundi**: "bela s ekipom na mobitelu". Tekst najviše
  4–5 riječi, npr. *Belot Games* + *Bela online s prijateljima* (hr) /
  *Play Bela with friends* (en). Za svaki jezik zasebna grafika (Play
  dopušta lokaliziranu feature graphic).
- **Kompozicija**: lijeva polovica = naziv i podnaslov na tamnozelenoj
  "čoji" (brand felt-green iz `bela-design-system`, ista boja kao stol u
  igri); desna polovica = lepeza od 4–5 mađarica (dečko i devetka u adutu
  jasno vidljivi) koje izlaze iz okvira, uz rub telefona s prikazom stola.
- **Sigurne zone**: ništa važno u donjih ~15 % i krajnjih ~10 % lijevo/desno —
  Play preko grafike zna staviti gumb za video / gradient. Nikakav sitni tekst.
- **Zabranjeno**: "Free", "#1", "Best", ocjene/zvjezdice, nagrade, logotipi
  trgovina, žetoni, novčanice, kockice, čaše alkohola (dobna oznaka!).
- Ista paleta i iste karte kao ikona, da korisnik prepozna aplikaciju.

### 6.2 Ikona — 512 × 512 px, 32-bit PNG
Ista kao iOS ikona (`frontend/resources-games/`), bez teksta u ikoni; Play sam
reže krug/zaobljeni kvadrat.

### 6.3 Screenshotovi
- Telefon: **4–8** slika, 9:16, preporuka **1080 × 1920** ili veće (dulja
  strana ≤ 3840 px). Za preporuke u Playu igre trebaju barem 4 slike ≥ 1080 px.
- Isti redoslijed i natpisi kao `app-store.md` §8.2 (slika 5 = Android
  obavijest / Live Update umjesto iPhone zaključanog zaslona; natpis
  "Rezultat u obavijesti" / "Your score in a notification" / "Spielstand als
  Mitteilung" / "Rezultat v obvestilu" / "Rezultat u obaveštenju").
- Tablet 7" i 10": Play ih traži ako aplikacija cilja tablete (games build
  nije ograničen na telefone) — 4 slike u landscape prikazu stola (postoji
  prikaz preko cijelog ekrana) izgledaju bolje od rastegnutog portreta.
- Natpisi za srpski: 1 "Igraj belot sa drugarima", 2 "Mađarice, kao za
  pravim stolom", 3 "Blok radi i bez interneta", 4 "Fali četvrti? Dodaj bota",
  5 "Rezultat u obaveštenju", 6 "Privatna soba sa šifrom", 7 "Nauči belot za
  par minuta", 8 "Besplatno. Bez reklama." — svi ≤ 30 znakova.

### 6.4 Video (neobavezno)
YouTube, 30–60 s, bez reklama na videu, prvih 5 s = stol u igri, ne logo.

---

## 7. Store settings → Tags

Play nudi zatvoreni popis oznaka (najviše 5). Odaberi iz ponuđenog popisa
najbliže ovome, redom važnosti: **Card** / *Karte*, **Trick-taking** (ako je u
popisu), **Multiplayer** (ili *Competitive multiplayer*), **Classic** /
*Traditional*, **Casual**. **Ne** biraj *Offline* (online igra traži mrežu;
offline radi samo blok) ni *Casino*/*Poker*.

---

## 8. Content rating (IARC upitnik)

Kategorija: **Game** (igra). Odgovori:

| Pitanje | Odgovor | Napomena |
|---|---|---|
| Violence / blood / fear / horror | No | |
| Sexuality / nudity | No | |
| Language (profanity, crude humour) | No | korisnička imena prolaze filter uvredljivih imena |
| Controlled substances (drugs, alcohol, tobacco) | No | games build nema cjenik pića |
| **Simulated gambling** | **No** | bela bez uloga, žetona i kupnji |
| Real-money gambling | No | |
| Does the app allow users to **interact or exchange content**? | **Yes** | igrači vide imena i slike drugih igrača, emoji reakcije, mogu zajedno igrati |
| Does the app share the user's **current physical location**? | No | games build nema lokaciju |
| Does the app allow users to **purchase digital goods**? | No | |
| Unrestricted internet access (in-app browser) | No | |
| Does the app contain user-generated content? | Yes (imena, profilne slike, nazivi soba) | postoje prijava i blokiranje |

Očekivano: **PEGI 3 / ESRB Everyone / USK 0** s opisnikom *Users Interact*.

### Target audience and content (App content)
- Ciljne dobne skupine: **13–15**, **16–17** i **18+** — samo skupine od 13
  godina naviše (preporuka 2026-10-30, odluka vlasnika; zamjenjuje raniji
  "16–17 i 18+"). Uvjeti korištenja: račun od 16 godina ili uz privolu roditelja;
  igranje kao gost bez dobnog ograničenja. **Ne** označavaj skupine ispod 13
  (6–8, 9–12 …) — to pokreće Families politiku i dodatne zahtjeve pregleda,
  a aplikacija je ne cilja.
- "Appeals to children?": **No**.
- Ads: **No**. Government app: No. Financial features: None. Health: No.
- News app: No.

---

## 9. Data safety — games aplikacija

Razlike u odnosu na `../play-data-safety.md` (koji opisuje Bela Turniri),
provjereno u kodu 2026-10-12:
- **nema lokacije** (games build ne deklarira location permission —
  `create-games-native.sh`),
- **nema postera turnira**, ali **profilna slika ostaje** (uređivanje profila
  je i u games buildu; kamera/galerija preko sistemskog odabira),
- **telefon** je i dalje neobavezno polje u uređivanju profila
  (`EditProfileDialog.tsx` nije ograničen na full site),
- **novo: rezultati i zapisi partija** (`game/README.md` §8 — statistika,
  karma, puni zapis odigranih karata za ugađanje botova),
- analitika: **nema** — GA4 se učitava samo na hostu bela-turniri.com
  (`frontend/index.html`), nema Firebase Analyticsa, Crashlyticsa, Sentryja
  ni oglasnih SDK-ova (`frontend/package.json` — provjereno grepom).

**Opća pitanja**

| Pitanje | Odgovor |
|---|---|
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** (HTTPS/WSS, TLS na Caddyju) |
| Do you provide a way for users to request that their data is deleted? | **Yes** — u aplikaciji (Profil → Obriši račun) i `https://bela.games/brisanje-racuna` |
| Account creation | Korisnik može napraviti račun (Google, e-mail; Apple na iOS-u) **i** igrati bez računa (gost) |

**Shared**: za sve retke **No**. Firebase (Auth, FCM) i Resend su obrađivači
koji rade u ime aplikacije — Play ih izričito ne smatra "dijeljenjem".

| Kategorija → tip | Collected | Required / Optional | Svrha (Play) | Izvor u kodu |
|---|---|---|---|---|
| Personal info → **Name** | Yes | Optional (gost može igrati bez računa; ime za igru je obavezno samo za sjedanje za stol) | App functionality, Account management | `UserProfile.displayName`, `GameNameService` (ime za igru, 16 zn.), `guestIdentity.ts` |
| Personal info → **Email address** | Yes | Optional (samo za račun / kontakt obrazac) | Account management, Developer communications (odgovor na kontakt) | Firebase Auth, `ContactMessage.email` |
| Personal info → **Phone number** | Yes | Optional | App functionality (prikaz na vlastitom profilu; drugim korisnicima prikazuje se samo ako korisnik uključi "Prikaži broj na javnom profilu", zadano isključeno — dijeljenje je opt-in) | `UserProfile.phone`, `UserProfile.phonePublic` |
| Personal info → **User IDs** | Yes | Optional (samo uz račun) | App functionality, Account management | Firebase UID |
| Photos and videos → **Photos** | Yes | Optional | App functionality (profilna slika) | `StorageService`, `UserMeController.uploadAvatar` |
| App activity → **Other actions** (odigrane partije: rezultat, potezi, zvanja) | Yes | Required za online igru | App functionality (statistika, karma), **Analytics** (zapisi partija za poboljšanje botova) | `game/packages/server/src/statsReporter.ts`, `replay.ts`, `GameResultPlayer` |
| App activity → **Other user-generated content** | Yes | Optional | App functionality, Developer communications | ime za igru, naziv sobe, tekst prijave korisnika, poruka s kontakt obrasca |
| Device or other IDs | Yes | Optional (push je neobavezan; gost id samo za goste) | App functionality | FCM token (`PushDeviceService`), gost `guest:<sha256>` (`guestIdentity.ts`) |
| Location, Financial info, Health, Messages, Contacts, Calendar, Files, Web history, App info & performance (crash logs, diagnostics), App interactions, Search history, Installed apps, Audio | **No** | — | — | nema koda za to; vidi gore za analitiku |

> **Odluka za vlasnika:** svrha *Analytics* uz "Other actions" stoji zato što se
> zapisi partija s ljudima čuvaju i koriste za ugađanje bota (§8.8). Ako to
> želiš izbjeći u formularu, treba ugasiti ili anonimizirati replay
> zapisivanje — formular mora pratiti kod, ne obrnuto. Isto vrijedi za Apple
> App Privacy (`app-store.md` §7).
