# Preklopni uređaji (flip, fold, Duo) — dizajn i plan (2026-10-29)

Ugovor za sve ekrane između "telefona" i "tableta". Dopuna `DESIGN-PRINCIPLES.md` §7
("Mobitel je vlastita kompozicija") i `game/DESIGN.md` §7.6 (tablet). Jedan izvor istine za
klase je `frontend/src/utils/tablet.ts` + `frontend/src/utils/formFactor.ts`; za posturu
`frontend/src/platform/foldable.ts` (Android, Jetpack WindowManager) i `platform/foldable.css`
(web viewport segments).

## 1. Matrica uređaja (CSS px, portret ako nije rečeno)

| Uređaj | Ekran | Dimenzije | Klasa | Raspored |
|---|---|---|---|---|
| Galaxy Z Flip 5/6, Razr | vanjski (cover) | ~352–360 × 355–380 | `data-cover` | **Glance** (§3) |
| Z Flip / Razr | rasklopljen | ~360 × 880 (22:9) | telefon | telefon, provjera visine |
| Z Flip / Razr | flex mode (napola, šarka vodoravno) | 360 × 440 + 440 | telefon + `TABLETOP` | **Tabletop** (§4) |
| Z Fold 5/6, OnePlus Open, Honor V3 | vanjski | ~372 × 914 | telefon | telefon |
| Z Fold 5/6 | unutarnji ravno | ~707 × 823 | `data-fold-wide` | **Fold-wide** (§2) |
| Pixel 9 Pro Fold | unutarnji ravno | ~814 × 844 | `data-tablet` | tablet (već) |
| Fold (bilo koji) | unutarnji napola, šarka okomito ("knjiga") | 2 × ~350 × 820 | `BOOK` | **Book** (§5, postoji) |
| Fold (bilo koji) | unutarnji napola, šarka vodoravno ("laptop") | ~707 × 400 + 400 | `TABLETOP` | **Tabletop** (§4) |
| Surface Duo (web) | dva ekrana, okomita šarka | 2 × 540 × 720 | `BOOK` | Book (§5) |
| iPad mini (portret) | — | 744 × 1133 | `data-fold-wide` | Fold-wide (§2) |
| iPhone Duo (vanjski) | — | telefon | telefon | telefon |
| iPhone Duo (unutarnji, uspravno) | — | ~7.8", <768 široko | `data-fold-wide` | Fold-wide (§2); bez šarke (iOS nema posture API) |
| iPhone Duo (unutarnji, položeno) | — | ≥768 široko, ≥561 visoko | `data-tablet` landscape | tablet landscape (stol full-screen) |

Klase su CSS atributi na `<html>` i hookovi: `TABLET`/`useTablet` (`tablet.ts`), `FOLD_WIDE`/`useFoldWide`,
`COVER`/`useCoverScreen`, `TABLETOP`/`BOOK`/`HALF_OPENED` + `usePosture()` (`formFactor.ts`).
Dev override u Chromeu: `localStorage` `bela:tablet`, `bela:fold-wide`, `bela:cover` = `"1"`,
`bela:posture` = `"tabletop"` | `"book"` (lažna šarka 24 px kroz sredinu; `--fold-segment-*` varijable).

Pravila: svaka promjena samo pod svojom klasom (telefon i desktop ostaju byte-identični); poštovati
`DESIGN-PRINCIPLES.md` (radijusi `l1/l2/l3`, opaque `bg.panel` u toku, tap ≥ 44 px, bez novog
stringa bez sva četiri jezika hr/sl/en/sr).

## 2. Fold-wide (640–767 × ≥700, touch): rasklopljeni Fold, iPad mini, Duo uspravno

Ispod tablet praga pa vrijede telefonski rasporedi; preuzimaju se SAMO one tablet kompozicije
koje stanu u ~700 px širine:

| Ekran | Fold-wide |
|---|---|
| Onboarding (native) | tablet varijanta: centrirana kartica 560 px, lepeza 1.15× (tier "max-height 900"), pilule unutar 720 px |
| Lobby | dock "Nova partija" dolje kao tablet; header gumb skriven; 2 stupca soba (container ≥ 42rem već) |
| Soba | ostaje stupac (`sm`+), stolice `lg` avatari kao tablet (stol-kompozicija ne stane: bočne stolice < 250 px) |
| Blok | dvostupčani `md` raspored (rail + povijest) od 640 px umjesto od 768 — modal upis ostaje |
| Stol (igra) | telefonski put s "foldable" rastom (DESIGN.md §7.6) — bez promjene |
| Učenje | sadržaj 2×2 kao tablet; slajdovi/probna bez promjene |
| Pravila igre | bez promjene (dva stupca ne stanu) |
| Profil, turniri | bez promjene (desktop `md` rasporedi od 768; ispod toga telefon) |
| Dijalozi | bez promjene |

## 3. Cover (≤430 × ≤480, touch): vanjski ekran Flipa — "Glance"

Cover se odlučuje po fizičkom ekranu (`window.screen` ≤430 × ≤480), ne samo po viewportu
(2026-11-09): native shell smanjuje viewport za tipkovnicu (`Keyboard.resize: "native"`), pa bi
običan mobitel s otvorenom tipkovnicom (~375 × 410) upao u `COVER_QUERY` i zavrtio petlju
shell → Glance → tipkovnica se zatvori → shell.

Nema mjesta za igru ni za blok. Jedna komponenta `components/CoverGlance.tsx` preko ruta
(App.tsx: ako `useCoverScreen()`), bez NavBara/tab bara/footera. Od 2026-11-11 ljuska ostaje
montirana ispod nje (stanje stranice preživi zatvaranje): Glance se portalira u `<body>`, a
`html[data-cover] body > :not([data-cover-glance])` u `platform/foldable.css` skriva sve ostalo:
- **u partiji** (socket ima sobu u igri): rezultat MI : ONI (veliko), tko je na potezu + odbrojavanje,
  adut (`TrumpBadge`), broj karata u ruci, zadnji trik (4 male karte `sm`), red "Rasklopi za igru".
  Potez se NE igra s covera.
- **u sobi / lobby**: ime sobe + "čeka se X" ili "Rasklopi za igru".
- **blok** (`/blok` ruta): MI : ONI ukupno + zadnja podjela, bez unosa.
- **inače**: logo + "Rasklopi telefon".
Novi stringovi: `common.cover.*` u sva četiri jezika. Veličine: naslov `3xl`, sve ostalo `sm/md`,
padding 12, `100dvh` stupac bez skrolanja.

## 4. Tabletop / flex (napola otvoren, šarka vodoravno): Flip flex mode, Fold "laptop"

Gornja polovica = gleda se, donja = dira se. Šarka: `--fold-top` / `--fold-height`;
gornji segment visok `--fold-segment-start-height`, donji počinje na `--fold-segment-end-top`.
Vrijedi i za telefon (Flip 360 široko) i za fold-wide (707 široko).

| Ekran | Gore (segment 0) | Dolje (segment 1) |
|---|---|---|
| Stol (GameRoomPage portretni stupac, PracticeGame) | ScoreBoard/TableHeader + felt sa sjedalima i trikom; felt ispunjava gornji segment (box = visina segmenta − header) | TurnPill + ruka (jedan red `sm`/`md`, zoom po širini) + reakcije/licitacija/zvanja; vertikalno centrirano; `--felt-lift` 0 |
| Blok | kartica rezultata + popis podjela (skrola) | DealerTracker + gumbi MI+/VI+ (telefon) ili inline `EntryPanel` ako stane (visina segmenta ≥ 480); sheet za upis otvara se u donjem segmentu |
| Soba | naslovna kartica + stolice | Private/Ready + Launch |
| Onboarding | felt + lepeza/avatar | sheet s koracima (već prirodna podjela; sheet poravnati na `--fold-segment-end-top`) |
| Lobby, učenje, profil, turniri | bez posebnog rasporeda: sadržaj skrola, šarka je u sredini — prihvatljivo | — |
| Dijalozi | već: `foldable.css` ograničava ih na gornji segment | — |

Tehnika: `css={{ [TABLETOP]: { … } }}` iz `formFactor.ts`, ili klasa + pravilo u `foldable.css`
s `:root[data-fold-orientation="horizontal"][data-fold-state="half-opened"]`. Trenutne vrijednosti
`--hand-k`/`--pile-k` dolaze iz `useTableScale` — tabletop grana računa budžet iz visine segmenta.

## 5. Book (napola otvoren, šarka okomito) — postoji od 2026-10-12

`foldable.css` `:root[data-fold-orientation="vertical"]`: blok oko šarke, split akcijske trake,
master-detail parova, `fold-game-*` (ploča lijevo, ruka desno), dijalozi u jednom segmentu.
Posao: audit da pravila i dalje vrijede uz `data-tablet`/`data-fold-wide` (specifičnost, `!important`),
i web ekvivalent za vodoravnu šarku (`vertical-viewport-segments: 2` → iste varijable kao `horizontal-viewport-segments: 2`).

## 6. Rasklopljeni Flip (360 × 880) i ostali visoki telefoni

Telefonski raspored. Provjera: `100dvh` stupci (stol, blok, učenje) ne ostavljaju rupu; onboarding
sheet ne prelazi 60 % visine; bez promjena ako je sve u redu.

## 7. Verifikacija

Chrome s overridima (iframe 707×823 za fold-wide, 360×374 za cover, `bela:posture=tabletop` na
360×880 i 707×823), Android emulator "7.6 Fold-in with outer display" i "Flip" profil po potrebi;
iPad simulator ne može ništa od ovoga. Telefon (390×844) i desktop (1280×800) nakon svake promjene
moraju izgledati kao prije.
