# Belot Games — dizajn v2 (referenca: bela.fun)

Analiza bela.fun (odigrana partija 1 čovjek + 3 bota, 2026-09-07) i **naš cilj**.
Ovaj dokument je ugovor za UI; `README.md` ostaje ugovor za pravila/protokol.
Načela zajednička igri, bloku i bela-turniri.com (boje po značenju, sheetovi, tab traka u nativnoj ljusci, smanjeno kretanje): [`docs/DESIGN-PRINCIPLES.md`](../docs/DESIGN-PRINCIPLES.md) (2026-10-14).
NE kopiramo njihove assete (PNG špil `decks/modern2`, avatari) — samo obrasce.

## 1. Što bela.fun radi dobro (preuzeti obrasce)

**Općenito.** Expo/React-Native-Web aplikacija: jedna kolona `maxWidth ≈ 720px`
centrirana i na desktopu — isti layout je i mobilni. Tamna navy pozadina
`#162F46`, paneli `#1E4262`, tamna "ladica" za ruku `#162635`, crvena
`#E66065`, zelena akcija `#5EA37C`, svijetli tekst `#F2F2F2`. Fontovi: naslovi
**CreteRound** (slab serif, topao), tekst **Archivo**. Malo elemenata, puno
zraka, ništa ne treperi.

**Lobby (`/home`).** Avatar + ime gore lijevo, hamburger gore desno (Početna /
Zajednica / Postavke). Naslov "Postojeće igre" + badge s brojem. Search.
Lista soba: kartica = ime sobe (dvije hrvatske riječi, npr. "medeni-fakultet"),
badge cilja (163/501/701/1001), lokot ako je privatna, red avatara `2 vs 2` s
praznim krugom za slobodno mjesto, chevron. Fiksni zeleni CTA dolje
**"Nova igra +"**. Klik → mali modal "Do koliko se igra?" 163 / 501 / 701 /
1001 → soba se odmah kreira (bez forme za ime).

**„Brza 163" (2026-09-20).** Cilj `163` je zasebna disciplina, ne način igre:
najviše **tri dijeljenja**, prvi djelitelj nasumičan, pobjeđuje 163+ ili — ako
nitko ne stigne — veći zbroj nakon treće podjele; neriješeno kupuje još jednu.
Pravila su u `game/README.md` §1.7. Za UI to znači dvije stvari: chip „Brza
163" među ciljevima (natpis iz i18n ključa `game.create.quick.name`), a stol
umjesto „do 1001" piše napredak u podjelama (`PlayerView.maxDeals`, npr.
„dijeljenje 2/3"). Izbor `gameEndRule` u takvoj sobi nema smisla i skriva se —
server ga ionako normalizira na `prolaz`. Statistika je posebna kategorija
(`byTargetScore["163"]`).

Opis pri stvaranju kaže **„Bela bez zvanja — vrijedi samo bela”** prije ostatka
pravila. U dodatnim opcijama **„Bez zvanja: Da”** i **„Bela je dopuštena: Da”**
ostaju vidljivi, ali zaključani za cilj 163. Isto vrijedi u postavkama sobe;
server te vrijednosti postavlja pri stvaranju i svakoj izmjeni brze sobe.

**Soba (`/home/room`).** Gore: "Ime igre" (italic label) + **ime (501)** +
"🔒 Šifra za ulaz: 5810" (4-znamenkasti kod za ulazak). Izlaz ikona desno.
Četiri reda sjedala okomito: 2 reda, **"vs"**, 2 reda — moj red ima svijetli
obrub + zelenu točku (online). Prazan red: "čekam…" + gumb **"Dodaj bota +"**;
bot red: avatar + ime (Sova, Gica, Jelen…) + crveni ✕. Dolje: "Privatna igra"
toggle + zeleni CTA **"Pokreni igru ▷"**.
(Ispravak 2026-09-08: dvije grupe sjedala su **kartice bez naslova**. Naslovi
„MI”/„ONI” i brojači „1/2” su maknuti, a lijeva kartica je uvijek **domaćinov
par** — isti raspored na svakom ekranu, pa dvoje za istim stolom govore o
istom mjestu. Vidi README §3.3.)

**Stol (`/home/game`).**
- Vrh: **scoreboard** panel: "Mi" (**bodovi tekuće podjele velikim**, ukupni
  rezultat partije malim ispod) | u sredini nakon zvanja tamni kvadrat s
  **ikonom aduta i imenom zvača u istoj ćeliji** | "Oni".
  (Ispravak 2026-09-08: ranije je ovdje pisalo obrnuto. Veliki broj je
  „bodovi mješanja” — ono što igrač zbraja dok traje podjela; ukupno se
  mijenja jednom u nekoliko minuta i dovoljno mu je malo mjesto.)
- Partner gore (avatar + ime), protivnici lijevo/desno na sredini visine,
  ja dolje. Ime igrača na potezu dobije svijetlu pilulu.
- Sredina: **štih** — odigrane karte padaju u sredinu **nagnute prema svom
  sjedalu** (rotacija ±10–25°), lagano se preklapaju; karta u letu je
  poluprozirna; kad štih završi, karte nestanu (fade) i bodovi se dodaju.
- Iznad ruke status: zelena pilula **"Tvoj potez"** ili tekst "Sova je na
  potezu" / "Jelen odlučuje" (zove aduta). Badge **"D"** za djelitelja na rubu ladice.
- **Ruka**: tamna zaobljena ladica, **8 fiksnih slotova**; odigrana karta
  ostavlja **prazninu** (ruka se ne prelaže — prsti ne promašuju). Karte se
  dijele animacijom iz sredine u slotove.
- Zvanje aduta: red 4 ikone boja + "Dalje"; djelitelj bez "Dalje".
- Nakon prvog štiha modal **"Zvanja"** ("Nitko nije imao zvanja" ili popis).
- Dno: red **brzih reakcija** (😏 👏 🍀 🤦 ⏳ 🤝) — tekst reakcije iskoči iznad avatara pošiljatelja.
- Nema highlighta legalnih karata (klik na ilegalnu se ignorira) — **mi to radimo bolje**.

**Postavke.** Uredi profil, Jezik (zastavice), Zvuk toggle, **Smanji
animacije** toggle, **Vrsta karata: Francuske / Mađarice / Moderne**
(sličice špila), Izbriši račun.

## 2. Naš cilj (v2) — što se mijenja

1. **Mađarice su zadani špil — a od 2026-09-20 biraju se ČETIRI špila.**
   Registar je `frontend/src/game/util/cards.ts` (`DeckStyle`, `DECK_STYLES`,
   `DEFAULT_DECK`, `isHungarianDeck`, `deckHasImages`); id-evi su ono što se
   pamti u `localStorage` (stari `"madjarice"` migrira u `klasicne`):

   | id | naziv | što je | gdje |
   |----|-------|--------|------|
   | `klasicne` | Klasične / Klasične | digitalni set Tell uzorka autora `tomasdrus` (github.com/tomasdrus/hungarian-playing-cards), uz **dopuštenje autora za bela-turniri.com (2026-09-20)**. | `cards/madjarice/assets/klasicne/<RANK><SUIT>.webp` + `BACK.webp` + `suits/{HERC,KARA,PIK,TREF}.webp` |
   | `moderne` | Moderne / Moderne | naši stariji skenovi, očišćeni u **istu geometriju**, pa idu kroz identični kod (bez cropa i filtera). **Zadani.** (od 2026-09-20, zahtjev korisnika) | `cards/madjarice/assets/moderne/<RANK><SUIT>.webp` + `BACK.webp` |
   | `vektorske` | Vektorske / Vektorske | naš inline SVG (`MadjaricaCard` + `figures.tsx`, `vignettes.tsx`, `SuitGlyph.tsx`) — **nema rastera, SVG JE karta**; isti kod je ujedno fallback dok se slika špila dekodira | — |
   | `francuske` | Francuske / Francoske | originalna CSS karta (rang + ♥♦♠♣) | — |

   Rasterski špilovi su WebP 363 × 585, alfa — zaobljeni kutovi su prozirni,
   pa je *slika cijela karta*: bez bijelog okvira, bez inseta i bez korekcije
   boje; ispod nje stoji vektorsko lice dok se slika ne dekodira. Sva tri
   mađarska špila dijele istu kutiju, isti radijus i istu sjenu. Ako špil ikad
   nestane, fallback je vlastiti SVG — nikad tuđi PNG bez dopuštenja.

   **Poleđina je jedna za sve špilove** (2026-09-20, zahtjev korisnika: „ova
   ljubičasta nije dobra”). Zatvorena karta se crta u CSS-u — krem karta,
   unutar nje zeleni rešetkasti panel u brandu s tankom unutarnjom linijom
   (`CardBack` u `components/PlayingCard.tsx`). `BACK.webp` iz špilova se više
   ne prikazuje: `klasicne` ima ljubičasti raster koji ne pripada ovoj temi, a
   poleđina koja se mijenja sa špilom ionako nije nosila nikakvu informaciju.
   Bonus: CSS poleđina je trenutna, pa novo dijeljenje nikad ne bljesne bijelim
   pravokutnicima.

   **Adut prati špil** (2026-09-20, zahtjev korisnika: „kad se pozove adut
   koristi prikaz aduta vezan uz odabrane karte”). Jedna komponenta,
   `components/DeckSuitIcon.tsx`, odgovara na „kako izgleda boja”: `klasicne`
   → vlastiti otisnuti znak iz `assets/klasicne/suits/`, `moderne` i
   `vektorske` → naš vektorski glif, `francuske` → ♥♦♠♣. Kroz nju idu semafor,
   medaljon zvača, `TrumpBadge`, tipke za zvanje, trump flash i blok (preko
   `SuitIcon` / `SuitGlyph`, koji samo čitaju postavku).

   Mapiranje engine → mađarice:
   `HERC`=**srce** ❤, `KARA`=**bundeva** (zvono), `PIK`=**list/zelena**,
   `TREF`=**žir**; `7 8 9 10`=**VII VIII IX X** (rimski), `J`=**Dolnji**
   (unter), `Q`=**Gornji** (ober), `K`=**Kralj**, `A`=**As** (godišnje doba
   na Tell asu: srce=proljeće, bundeva=ljeto, list=jesen, žir=zima).
   Francuski špil ostaje kao opcija u postavkama (postojeći CSS render).
2. **Stol = jedna kolona ≤ 720 px** i na desktopu, kao bela.fun; ne
   raštrkani 4 kuta na širokom ekranu. **Dvije površine, ne jedna**: kolona
   je *soba* (`FELT`, duboka felt-zelena `brand.950 → brand.900`, paneli
   tamno "glass"), a u njoj stoji *stol* — svijetlija elipsa
   (`TableSurface`, `brand.700 → brand.900`) s rubom, vinjetom i mekim
   centrom. Sjedala prekrivaju rub elipse pa se vidi da sjede **oko** nečega,
   a štih pada na sredinu stola, ne u prazno. Svijetla tema: isti tamni stol
   (stol je uvijek taman; samo chrome oko njega prati temu). Vidi §4.
3. **Scoreboard** kao bela.fun (Mi/Oni, **tekuća podjela veliko + ukupno malo
   ispod**, adut i zvač u jednoj ćeliji u sredini; broj podjele, cilj i
   štihovi u tankom redu ispod). "Mi/Oni" relativno mom timu. Djelitelja se
   mora vidjeti na prvi pogled — "D" na avataru u boji koja se ne da
   previdjeti, ne mikro-badge.
4. **Ruka s fiksnim slotovima** + praznine; legalne karte podignute i
   svijetle, ilegalne zatamnjene (naša prednost); tap-target ≥ 44 px; na
   uskom ekranu 8 karata se **preklapaju** (negativni margin), ne scrollaju.
5. **Štih**: nagnute karte prema sjedalu, let 320 ms iz sjedala, poluprozirno
   u letu, dwell 950 ms, fade prema pobjedniku. `prefers-reduced-motion` +
   ručni toggle "Smanji animacije".
6. **Turn**: najjači signal je na **sjedalu**, ne u pilulici — vidi §4.3.
   Pilula "Tvoj potez" / "X je na potezu" / "X zove" ostaje kao potvrda
   teksta ispod stola.
7. **Zvanja** modal nakon prvog štiha s kartama (naše `DECLARATIONS_REVEALED`),
   "Bela!" flash. Rijetki **belot** (svih osam karata iste boje) dobiva zaseban
   prikaz cijele ruke prije završnog rezultata. **Sažetak podjele** (prolaz/pad, štiglja, zvanja) i
   "Sljedeća podjela" — bela.fun to nema tako jasno; zadržati naše.
8. **Emoji reakcije** (6 komada, rate-limit 1/3 s) — protokol `chat.react`.
9. **Lobby/soba** kao bela.fun: lista soba s avatarima `2 vs 2`, search,
   fiksni CTA "Nova igra", modal 501/701/1001, auto-ime sobe (dvije hrvatske
   riječi), **šifra za ulaz** (4 znamenke) + "Pridruži se šifrom", privatna
   igra, sjedala u redovima s "Dodaj bota" / ✕, "Pokreni igru".
10. **Postavke igre** (u `/igra`, ikona zupčanika): zvuk (snimljeni uzorci za
    kartu/miješanje — Kenney "Casino Audio", CC0, `frontend/src/game/sounds/`
    — uz WebAudio sintezu kao fallback dok se uzorci ne učitaju i za pobjedu/
    poraz), smanji animacije, vrsta karata (Klasične / Moderne / Vektorske
    / Francuske — mreža 2 × 2 da stane na 360 px, svaka opcija crta uzorak
    svojim špilom), **„Drži zaslon uključenim”** (Screen Wake Lock, zadano
    uključeno — vidi §7.5), spremljeno u `localStorage` preko
    `hooks/useGamePrefs.ts`.
    Odabir špila grije taj špil (`cards/madjarice/preload.ts` →
    `preloadDeck`, idempotentno **po špilu**) i predaje ga servisnom workeru
    za offline (`cards/deckOffline.ts`).
11. **Mobilno**: `100dvh` stol, safe-area dolje, bez page-scrolla, ruka
    dokirana dolje, scoreboard kompaktan (jedan red), landscape podržan
    (ruka i dalje dolje, sjedala bliže sredini).
12. Sve stringove hr + sl. Bez novih runtime dependencyja.

## 3. Tokeni (frontend/src/system.ts) koje UI koristi
`brand.*` (felt zelena ramp), `bg.panel`, `fg`, `fg.muted`, `border.subtle`,
`glass.panel` layerStyle. Karte su fizički objekti: lice krem `#f7f1e3`,
tinta `#1c1c1c`, crvena `#c0272d`, zelena lista `#2f8f52`, žir smeđa `#7a4a1d`,
bundeva zlatna `#d9a521` — fiksno u obje teme.

## 4. Ploča za sjedenje (redizajn 2026-09-08)

Prijavljene greške stare ploče: četiri sjedala su bila tri različite
komponente (gore red, bokovi stupac s imenom i čipom u istoj liniji, pa se
"Bot Ivo" prikazivao kao "Bot…" iako je oko njega bio prazan filc), "D" badge
je sjekao prsten avatara, stola kao objekta uopće nije bilo, donja trećina
filca bila je prazna, "tko je na redu" bila je blijeda pilula, a "tko zove"
prolazni čip.

### 4.1 Geometrija — jedan izvor istine
`components/tableStyles.ts` → `tableGeometry(bottomSeat)` postavlja CSS
varijable na korijenu stola; `util/seats.ts` (`SEAT_ANCHORS`),
`TableSurface` i `TrickArea` **samo ih čitaju**. Nema više triju skupova
magičnih brojeva u tri datoteke.

**Ažurirano 2026-09-13 (HUD v3, §6).** Kutija više nema fiksnu visinu: sve se
izvodi iz `--box-h`, koji je `clamp()` po `vh`, pa stol **raste s ekranom**
umjesto da pliva u njemu. Sjedala su i dalje prva, a stol se računa iz njih —
obrnuto bi na uskom ekranu (gdje je cloth ograničen na 94 %) gurnulo sjedala
u hrpu štiha.

**Tablica usklađena s kodom 2026-10-28** (prethodna je bila iz 2026-09-13 i
nije pratila 2026-09-20 / 2026-10-12: `TIGHT` blok u geometriji više ne
postoji, kutija na telefonu prati `--pile-k`, od 48em prati izmjereni red).
Stupci su `tableGeometry`-jevi blokovi; `pile-k` je `--pile-k` iz
`useTableScale` (§7.6), `box` je `--box-h`, „gled.” = gledatelj
(`bottomSeat`, donje sjedalo na filcu).

| var | base (telefon) | ≥48em (`WIDE`) | tablet (`html[data-tablet]`, 2026-10-28) | NARROW (≤360 šir.) | SHORT (≤560 vis.) |
|---|---|---|---|---|---|
| `--box-h` | `min(100%, 116 + pile-k·214)` (gled. 206) | `min(100%, clamp(430, 54vh, 580))` (gled. +90) | `min(100%, clamp(430, 64vh, 960))` (gled. +90) | — | `100%` |
| `--seat-w` | 92 | 116 | 156 (do 2026-10-29: 132) | 82 | — |
| `--seat-h` | 102 | — | 138 (do 2026-10-29: 114) | — | 84 |
| `--seat-clear-x` | `pile-k·104` | `pile-k·132` | — | — | 72 |
| `--seat-clear-y` | `pile-k·102` | `pile-k·126` | — | — | 80 |
| `--seat-overlap` | 18 | — | — | — | 14 |
| `--seat-x` | `max(clear-x, min(.46·box, 200))` | `…min(.46·box, 240)` | `…min(.5·box, 480)` → anchor stane na rubu stupca | `…min(.42·box, 132)` | 170 |
| `--seat-y` | `max(clear-y, min(.24·box, 200))` (gled. .22) | `…min(.32·box, 190)` (gled. .22) | `…min(.36·box, 330)` (gled. .30) | — | 84 |
| `--cy-free` | `pile-k·112` | `seat-y + 10` | — | — | 86 |
| `--table-cy` | `100% − cy-free` (gled. 50 %) | `clamp(seat-h + 4 + pile-k·118, 60 %, 100% − pile-k·118 − 2)` (gled. 50 %) | — | — | — |

Kutija na telefonu je točno prsten koji drži (116 px fiksno + 214 × `pile-k`;
`RING_FIXED` / `RING_SCALED` u hooku), od 48em `clamp` po `vh` ograničen na
izmjereni red, a na tabletu isti `clamp` s većim stropom da uzme cijeli red
(§7.6, „Tablet”). `--table-w` / `--table-h` još se postavljaju, ali ih od
odlaska `TableSurface`-a ne čita nitko (provjereno grepom 2026-10-28).

Stara tablica (2026-09-08), za usporedbu: `--seat-x` 126/168/104/160,
`--seat-y` 126/146/110/72, `--cy-free` 134/142/112/78, visina kutije fiksnih
354/382/316 px.

**Čistoća prema štihu.** `--seat-x/-y` su razmaci od **središta stola** do
unutarnjeg ruba sjedala i moraju nadmašiti polovicu hrpe štiha
(`TrickArea.tsx`): karta miruje na `REST_X` / `REST_Y` od središta (`md` 66 /
42 na telefonu, `ml` 78 / 50 od 48em — §7.4 i §7.9), pola karte je 36 / 58
(`md`, 72 × 116) odnosno 42 / 68 (`ml`, 84 × 135), a `cardScatter` je baci
još do 6 px dalje:

```
telefon (md)   66 + 36 + 2 = 104 px → --seat-clear-x   42 + 58 + 2 = 102 px → --seat-clear-y
od 48em (ml)   78 + 42 + 12 = 132 px                     50 + 68 + 8 = 126 px
```

Obje se granice množe s `--pile-k`, faktorom na koji `TrickArea` stvarno
skalira hrpu (telefon: budžet iz §7.6; od 48em 1 osim na niskim širokim
ekranima; tablet do 1,8 → 238 / 227 px). Razmaci su `max()` prema njima, pa
**nijedna veličina ekrana ne može gurnuti sjedalo u štih** — to je
invarijanta koju ova datoteka čuva.

**Cloth se izvodi iz sjedala**, ne obratno:
`--table-w = min(94%, 2·seat-x + 2·overlap)`,
`--table-h = min(2·cy-bottom − 10, 2·seat-y + 2·overlap)`, pa sjedala uvijek
sjede **na rubu** (preklapaju rim za `--seat-overlap`). Tipične izmjere:
390 px telefon → ~352 × 246, iPhone SE → ~330 × 214, 768 tablet → ~507 × 338,
≥1280 desktop → ~514 × 342, landscape telefon → ~376 × 174.

**Sve je čista duljina.** `--box-h` je `clamp()` po `vh`, pa je
`calc(0.46 · var(--box-h))` px na obje osi. Postotak bi se u `left:` razriješio
prema **širini**, a u `top:` prema **visini** — ista varijabla bi značila dvije
različite udaljenosti. Jedini postoci su `--table-w`-ov cap od 94 % (koristi se
isključivo kao širina) i `--table-cy` (isključivo kao top offset).

**Središte stola nije 50 % kutije** nego `--cy-bottom` iznad njezina dna
(`--table-cy = 100% − --cy-bottom`). Donje sjedalo je moje i crta se u
`MySeatBar` ispod filca, pa je simetrična kutija rezervirala cijelo prazno
sjedalo između bočnih sjedala i ladice s kartama — to je bila ona prazna
trećina. Gledatelj **ima** donje sjedalo, pa mu se `--cy-bottom` proširi na
`--seat-y + --seat-h`, `--box-h` dobije 90 px veći pod i gornju granicu, a
okomiti razmak raste sporije (0,22 umjesto 0,32 × `--box-h`) jer njegov prsten
mora stati **dvaput**. Svaki je anchor i dalje omotan u `min()` prema rubu
kutije, pa se na kratkom prozoru layout degradira na rub umjesto da izgura
sjedalo van filca.

### 4.2 Anatomija sjedala — ista na sve četiri strane
Stupac fiksne širine `--seat-w`, isti dijelovi, isti redoslijed, isti razmaci;
strana odlučuje **samo** gdje je stupac prikvačen.

```
[ avatar 42 px + prsten 3 px ]      48
              4
[ pilula s imenom, PUNA širina ]     22
              2
[ status-čip, rezervirani slot ]     17   (nestaje u landscapeu)
                                   = 94 = --seat-h
```

Četiri trajne oznake, svaka u **istom kutu na svakom sjedalu**, postavljene
`pinAt()`-om tangencijalno **izvan** prstena (računa se iz veličine avatara,
pa vrijedi i za manji avatar u `MySeatBar`):

| kut | oznaka |
|---|---|
| gore lijevo | BOT |
| iznad avatara | tekst brze reakcije (prolazan oblačić) |
| **dolje lijevo** | **medaljon aduta — ovo sjedalo zove** |
| **dolje desno** | **"D" djelitelj** |

Status-čip nosi samo ono što je trenutno istinito, po padajućoj hitnosti:
`Nije spojen` → `{n} s` (kad prsten pocrveni) → `Na potezu` → `Dalje`.
Pilula ima punu širinu sjedala pa se imena više ne krate.

**Izmjene 2026-09-13 (§6).** Anatomija, mjere i četiri kuta ostaju isti; mijenja
se samo **boja**: prsten i pilula nose **boju tima** (`TEAM`, §6) — prsten je
upaljen i kad sjedalo nije na potezu (meki tint), a na potezu postaje puni
conic s bojom tima (crven kad je hitno). BOT čip je tiši (`brand.900` +
`INK_MUTED`) jer je trajan i ne smije se natjecati s dvije oznake koje se
mijenjaju svaku podjelu; **„D” je zlatni kovani novčić** (metalni gradijent,
osvijetljen unutarnji rub, tamno slovo) umjesto plosnatog amber diska. Ime je
`11px` na base, `12px` od `md`. Podizanje sjedala na potezu je 4 px (bilo 3).

### 4.3 Tko je na redu — četiri kanala odjednom
Na **sjedalu**: svijetli prsten s `turnDeadline` odbrojavanjem (conic
gradient; crven kad je hitno), **spotlight** koji se prelijeva na filc (puls
1,8 s, ugašen uz `reducedMotion`), puna svijetla pilula s imenom i podizanje
sjedala za 3 px. Ispod stola i dalje stoji `TurnPill` s tekstom. Prstenova
sekunda ispisuje se tek kad postane hitno.
Kad je pravi igrač na potezu, isti serverski timer crta se i kao obrub oko
donje `TurnPill` oznake. Botova oznaka ostaje mirna, bez odbrojavanja.

### 4.4 Tko zove — traje cijelo mješanje
`bidding.caller` + `bidding.trump` → medaljon s ikonom aduta na avataru
zvača, dolje lijevo, **cijelo mješanje** (ne prolazni čip). Isti medaljon
nosi i moj avatar u `MySeatBar` kad ja zovem. Srednja ćelija scoreboarda
(`TrumpBadge`: adut + ime zvača) ostaje — medaljon je dopuna, ne zamjena.

### 4.5 Stol kao objekt
`TableSurface`: elipsa `--table-w × --table-h`, centrirana na `--table-cy`;
`brand.700 → brand.800 → brand.900` radijalno, rub kao dva prstena
(`brand.900`, pa crni) umjesto bordera, sjena prema dolje, inset vinjeta +
tanka svijetla linija po gornjem rubu, unutarnji hairline prsten i blagi
centralni disk (132 px) kao "kuća" za štih. Elipsa je klipana na kutiju pa
donji rub izlazi prema igraču. Sve je iz `brand` rampe, `aria-hidden`,
`zIndex 0`.

### 4.6 Vraćeni okomiti prostor
44–64 px iz kutije stola + ~16 px iz `BiddingPanel` (gumbi 60 → 46 px, i
dalje iznad 44 px praga za dodir; padding 2 → 1,5). Dobitak ide u zrak oko
elipse (kolona centrira stol), pa scoreboard → stol → ruka ostaju tri bloka
bez page-scrolla na 390×844.

## 5. Zvanja na ekranu (2026-09-08)

### 5.1 Semafor: „+150” uz bodove podjele
`ScoreBoard` po timu i dalje ima **veliki broj = bodovi tekuće podjele iz
dovršenih štihova**, a `PlayerView.declarationPoints` (README §2) stoji uz
njega kao mali `+150`, `brand.200`, `textStyle="mono"`.

- **U istom je redu kao veliki broj**, ne u novom — §4.6 je ovaj ekran mjerio u
  pikselima i nema retka viška. Poravnat je `align="baseline"`, a stupac
  „Oni” ga crta `row-reverse` pa oba velika broja drže vanjske rubove, a
  bonusi su unutra.
- **Samo kad nije nula.** Zvanja boduje najviše jedan par (§1.4), pa druga
  strana obično nema ništa; iznimka je bela, koja je u tom broju (README §2),
  pa i „propali” par može dobiti `+20`.
- **Ne zbraja se u veliki broj.** Veliki broj je „koliko smo uzeli u
  kartama”; kad igrač računa „koliko još trebamo”, treba te dvije veličine
  odvojeno, a zbroj mu ionako stiže u sažetku podjele.

### 5.2 `DeclarationsReveal`: samo par koji boduje, bez naziva zvanja
- **Nema više zatamnjenog „PROPADA” bloka.** Zvanja para koji propada se ne
  šalju (§1.4) — nema ih što prikazati. Ostaje samo afirmacija „BODUJE”
  i rečenica „Naša/Njihova zvanja se boduju.”
- **Ako je izgubio MOJ par**, overlay dobiva jednu običnu rečenicu —
  `declarations.oursLost`, „Tvoja zvanja (70) propadaju.” — **bez karata**.
  Svoje karte igrač smije vidjeti (`view.declarations[mySeat]`), ali crtati
  ih ovdje ne služi ničemu: on ih drži u ruci, a nikakve tuđe karte se ne
  prikazuju. Zato: broj da, slike ne.
- **Uz svako zvanje idu samo karte i broj bodova.** Natpisi „terca (20)”,
  „kvarta (50)”, „četiri iste (150)” su maknuti (i ključevi
  `game.declaration.*`): za stolom to nitko ne izgovara, karte *jesu* zvanje,
  a bodovi su odmah do njih.

### 5.2a Zvanja se **polažu na stol** (2026-10-11, ideja vlasnika; 2026-10-12 drugi prolaz)
Otkrivanje zvanja više **ne otvara** `DeclarationsReveal`; taj overlay ostaje
samo iza gumba „PREGLED ZVANJA” u zaglavlju semafora. Trenutak otkrivanja
izgleda kao da je netko stvarno položio karte — **bez ijedne riječi**:
nigdje ne piše „terca” ni „četiri dečka”, karte *jesu* zvanje, a broj je
njegova vrijednost.
- **Na filcu** (`DeclarationsOnTable.tsx`, slot `Table.declarations`): karte
  zvanja svakog sjedala para koji boduje leže uz njegov avatar — gore red
  ispod suigrača, bočno redovi uz unutarnji rub sjedala (do 2026-10-13
  okomita lepeza, vidi „Raspored” niže), dolje uz rub. Uz svaku grupu, na kraju okrenutom prema sredini
  stola i okomito centrirana, **mala pločica s bodovima** („+20”, „+150”):
  mono, bold, boja para (`TEAM`), na `bg.panel` s tankim rubom. Ulazi
  fade-om kad sjedne zadnja karta grupe i odlazi s kartama.
- **Bacanje na stol** (2026-10-12, zahtjev vlasnika: „jače”): svaka tuđa
  karta ide iz avatara u tri takta, jedna WAAPI animacija po karti s
  offsetima — (a) **diže se** iz avatara dalje od sredine (+28 px, 1,06,
  180 ms ease-out), (b) **stoji** 160 ms, (c) **baca se** na svoje mjesto
  (280 ms, `cubic-bezier(0.22, 1.2, 0.36, 1)`, ljuljanje ±6° koje se smiri
  u kut mjesta, mali overshoot). `DECL_THROW_MS` 620. **Sve karte svih
  zvanja kreću ISTOVREMENO** (2026-10-12, vlasnik: ne jedna po jedna) —
  jedan takt za cijeli sloj, pločice fade-om kad karte sjednu. Odlazak kad
  `declarationsPending` istekne ostaje brzi deal-out prema avataru
  (220 ms), također sve karte odjednom.
- **Moje zvanje** (`CardFlight.tsx`, isti FLIP obrazac kao `TrumpFlight`):
  prave karte iz ruke (`Hand` dobiva `hiddenCards` i `data-card`) idu na
  svoje mjesto **istim trotaktnim bacanjem** (`CARD_THROW_MS` 620, klon
  skaliran oko svoje sredine iz pravokutnika ruke u pravokutnik mjesta),
  stoje tamo cijeli prozor, pa se vrate običnim letom (`CARD_RETURN_MS`
  320) — sve moje karte odjednom, bez razmaka po karti (2026-10-12).
  Mjesta u ruci dok su karte vani pokazuju **obrub praznog mjesta** (isti
  kao kad se karta odigra; 2026-10-13, vlasnik — prije su bila prazna), pa
  ruka drži oblik, i u lepezi;
  `playResumed` ne pušta potez (ni oznake poteza) dok zadnja karta nije
  sletjela i vratila se; sloj se skida `DECL_EXIT_MS` (360 ms) nakon
  zatvaranja prozora. Uz „Smanji animacije” karte i pločice se samo
  pojave/nestanu.
- **Bez treptanja** (2026-10-13, prijava vlasnika s iPhonea: treperi i kad
  karte idu na stol i kad se vraćaju). Uzroci i lijekovi:
  (1) tuđe karte su se bacale iz `useEffect`, tj. NAKON prvog iscrtavanja —
  jedan kadar su sve ležale gotove na svom mjestu, pa skočile do avatara i
  tek onda poletjele; sad sve WAAPI animacije sloja kreću iz
  `useLayoutEffect`, prvi kadar je već prvi keyframe. (2) Moja karta se
  skrivala u ruci u istom commitu u kojem se montirao klon, a klon je novi
  `<img decoding="async">` — WebKit ga zna prikazati kadar prazan čak i kad
  je slika u memoriji, pa karte jedan kadar nije bilo nigdje; isto pri
  slijetanju (klon nestaje u commitu koji pokazuje odredište). Sad se
  predaja **preklapa**: klon se parkira iznad izvora koji ostaje vidljiv,
  čeka `img.decode()` (najviše 150 ms) i jedan kadar, pa tek kad krene
  `onStart` skriva izvor; na slijetanju `onLand` pokaže odredište ispod klona
  koji drži zadnji keyframe (`fill: both`), a klon se skida dva kadra
  kasnije (`onDone`). Vidljivost je **po karti** (`hiddenHandCards` /
  `hiddenFeltCards`, napredak leta označen nogom `out`/`back`). (3) Slika
  koja je već dekodirana kad se karta montira crta se s `decoding="sync"`
  (`useDecodedImage`), pa nijedna nova karta (klon, karte na stolu, štih)
  ne iskače prazna. (4) Sloj se skidao fiksnih 360 ms nakon kraja prozora,
  a povratak traje 320 ms + start — na sporom telefonu klon je otkinut tik
  pred slijetanje; sad sloj čeka da su moje karte doma (`DECL_EXIT_MS` =
  220 + 40 vrijedi samo kad mojih karata nema). Letovi imaju zakucane
  pravokutnike i nogu, pa ih novi identitet `tableReveal` (početak odlaska)
  ne može ponovno pokrenuti.
- **Raspored** (2026-10-13, vlasnik: bočni stupci pokazivali su samo ~26 px
  svake karte i ležali preko avatara i imena). Sve karte leže u **redovima**,
  jedan red po zvanju — i bočno: redovi naslagani, centrirani na visini
  sjedala, odmah uz unutarnji rub bloka sjedala (portretna formula
  `50% − --seat-x` nije znala za `--seat-gutter` stezanje pa je na 390 px
  stupac stajao 36 px u sjedalu; gornji red je počinjao 8 px u bloku
  partnera). Svaka karta osim zadnje pokazuje 26 od 56 px (**46 %**, cijeli
  kut s rangom i bojom). Pločica bočnog reda visi s unutarnjeg kraja reda
  (preklapa zadnju kartu 10 px); dva zvanja istog sjedala su dvije grupe sa
  svojim pločicama. Svaki blok se **prilagodi filcu** u layout effectu
  (`--decl-fit`, nikad iznad `--decl-k` 0,86 / 1 / 0,72, ni ispod 0,5):
  bočni red smije do središnje crte (ili do drugog sjedala kad druga strana
  nema karata), visina ostaje između partnerova sjedala i dna filca, gornji/
  donji red unutar širine. Kad karte imaju **obje** strane i to daje veće
  karte, redovi se **smaknu** (`--decl-shift`): lijevi iznad središnje crte,
  desni ispod, svaki slobodan preko cijele širine — na 390 px jedna terca po
  strani je 0,64 centrirano, 0,86 smaknuto. Landscape (`landscapeDeclSlot`,
  `scale` 0,78) dobiva isti fit i pomak; sjedala na `Table` nose
  `data-table-seat` da fit nađe dno partnerova bloka.
- **Dolje ništa.** Za vrijeme prozora (i dok se moje karte vraćaju) traka
  ispod ruke je prazna — ni reakcije ni obavijest; reakcije se vrate s
  potezom. (Prvi prolaz je ondje imao `DeclarationsNotice` s imenima
  zvanja i ključeve `game.declaration.*`; oboje je uklonjeno 2026-10-12.)
- Reconnect usred prozora ne dobiva ništa od ovoga (kao što ni popup prije
  nije; pilula i dalje kaže „Igra računa zvanja…”).

### 5.3 `BelaPrompt`: „Zovi belu?” (2026-09-08)
Zvanje bele više nije automatsko — igrača se **pita** (README §1.4). Pitanje je
u cijelosti na klijentu: postavlja se kad igrač dodirne K ili Q aduta držeći
obje, a odgovor odlazi kao zastavica na istom potezu, pa za stolom nitko ne
čeka.

- **Ne zaklanja štih.** Panel je usidren na **dnu felta**, preko ladice s
  rukom (koja je dok pitanje stoji ionako `disabled`) — bez backdropa i bez
  zatamnjenja. Štih je cijelo vrijeme čitak, jer se odluka donosi upravo na
  temelju onoga što je na stolu. Zato ovo **nije** centrirani modal kao
  `DealSummary` ni prekrivač kao `DeclarationsReveal`.
- **Oba odgovora su jedan dodir.** Dva gumba jednake težine, jedan do drugoga,
  visine 46 px (isti prag kao `BiddingPanel`); nema odustajanja i nema trećeg
  puta. Iza svega otkucava 20-sekundni timer poteza, pa je svaki dodatni korak
  skuplji nego što izgleda.
- **Jedan redak objašnjenja** (`bela.askHint`, „20 bodova — ali ako padnete,
  idu protivniku”): pitanje bi bez njega izgledalo kao formalnost, a razlog
  zbog kojeg postoji nije očit dok ga netko jednom ne izgubi.
- **Potvrda je postojeći `BelaFlash`.** Ništa ne javlja da je bela odbijena —
  ni protivniku ni suigraču — jer bi to objavilo da to sjedalo drži K+Q aduta
  (README §1.4). Odbijanje izgleda kao obična odigrana karta.
- Panel se sam zatvara čim pitanje prestane biti naše: potez je otišao dalje
  (istekao timer, bot odigrao umjesto nas), podjela je gotova, ili karte više
  nema u ruci.

## 6. HUD v3 (2026-09-13)

Dijagnoza koja je pokrenula ovaj krug (screenshot ~1700 px): prazan filc oko
malog clotha, „Zvanja” i „Štihovi” kao tekstualni ghost gumbi koji izgledaju
kao naslovi, semafor bez ikakvog osjećaja napretka prema cilju, timovi
nekodirani bojom, predimenzionirana ladica s kartama na širokom ekranu i tri
slične tamnozelene plohe bez hijerarhije.

Odgovor je **jedan HUD sloj** (gore semafor + kontrole, dolje ladica +
akcije) od dosljednog tamnog stakla, a između njih **stol kao fizički
objekt** na kojem sjedala sjede na rubu.

### 6.1 Boja tima — `TEAM` u `tableStyles.ts`
```
TEAM = { us: "brand.300", them: "#d9a521" }   // naša zelena, njihovo zlato
TEAM_SOFT = isti par na 55 % alfe            // hairline, glow, prsten u mirovanju
```
Zlato je bundevina boja s mađarica — jedina nova semantička boja u igri i
jedini novi literal. Čita se na **četiri mjesta i nigdje drugdje**:
`Seat` (prsten + pilula s imenom), `ScoreBoard` (kartica tima, „+150”, traka
napretka), `TrumpBadge` (obrub ćelije = tim zvača), `Hand` (glow legalnih
karata koristi `TEAM_SOFT.us` jer je ruka uvijek moja). Kanal je **redundantan**
— raspored, natpisi i brojevi i dalje govore isto — pa se ništa ne gubi ako ga
igrač ne primijeti; zato nije ni dostupnost-kritičan, a par zeleno/zlatno ionako
ne kolabira kod crveno-zelene sljepoće.

### 6.2 Semafor: kartice tima + traka napretka
Dvije **kartice** (MI / ONI) s hairlineom u boji tima i središnja trump ćelija
čiji obrub nosi boju **zvačeva** tima. Veliki broj ostaje tekuća podjela
(`2xl` base, `4xl` od `md`), „+150” uz njega u boji tima, ispod jedan redak
`ukupno 512 · do 1001` (tabular-nums). Pod njim je **traka od 2 px**:
`ukupno / cilj`, puni se od **vanjskog** ruba kartice prema unutra, pa dvije
trake rastu jedna prema drugoj. „512, do 1001” je dva broja i oduzimanje;
polupuna traka je isti podatak bez računanja. Stari podnožni redak je nestao
(cilj je u traci), ostao je samo chevron za povijest i to samo kad povijest
postoji. Traka ima `role="progressbar"` i `aria-label` (`game.score.progress`)
jer 2 px nije nešto što se vidi.

### 6.3 Stol: stadion s rubom, teksturom i vinjetom
`border-radius: 999px` na pravokutniku širem od visine — silueta stola za
kartanje, a ne još jedan panel u nizu panela. Slojevi izvana prema unutra:
**rim** (tamna traka, kao `border` istog elementa da postoji samo jedan
radijus; osvijetljen gornji rub, stvarna sjena prema sobi) → **cloth**
(radijalni gradijent, vinjeta kao `inset` sjena jer bi gradijent bandao) →
**tekstura** (`feTurbulence` kao inline SVG data-URI, `soft-light` 11 % na
clothu, `overlay` 4 % u sobi — ubija bandanje i daje filc) → **disk** za štih
(jedan slabi prsten, bez križića). Tekstura je `::before` sa `z-index: -1` uz
`isolation: isolate` na domaćinu: sloj s `mix-blend-mode` iznad sadržaja bi se
miješao u imena i brojeve.

Visina raste s ekranom (`--box-h`, §4.1), cloth se izvodi iz sjedala, a
sjedala preklapaju rim za `--seat-overlap`.

### 6.4 Ladica: 4 × 2 na telefonu, **1 × 8 od 48em**
Isti fiksni sortirani slotovi (pravilo 1 iz §2.4 se ne mijenja), samo drugi
oblik mreže: osam `md` karata je 618 px, kolona je ondje 760 px, pa red stane
bez smanjivanja karte i vraća ~130 px feltu. Legalne karte dok sam na potezu
dobiju **lift 6 px + glow** (`0 0 0 2px TEAM_SOFT.us, 0 10px 24px rgba(0,0,0,.45)`)
na **slotu**, ne na karti: `PlayingCard` zadržava vlastitu fiziku (hover lift,
focus ring), a glow nacrtan na karti bi ga odrezao njezin `overflow: hidden`.
Ilegalne karte se i dalje **ne zatamnjuju**. Dok je igrač na potezu sve su
karte gumbi; dodir nedopuštene karte objašnjava da se trenutačno ne može
odigrati, dok samo dopuštena šalje potez. Uz
`reducedMotion` ostaju i lift i glow (to je statični stil), gasi se samo
prijelaz između stanja.

### 6.5 Zaglavlje: `TableHeader.tsx`
Nova komponenta. Lijevo strelica natrag + ime sobe (`sm`, semibold, INK) +
statusni čipovi (`StatusChip` se preselio ovamo iz `GameRoomPage`), desno
**grupa pill gumba s ikonom i badgeom**: „Zvanja” (`FiFileText`, badge = bodovi
zvanja kad ih ima, disabled dok nisu otkrivena) i „Štihovi” (`FiLayers`, badge =
broj odigranih štihova), pa zupčanik. Ispod `md` natpisi nestaju, ostaju
ikona + badge, a riječ živi u `aria-label`/`title`. Komponenta **nema stanja** —
sve brojke računa stranica koja ima `view`.

### 6.6 Ostalo
- **`TurnPill`** dobiva ikonu stanja (`FiPlay` / `FiTarget` / `FiClock` /
  `FiMoreHorizontal`, `aria-hidden`); ton „you” je `TEAM.us` puni s blagim glowom.
- **`ReactionsBar`** je **jedan segmentirani glass pill**: šest gumba 44 × 44 bez
  vlastitih obruba, hairline samo *između* njih, a cooldown gasi cijeli segment
  na 45 % umjesto šest diskova posebno.
- **Površine**: `FELT` je tamniji i mirniji + tekstura; `GLASS` je
  `brand.950/72` s hairlineom `brand.600/40` i **gornjim highlightom**
  (`inset 0 1px 0 rgba(255,255,255,.06)`) — tri neosvijetljena pravokutnika
  jedan iznad drugoga čitaju se kao jedna ploha sa šavovima.
- **Kolona** (`GameRoomPage`): `base 100%` → `md 760` → `lg 840` → `xl 900`.
  Okomiti redoslijed: HUD → stol (`flex 1`) → `MySeatBar` → `BiddingPanel`
  (samo kad je moj red) → ladica → reakcije. `SHORT` i `TIGHT` ponašanja iz §4
  su netaknuta.
- **Motion**: nove tranzicije su ≤ 160 ms; `reducedMotion` gasi kretanje, ne
  izgled.

## 7. Red događaja: kad se vide dvije karte iz talona i što kad istekne vrijeme (2026-09-20)

### 7.1 Talon se otkriva **na zvanje aduta**, ne 2,4 s poslije
Engine u istom stanju zaključa adut *i* dopuni ruku na osam karata, a
`useEventQueue` taj trenutak namjerno razlaže na ljudske korake
(`BID` 800 ms → `TRUMP_SET` 1600 ms → `HAND_COMPLETED` 1600 ms →
`DECLARATIONS_REVEALED` 4000 ms = točno 8000 ms serverskog `declarationsMs`).
Maska `talonRevealedDeal` u `GameRoomPage.tsx` ranije je čekala
`HAND_COMPLETED`, pa su se dvije nove karte pojavljivale 1,6–2,4 s nakon što
je stol već znao adut — zvač je gledao svojih šest karata i čekao
(zahtjev korisnika: „kad se odazove adut stavi da se odmah vide dodatne 2
karte, a ne da se mora cekati”).

Sada masku otključava **prvi događaj koji pokazuje zvanje**: `BID` (a
`TRUMP_SET` i `HAND_COMPLETED` ostaju kao rezervni okidači). Ključ je i dalje
**red događaja**, a ne `view.bidding.trump` — tuđi „Dalje” čipovi odigraju se
prije zvanja kao i do sada, a nijedan dwell se ne mijenja, pa zajednička
startna linija od 8 s ostaje netaknuta. Ruka zadržava fiksnih osam slotova,
prikvačena kašnjenja dijeljenja i `sessionStorage` ključ layouta
(`Hand.tsx`, `handLayout.ts`): dvije nove karte samo *umontiraju* se u svoju
sortiranu poziciju i odigraju `DEAL_IN`, ostale zadrže svoj DOM čvor.
Maske se i dalje brišu na svakoj `BIDDING` fazi (nova podjela, revanš).

### 7.2 „Propustio si potez”
Kad istekne 15 s, server jednom odigra potez umjesto igrača i sljedeći
`game.state` nosi `autoPlayed: true` (`gameRoom.ts`, `actForSeat`). Zastavica
ne nosi sjedalo, pa se potez pripisuje preko događaja: `game.events` ide
**prije** svog `game.state`, a jedan `apply()` je jedna akcija, pa je akter
sjedalo zadnjeg `BID` / `PASS` / `CARD_PLAYED` u tom okviru. Ako je to moje
sjedalo, otvara se `MissedTurnDialog` — mali informativni dijalog, ništa ne
blokira i ne pauzira red događaja.

Namjerno usko: ne pali se za tuđi istek, ne za gledatelje, ne za zaostale
događaje koje dobije klijent pri (ponovnom) ulasku (kursor preskače sve što je
već u ring bufferu, isto kao kursor za zvukove) i ne za automatski
`NEXT_DEAL` (njegov okvir nema događaj sa sjedalom). Zatvara ga gumb, backdrop,
kraj partije, ili — najprirodnije — sljedeći moj potez: svaki `game.bid`,
`game.pass` i `game.play` gasi dijalog. Nema „away” načina na serveru: igrač
jednostavno nastavlja na sljedećem svom potezu.

### 7.3 Fanfara ide uz ekran, ne uz zadnju kartu (2026-09-20)
`GAME_OVER` stiže u istom okviru kao i zadnja odigrana karta, dok red
događaja još skuplja zadnji štih, pa se pobjednički/gubitnički zvuk čuo
nekoliko sekundi prije nego što se ukazao „Pobjeda!” dijalog (zahtjev
korisnika: „trebao bi se cuti tek kad se pojavi ekran”). Zato `GameRoomPage`
na `GAME_OVER` samo **parkira** koji je to zvuk (`overSound`), a pušta ga
efekt koji gleda `gameOverOpen` — isti uvjet koji otvara `GameOverDialog`
(`phase === "GAME_OVER" && idle && !overDismissed`). Zvuk se troši, pa
ponovno otvaranje dijaloga nakon odbacivanja šuti, a klijent koji uđe u već
gotovu partiju i dalje ne čuje ništa (kursor preskače zaostale događaje).
Haptika `gameOver` ide s njim.

Uz to, **„Pokreni igru” ima svoj zvuk na klik** (2026-09-20, zahtjev
korisnika): kratka uzlazna dvotonska zvonjava `gameLaunch`, odsvirana u samom
`onStart` handleru prije `room.start`, dakle prije bilo kakvog odgovora
servera. Prvo ide `primeAudio()` — na iOS-u se audio kontekst smije otključati
samo unutar korisničke geste, a većini igrača je taj klik prva gesta u
sesiji. Miješanje prve podjele (`gameStart`) ostaje gdje je bilo, na `DEALT`
za `dealNo === 1`, i ulazi ispod zvonjave koja je dotad gotova.

### 7.4 Geometrija sredine stola (2026-09-20)
Tri broja drže „svi bacaju na sredinu”: `REST_Y` u `TrickArea.tsx`
(42/54 → 32/42, okomiti razmak karata u štihu), dodatnih −8 px samo za gornju
kartu (ispod suigračevog čipa statusa) i odmak gornjeg sjedala u
`SEAT_ANCHORS.top` (32 → 14 px), uz `--box-h` manji za istih 18 px. Bočna
sjedala dobila su `--seat-gutter` (8 px): prije su na uskom telefonu smjela
sjesti uz sam rub, pa je zeleni okvir „na potezu” bio praktički nevidljiv.
Sve četiri vrijednosti su i dalje na jednom mjestu (`tableStyles.ts` +
`util/seats.ts`), a `--seat-clear-x/y` su gornja granica koja se nije mijenjala.

### 7.5 Zaslon, odabir teksta i zvanje aduta (2026-09-20)

**„X zove adut” je sad pravi modal.** `TrumpFlash` više nije pilula na filcu
nego isti portal + zatamnjena pozadina + kartica kao `DeclarationsReveal`, s
velikim znakom boje (88 px). Traje `TRUMP_FLASH_MS` = 1500 ms, unutar vlastitog
dwella `TRUMP_SET` (1600 ms) i puno kraće od zvanja (4000 ms), pa se red
događaja ne mijenja. Ne može se zatvoriti rukom i ima `pointerEvents: none` —
nestane prije nego bi ga itko dotaknuo, a gutanje dodira kojim se baca sljedeća
karta bilo bi gore od same objave.

**Za stolom se ništa ne označava.** Dugi pritisak na kartu ili ime dizao je
iOS-ove ručice za odabir i povećalo usred dijeljenja. Korijen sobe
(`GameRoomPage`) sad nosi `user-select: none` + `-webkit-touch-callout: none`,
uz iznimku za `input`/`textarea`/`contenteditable`. Portali su izvan tog
podstabla, pa isto pravilo imaju `DeclarationsReveal` i `TrickHistory`
(`TrumpFlash` ionako ne prima dodire).

**„Drži zaslon uključenim”** (`hooks/useKeepAwake.ts`, postavka `keepAwake`,
zadano uključeno). Screen Wake Lock je web API, ne samo nativni: Chrome/Edge
odavno, Safari od iOS 16.4 — dakle radi i u instaliranom PWA-u. Gdje ga nema,
hook ne radi ništa i prekidač se uopće ne prikazuje (`keepAwakeSupported`).
Dva pravila API-ja koja hook poštuje: preglednik otpušta bravu čim stranica
prestane biti vidljiva i ne vraća je sam (zato ponovno traženje na
`visibilitychange`), a `request()` odbija umjesto da baca (prazna baterija,
politika) — svaki neuspjeh se guta. Brava drži zaslon **upaljenim**, ne
svijetlim: iOS ga i dalje zatamni, samo ga neće zaključati. Aktivna je samo
dok traje partija (`phase !== null && phase !== "GAME_OVER"`), ne u predsoblju
i ne nad završnim dijalogom.

**Prsten stola je na telefonu prilijepljen uz vrh.** Red koji drži `Table`
ima `justify={{ base: "flex-start", md: "center" }}`: višak visine ide ispod
bloka, a ne pola iznad, jer je razmak između zaglavlja i sjedala bio taj koji
je čitao kao prazan (2026-09-20, zahtjev korisnika).

**Zvuk kad netko sjedne** (`seatJoin`, 2026-09-20, zahtjev korisnika): dvije
tihe note kad igrač uđe u sobu ili se doda bot. Čita se iz `room.seats`, ne iz
`game.events`, jer sjedanje je stanje sobe. Prvi okvir sobe je nijem (to je
stol kakav je zatečen, ne dolazak četvero ljudi), odlazak ne zvuči, i jedan
okvir daje najviše jedan zvuk koliko god se sjedala promijenilo.

### 7.6 Telefon: ruka i štih se skaliraju prema stvarnom ekranu (2026-09-20)

Fiksni koraci (`sm` ruka, `sm`/`md` štih, tri media queryja koji ga opet
smanjuju) bili su ugođeni prema jednoj snimci zaslona i krivi na sljedećoj:
instalirani PWA, isti telefon u Safari kartici (adresna + alatna traka) i
visoki Android razlikuju se za 200 px visine. Dvije prijave u jednom danu —
„karte na stolu su jako male”, pa nakon pokušaja s `xs` rukom „karte u ruci se
jedva vide” — nisu bile o apsolutnoj veličini, nego o tome da je jedna hrpa
karata vidljivo manja od druge.

Zato je raspored na telefonu **budžet** (`hooks/useTableScale.ts`). Mjeri se
stvarna kutija sobe (`ResizeObserver` na korijenu `GameRoomPage`), oduzmu se
redovi koji se ne mijenjaju (semafor 106 + pilula poteza 32 + reakcije 56,
plus 34 px za home indikator samo u instaliranom PWA-u), a ostatak se dijeli
na dvije stvari koje se smiju rastezati:

- `--hand-k` — `zoom` dvorede ruke, koja se crta kao `sm` (56 × 90);
- `--pile-k` — `scale` štiha, koji se crta kao `md` (72 × 116), **i** razmaka
  sjedala koji od njega odstoje: `--seat-clear-x/y`, `--cy-free` i `--box-h`
  u `tableStyles.ts` množe se istom varijablom (116 px prstena je fiksno,
  214 px se skalira — `RING_FIXED` / `RING_SCALED`, držati u koraku).

Cilj podjele: karta na stolu i karta u ruci **podjednako široke**
(`72 * pile ≈ 56 * hand`), uz tri ispravka nakon prve dinamičke verzije
(korisnik: obje „malo prevelike”, štih je ulazio u bočna sjedala, avatar
preko karata):

- **štih ograničava i ŠIRINA**: pola ekrana mora primiti pola hrpe (104 px pri
  faktoru 1), bočno sjedalo (92) i razmake; hrpa smije ući 8 px u sjedalo, koje
  je oko avatara od 48 px uglavnom zrak. Gornja granica faktora je 1 (72 px);
- **ruka prati štih**, malo manja (`HAND_VS_PILE` = 0.92), a nikad ispod 0.95
  (≈ 53 px) osim ako to traži stvarna širina reda — ispod toga ruka prestaje
  biti čitljiva (pokus s `xs`), pa na niskom ekranu prvi popušta štih;
- **ruka je centrirana na STRANICU** (zahtjev korisnika: mreža centrirana u
  prostoru desno od avatara čitala se kao „sve je previše udesno”). Zato
  širinu ruke ograničava `width − 2 × 62 px`: centrirana mreža mora ostaviti
  mjesta avataru slijeva (i isto toliko zdesna). Avatar je na telefonu
  primaknut rubu (`insetStart` 20 → 12 px). `--hand-left` više ne postoji.

Primjeri (ruka / štih): PWA 393 × 852 → 57/67 px, 393 × 850 u devtoolsu →
61/67, Safari kartica → 53/53, Pro Max PWA → 66/72.

Od 48em naviše ruka je jedan red, a faktori su 1 osim na niskim širokim
ekranima (vidi niže, 2026-10-12); položeni telefon zadržava 0.66 za štih. `TIGHT` blok u
geometriji i `PILE_SCALE` u `TrickArea` su uklonjeni — bili su pogađanje
onoga što hook sad mjeri. Traka reakcija ostaje 34 px na telefonu.
Preglednik bez CSS `zoom` (Firefox < 126) jednostavno zadržava `sm` ruku.

**Preklopni telefoni i tableti (2026-10-12, vlasnik: „skršeno”).** Isti
budžet sad pokriva i ekrane koji nisu telefon:

- **ispod 48em, širi od telefona** (otklopljeni Z Fold 690–744 × 840–860,
  iPad mini uspravno 744 × 1133): strop štiha raste sa širinom — 1 do 480 px
  (svaki telefon ostaje kakav je bio), linearno do **1,6** na 720 px — a strop
  ruke prati ga omjerom `HAND_VS_PILE` (do ~1,9). Fold 690 × 840 → ruka 65 /
  štih 76 px, iPad mini → 106 / 115 px (bilo 66 / 72 u trećini visine).
  Kutija sobe ispod 48em više nema `maxW` 720 (na 744–767 px stajala je uz
  lijevi rub s rupom zdesna);
- **red filca se MJERI** (`feltRef` na redu u kojem je `Table`): štih nikad
  ne prelazi `(red − 4 − 116) / 214` (gledatelj 206), a višak visine iznad
  `LIFT_KEEP` (96 px) dijeli se pola-pola iznad i ispod prstena
  (`--felt-lift`, gornji padding reda). Običan telefon nema toliki višak pa se
  ne pomiče; Fold vanjski ekran 344 × 882 i uspravni tableti (stol staje na
  580 px) više nemaju jednu rupu između štiha i pilule;
- **od 48em** (`computeWideScale`): Fold položeno 840 × 690 i tablet 1133 ×
  744 imaju samo 270–330 px filca, a `ml` križ (± 118 px oko centra na 60 %)
  ulazio je u partnera i pod pilulu. Štih se sad računa iz izmjerenog reda —
  `(red − 108) / 236`, najviše 1 — razmaci sjedala od 48em množe se s
  `--pile-k`, a centar je `clamp(partner + 4 + pola hrpe, 60 %, dno − pola
  hrpe)`. Jednoredna ruka dobiva `zoom` `--hand-k` (min 0,8) kad je stupac
  prenizak za nju i štih iste širine (procjena fiksnih redova 210 px), avatar
  ostaje uz njezin stvarni rub. Na desktopu (1440 × 900) i 1180 × 820 svi su
  faktori 1 i clamp ne radi ništa — isto kao prije. Fold 840 × 690 → ruka 60 /
  štih 65 px, 1133 × 744 → 71 / 77 px;
- klasa `fold-game-board` (polovica preklopa u `platform/foldable.css`) više
  nije na sobi u fazi čekanja — gurala je lobby pola izvan ekrana na Fold 6 —
  a ispod 48em stol se na polovici pomiče samo 8 px (kutija tamo počinje
  na x = 0, nije centrirana).

**Tablet (2026-10-28, vlasnik: „na stolu da su igrači dalje jedni od
drugih, karte da su veće”).** Jedan prekidač za cijelu aplikaciju,
`utils/tablet.ts`: `(min-width: 48em) and (min-height: 640px) and (hover:
none)` — iPad 13" (1032 × 1376) i 11" (834 × 1194) uspravno i položeno,
Android tableti 800–1280 px; iPad mini (744) ostaje ispod 48em na budžetu za
telefon, a desktop preglednik iste veličine nikad ne odgovara (`hover:
hover`), pa tvrdnje o faktoru 1 na 1440 × 900 i 1180 × 820 gore i dalje
vrijede. U JS-u `isTablet()` / `useTablet()`, u CSS-u ključ `TABLET`
(`html[data-tablet] &`, viša specifičnost od media bloka); dev-override
`localStorage["bela:tablet"] = "1"`.

- **Sjedala na rub filca** (`tableGeometry`, blok `[TABLET]` iza `[WIDE]`,
  §4.1): `--box-h` `min(100%, clamp(430, 64vh, 960))` (gledatelj +90) —
  64vh je otprilike izmjereni red na uspravnom iPadu (13": 880 od ~900, 11":
  764 od ~766), a `min(100%)` hvata kraći red položenog tableta;
  `--seat-x` `max(clear-x, min(.5·box, 480))`, što je uvijek preko
  anchorovog `100% − seat-w − gutter`, pa bočna sjedala sjede uz rub stupca;
  `--seat-y` `max(clear-y, min(.36·box, 330))` (gledatelj .30), partner
  visoko iznad hrpe. `--seat-w` 132, `--seat-h` 114 (avatar 52 px i ime 13
  px u `Seat.tsx`, preko `useTablet()`). `--seat-clear-*` ostaju pod
  (štih 1,6 → 211 / 202 px, oba ispod novih kapova), `--table-cy` zadržava
  WIDE clamp (granice ostaju uređene do kutije od 960: 118 + 189 < 960 −
  191).
- **Veće karte** (`computeWideScale` uz `tablet`): stropovi ruke i štiha 1
  → **1,6** (`PILE_MAX_BIG`), ograničeni (a) visinskim budžetom kao dosad
  (na uspravnom tabletu nikad ne veže; prsten dobiva +12 za viši blok
  sjedala), (b) **širinom stupca**: jedan red od osam × `--hand-k` mora
  ostaviti mojem avataru 70 px sa svake strane centrirane mreže (`(W − 140)
  / handRowWidth`), i (c) štih nikad širi od ruke u omjeru `HAND_VS_PILE`.
  `--felt-lift` zrcali novi `clamp` (`TABLET_BOX`), pa ne broji dvaput.
  Širina je ta koja veže: na stupcu od 880 px (`lg`, `ml` red 714) ruka
  staje na **1,04**, na 1000 px na 1,20, na 760 (`md`, red 618) na 1,00 —
  strop 1,6 dosegne tek stupac od ~1280 px, pa su veće karte na iPadu
  stvar `maxW` stupca u `GameRoomPage`, ne ovog budžeta.
- **Brojke.** 13" uspravno (1032 × 1376, PWA, stupac 880): ruka 1,036 →
  87 × 140 px, štih 1,126 → 95 × 152; kutija 880 (red ~900, lift 0);
  bočna sjedala 8–140 / 740–872, avatar 366 px od centra (bilo 298);
  `--seat-y` 317, partner na y 108–222, centar 528, hrpa 395–661 (173 px
  do partnera), avatar partnera 379 px iznad centra — prsten je približno
  okrugao. 11" uspravno (834 × 1194, stupac 760, `md`): ruka 1,003 → 72 ×
  116, štih 1,003 → 84 × 135 (kao prije — širina); kutija 764, `--seat-y`
  275, partner y 76–190, centar 458, hrpa 340–576, bočna 8–140 / 620–752
  (avatar 306 od centra, bilo 298). 13" položeno (1376 × 1032, stupac
  900): ruka 1,064 → 89 px, štih 1,157 → 97; kutija 576 (red), partner
  24–138, centar 346, hrpa 209–483 — ništa ne puca, a 11" položeno (1194 ×
  834) pada na WIDE-ovu kratku logiku (kutija 382, štih 1,11, partner uz
  vrh, 4 px do hrpe). Položeni tablet i dalje crta uspravni stupac:
  `GameRoomLandscape` je samo za telefon (`SHORT_LANDSCAPE`) i za tablet
  nije spojen. (Od 2026-10-29 spojen je — vidi „Tablet u landscapeu”; ovaj
  stupac ostaje samo uz ručni prekidač `preferNormal`.)
- **Veći štih, sjedala i zvanja (2026-10-29, vlasnik, 13" uspravno:
  „prikaz zvanja i zvanja na stolu i korisnički avatari bi mogli biti
  veći … i karte bi mogle biti malo veće koje su bačene na stol”).** Sve
  iza `useTablet()` / `[TABLET]`; telefon i desktop bajt-identični.
  - *Štih veći od ruke:* u `computeWideScale` štih ≤ ruka · **1,45**
    (`TABLET_PILE_VS_HAND`, umjesto uravnoteženih ~1,09), strop
    `TABLET_PILE_MAX` 1,6 → **1,8**, i dalje ispod `byFelt`; visinski budžet
    ruke računa s tim omjerom. 13" (1032 × 1376, stupac 1000, `lg`): ruka
    1,20 → 101 px karte, štih **1,74 → 146 px** (bilo 1,31 → 110). 11"
    (834 × 1194, stupac 802, `md`): ruka ~1,07 → 77 px, štih **~1,55 →
    130 px**. Lift ostaje 0 (ne ovisi o štihu).
  - *Sjedala:* avatar 52 → **72 px**, ime 13 → **15 px**, oznake (djelitelj,
    adut) 18 → 22 px kad je avatar ≥ 60 (`pinAt` ih i dalje stavlja na
    dijagonalu, prepust ~8 px < `pt` 10); `--seat-w` 132 → **156**,
    `--seat-h` 114 → **138**, `TABLET_SEAT_EXTRA` 12 → 36. Položeni tablet:
    `TABLET_SEAT_W/H` 132 × 118 → **156 × 141**, `SEAT_AVATAR_CY` 41 → 51.
  - *Provjera prstena,* 13" (kutija 880, štih 1,74): `--seat-clear-y` 219 <
    `--seat-y` 317, `--seat-clear-x` 230 < `--seat-x` 440 (unutarnji rub
    bočnog sjedala 336 px od centra, rub hrpe 209); `--table-cy` granice
    138 + 4 + 205 = 347 < 60 % = 528 < 880 − 207 = 673; partner y 84–222,
    hrpa 323–733. 11" (kutija 764, štih 1,55): clear-y 195 < seat-y 275,
    clear-x 205 < seat-x 382 (unutarnji rub 237 od centra, hrpa 186);
    granice 325 < 458 < 579; partner y 52–190, hrpa 275–641.
  - *Zvanja na stolu:* `--decl-k` 1 → **1,3** na uspravnom tabletu (~73 px,
    otprilike `md`), 0,78 → **1,1** na položenom; `--decl-fit` i dalje
    smanjuje red koji ne bi stao uz sjedala (štih je za tog prozora prazan).
  - *Pregled zvanja* (`DeclarationsReveal`): kartica 640 → **760 px**,
    karte `sm` → **`ml`** (84 × 135, preklop 10 → 15 px), imena `md`,
    bodovi `lg`, ukupni zbroj u tabovima `2xl`, oznake 13 px. *Kraj
    podjele* (`DealSummary`, bez karata): 640 → **760 px**, redovi `md`
    (ukupno `lg`), stupci 56 px, značke `lg`.
  - *Adut u rezultatu* (`TrumpBadge`, složena ćelija): znak 28 → 36 px, ime
    11 → 13 px, ćelija 80 × 66 (max 140, stane u 160 px `MID_W`).

**Tabletop / flex (2026-10-29, vlasnik; `docs/FOLDABLES.md` §4).** Napola
otvoren uređaj sa šarkom vodoravno (Flip u flex modu, Fold kao „laptop”;
`TABLETOP` / `usePosture()` iz `utils/formFactor.ts`): portretni stupac
(`GameRoomPage`, i zrcalno `PracticeGame`) dijeli se na šarki. Tri omotača iz
`tableStyles.ts` — `TABLETOP_UPPER`, `TABLETOP_HINGE`, `TABLETOP_LOWER` —
`display: contents` su na ravnom uređaju (raspored bajt-identičan); pod
`TABLETOP` gornji je visok `--fold-segment-start-height` minus vrh stupca
(`NAVBAR_SAFE_TOP`, od 48em `CONTENT_TOP`) i drži ScoreBoard + felt (felt
`flex: 1` unutar njega, ništa ne raste preko šarke), razmak je visok
`--fold-height`, a donji uzima ostatak i vertikalno centrira traku vremena,
TurnPill, ruku, moj avatar i red reakcija/licitacije. `useTableScale`
(`computeTabletopScale`) tada dijeli budžet: `--pile-k` iz IZMJERENOG felta
gornjeg segmenta, `--hand-k` iz IZMJERENOG donjeg omotača (`lowerRef`, fiksni
redovi 107 px na telefonu), `--felt-lift` 0; ruka ostaje dva reda `sm` ispod
48em. 360 × 880 (428 + 24 + 428): ruka 0,98 (širina), štih 0,77 (širina);
707 × 823 (400 + 24 + 399): ruka 1,57 (visina donjeg segmenta), štih 0,81
(felt ~294). `tableGeometry` ima `[TABLETOP]` blok: `--box-h` = cijeli red
(`min(100%, segment − vrh − 106)`).

**Miješanje se čuje na svakom dijeljenju.** `gameStart` je dosad išao samo na
`DEALT` s `dealNo === 1`, a upravo taj je bio progutan: kursor za zvukove
namjerno preskače prvu hrpu događaja (da se pri ponovnom ulasku ne odsvira
cijela podjela), a prvi okvir koji stol dobije već sadrži `DEALT`. Sad se
zvuk pušta na **svakom** `DEALT`, a prva hrpa iznimno oglasi miješanje ako joj
je najnoviji događaj baš `DEALT` (dakle dijeljenje počinje sad, nismo upali u
partiju u tijeku). Jaše sirovi tok događaja, pa padne dok red još igra kraj
prethodne podjele — točno prije nego se pokažu nove karte.

### 7.7 Zvanja: tabovi po paru, manji modal za adut (2026-09-20)

Dvije pločice s ukupnim bodovima na vrhu overlaya zvanja (`MI +20` / `ONI
+20`) postale su prave kartice-tabovi (`role="tab"`, `aria-selected`,
strelice lijevo/desno za prebacivanje): klik na jednu prikazuje samo redove
tog para — njegova zvanja po sjedalu i belu, ako je baš taj par zvao belu.
Dosad su se, kad su oba para nešto zvala, svi redovi miješali ispod obje
pločice i nije se dalo na prvi pogled reći tko je što zvao (korisnički
zahtjev). Zadana pločica je paru gledatelja, ako on ima što pokazati
(uključujući "naša zvanja propadaju" retka kad je protivnički par bio
pobjednički); inače protivnički par; ako samo jedan par ima što pokazati,
taj se i odabere. Odabir se resetira na svaki novi prikaz (nova podjela),
pa stara pločica ne ostane zapamćena iz prošle ruke. Par bez ičega je i
dalje klikabilan i pokaže kratku poruku ("Nema zvanja" / novi ključ
`declarations.noneForTeam`). Gledatelji (`mySeat === null`) i dalje vide
oznake "Tim A"/"Tim B" kao i prije; ništa se u vremenu automatskog
zatvaranja overlaya nije promijenilo.

`TrumpFlash` (modal "X zove adut") je smanjen na korisnički zahtjev — bio je
prevelik i tekstom i slikom boje: ikona boje 88 → 52 px, naslov `2xl` → `lg`,
širina kartice 340 → 280 px, padding 6/6 → 5/4 (px/py). Ostaje ista obitelj
(isti portal, pozadina i kartica kao zvanja), samo manja instanca.

### 7.8 Gledatelji: bez reakcija, s brojačem (2026-09-20)
Gledatelj **ne može slati reakcije** (zahtjev korisnika). Traka reakcija se za
njega više ne crta, a server je odbija (`chat.react` bez sjedala →
`BAD_REQUEST`, `ws.ts`) — klijent nije pravilo. Prije je poruka gledatelja
prolazila sa `seat: null`. U zaglavlju stola stoji čip „Gledatelji: n" kad
soba dopušta gledatelje (`room.allowSpectators`); broj je `room.spectators.length`
i mijenja se uživo s `room.state`. Bez dopuštenih gledatelja čip se ne crta,
jer bi uvijek pisao 0.

### 7.9 Web: veći štih, partner bliže semaforu (2026-09-20)
Zahtjev korisnika sa snimke desktop prikaza: partner neka sjedi „još gore,
bliže boxu s bodovima”, a karte neka budu veće.
- **Štih je `ml` (84 × 135) od 48em naviše** (`TrickArea`: `REST_X` 78, `REST_Y`
  50, `FLY_IN` 200, `COLLECT` 400); telefon ostaje `md` pod `--pile-k`.
  Razmaci sjedala u `WIDE` bloku prate ga: `--seat-clear-x` 108 → 132,
  `--seat-clear-y` 120 → 126.
- **Stol je uz vrh svog reda na svim širinama** (`justify="flex-start"`, prije
  `center` od `md`): višak visine ide ispod, ne napola iznad partnera. Da taj
  višak ne ostane prazan, kutija raste: `boxH(392, 50, 520)` → `boxH(430, 54, 580)`.
- **Ruka nije povećana**: osam `ml` karata je 714 px, a stupac je 880–900 px;
  s većim (`lg`, 96) ostalo bi manje od 45 px uz svaki rub za avatar.

**Tab bez zvanja se ne da označiti** (2026-09-20, zahtjev korisnika, §7.7):
par koji nema što pokazati (nema zvanja ni bele) ima ugašen tab — `aria-disabled`,
nema klika, strelice ga preskaču, prigušen je (opacity 0.4, `not-allowed`).
Iznimka je vlastiti par čija su zvanja propala: on ostaje aktivan jer na njemu
stoji redak „zvanja su propala”.

**Zvuk kad netko napusti sobu** (`seatLeave`, 2026-09-20, zahtjev korisnika):
zrcalo od `seatJoin` — iste dvije tihe note, ali padajuće. Pali se kad se
stolica isprazni (igrač otišao ili je bot uklonjen) ili kad igračevo mjesto
preuzme netko drugi; igrač zamijenjen botom usred igre je jedan padajući zvuk,
ne dva. Odlazak pobjeđuje dolazak u istom okviru. Prekid veze nije odlazak:
sjedalo se drži tijekom reconnect grace-a i njegov vlasnik se ne mijenja.

### Belot — zajednička priredba (2026-09-20, zahtjev korisnika, drugi prolaz)

`components/BelotShowcase.tsx` zamjenjuje stari panel s 4×2 mrežom sličica u
`BelotFlash` i konfete u bloku (`blok/components/BelotCelebration.tsx`). Karte su
UVIJEK `klasicne`, bez obzira na špil igrača; na stolu prava boja belota, u bloku
`randomSuit()`.

- **Pozadina živi cijelo vrijeme**: dva zamućena svjetla koja plove (zlatno,
  smaragdno), dva sloja zraka koji se okreću jedan protiv drugoga (zlatni i
  pulsira), 28 iskri i 9 blijedih znakova boje koji se dižu u petlji (negativni
  `animation-delay`, zrak je pun od prvog kadra).
- **Karte**: paket se diže LICEM DOLJE, sjeda na lijevi kraj luka i širi se u
  lepezu (±22,75°, polumjer 260 px); 1150–2260 ms karte se okreću jedna po jedna
  pravim 3D okretom (`rotateY`, `backface-visibility`) — to je ujedno vrijeme da
  se klasična slika dekodira. Poslije: val kroz karte, odsjaj u petlji, cijela
  lepeza se njiše u 3D, svjetlo pod njom diše.
- **Udar (2250 ms)**: bljesak, dva prstena, 30 komada praska (znakovi boje +
  iskre, `vmin`), pozornica se jednom zatrese, riječ PADA (scale 3,4 → 1, blur),
  zatim se presijava i valovi slovo po slovo.
- Lepeza se crta jednom (360×156, `md`) i skalira
  `min((vw−28)/360, 0.4·vh/156, 1.7)`, dno 0,5 — mobitel (karte ~73 px), tablet,
  web (do ~122 px), pejzaž.
- `EVENT_DWELL_MS.BELOT` = 7600 (bilo 3200); blok 7600 ms ili dodir. Zadnjih
  400 ms blijedi. Na stolu dodiri prolaze kroz sloj.
- Smanjena animacija: lepeza licem gore, riječ i mirno svjetlo; ništa se ne miče.
- Keyframes idu kroz emotionov `keyframes()` na razini modula (kao `Hand`), NE
  kao ugniježđeni `"@keyframes"` u `css` propu: te animacije koje se pozivaju s
  DRUGOG elementa u pregledniku nisu krenule (prijava korisnika, 2026-09-20 —
  stajao je zatvoren paket). Mirno stanje svake karte je zato ujedno i zadnji
  kadar (lepeza otvorena), pa mrtva animacija više ne može ostaviti paket.

### „Požuri” — haptika zadnje 3 sekunde (2026-09-20, zahtjev korisnika)

Dok je MOJ potez (zvanje ili karta), na 3, 2 i 1 s prije isteka ide po jedan lagani
otkucaj (`playHaptic("turnHurry")`, `TURN_HURRY_TICKS_MS` u `GameRoomPage`). Potez
mijenja `turn`, cleanup gasi preostale otkucaje. Nativno: `ImpactStyle.Light`; web:
`navigator.vibrate(35)` — u praksi samo Android (Safari/iOS PWA nema Vibration API,
desktop nema čime). Isti prekidač „Zvuk” kao i ostala haptika. Staro upozorenje na
25 % sata ostaje, osim kad bi palo unutar ~3,5 s od kraja (kratak sat).
Uz svaki otkucaj ide i tihi „tik” (`turnTick`, zadnji `turnTickLast` kvartu više):
45 ms, ispod svih ostalih zvukova — zamjena za vibraciju na iOS Safariju/PWA-u.

### Izlazak iz sobe koja ne igra (2026-09-20, prijava korisnika)

Sjedalo se preko navigacije čuva SAMO dok je igra u tijeku (`PLAYING`). Odlazak sa
stranice stola dok je soba `LOBBY` — uključujući lobi u koji padne ZAVRŠENA partija —
je izlazak: `gameConnection.retain()` pri otpuštanju „table” retainera zove
`leaveIdleRoomAfter` (jedan task odgode; StrictMode/remount ga poništava, reload ne
izvršava cleanup pa ne izlazi). Prije je sjedalo ostajalo zauzeto, popis igara nudio
„Vrati se u igru” za gotovu partiju, a avatar stajao u sobi. `finishLeave` sada pušta
i parkirani ulazak u DRUGU sobu.

Server (`ws.ts`, `heldSeatIn`): `game.state` završene partije dobiva samo onaj tko je
PRIJE tog `room.join` već držao sjedalo; tko uđe iznova (i nakon izlaska) dobiva čist
lobi, bez starog rezultata i dijaloga. Soba koja je `PLAYING` sinkronizira uvijek.

### Znakovi boja za „moderne” + zvuk nakon povratka u aplikaciju (2026-09-20)

- **Adut u „modernim” kartama** više nije naš vektorski crtež nego znak s tih istih
  karata: `assets/moderne/suits/*.webp` (192×192 RGBA), izrezani iz Dečka svake boje
  skriptom `frontend/scripts/extract-moderne-suits.py`. `DeckSuitIcon` ih pokupi sam
  (isti put kao `klasicne`), pa vrijede za semafor, medaljon zvača, gumbe zvanja i
  bljesak aduta.
- **Zvuk se „naslaže”** kad iOS oduzme audio (druga aplikacija, poziv, pad veze):
  kontekst javlja `running`, a sat mu stoji, pa se sve zakazano odsvira odjednom kad
  sat krene. `sounds.ts`: sat se nadzire (`clockIsStalled`), u stojeći kontekst se ne
  renderira, nakon 1,5 s se kontekst zatvara i gradi novi na sljedeći dodir
  (dekodirani bufferi ostaju); dok je stranica skrivena ništa se ne svira i sve
  aktivno se gasi; najviše 4 zvuka u 600 ms.
- **Long-press pregledi na iOS-u** (slika „Save to Photos”, link „Add to Reading
  List”): `platform/noCallout.css` (importira ga `main.tsx`) + `contextmenu`/`dragstart`
  u `PwaNativeGestures`, samo za `pointer: coarse`; izlaz `data-allow-callout`.

### „Zvanje aduta” bez obruba (2026-09-20, prijava korisnika)

Srednja ćelija semafora (`TrumpBadge.tsx`) je dok se zove adut prikazivala blijedi
zaobljeni obrub oko sitnog sivog teksta „ZVANJE ADUTA” — grana za odabrani adut taj
isti obrub već gasi (`borderWidth="0"`), pa je razlika između faza čitana kao greška,
ne kao namjera. Grana bez aduta sad isto gasi obrub od početka; `CELL`-ov `minW`/
`minH` ostaje pa se otisak ćelije ne mijenja kad adut bude zvan (semafor ne „skoči”).

### Šifra sobe — biračka tipkovnica (2026-09-20, prijava korisnika)

`JoinByCodeDialog` (predvorje i pristup privatnoj sobi preko linka) prikazivao je
običan `<Input inputMode="numeric">`. Na iPhoneu, u instaliranom PWA-u, sistemska
tipkovnica i njena traka nad njom prekriju cijeli zaslon čim se polje fokusira —
korisnik ne vidi ni naslov dijaloga ni upravo upisane znamenke, unos je „odmah
zablokiran”. Rješenje je biračka tipkovnica po uzoru na konkurenciju: donji list
(bottom sheet) na mobitelu, centrirani dijalog od `md` naviše, s naslovom, X za
zatvaranje, četiri velike kućice za znamenke (blijedi placeholder „0” dok je
kućica prazna) i mrežom 3×4 velikih tipki (1–9, zatim „obriši sve” / 0 / brisanje
zadnje znamenke). Nijedna tipka nije fokusabilan tekstni input — sistemska
tipkovnica se nikad ne otvara na dodirnom uređaju. Hardverska tipkovnica i dalje
radi na desktopu (znamenke, Backspace, Escape zatvara, Enter šalje kad je šifra
puna) preko `keydown`/`paste` slušatelja na `document` dok je dijalog otvoren, jer
ne postoji fokusabilan element na koji bi se inače vezali. Šifra i dalje ima 4
znamenke (server: `game/packages/server/src/ids.ts` `newRoomCode`) i autošalje se
čim je unesena zadnja — kao i prije, samo bez tipkovnice koja to sprječava. Kriva
šifra (`ROOM_NOT_FOUND` s `ref: "room.joinByCode"`, i analogno pun/blokiran
gledatelj) briše upisane znamenke i lagano protrese kućice
(`usePrefersReducedMotion` + „Smanji animacije” isključuju animaciju), tako da se
odmah može pokušati ponovno umjesto da se ekran nasumce zatvori.

- **Tko ima belot (2026-09-20, zahtjev korisnika):** ispod riječi BELOT ide pločica
  igrača — lice (`PlayerAvatar` lg, botovi svojim licem), ime krupno i oznaka strane
  („Mi” / „Oni”, gledatelju „Tim A/B”); ispod nje samo „Svih osam karata — <boja>”.
  Ime više nije utopljeno u sitnom podnaslovu. U bloku pločice nema (blok ne zna tko
  je imao belot).

## Bot: prisilni poziv u završnici (2026-09-20)

Prijava „bot je zvao na 7, 8, 10": nije bilo praga nego `mustNotPass` — pri
572:924 na 1001 pravilo „protivnici bi jednom podjelom došli do cilja" prisililo
je bota (nije djelitelj) da zove najbolju boju bez ikakvog praga. Pravilo sad
traži da BOTH strane budu unutar jedne podjele (90) od cilja, tj. da pobjednik
podjele stvarno odlučuje partiju („izjednačen" iz BOT.md); inače bot pasira
slabu ruku. Mus (djelitelj) i dalje bira najjaču boju po `suitStrength`.
Testovi u `heuristicBot.test.ts` (nisu pokrenuti).

## Karma ispod postotka + objašnjenje (2026-09-20, pravilo redizajnirano 2026-09-21)

- `SeatKarmaPill` (`GameStatsPills.tsx`) je gumb koji otvara Popover s
  objašnjenjem (`game.karma.explain`, hr + sl) — pravilo je iz backendovog
  `GameReliabilityService` (2026-09-21 redizajn): `karma = 10 − (partija
  napuštenih u posljednjih 30 dana)`, KLIZNI prozor po napuštanju, bez ikakvog
  vraćanja bodova za dovršene partije (stari "svake 3 završene +1" i
  `KARMA_RECOVERY_GAMES` su ukinuti). Popover prikazuje trag iza broja
  (`UserInfo.reliability`: "napustio X od Y partija u zadnjih 30 dana" +
  broj napuštanja otkad račun postoji), ne samo goli broj. Klik ne propagira,
  pa je siguran unutar kartice sjedala.
- Sjedalo u `RoomPanel`: pilula rezultata (0–0 · 0%) i karma su složene
  okomito, karma centrirana ispod postotka.
- Lobby zaglavlje (`GameLobbyPage`): karma se prikazuje i uz vlastite
  statistike — centrirana ispod reda pilula na md+, ispod mreže na mobitelu.
  Ključ `room.karmaTitle` je uklonjen (zamijenio ga je popover).

### Zvanja, header i zbroj nakon dijeljenja (2026-09-20)

- **Dijalog „Zvanja”:** par bez (važećih) zvanja nije tab (disabled, bez fokusa, bez odabira). Propala zvanja gubitničkog para više se ne računaju kao „sadržaj” i redak „Tvoja zvanja (X) propadaju” je uklonjen (ključ `declarations.oursLost` izbrisan, prop `ownDeclarations` također). Ako samo jedan par ima zvanja, on je automatski odabran.
- **Header:** ćelija „Zvanje aduta” nema nikakav obrub/outline/sjenu (`CELL` u `TrumpBadge`). Chip gledatelja je ikona oka + broj; tekst „Gledatelji: n” ostaje kao `title`/`aria-label` (`StatusChip` prima `label`).
- **Ukupni zbroj u headeru:** dok je faza `DEAL_DONE`, server je već pribrojio podjelu u `score`, a veliki brojevi još prikazuju tu istu podjelu (747, „127 +50”, 924 izgledalo je kao dvostruko brojanje). `ScoreBoard` u toj fazi prikazuje zbroj PRIJE podjele (`score − dealScore.total`) i tek s idućom podjelom prelazi na novi; „Upisano” ostaje u `DealSummary`, pa se header i sažetak ne razilaze.

### Bot pred kraj partije: protivnik blizu cilja (2026-09-20)

Kad su PROTIVNICI blizu cilja (npr. 990 od 1001), a mi daleko, bot ne smije
zvati na srednjoj ruci: pad im daje sve bodove i partiju, pa je bolje pustiti
da zovu oni i padnu. Granica nije tvrda: `opponentDanger` je rampa 0..1
(0 na `cilj − 120`, 1 na `cilj − 20`; 930 ≈ 0.5, 950 ≈ 0.7, 990 ≈ 1). Rasta
i minimalna snaga aduta (`suitStrength` 4.5 → 8) i potreban `handTricks`
(+1.5), pa jaka ruka (dečko, devetka, as i dužina aduta, ili šansa za štigliju)
i dalje zove. Diler koji mora zvati i pravilo „obje strane blizu cilja"
(`mustNotPass`) ostaju kakvi jesu. Testovi u `heuristicBot.test.ts`, nisu
pokrenuti.

### „Nova igra": dodatne opcije su sklopljene (2026-09-20)

Dijalog po defaultu pokazuje samo „Igra se do" i gumb „Dodatne opcije"
(`showMore` u `CreateGameDialog.tsx`). Sve ostalo — način završetka, postotak
pobjeda, privatna igra, gledatelji, bez zvanja, bela, gledanje štihova — je
unutra. Razlog: gotovo svaka partija se igra s defaultima, a osam redaka je na
mobitelu guralo gumb „Nova igra" ispod ruba. Vrijednosti se čuvaju i kad se
sekcija sklopi; šalje se isto što i prije.

### Bot: šest pravila sa stola (2026-09-20)

Prijava iz žive partije, sve u `game/packages/bots` i opisano u `BOT.md` §13:
zadnji u štihu s asom i desetkom bočne boje igra **asa** (rez dolazi); boja koju
je suigrač otvorio, a bot uzeo asom, **vraća** mu se, osim ako ju je otvorio
malom (7/8/9) — to je „imam dečka, vrati aduta”; zvač koji je zvao na duljinu
bez dečka izbija ga **malim adutom**; nakon što je suigračev niski adut uzet
**dečkom**, vraća se mali adut a devetka ostaje doma; a adutski se štih uzima
**dečkom**, ne asom, dok devetka može sjediti iza bota. Zvačevo otvaranje
(as/devetka, dečko zadnji) je netaknuto. Testovi su napisani, nisu pokrenuti;
A/B mjerenja nema.

### bela.games — uži prikaz iste aplikacije (2026-09-20)

Isti build, isti backend, isti Firebase, ista game-server lobby — samo drugi
domenski dio istog frontenda, uveden `src/site.ts` (`siteMode`/`isGamesSite`,
`publicOrigin`, `siteName`, `homePath`) i `App.tsx` (redirect s full-site-only
putanja na bela-turniri.com, oba nedirana ovom izmjenom). `bela.games` i
`belot.games` su ravnopravni blizanci — isti prikaz, svaki sa svojom domenom
u `publicOrigin`/`siteName`.

Skriveno na `bela.games`/`belot.games` (a vidljivo na bela-turniri.com):

- **Navigacija** (`NavBar.tsx`, `MobileTabBar.tsx`) — Turniri/Kalendar/Karta
  ispadaju iz oba izbornika; ostaju samo Igraj i Blok. Marka (logo+tekst) i
  link vode na `homePath` umjesto tvrdo na `/turniri`; naziv marke je
  `siteName`, ne prijevodni ključ. Raspon "Igraj" diska u mobilnoj traci
  računa se po poziciji u (filtriranom) popisu, ne po fiksnom indeksu.
- **Profil** (`PublicProfilePage.tsx`, `profile/sections.ts`) — kartica
  "Turniri" (povijest nastupa) postaje "Statistika" (samo `GameStatsCard`,
  bez povijesti turnira); "Predlošci" (spremljena imena parova za prijavu na
  turnir) i "Računi" (računi za mečeve) nestaju posve; admin kartica
  "Dashboard" (upravljanje turnirima) nestaje, ali "Analitika igre", "Popis
  igrača" i "Poruke" ostaju — to su opći alati, ne turnirski. Postavke,
  avatar, tema/jezik, statistika igre i povijest bloka ostaju netaknuti.
  Posjetitelj tuđeg profila na games stranici vidi samo identitetsku
  karticu, bez popisa turnira.
- **"Nema igre" stranica** (`GameComingSoonPage.tsx`, dok je produkcijski
  prekidač isključen) — gumb "Natrag na turnire" nestaje, ostaje samo
  "Otvori blok".
- **404** (`NotFoundPage.tsx`) — gumb vodi na `homePath` s natpisom "Natrag
  na početnu" umjesto "Natrag na turnire".
- **Prijava/registracija** (`LoginPage.tsx`, `RegisterPage.tsx`) — zadani
  `?next=` fallback je `homePath`, ne `/turniri`.
- **Kontakt** (`ContactPage.tsx`) — gumb nakon slanja poruke vodi na
  `homePath` s natpisom "Natrag na početnu".

Ostalo namjerno netaknuto: `RequireAuth`, `ErrorBoundary`, `OfflineNotice`
već su generički (`/`, `/blok`) i rade ispravno na oba weba bez izmjene.
Vodič kroz aplikaciju (`PageTour.tsx`/`tourSteps.ts`) pokreće se samo s
`/turniri` i `/turniri/:slug` — full-site-only putanja, pa se na games
stranici uopće ne učitava (App.tsx-ov redirect je presreće prije rutiranja).

Vanjske poveznice i naslovi (canonical/og, dijeljenje) sad idu preko
`publicOrigin`/`siteName` umjesto tvrdo upisanog `bela-turniri.com` ili
`window.location.origin` (potonji je `capacitor://localhost` u nativnoj
ljusci): `ContactPage`, `PrivacyPage`, `TermsPage`, `BlokPage`,
`SharedBlokPage`, `PublicProfilePage` (canonical + Person/BreadcrumbList
JSON-LD), `blokHistoryApi.ts#blokShareUrl`, footer copyright
(`SiteFooter.tsx`) i naslov instalacijskog dijaloga
(`FirstRunInstallPrompt.tsx`, `InstallAppButton.tsx`, ključ
`common.install.title`/`genericSubtitle` s `{site}` placeholderom). Pravni
tekst na `PrivacyPage`/`TermsPage` i dalje imenuje "vlasnika
bela-turniri.com" u tijelu teksta — to je pravni sadržaj, nije dirano ovom
izmjenom (samo `canonical` URL je popravljen); vlasnik bi trebao odlučiti
treba li tekst spominjati oba weba.

---

## Sigurne zone i tipkovnica u nativnoj aplikaciji

### Jedno pravilo

**WebView je *full-bleed* na obje platforme.** Ispod statusne trake, ispod
ureza/Dynamic Islanda, ispod home indikatora i ispod Androidove
gesture/navigacijske trake operativni sustav ne ostavlja ništa slobodno — sve
plaća sama aplikacija, i to **isključivo preko `var(--safe-top)`,
`var(--safe-right)`, `var(--safe-bottom)` i `var(--safe-left)`** (definirane
jednom, u `<style>` bloku `frontend/index.html`).

Nikad ne piši goli `env(safe-area-inset-*)`. Na Android WebView-u starijem od
140 `env()` se tiho rezolvira u `0px` iako sustav stvarno crta edge-to-edge;
jedini izvor koji tamo nosi pravi broj je `--safe-area-inset-*`, koji ubrizgava
Capacitorov `SystemBars` plugin. `--safe-*` je `max()` tih dvaju izvora, pa je
točan u oba slučaja i svugdje drugdje (desktop, obična kartica preglednika)
iznosi 0.

Praktično, za svaki element koji dodiruje rub ekrana (`position: fixed`,
`position: sticky`, `inset`, `top/bottom/left/right: 0`, `100dvh`):

- **Obojena ploha smije doći do ruba; sadržaj ne smije.** Donje trake
  (`MobileTabBar`, blokova akcijska traka, donji *sheet*) boje se do dna i
  razmak drže *unutarnjim* `padding-bottom: calc(<gap> + var(--safe-bottom))`,
  da se ispod trake ne pojavi traka druge boje.
- **Visine se računaju s insetom**, ne s golim pikselima — `NAVBAR_SAFE_TOP`,
  `CONTENT_STICKY_TOP`, `MOBILE_TABBAR_CLEARANCE`, `ACTION_BAR_RESERVE`
  (`components/navChrome.ts`, `blok/actionBar.ts`).
- **Vodoravni rubovi nisu opcionalni.** U portretu su `--safe-left/right` nula,
  ali u landscapeu na telefonu s urezom nisu; zato ide
  `max(var(--chakra-spacing-N), var(--safe-left))`, a ne čisti razmak.
  Cjeloekranski *overlay*-i (`BelotShowcase`, `DeclarationsReveal`,
  `TrickHistory`) koriste `OVERLAY_SAFE_INSET` iz `navChrome.ts`.
- **Samo zadnji element u stupcu plaća `--safe-bottom`.** Ako ga plate i
  omotač i dijete, u instaliranoj aplikaciji nastane ~70 px mrtvog prostora
  (stvarna prijava, 2026-09-20).

### Odabrana konfiguracija i zašto

`frontend/capacitor.config.ts`:

| Postavka | Vrijednost | Razlog |
| --- | --- | --- |
| `ios.contentInset` | `"never"` | To je samo `WKWebView.scrollView.contentInsetAdjustmentBehavior`. Kod `"automatic"` UIScrollView sam odmakne sadržaj za sigurnu zonu, **a `env(safe-area-inset-*)` i dalje prijavljuje pravi inset** — pa se stranica koja se i sama odmiče odmakne dvaput. `"never"` je ujedno Capacitorov vlastiti default i jedina vrijednost pod kojom isti CSS vrijedi i na iOS-u i na Androidu. |
| `plugins.StatusBar.overlaysWebView` | `true` | Na Androidu 15+/targetSdk 36 opcija ionako nema učinka (README samog plugina). Na iOS-u je `false` skraćivao okvir WKWebView-a **i** podmetao neproziran `backgroundView` obojen `StatusBarConfig.backgroundColor`, čiji je default `.black` — to je bila crna traka na vrhu u svijetloj temi, plus treći inset povrh naša dva. Traku iznad ureza sada crta sama aplikacija (`components/StatusBarSafeArea.tsx`). |
| `plugins.Keyboard.resize` | `"native"` | `resize` je iOS-only (vidi `definitions.d.ts` plugina). `"body"` postavlja samo `document.body.style.height`, a `position: fixed` se ne računa prema `body`-ju — donja traka, ruka i donji *sheet* ostajali bi **iza** tipkovnice. `"native"` skraćuje okvir WKWebView-a, pa `100dvh`, `position: fixed` i `--safe-bottom` prate tipkovnicu. To je točno ono što Capacitor 8 već radi na Androidu (`SystemBars` puni roditelja WebView-a IME insetom i javlja `--safe-area-inset-bottom: 0` dok je tipkovnica gore). |
| `plugins.Keyboard.resizeOnFullScreen` | uklonjeno | Android-only zaobilaznica koju Capacitor 8 ionako preskače — `Keyboard.possiblyResizeChildOfContent` odmah izlazi kad je klasa `SystemBars` na classpathu, a u Capacitoru 8 uvijek jest. Ostavljena, bila bi poziv na dvostruko skraćivanje čim se taj uvjet promijeni. |

Android prozor (`android/app/src/main/res/values/styles.xml`,
`AndroidManifest.xml`): prozirne statusna i navigacijska traka,
`enforce*Contrast` isključen (inače sustav podmeće sivi veo točno u toj traci),
`windowLayoutInDisplayCutoutMode="shortEdges"` za landscape,
`windowSoftInputMode="adjustResize"`, i `windowBackground` =
`@color/app_window_bg` (`#DAE7DE` / `#161719`, DayNight) — to je ono što se
vidi iza traka na WebView-u < 140, gdje `SystemBars` puni roditelja WebView-a
umjesto da pusti stranicu ispod traka. Napomena: ta boja prati **noćni način
OS-a**, dok je svijetlo/tamno u aplikaciji spremljena preferencija koja ne
prati sustav (`color-mode.tsx`, `enableSystem: false`).

Ikone traka prate boju aplikacije, ne OS-a: statusnu traku postavlja
`NativeShell.tsx` (`@capacitor/status-bar`), a **navigacijsku**
`StatusBarSafeArea.tsx` preko `SystemBars.setStyle({ bar: "NavigationBar" })`
iz `@capacitor/core` — `@capacitor/status-bar` na Androidu dira samo
`setAppearanceLightStatusBars`, pa bi navigacijska traka inače ostala nevidljiva
(tamne ikone na tamnoj plohi) kad je aplikacija tamna, a OS svijetao.

### iOS zumiranje polja

Mobile Safari / WKWebView zumiraju stranicu kad fokusirano polje ima
`font-size` manji od 16 px, a u *standalone* aplikaciji nema načina da se
odzumira. `index.html` zato nosi, pod `@supports (-webkit-touch-callout: none)`
(najuži pošten test za "WebKit na iOS-u"), pravilo
`input, select, textarea { font-size: max(16px, 1em) }` — diže samo polja
stvarno ispod praga, npr. Chakrin `size="sm"`.

### bela.games — zaglavlje na mobitelu (2026-09-20, dizajn vlasnika)

Stranica za igru ima točno dva mjesta, pa su ona **prekidač u sredini
zaglavlja** (`GamesSwitch` u `NavBar.tsx`: Igraj | Blok), a ne traka na dnu.
Lijevo je samo znak, bez imena; desno jedan hamburger koji otvara **bočnu
ladicu** (`GamesSideMenu`, `Drawer placement="end"`) s računom, novostima,
temom, jezikom, instalacijom i odjavom. `MobileTabBar` se na ovoj stranici
uopće ne crta, a `MOBILE_TABBAR_H` je 0, pa sve što se odmiče od donje trake
(„Nova igra", akcijska traka bloka) sjeda na dno bez praznine. Puna stranica
(bela-turniri.com) i prikaz od `md` naviše nisu dirani.

Karma u lobbyju stoji **uz ime igrača**, ne u vlastitom redu ispod pločica sa
statistikom: to je podatak o igraču, a sama u redu čitala se kao šesta pločica.

### Bot i štihak (2026-09-20)

Tri nova pravila u `BOT.md` §14: bot s najjačim adutima nastavlja vući adute
da suigrač može odbacivanjem pokazati gdje preuzima, i staje čim suigrač
odbaci iz svih boja koje bi botu trebale; suigrač čuva boju za preuzeti cijelu
i ostale baca od veće prema manjoj; u obrani bot ne skida čuvara sa svog
jedinog stopera. Testovi su napisani u `evaluate.test.ts`, nisu pokrenuti.

### Vlastiti izgled za bela.games: logo, naziv, favicon (2026-09-21)

Jedna aplikacija, dva brenda. Sve što je vezano uz izgled brenda stoji na
**jednom** mjestu, pa je promjena zamjena datoteka, ne izmjena koda:

| Što | Gdje |
|---|---|
| Naziv | `GAMES_BRAND_NAME` u `frontend/src/site.ts` **i** `GAMES_NAME` u `vite.config.ts` (isti tekst) |
| Logo, ikone, favicon, OG kartica | `frontend/public/games/`: `symbol.svg`, `symbol.png` (kvadrat), `favicon.ico`, `apple-touch-icon.png` (180×180), `icon-192.png`, `icon-512.png`, `icon-512-maskable.png`, `og-card.png` (1200×630) |
| Zaglavlje, pokretanje, instalacija | `brand.symbolSvg` iz `site.ts` |
| HTML ljuska (`index.games.html`), manifest | `vite.config.ts` (`gamesShell`), `manifest.games.webmanifest` |
| `/favicon.ico`, `/apple-touch-icon.png` | Caddy ih na domenama igre preusmjerava u `/games/…` |
| Obavijesti (naslov, ikona) | `sw.js` bira po hostu; nativno `push.fallbackTitle` s `{site}` |
| Naslov kartice preglednika | `useDocumentHead` — na domeni igre `siteName` (prije je bio uvijek „Bela turniri") |

Trenutne datoteke u `public/games/` su kopije logotipa turnira kao rezervno
rješenje dok se ne dostavi novi.

Naziv brenda domena igre je **Belot Games** (odluka vlasnika 2026-10-12; prije toga **Bela Online**, 2026-09-21); isti naziv nosi i mobilna aplikacija (`appName`). Domene `bela.games` / `belot.games` ostaju.

### Tri blage animacije u lobbyju i na ulazu (2026-09-21)

- **Nova soba** (`RoomListItem` `entering`): kartica uklizi odozdo (480 ms).
  Prva lista koju poslužitelj pošalje je stanje svijeta, ne vijest — ne animira
  se; animira se samo id koji se pojavi u KASNIJOJ listi. Prati se nefiltrirana
  lista, pa pretraga ne „dovodi" stare sobe.
- **Soba je krenula** (`justStarted`): u trenutku prelaska u „Igra se" kartica
  jednom pulsira narančastim prstenom (1,1 s), a značka iskoči. Sobe koje su već
  igrale kad se lista učitala miruju.
- **Ulaz kao gledatelj** (`SpectatorIntro`): pilula „Gledaš igru" s okom koje
  trepne, 2,2 s preko stola, ne hvata dodire. Zamjenjuje stalnu oznaku u
  zaglavlju — biti gledatelj je vijest jednom, na ulazu.

Sve tri: keyframes na razini modula (emotion), stanje mirovanja = zadnji kadar,
uz „smanjeno kretanje" (sustav ili postavka igre) bez animacije.

„Dodaj bota" u demo sobi dodaje **pravog, vidljivog bota** koji se može maknuti
(ispravak isti dan; prije je tiho sjedala lažna osoba). Botovi koje je posjetitelj
dodao odlaze s njim kad zadnji pravi igrač napusti čekaonicu.

### Ruka: dijeljenje, talon i presortiranje (2026-09-21)

Ruka je bila „previše statična". Tri blage animacije, sve u `Hand.tsx`, sve
ugašene uz `prefers-reduced-motion` ili postavku „smanji animacije":

- **Prvih šest karata** (`DEAL_IN`, 420 ms, razmak 60 ms): dolaze odozdo s blagim
  nagibom i sjedaju uz jedva vidljiv prebačaj. Prije je to bilo 26 px / 260 ms i
  nitko to nije stigao vidjeti.
- **Dvije karte iz talona** (`TALON_IN` + `TALON_RING`, 520 ms): malo se podignu,
  okrenu oko svoje okomite osi i spuste na mjesto koje im je dao sort; zlatni
  prsten koji blijedi pokazuje KOJE su dvije nove. Kreću 140 ms nakon što su se
  stare karte počele micati, jedna za drugom.
- **Presortiranje** (FLIP, 380 ms): šest karata koje su već u ruci klize na novo
  mjesto umjesto da preskoče. Okidač je promjena INDEKSA utora, ne pravokutnika,
  pa promjena veličine prozora ili `--hand-k` zuma ne pokreće ništa; pomak se
  dijeli sa `zoom` mreže.

Koje su karte „iz talona" odlučuje se u jednom renderu — onom u kojem licitacija
završi, a na stolu je bilo šest karata. Nakon osvježavanja stranice tog trenutka
nema, pa se cijela ruka jednostavno podijeli odozdo.

### Bodovi dijeljenja se „prelijevaju" u ukupne (2026-09-21)

Kad dijeljenje završi (`DEAL_DONE`), veliki broj dijeljenja odbrojava prema 0, a
mali ukupni zbroj istovremeno raste za isti iznos (`useSettleProgress` u
`ScoreBoard.tsx`: 700 ms stanke da se vidi zadnji štih, pa 1300 ms, ease-in-out;
traka napretka prati zbroj). Prelijeva se `dealScore.total[team]` — ono što je
server stvarno upisao — a ne bodovi karata na ekranu: kod pada zvač upisuje 0, a
štiglja nosi bonus. Zato veliki broj na početku postaje upisani iznos, a „+20"
uz njega se za to vrijeme skriva (već je u broju). Stranica otvorena usred
`DEAL_DONE` kreće iz završnog stanja, bez ponavljanja. Uz smanjene animacije
ostaje stara statična slika (broj dijeljenja + zbroj prije dijeljenja).

### Landscape na telefonu — stol preko cijelog ekrana (2026-10-12)

Telefon položen vodoravno na `/igra/soba/*` više ne dobiva stisnutu portretnu
kolonu (stari `SHORT` raspored), nego **vlastiti raspored po uzoru na klasične
bela aplikacije**: cijeli ekran je filc, bez okvira, bez semafora, bez
navigacije.

**Okidač.** Ruta sobe **i** `@media (orientation: landscape) and (max-height:
560px)` **i stol je podignut** — jedna konstanta, `LANDSCAPE_TABLE_QUERY` u
`game/landscapeQuery.ts` (bez ovisnosti, da `App.tsx` ne uvuče `tableStyles` u
ulazni chunk; `tableStyles.LANDSCAPE_TABLE` je omot za `css`);
`hooks/useLandscapeTable.ts` je ista stvar kao hook (`useLocation` +
`matchMedia` + `landscapeTableStore`, sve kroz `useSyncExternalStore`).
**Samo dok se igra** (treći prolaz, 2026-10-12): `GameRoomPage` u efektu piše
`setTablePlaying(tableUp)` u `game/landscapeTableStore.ts` — isti test kao
`inLobbyPhase` (soba, view, i ne LOBBY s ispražnjenim redom) — i vraća na
`false` pri odmontiranju; čekaonica, završena partija (čim se zadnji štih
pokupi i otvori se dijalog rezultata) i svaka druga ruta su obični raspored s
NavBarom/footerom/tab-barom i kad je telefon položen. Portret i desktop od
`md` naviše su netaknuti. `SHORT` ostaje za ono što je i dalje nisko, a
landscape ne crta nijedan element koji nosi `SHORT` pravila, pa se nikad ne
primjenjuju na isti element.

**Ručni prekidač** (2026-10-12, vlasnik): `components/LayoutToggleButton.tsx`
(ikona `MdScreenRotation`, ghost, `game.table.layoutNormal` /
`layoutLandscape`) piše `preferNormal` u `landscapeTableStore`
(`setPreferNormalLayout`, pamti se po uređaju u `localStorage`
`bela:game:preferNormalLayout`, svaki pristup u try/catch). Dok je
`preferNormal` istinit, `useLandscapeTable` je lažan — i `App.tsx` vraća
krom, i soba crta obični raspored. Gumb je u landscape stolu u gornjem
desnom kutu lijevo od zupčanika (36 px kao susjedi); u običnom rasporedu
`TableHeader layoutToggle` stavlja ga lijevo od zupčanika (32 px, brojač
gledatelja se pomiče za 32 px, red dobiva simetričan `px` 68 px) — **samo**
dok vrijedi `useLandscapeTableMedia()` (telefon položen), drugdje nema
stola na koji bi se vratilo.

**Krom se gasi.** `App.tsx` ne renderira `NavBar`, `SiteFooter` ni
`MobileTabBar` dok je hook istinit; `GameChrome` ostaje jer je na stolu samo
`GameRoomExitGuard` (dijalog bez otiska) — on presreće i X gumb u kutu.
`GameRoomPage` se tada prikvači na viewport (`position: fixed; inset: 0`,
`100dvh`, bez gornjeg odmaka). Sigurne zone: lijeva traka i desni kut plaćaju
`--safe-left` / `--safe-right` (urez u landscapeu), lepeza `--safe-bottom`.

**Raspored** (`pages/GameRoomLandscape.tsx`; stranica zadržava SVE stanje i
efekte i samo mijenja aranžman komponenata):

```
┌  MI  |  ONI ─────────────────────────── [♥ Mimi] ⚙ ✕ ┐
│ 91 +40 |  37          [partner ▮▮▮▮]                  │
│  439   |  157                                         │
│ ZVANJA ŠTIHOVI                                        │
│     [prot. ▮▮▮]        ♠ ♥ štih          [▮▮▮ prot.]  │
│                                                       │
│ ━━━━━━━━━                                             │
│ Tvoj potez     ╲ ╲ ╲ ╲ │ │ ╱ ╱ ╱ ╱  (moja lepeza)   ☺ │
└───────────────────────────────────────────────────────┘
```

**Drugi do peti prolaz istog dana (povratne informacije vlasnika, testirano
u Chrome devtools iPhone 16 852×393):** HUD je u **četiri kuta** — gore
lijevo rezultat u tri centrirana retka + vodoravni tabovi centrirani pod
njim, gore desno adut
+ zupčanik + X, dolje lijevo potez + sat, dolje desno reakcije (ili, dok
traje, pitanje o zvanjima). Okomite trake više nema.

- **Filc** `LANDSCAPE_FELT`: brand zelena radijalno (600→900), inset vinjeta,
  `feTurbulence` tekstura `soft-light`. Cijeli stol je u `Theme
  appearance="dark"`: filc je taman u oba moda, pa tinta, staklo i hairlinei
  unutra uzimaju tamne vrijednosti tokena; portali (dijalozi, flashevi) ostaju
  u modu stranice. Omotač nosi `data-landscape-felt` — **tu** bi išao
  `perspective`/`rotateX` ako se 3D nagib ikad doda (u ovom prolazu ga nema,
  vlasnik želi usporediti).
- **Gore lijevo — rezultat u tri centrirana retka** (`ScoreLine` u
  `GameRoomLandscape.tsx`, mono; peti prolaz): mreža `1fr auto 1fr` × 3
  reda. Obje bočne kolone su `1fr` u kutiji koja se skuplja na sadržaj, pa
  ispadnu jednako široke i „|” je točno u sredini bloka u svakom retku;
  svaka bočna ćelija je centrirana u svojoj koloni. Red 1 = natpisi `MI | ONI`
  (10 px, razmaknuta slova, `TEAM.us` / `TEAM.them`; Tim A/B za
  gledatelja); red 2 = bodovi PODJELE, `33 +20 | 0` (15 px podebljano, „+N”
  zvanja u boji para kad ih ima); red 3 = UKUPNO, `439 | 157` (11 px
  prigušeno). Čita maskirani
  `shownView`, pa se bonus ne vidi prije prikaza zvanja. Cijeli blok je JEDAN
  gumb koji otvara Pregled zvanja (dok ima što otvoriti). Bez linija
  napretka i bez natpisa pravila u landscapeu (kompaktni `ScoreBoard` iz
  drugog prolaza je vraćen — bio je prevelik; redak iz trećeg prolaza je
  bio predugačak).
- **Tabovi pod rezultatom**: `ZVANJA` i (od prvog štiha) `ŠTIHOVI` kao
  vodoravni `PillButton` iz `TableHeader.tsx` (mono, verzal, hairline, 24
  px) u redu odmah pod rezultatom, **centrirani na os razdjelnika** (kutija
  je `align="center"`, a razdjelnik je sredina rezultata); ista pravila
  omogućavanja. Okomita traka
  i `vertical` varijanta se više ne koriste na stolu.
- **Gore desno — adut i zvač**: `TrumpBadge layout="inline"` — staklena
  pilula `[♥ Mimi]` (znak 20 px + ime, hairline u boji zvačeva para preko
  `callerTeam`), lijevo od zupčanika i X; prije zvanja ista pilula drži
  siluetu lepeze. `trumpGlyphRef` je na znaku te pilule (ista `hidden` /
  `landed` stanja), pa `TrumpFlight` slijeće gore desno. Medaljon na avataru
  zvača ostaje.
- **Lijeva margina** (`LANDSCAPE_RAIL_W` = 40 px) ostaje kao odmak filca od
  ruba (bočna sjedala sjede tik unutar nje), ali više ne nosi ništa.
- **Lepeza se MJERI, ne izvodi** (šesti prolaz, 2026-10-12): peti prolaz je
  red licitacije i karticu pitanja smještao iz formula (zoom lepeze, širina
  ćelije, gornji padding) — na vlasnikovom 852×393 red je legao NA karte, a
  kartica od 276 px pokrila je dvije krajnje (lepeza je stvarno x ≈ 247–606,
  ne procijenjenih 336 px: zakrenuti kutovi, zaokruživanja). Sad
  `hooks/useFanRect.ts` mjeri stvarni okvir: min `top` i min `left` / max
  `right` preko svih `[data-hand-slot]` okvira (svaki utor lepeze, i
  poleđine talona i prazni; utori nose zakret, pa okviri već uključuju
  nagnute kutove), plus dvije sonde nulte veličine na unutarnjim rubovima
  donjih kutova (`max(6px, safe-left)` i zrcalno) — sigurne zone se čitaju
  kao px, ne računaju. Sve u koordinatama korijena filca, objavljeno kao
  `--fan-top`, `--fan-left`, `--fan-right`, `--corner-left`,
  `--corner-right` na korijenu. Ponovno mjerenje: `ResizeObserver` na
  korijenu i lepezi, `MutationObserver` na utorima (dijeljenje, odigrana
  karta, talon), `animationend` / `transitionend` (dijeljenje se smirilo),
  `resize` / `orientationchange` — sve sažeto u jedan rAF, očišćeno pri
  odmontiranju. Do prvog mjerenja blokovi drže kutove (CSS ima fallback).
  `computeLandscapeScale` i dalje samo određuje veličinu karata.
- **Dolje lijevo — potez i sat**: `TurnProgressBar size="lg"` (kapsula
  180 × 8 px) iznad `TurnPill bold` (`sm`, podebljano u svakom tonu, isti
  tonovi boja, **centrirano** pod kapsulom — oboje dijele širinu bloka),
  unutar `--safe-left`, iznad `--safe-bottom`. Širina je izmjerena: `min(180px,
  --fan-left − --corner-left − 12px)`; ako je taj procjep uži od 120 px, blok
  se diže IZNAD lijevog kraja lepeze (`bottom: 100% − --fan-top + 8px`,
  `left: --fan-left`, 180 px). Nikad preko karte. Pilula više nije red u
  koloni, pa je filc viši.
- **Dolje desno — reakcije ILI pitanje o zvanjima**: dok je otvoren prozor
  za odjavu zvanja, u kutu je `DeclarePrompt compact` — šesti prolaz: manja
  kartica, pitanje `sm` podebljano, segment Ne | Da 30 px (48 px po strani),
  padding px 3 / py 2, traka vremena kao **uvučena kapsula unutar kartice**
  (4 px, puna unutarnja širina, zaobljena). Kartica popunjava širinu koju joj
  da stranica, a ta je izmjerena: u kutu `min(220px, --corner-right −
  --fan-right − 12px)`; ako je taj procjep uži od 170 px (uski telefoni),
  kartica ide IZNAD desnog kraja lepeze (`bottom: 100% − --fan-top + 8px`,
  desni rub na `--fan-right`, 220 px). **Nikad preko karte.** Smješko se u to
  vrijeme **ne crta**, a i on slijedi isto pravilo (u kutu ako je između
  njega i lepeze ≥ 12 px, inače iznad desnog kraja lepeze).
  Nakon toga (isti `playResumed` gate kao portretni `bottomBar`) okrugli ☺
  (38 px) otvara `ReactionsBar vertical showToggle={false}` kao **stupac koji
  raste prema gore** (`column-reverse`, 40 px krugovi, prvi uz smješka,
  desno poravnan); zatvara se nakon odabira, dodirom izvan, novim dijeljenjem
  i kad se reakcije povuku. Popover se montira samo dok je otvoren, pa u
  kutu nikad nema praznog kruga.
- **„Zalutali krug” iz trećeg do petog prolaza** (prazan tamni krug
  ~28 px sa svijetlim rubom: iznad ☺, pa lijevo od kartice pitanja, pa
  točkica dolje lijevo): pretraga cijelog stabla stola i svih globalnih
  widgeta nije našla element koji ga crta — kartica pitanja reže svoj sadržaj
  (`overflow: hidden`), smješko i kartica se ne crtaju zajedno, popover
  reakcija postoji samo dok je otvoren, a globalni FAB-ovi vraćaju `null` na
  ruti igre. Krug se svaki put pojavio točno tamo gdje je sljedeći dodir
  trebao pasti, što odgovara pokazivaču emulacije dodira u Chrome DevTools
  (siv krug ~28 px u device modu). Provjera: snimka preko DevTools
  „Capture screenshot” (ne crta pokazivač) ili pomaknuti miš izvan okvira.
  **Zeleni ulomak** iznad lijevog vrha kartice bio je naš: traka vremena od
  3 px uz sam gornji rub kartice, odrezana zaobljenim kutovima od 12 px —
  sad je uvučena kapsula unutar kartice.
- **Moja reakcija**: u portretu moj oblačić sjedi na mom avataru uz ruku; u
  landscapeu tog avatara nema, pa stranica predaje `bubbles[mySeat]` kao
  `myReaction`, a `GameRoomLandscape` crta isti `ReactionBubble` (sad
  izvezen iz `Seat.tsx`, `align="center"` na anchoru 0 × 0) 7 px iznad vrha
  lepeze, centrirano, `pointerEvents: none`, iznad karata (vlasnik: „zašto ne
  vidim reakcije u landscapeu?”). Oblačići ostala tri sjedala idu kroz
  `Table` → `Seat` kao u portretu (partner `beside`, bokovi `left`/`right`).
- **Lepeza i kutovi se ne preklapaju**: `computeLandscapeScale` ostavlja
  sa svake strane mjesta za blok od 180 px pri određivanju veličine karata,
  ali gdje blokovi stvarno idu odlučuje izmjerena lepeza (gore) — blok kojem
  kut ispadne preuzak diže se iznad kraja lepeze umjesto da prekrije kartu.
- **Gornji desni kut**: (adut, gore) zupčanik (GameSettingsSheet) i X. X je
  `Link` na lobby — tijekom igre ga `GameRoomExitGuard` presreće istim
  dijalogom kao svaki drugi izlaz.
- **Sjedala**: partner gore u sredini, protivnici lijevo/desno u visini štiha,
  tik unutar trake — `Table` dobiva **vlastitu mapu anchora**
  `LANDSCAPE_SEAT_ANCHORS` (`components/landscapeGeometry.ts`) i geometriju
  `landscapeTableGeometry()`; portretni `SEAT_ANCHORS` nisu dirani. Svako
  sjedalo ima **ruku poleđina ISPRED sebe, okrenutu sredini stola** (sedmi
  prolaz, vlasnik — „kao klasične bela aplikacije”; prije je to bila
  vodoravna traka uz avatar): kod bočnih sjedala **okomiti stupac** tik
  unutar bloka sjedala (poleđine zakrenute 90°, duga os prema sredini,
  složene niz stupac), centriran na AVATAR (`SEAT_AVATAR_CY` = 36 px od
  vrha bloka); kod partnera **vodoravni red** tik ispod bloka (avatar +
  ime), centriran. `Seat` prop `cardsLeft` iz `view.handSizes` (smanjuje se
  kako se karte igraju), `fanPlacement` iz `LANDSCAPE_FAN_PLACEMENT`;
  `SeatCardFan`: `sm` CardBack × 0,36 (20 × 32 px), korak 6 px (~70 %
  preklopa), mali „nered” ±1,5° po uzorku (ne nasumično), 4 px od bloka.
  Sve mjere (`SEAT_FAN_*`, `SEAT_FAN_DEPTH` = 37 px koliko lepeza strši iz
  bloka) žive u `landscapeGeometry.ts` — iz istih brojeva crta se lepeza i
  čiste se slotovi zvanja i proračun štiha. Prsten poteza, odbrojavanje,
  „D”, medaljon aduta, čip licitacije i oblačić reakcije su isti.
  `--seat-h` je ispravljen na stvarnih **85 px** (bilo 80; okvir poteza
  10 + 2 + 2 + 1, avatar 48, ime 22), jer o donjem rubu bloka sad vise
  partnerove poleđine i zvanja.
- **Štih**: isti `TrickArea`, prisilno `md` (`pileSize`, jer landscape širina
  pada s obje strane `md` breakpointa) × `--pile-k`. Smjerovi uleta
  (`positionVector`) su ista četiri kompasa, pa karte i dalje dolaze sa strane
  svog sjedala. **Spljošteni križ** (`pileFlat`, 2026-10-12, vlasnik:
  "karte na stolu premale"): `FLAT_REST_X` 62 / `FLAT_REST_Y` 30 umjesto
  66 / 42 — štih je ograničen visinom, ne širinom, pa se križ stisne
  okomito i raširi vodoravno; budžet `L_PILE_UPPER`/`L_PILE_LOWER` 88/100
  (bio 100/112), `--seat-clear-x/y` 98/88, `--cy-free` 100 × `--pile-k`.
  Na 852×393 `--pile-k` 0,77 → 0,86 (karte štiha 55 → 62 px).
  Središte je `--cy-free` iznad DNA kutije (kao u portretu), ne
  50 %: na 390 px visine centrirani prsten (partner 84 + hrpa 200 + ruka) ne
  stane.
- **Moja ruka**: `Hand layout="fan"` — istih osam utora (pravila 1, 2, 4 iz
  §2.4), ali mreža čije su ćelije **75 %** karte (`FAN_EXPOSURE` u
  `handLayout.ts`, dijeli ga i proračun; osmi prolaz, vlasnik: „teško se
  tapka” — bilo 52 %, prije toga 42 %), gotovo ravan red: nagib
  **−2,5°…+2,5°** linearno oko donjeg ruba (bilo ±6°, prije ±12°), luk
  `FAN_SINK_PX` 0,15 (~1,8 px na krajevima; bilo 0,5 / 6 px), crtano `sm` ×
  `--hand-k`. Lepeza **visi preko donjeg ruba** ekrana: `FAN_HANG` = 18
  crtanih px (× `--hand-k`) negativne margine unutar `zoom`a, korijen filca
  reže višak — samo „noge” karata, broj i boja u gornjim kutovima uvijek se
  vide; `--safe-bottom` se i dalje plaća prije toga. **Bez
  preporuke poteza**: legalna karta izgleda točno kao ostale (prvi je prolaz
  podizao legalne karte, vlasnik to odbio istog dana — pravilo 2 vrijedi i u
  lepezi). Nagib je na omotaču IZVAN utora koji animira, pa dijeljenje i FLIP
  ne gaze mirujući kut. Prazni utori u lepezi su nevidljivi.
- **Licitacija**: `BiddingPanel` (četiri boje + „Dalje”) **tik iznad
  lepeze**, centriran na lepezu: `bottom: 100% − --fan-top + 10px`, `left:
  (--fan-left + --fan-right) / 2` — stvarnih 10 px iznad NAJVIŠEG kuta karte
  (šesti prolaz; izvedeni pomak petog prolaza legao je na karte).
- **Zvanja na stolu**: `DeclarationsOnTable` dobiva `slotFor={landscapeDeclSlot}`,
  `scale="0.78"` i `layout="landscape"`. Red pod partnerom i moj red na dnu
  filca kao prije. **Partnerov red** (sedmi prolaz) počinje 8 px ispod
  njegova reda poleđina: `top: --seat-h + SEAT_FAN_DEPTH + 8 px`.
  **Bokovi** (šesti prolaz, vlasnik: stupac je ležao NA
  lepezi poleđina protivnika i čitao se kao karte nagomilane na njegovu ruku):
  karte jednog zvanja leže u **vodoravnom redu** s istim preklopom kao
  ostali redovi, više zvanja istog sjedala slaže se kao redovi jedan ispod
  drugog (razmak 8 px), svaki red sa svojim „+N” na unutarnjem kraju. Slot
  počinje na **filcu**, 16 px iza stupca poleđina: `--seat-gutter +
  --seat-w + SEAT_FAN_DEPTH + 16 px` od ruba (sedmi prolaz). Okomito
  centrirano na `--table-cy`. Na 852×393: lijevi slot počinje na x = 229,
  desni završava na x = 623, okomito oko y ≈ 192 (jedan red 157–227);
  partnerov red počinje na y = 134 (jedan red do ≈ 204), centriran na x =
  426. Trik je za vrijeme prikaza prazan, a partnerov red i bočni redovi
  nikad nisu istovremeno na stolu (karte šalje samo par koji boduje).
  Animacija bacanja (izlazak iz avatara, zastoj, bacanje) ostaje — mjeri se
  od slota prema sjedalu, pa cilja nove slotove. `DeclarePrompt compact` je kapsula iznad lepeze; `CardFlight`
  mjeri viewport rectove pa radi bez izmjena.
- **Proračun** (`computeLandscapeScale` u `hooks/useTableScale.ts`): visina −
  partner (4 + 85 = 89) − padding lepeze 18 (− 21 home indikator u PWA;
  pilula poteza je u kutu i ne košta ništa) određuje **ruku** tako da je
  karta u ruci 22 % šira od karte na stolu (`L_HAND_VS_PILE` = 1,22;
  portret drži 0,92). Osmi prolaz (2026-10-12): ruka košta `L_HAND_H` =
  90 − `FAN_HANG` = 72 crtana px visine, širina lepeze je `L_FAN_W` =
  56 + 7 × 42 = 350, a ruka ima strop **`L_HAND_MAX` = 1,15** (~64 px
  karte, traka 48 px) — na 852×393 ruka 71 → **64 px** (traka 37 → 48 px,
  lepeza 330 → 402 px široka, vidljivo 114 → 83 px visoko), a štih dobiva
  oslobođenu visinu (`--pile-k` 0,62 → 0,77); 667×375 → ruka 53 px (dno
  0,95 — širina ne dopušta više, traka 40 px; kutni blokovi se dižu iznad
  krajeva lepeze). Brojevi u primjerima ispod su iz sedmog prolaza. **Štih plaća partnerove poleđine** (sedmi prolaz):
  dobiva ostatak nakon ruke I reda poleđina (`L_TOP_FAN` = 37 + 4 px), pa
  mu gornja karta uvijek čisti taj red; ispod `L_PILE_FLOOR` (0,6) prvo
  popušta ruka (do 0,95), a tek preniski ekran spušta štih do `L_PILE_MIN`
  (0,45). Širina ograničava hrpu (`W/2 − 221`: traka + razmak + bočno
  sjedalo + stupac poleđina + zrak). Primjeri (ruka / štih): 852×393 →
  **71 / 44 px** (vrh hrpe y ≈ 130, partnerove poleđine do 126); 844×390 →
  70 / 44; 932×430 → 80 / 52; 667×375 → 62 / 43; 568×320 → 53 / 32 (tu ni
  minimum ne stane — hrpa ~5 px ulazi u partnerove poleđine). Cijena je
  vidljiva: štih je za trećinu manji nego u šestom prolazu (59 → 44 px na
  852) — ako se to ne sviđa, ručica je `L_HAND_VS_PILE` (ruka prepušta dio
  visine štihu).
- **Zvanja: svaka grupa svoj bedž** (ispravak 2026-10-12, prijava vlasnika:
  dvije terce = jedan „+20”). Bedž reda (partner / moj red) stajao je iza
  posljednje karte grupe, pa je druga grupa istog sjedala legla preko bedža
  prve. Sad je na **unutarnjem rubu** svoje grupe (donji rub pod partnerom,
  gornji rub mog reda), centriran na grupu, `zIndex` iznad karata; razmak
  između grupa 12 px. Bokovi i dalje nose bedž na unutarnjoj strani stupca.
  Vrijedi za portretne i landscape slotove.

### Tablet u landscapeu (2026-10-29, vlasnik)

„Tablet da koristi cijeli ekran.” Položeni tablet dobiva isti stol preko
cijelog ekrana kao telefon. **Okidač:** `TABLET_LANDSCAPE_QUERY` u
`game/landscapeQuery.ts` = `(orientation: landscape) and (min-width: 48em)
and (min-height: 561px) and (hover: none)`; `useLandscapeTable` /
`useLandscapeTableMedia` su istiniti kad vrijedi **ili** telefonski
(`SHORT_LANDSCAPE_QUERY`, netaknut) **ili** tabletni upit (dvije
`matchMedia` liste). Kompaktni krom aplikacije (`SHORT_LANDSCAPE`) se na
tabletu NE pali; `App.tsx` gasi NavBar/footer/tab-barove preko hooka, pa ih
oko stola nema ni na tabletu. `RotateToPortrait` se na tabletu ne prikazuje
(`useTabletLandscapeMedia`), a prekidač `preferNormal` vraća uspravni stupac
s tabletnom geometrijom (bez `maxW` 1100 dok je stol preko cijelog ekrana).

**Mjere** (sve iza `useTablet()`; telefon bajt-identičan): sjedalo kako ga
`Seat.tsx` crta na tabletu — 132 × 118 (avatar 52, ime 13 px, statusni slot
ostaje jer `SHORT` ne vrijedi; od 2026-10-29 156 × 141 s avatarom 72 i imenom
15 px, bok 317, partner 23 px viši — štih i dalje 1,6 na sva tri ekrana,
bok 11" otprilike y 428–569, x 104–309), `--seat-gutter` 44 → 64; poleđine
`SEAT_FAN_SCALE` 0,36 → 0,5 (28 × 45, korak 8, dubina 49, čita se jednom pri
učitavanju); HUD u kutovima 24 px od ruba (vrh `max(24, safe-top + 8)`),
blok poteza 220 px, gumbi 44 px, rezultat i potez za stupanj veći. U
`computeLandscapeScale` stropovi ruke 1,15 → **1,8** i štiha 1 → **1,6**, i
dalje ograničeni izmjerenim budžetom (kutovi 14 + 18 + 220 sa svake strane
lepeze, bok 40 + 64 + 132 + 49 + 8 = 293).

- **13" (1376 × 1032):** budžet > 2 → ruka 1,8 (101 × 162 px), štih 1,6
  (115 × 186); lepeza x 335–1041, partnerove poleđine do y 171, vrh hrpe
  551, bok y 633–751 (poleđine 632–716), x 104–285.
- **11" (1194 × 834):** kutovi vežu ruku na 1,76 (99 × 158), štih 1,6;
  lepeza 252–942, vrh hrpe 357, bok y 439–557.
- **Android 1280 × 800:** ruka 1,8, štih 1,6; lepeza 287–993, vrh hrpe 319,
  bok y 401–519.

Rezultat gore lijevo završava oko y 140, blok poteza dolje lijevo počinje na
H − 60 (774 na 11"), pa bok (x 104–285) ne dira ni jedan kut; partner je
centriran (±66 px) daleko od oba gornja kuta.

### Pokret: odziv, let iz ruke, prekidivi štih (2026-10-14, motion review)

Faza 1 (1–6) i Faza 2 (2, 7) iz `docs/design/review-2026-10-14/motion-review.md`.
Svaka promjena je iza jedne zastavice u `MOTION` (`game/util/spring.ts`) i
može se vratiti zasebno. Odluke vlasnika ostaju: bez staggera na zvanjima,
bez treptanja osim crvenog urgentnog timera, bez podizanja legalnih karata,
belot slavlje netaknuto, adut 650 ms, bacanje zvanja (620 ms) netaknuto.

- **Haptika** (`haptics`): `yourTurn` kad se oznaka poteza stvarno upali
  (ne dok se štih još skuplja, ne za potez na koji je karta već poslana,
  ne pri ulasku u sobu), `trickWon` u frameu kad kreće sweep prema mom
  paru, `bela` s „Bela!” bljeskom, nova `cardCommit` (lagani udar) na
  poslanu kartu i `illegal` (error obavijest) na nelegalnu. Sve iza `sound`
  postavke kao i prije; web ih ne dobiva (samo `turnHurry`/`keyTap`).
- **Odziv na dodir** (`pressFeedback`): dotaknuta karta na pointer-down ide
  na `scale(0.97)`, 100 ms ease-out (`:active`, ne u hover media queryju,
  pa radi na telefonu; u lepezi samo vršna karta). Samo karta koju je prst
  dotaknuo, legalna ili ne — odgovor na dodir, ne preporuka (pravilo 2).
  Nelegalna karta se jednom trese (±4 px, 120 ms, samo `transform`) uz
  `illegal` haptiku i postojeći toast.
- **Optimistični potez** (`optimisticPlay`): dodir legalne karte odmah je
  označi kao poslanu (ostaje stisnuta na 0,97 i zatamni se na 60 %), ruka
  je zaključana do odgovora. Karta ostaje u svom utoru dok je štih ne
  prikaže (state servera je već nema, red je još ne pušta) — nikad nije
  nigdje. Odbijanje, pad veze, potez koji je otišao dalje bez nje ili 8 s
  bez odgovora vraćaju je. Stanje je mali store (`util/trickMotion.ts`),
  pa ga vide obje ruke (portret i landscape) bez novih propova.
- **Moja karta leti iz svog utora** (`flightFromSlot`): `Hand` pri dodiru
  zapamti pravokutnik utora, `TrickArea` iz layout effecta (WAAPI, prvi
  iscrtani kadar = prvi keyframe) pokreće let iz njega — uspravno, u
  veličini utora, puna neprozirnost. Tuđe karte i dalje dolaze iz smjera
  sjedala (45 %). Stari start (`requestAnimationFrame` + `setState`) je
  maknut iz istog razloga kao kod zvanja („Bez treptanja”).
- **Springovi** (`springs`): `util/spring.ts` (~1 KB, bez biblioteke)
  simulira Appleov (damping, response) spring na 60 Hz i daje keyframeove
  za WAAPI s `linear` easingom (radi i na iOS 15/16 bez CSS `linear()`).
  `springForDuration` rješava response za zadano trajanje, pa ugođeni
  tempo ostaje: let u štih 320 ms, sweep 500 ms, povratak zvanja u ruku
  320 ms, znak aduta 650 ms. Sve kritično prigušeno (1,0); 0,8 je
  rezerviran za pokret iza kojeg stoji bacanje prstom (još ne postoji).
  Sweep kreće iz *trenutnog* položaja karte (ako je još u letu, iz
  sredine leta).
- **Adut** (`springs`): znak leti po luku — X i Y su dva springa (X se
  smiri u ~60 % vremena, Y u 650 ms), pa znak prvo krene u stranu i tek na
  kraju padne u bedž. Pokreće se iz layout effecta. Zatamnjenje ekrana više
  ne nestaje u jednom frameu: `TrumpBackdropOut` (ista boja, blur i
  z-index) montira se u commitu u kojem `TrumpFlash` nestaje i blijedi
  200 ms ispod leta; kartica s tekstom ide odmah.
- **Timer izvan Reacta** (`timerOffReact`): `GameRoomPage` koristi
  `useTurnClock` — bez ticka, re-render samo na novi rok i jednom kad sat
  postane urgentan (jedan `setTimeout`). Traka se prazni jednom WAAPI
  `scaleX` animacijom po roku (od udjela koji je ostao do 0 u preostalom
  vremenu, uvijek iz apsolutnog roka servera); `aria-valuenow` i natpis se
  osvježavaju jednom u sekundi izravno na čvoru. Moj avatar (prsten) tika
  u vlastitoj maloj komponenti (`MyClockAvatar`). Crveni blink je
  nepromijenjen. Prsten sjedala (tuđih i mog) od 2026-10-14 je SVG krug
  (`TurnRing` u `Seat.tsx`): jedna WAAPI `stroke-dashoffset` animacija po
  roku, ista boja, debljina (3 px), smjer (od 12 h u smjeru kazaljke) i
  crvena urgentna boja kao stari `conic-gradient`; `Table` i
  `MyClockAvatar` više ne tikaju (`useTurnClock`). SVG, ne `@property`,
  jer iOS Safari `@property` ima tek od 16.4. Zastavica isključena = stari
  stepenasti conic s tickom.
- **Keyframeovi overlaya na razini modula**: `BelaFlash`, `TrumpFlash`,
  `DeclarationsReveal`, `BelaPrompt`, `DeclarePrompt` i `TrickHistory`
  više nemaju ugniježđeni `"@keyframes"` u `css` propu nego Emotion
  `keyframes()` u `components/overlayKeyframes.ts`, s istim trajanjima i
  krivuljama. Smanjene animacije (sustav ILI „Smanji animacije”,
  `useTableReducedMotion`) su fade od 120 ms. `BelotShowcase` netaknut.
- **Prijava/blokiranje gledatelja**: redak „Gledatelji” u `RoomPanel`u
  ima ⋮ (`PlayerModerationMenu`) uz svakog drugog čovjeka, kao i sjedala.
- **Prekidivi štih** (`skipTrick`): kad ja izlazim, dodir legalne karte za
  vrijeme dwella prethodnog štiha (800 ms beat četvrte karte + 1550 ms
  TRICK_WON) više ne čeka: ruka nije zaključana, karta se odmah šalje
  (pending u ruci), sweep kreće odmah ili ubrzava već pokrenuti
  (`rushCollect`, ≤ 220 ms), red preskače ostatak dwella
  (`useEventQueue().skip()`), pa moja karta leti. Redoslijed događaja se
  ne mijenja; ostali igrači zadržavaju puni dwell (on je samo klijentski).
- **Smanjene animacije = kratki cross-fade, nikad „ništa”**
  (`REDUCED_FADE_MS` 120): karta u štih se pojavi fadeom na mjestu, sweep
  je fade na mjestu (stranica čeka 120 ms prije čišćenja), dijeljenje,
  talon i presortiranje u ruci su fade, sloj zvanja na filcu ulazi i
  izlazi fadeom (stranica ga skida 120 ms kasnije), pritisak karte je
  `opacity 0.8` umjesto skaliranja, a trešnja nelegalne karte kratki pad
  neprozirnosti. Stranica dok je stol otvoren stavlja
  `data-reduce-motion` na `<html>` (`useReduceMotionAttribute`) da globalni
  CSS za Chakra dialoge/drawere može isto.
