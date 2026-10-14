# Design review: Belot Games (iOS/Android Capacitor shell) — 2026-10-14

> Read-only pregled iz koda, tokena (`frontend/src/system.ts`) i `game/DESIGN.md`. Aplikacija nije pokretana.
> Kontrast je računat iz stvarnih hex vrijednosti (WCAG formula). CSS px se u WKWebView-u pri
> `initial-scale=1` preslikava 1 : 1 u iOS pt, pa su px brojke ispod izravno usporedive s HIG pragovima.
> Učitane reference (`.claude/skills/apple-look/references/`): `cross-platform.md`, `hig/accessibility.md`,
> `layout.md`, `typography.md`, `color.md`, `designing-for-ios.md`, `designing-for-games.md`, `tab-bars.md`,
> `sheets.md`, `modality.md`, `dark-mode.md`, `buttons.md`, `motion.md`, `branding.md`, `going-full-screen.md`,
> `designing-for-iphone-duo.md`, `sign-in-with-apple.md`, `managing-accounts.md`, `live-activities.md`.

## Kontekst (Step 1)

- **Platforma / framework**: mobilna aplikacija, React 19 + Chakra UI v3 u Capacitor 8 WKWebView / Android WebView.
  Prema `cross-platform.md` to je slučaj "React Native/Electron-style": Appleova načela vrijede, a nazivi se
  prevode (tab bar = donja navigacija, sheet = bottom sheet/Dialog, Dynamic Type = skaliranje fonta, SF Symbols =
  Feather/react-icons set).
- **Kategorija i publika**: online kartaška igra (belot/bela, mađarice) za hrvatske, slovenske i engleske igrače,
  pretežno odrasli, često stariji igrači koji su naučili belu za stolom. Ta publika je razlog više da se
  veličina teksta i ciljevi dodira shvate ozbiljno.
- **Artefakt**: kod + tokeni + DESIGN.md. Što **ne mogu** provjeriti: stvarnu boju pozadine ispod teksta na
  gradijentnom filcu u landscapeu (ovisi o poziciji), Android `textZoom` u praksi, izgled `ios-games/` /
  `android-games/` projekata (u repou postoje samo `ios/` i `android/` cijele aplikacije; `capacitor.config.ts`
  za `CAP_APP=games` pokazuje na direktorije kojih nema), ponašanje Live Activityja na uređaju.
- **Teza dizajna**: *jedan stol bele u džepu* — telefonom drži svoje karte (mađarice), vidi tko je na redu i koliko
  fali do 1001, a sve ostalo se miče s puta. Najkarakterističnije: **krem mađarice na zelenom filcu**.
  U kodu ta teza danas živi samo u landscapeu: portretni stol je proziran preko krem `bg.canvas`
  (`tableStyles.ts` `PLAY_AREA`, `Table.tsx:14`), a `DESIGN.md §2` i dalje opisuje "stol je uvijek taman"
  — dokumentacija i kod se razilaze.
- **Cilj korisnika**: potpuni audit pred App Store submission + smjer poboljšanja (Design improvement mode §1–6).

Poštovane odluke vlasnika (ne osporavam ih): nema dodatnog appearance prekidača osim postojećeg color modea
sinkroniziranog s profilom; mono verzal oznake su namjeran glas; bez naziva zvanja na stolu; bez okvira oko
„Tvoj potez”; ilegalne karte se ne zatamnjuju i nema preporuke poteza (`DESIGN.md §6.4`).

---

### Summary

Belot Games ima stvaran karakter — mađarice s dopuštenjem autora, filc, zlatni „D” novčić, prelijevanje bodova,
haptika i Live Activity — i vidi se puno brige oko geometrije stola i sigurnih zona. Ali kao **nativna** iOS
aplikacija trenutno pada na temeljima pristupačnosti: tekst se uopće ne skalira s Dynamic Typeom, velik dio
HUD-a je 9–10 px, nekoliko kontrola je ispod Appleovog minimuma od 28 pt, a prijava/blokiranje igrača nije
dostupno dok partija traje (smjernica 1.2). **Ocjena: Critical issues.** Dizajn će se pamtiti po mađaricama na
filcu — ali taj filc postoji samo u landscapeu, pa u portretu, gdje se igra najviše, potpis nedostaje.

---

### Critical

#### C1. Tekst se ne skalira s Dynamic Typeom (iOS), a fiksne visine bi ga rezale (Android)
- **What**: U iOS ljusci nema nikakvog mosta prema Dynamic Typeu: nema `font: -apple-system-body`, nema
  `@capacitor/text-zoom`, nema `-webkit-text-size-adjust`, `index.html:153` viewport je
  `width=device-width, initial-scale=1.0, viewport-fit=cover`. Velik dio igre je u fiksnim px
  (9 px `TableHeader.tsx:279,320`, `Seat.tsx:750`, `ScoreBoard.tsx:398`, `TrickHistory.tsx:160`;
  10–11 px `GameRoomLandscape.tsx:627–655`, `TrumpBadge.tsx:177,228`; 11 px imena na sjedalima
  `Seat.tsx:596–625`), pa čak ni promjena root font-sizea ne bi pomogla. Na Androidu WebView po zadanom
  primjenjuje `textZoom` sistemske skale na sav tekst, ali kontejneri imaju fiksne visine
  (`TurnPill` h 20 px + `lineClamp 1`, `PillButton` h 24/28, status-slot sjedala h 17 px, bedž zvanja h 20,
  `DeclarePrompt` track 30/34) — pri 130 % tekst će se rezati ili prelijevati (runtime nije provjeren — limit).
- **Why**: `accessibility.md › Vision`: „Ideally, give people the option to enlarge text by at least 200 percent
  … either through custom UI, or by adopting Dynamic Type.” `typography.md › Supporting Dynamic Type`:
  „Make sure your app’s layout adapts to all font sizes.” `layout.md › Adaptability`: „Apps that don’t respond to
  this setting can be difficult or impossible to use.” Za igre `designing-for-games.md › Welcome everyone`:
  „give players the ability to customize parameters like type size”.
- **Fix** (redoslijedom):
  1. U iOS ljusci postaviti root na sistemsku veličinu: u `index.html`, pod već postojećim
     `@supports (-webkit-touch-callout: none)`, `html { font: -apple-system-body; }` pa
     `body { font-family: var(--chakra-fonts-body) }` — WKWebView tada mijenja `1rem` s Dynamic Typeom
     (17 px na zadanoj postavci; ako se želi zadržati 16 px baza, `html { font-size: calc(…) }` preko
     `-apple-system-body` omjera — odluka na runtime testu).
  2. Sve fiksne `fontSize="9px" | "10px" | "11px" | "15px"` u `game/` prebaciti na rem tokene
     (`2xs`/`xs` ili, bolje, postojeći `textStyle="monoLabel"` 11.5 px → 0.72rem).
  3. `h=` na tekstualnim kontejnerima zamijeniti s `minH=` (TurnPill, PillButton, status-slot, bedž zvanja,
     DeclarePrompt track); `lineClamp` ostaviti samo gdje postoji `title`/drugi put do punog teksta.
  4. Geometriju stola (`useTableScale.ts`) ostaviti u px — karte i sjedala ne trebaju rasti s tekstom; raste
     samo tekst, što `typography.md › Conveying hierarchy` i traži („in a game, people are often more
     interested in a character’s dialog than in transient hit-damage values”).
  5. Android: `WebSettings.setTextZoom` ostaviti po zadanom (prati sustav), ali tek nakon koraka 3.

#### C2. Tekst ispod iOS minimuma od 11 pt
- **What**: 9 px — `StatusChip` (TableHeader.tsx:320), čipovi sjedala `Na potezu / Dalje / {n} s`
  (Seat.tsx:750), `RuleChip` (ScoreBoard.tsx:398), imena u „Štihovi” (TrickHistory.tsx:160).
  10 px — MI/ONI (`ScoreBoard.tsx:443`, `fontSize 2xs`), pill „Pregled zvanja”/„Štihovi” (TableHeader.tsx:241),
  ukupni zbroj u portretu (`ScoreBoard.tsx:547`, 10 px **regular** `fg.muted`), landscape MI/ONI
  (GameRoomLandscape.tsx:627), `SeatStatPill`/karma (GameStatsPills.tsx:32,76), labele u MiniTable i
  DealSummary, blok badgeovi (BELOT/ŠTIGLJA/PAD, `2xs`) i labela djelitelja (DealerTracker `2xs`).
  Uz to `letterSpacing="widest"` (0.1em = 1 px na 10 px) širi te oznake bez da ih čini čitljivijima.
- **Why**: `typography.md › Ensuring legibility`: iOS „Minimum size 11 pt”; `accessibility.md › Vision` ista
  tablica; `designing-for-games.md › Look stunning on every display`: „uses at least the recommended minimum
  text size in each platform”.
- **Fix**: Mono verzal glas ostaje — on već ima token: `textStyle="monoLabel"` (JetBrains Mono 11.5 px,
  semibold, 0.1em, uppercase; `system.ts:568`). Sve 9/10 px oznake u igri i bloku prebaciti na njega
  (kad C1 stigne — na `0.72rem`). Ukupni zbroj u portretu: `numericSm` (13 px, `fg.muted` 5.39:1 na canvasu).
  Status-slot sjedala povisiti sa 17 na 20 px (`--seat-h` 102 → 105), čip na 11.5 px. Gdje mjesta stvarno
  nema (landscape ScoreLine), smanjiti tracking na `wide` (0.025em) da 11.5 px stane u istu širinu.

#### C3. Kontrole ispod Appleovog minimuma 28 × 28 pt
- **What** (sve iz koda, rezolvirano kroz Chakra 3.37 recipe):
  | kontrola | visina | gdje |
  |---|---|---|
  | „Pregled zvanja” / „Štihovi” pill (portret telefon) | **24 px** | `TableHeader.tsx:227` (`h base 24 / md 28`) |
  | Ne / Da u `DeclarePrompt` | **≈26 px** (22 compact, landscape) | `DeclarePrompt.tsx:159–206` |
  | ⓘ uz „Ime za igru” | **24 × 24** | `GameSettingsSheet.tsx:76–95` (`2xs`) |
  | X u `ActiveRoomWidget` | **24 × 24** | `ActiveRoomWidget.tsx` (`2xs`) |
  | `SeatKarmaPill` (otvara popover) | **≈18–20 px** | `GameStatsPills.tsx:76–86` |
  | šifra / čipovi u short-landscape sobi | **22 px** | `RoomPanel.tsx:166–181` |
  | Ne / Da u short-landscape sobi | **28 px** (na granici) | `RoomPanel.tsx:22–45` |
  | chevron „Partije” u bloku | **112 × 20** | `BlokHeader.tsx:494–521` |
  | preimenovanje strane u bloku | **≈23–33 px** | `BlokHeader.tsx:170–251` |
  | brisanje čipa zvanja u bloku | 28 × 28 (granica) | `DeclarationChips.tsx:322–355` |
- **Why**: `accessibility.md › Mobility`: iOS „Default control size 44x44 pt, Minimum control size 28x28 pt”;
  `designing-for-games.md › Look stunning on every display`: „buttons in iOS must be at least 44x44 pt to
  accommodate touch interaction.”
- **Fix**: zadržati vizualnu veličinu, proširiti **pogodak**: `PillButton` → `minH="32px"` na telefonu i
  `_before { content:""; position:absolute; inset:-6px }` (ciljna površina 44 px, vizual 28 px; pill je u kutu
  filca pa ima mjesta). DeclarePrompt segment: track 44 px, radio 36 px (landscape: 40/32). ⓘ i X: `size="xs"`
  (32 px) + 6 px hit-slop. Karma pill: `minH 28px`, `py 6px`. Short-landscape čipovi koji nisu gumbi neka
  ostanu 22 px, ali gumb šifre i Ne/Da na 32 px. Blok chevron: `h 32px` (vizual ostaje 20 px ikona).

#### C4. Prijava i blokiranje igrača nisu dostupni tijekom partije (App Review 1.2)
- **What**: `PlayerModerationMenu` je montiran **samo** u `RoomPanel.tsx:228` i `:441` — u čekaonici. Na stolu
  (`GameRoomPage`, `GameRoomLandscape`, `Seat.tsx` — sjedalo nema `onClick`) i za gledatelje nema puta do
  „Prijavi igrača” / „Blokiraj”. Reakcije (emoji oblačići) su korisnički sadržaj koji se vidi upravo tijekom
  igre; korisnik koji je uznemiravan mora čekati kraj partije i povratak u sobu.
- **Why**: App Store Review Guideline 1.2 (UGC) traži mehanizam prijave i blokiranja korisnika „in the app” —
  to je pravilo pregleda, ne HIG; u HIG-u najbliže je `design-principles` „Responsibility” (skill, tablica
  principa: „Act in people’s best interest”). Rizik je odbijanje u reviewu.
- **Fix**: Dugi pritisak ili dodir na avatar tuđeg sjedala (portret i landscape) otvara isti `PlayerModerationMenu`
  (Chakra `Menu` sa `Menu.ContextTrigger` ili `Popover` usidren na avatar), s istim stavkama „Prijavi igrača”,
  „Blokiraj”. Isti meni na redovima „Gledatelji”. Sjedalo dobiva `role="button"` +
  `aria-label="Mogućnosti za igrača {name}"` (ključ `game.moderation.menuAria` već postoji). Bonus koji
  smanjuje trenje: „Utišaj reakcije ovog igrača” kao blaža opcija prije blokade.

#### C5. Modali bez semantike i jedan koji sam nestaje
- **What**:
  - `TrickHistory.tsx` i `DeclarationsReveal.tsx` su ručni portali (`zIndex 1500`) bez `role="dialog"`,
    `aria-modal`, pomaka fokusa, zarobljavanja fokusa i Esc-a — VoiceOver nastavlja čitati stol ispod.
  - `DealSummary.tsx` nema `Dialog.Title` (nema accessible name), Esc ne radi (nema `onOpenChange`), a
    **sam se zatvara nakon 2500 ms** (`AUTO_CLOSE_MS`, L45/L139) bez obzira na „Smanji animacije”.
  - `MissedTurnDialog.tsx` nema `Dialog.Title`.
  - `GameIdentityGate.tsx:179` predaje `label={t("game.guest.avatar")}` — ključ ne postoji ni u hr/sl/en
    (provjereno; postoji samo `guest.avatarHint`), pa radiogroup avatara VoiceOver čita kao „game.guest.avatar”.
- **Why**: `accessibility.md › Cognitive`: „Minimize use of time-boxed interface elements … Prefer dismissing
  views with an explicit action.” `modality.md › Best practices`: „Always give people an obvious way to dismiss a
  modal view” i „Make it easy to identify a modal view’s task.” `accessibility.md › Vision`: „Describe your
  app’s interface and content for VoiceOver.”
- **Fix**: TrickHistory i DeclarationsReveal prebaciti na Chakra `Dialog.Root` (zadržati vlastiti izgled kroz
  `Dialog.Content` props i `OVERLAY_SAFE_INSET`) — dobiju fokus, Esc, `aria-modal` besplatno. DealSummary:
  dodati `Dialog.Title` s `deal.summaryTitle` („{n}. podjela”), auto-close isključiti kad je
  `prefers-reduced-motion` ili app „Smanji animacije” ili VoiceOver aktivan (`UIAccessibility` nije dostupan iz
  weba — najjednostavnije: auto-close 2500 → 6000 ms i tipka „Dalje” kao primarna akcija; vidi i §Motion moment
  ispod gdje sažetak prestaje biti modal). Dodati ključ `game.guest.avatar` („Lik” / „Lik” / „Avatar”) u sva tri
  jezika.

#### C6. Kontrast teksta ispod praga u svijetloj temi igre
- **What** (izračunato):
  | tekst | boja / pozadina | omjer | prag |
  |---|---|---|---|
  | bodovi zvanja „+ {n}” (12 px mono black, gold) u Pregledu zvanja | #B88A24 / #FAF6EE | **2.91:1** | 3:1 (bold) |
  | vrijednosti zvanja u učenju (14 px bold, gold) | #B88A24 / #FAF6EE | **2.91:1** | 3:1 |
  | `fg.subtle` regular (blok „dogovor” xs, učenje footnote 12 px, prazne znamenke šifre) | #8D7F6E / #F7F2E9 | **3.49:1** | 4.5:1 |
  | `fg.subtle` na panelu | #8D7F6E / #FDFBF7 | **3.77:1** | 4.5:1 |
  | `tan` (ONI) regular tekst, npr. „Desni protivnik” u učenju je bold → OK; ali `tan` kao obični tekst | #A9713C / #F7F2E9 | 3.68:1 | 4.5:1 (prolazi samo bold) |
  | `live` RuleChip 9 px bold na `live.subtle` | #C4661C / #F7E3CE | 3.20:1 | 3:1 bold — prolazi, ali C2 |
  Tamna tema prolazi svugdje (fg.muted #a1a1aa / #1c1d20 = 6.58:1; gold yellow.300 12.78:1).
  Landscape filc (uvijek tamni tokeni, `GameRoomLandscape.tsx:260–273`): `fg.muted` #a1a1aa na središtu
  filca #2E6343 = **2.75:1**, na brand.700 3.49, brand.800 4.29, brand.900 5.83 — ukupni zbroj 11 px regular
  u gornjem lijevom kutu sjedi u zoni 80–100 % gradijenta + inset vinjeta 45 % crne, pa je **vjerojatno**
  ≥ 4.5:1 — runtime limit, ne nalaz; ali svaki `fg.muted` tekst bliže sredini filca pada.
- **Why**: `accessibility.md › Vision` (tablica: do 17 pt 4.5:1, bold 3:1); `dark-mode.md › Dark Mode colors`:
  „strive for a contrast ratio of 7:1, especially in small text”; `color.md › Best practices`: boje rade u
  light, dark i increased contrast.
- **Fix**: novi tekstualni zlatni token `gold.fg` light **#7E5F12** (5.33:1 na canvasu, ~5.5 na bg.subtle),
  dark ostaje yellow.300; `fg.subtle` koristiti samo za dekoraciju/placeholder, tekst prebaciti na `fg.muted`
  (5.39:1); na filcu uvesti `felt.muted` **#D2DDD5** (5.04:1 na #2E6343). Dodati
  `@media (prefers-contrast: more)` blok koji `fg.muted → fg.soft`, `border.subtle → border.strong` (trenutno
  nula pojavljivanja `prefers-contrast` u kodu).

---

### Improvements

#### Ekran 1 — stol, portret (ScoreBoard + TableHeader, Seat, TrickArea, Hand, TurnPill/TurnProgressBar, ReactionsBar, DeclarePrompt, BelaPrompt, DeclarationsOnTable)

**Lens 1 — Accessibility**
- **High — Kontrole 32–36 px bez razmaka.** Zupčanik 32 px (`TableHeader.tsx:109–124`, `size="xs"`) i
  `LayoutToggleButton` 32 px stoje **0 px** jedan od drugoga (`insetEnd 32` / `insetEnd 0`, `:104,111`);
  reakcije su 34 px visoke na telefonu (`ReactionsBar.tsx:113–120`, širina ~44–46 px flex), razmak 6 px;
  povijest bodova 36 px. Sve iznad minimuma 28, ispod zadanih 44.
  *Why*: `accessibility.md › Mobility`: „Consider spacing between controls as important as size … about 12 points
  of padding around elements that include a bezel.” *Fix*: zupčanik i toggle `size="sm"` (36) + 8 px gap;
  reakcije: vizual 34 px, hit area 44 (`py` na roditelju umjesto na gumbu) — ili 7 gumba × 44 = 308 + 6×4 =
  332 px što stane na 360 px širinu.
- **Medium — Hitnost je na kraju samo boja.** Kad timer uđe u zadnjih 25 %, prsten i `TurnProgressBar`
  postaju `danger`, a `TurnPill` treperi 0.8 s; uz „Smanji animacije” treptaj nestaje i ostaje samo boja.
  Sekunde postoje samo u `aria-label` (`TurnProgressBar.tsx:60–64`) i u 9 px čipu tuđeg sjedala.
  *Why*: `accessibility.md › Vision` „Convey information with more than color alone”; `motion.md › Best
  practices` „Make motion optional … avoid using it as the only way to communicate important information.”
  *Fix*: u hitnoj fazi `TurnPill` mijenja tekst u „Tvoj potez · 5 s” (tabular-nums), bez okvira (odluka vlasnika
  poštovana).
- **Medium — Haptika je vezana uz zvuk.** `game/util/haptics.ts` je gated preferencom `sound`; tko utiša zvuk,
  gubi i `turnHurry`/`yourTurn` haptiku. *Why*: `accessibility.md › Hearing`: „pair that sound with matching
  haptics for people who can’t perceive the audio or have their audio turned off.” *Fix*: zasebna postavka
  „Vibracija” (zadano uključeno) u `GameSettingsSheet`.
- **Medium — Reduced motion nije potpun.** Negatirano: `TrumpBadge` LAND_POP 260 ms, `BelaPrompt` `belaAskIn`,
  okvir sjedala 0.2 s, trake bodova 160 ms, sve Chakra Dialog/Menu animacije, TrickHistory/TrumpFlash/BelaFlash
  fadeovi. *Why*: `accessibility.md › Cognitive` (Reduce Motion: „Replacing transitions in x-, y-, and z-axes
  with fades”). *Fix*: jedan globalni sloj u `index.css`:
  `@media (prefers-reduced-motion: reduce){ *,*::before,*::after{ animation-duration:.01ms!important;
  transition-duration:.01ms!important } }` + isti efekt za app postavku preko klase `html.reduce-motion`.
  Postojeće pažljive iznimke (fade umjesto pop u `Seat.tsx:340–362`) ostaju jer su eksplicitne.
- **Medium — Reduced transparency nema odgovor.** Staklo (`GLASS` blur 12 px, `GLASS_STRONG` 16 px, dijalozi
  24 px) jedino ima `@supports not` fallback. *Fix*: `@media (prefers-reduced-transparency: reduce)` →
  `bg.opaque`, `backdrop-filter: none` (WebKit ga podržava od iOS 17.4 kao media feature — runtime provjera).

**Lens 2 — Platform conventions**
- **High — Web NavBar iznad stola u portretu.** U portretnoj sobi i dalje stoji `NavBar` (48 px + `--safe-top`,
  glass, hamburger, Igraj|Blok), iako landscape iz istog razloga gasi sav krom.
  *Why*: `going-full-screen.md › Best practices`: „Prioritize content by temporarily hiding toolbars and navigation
  controls”; `designing-for-games.md › Look stunning on every display`: „Design for the full-screen experience.”
  *Fix*: ista logika kao `useLandscapeTable` — dok `setTablePlaying(true)`, `App.tsx` ne crta `NavBar` ni u
  portretu; izlaz ostaje kroz `GameRoomExitGuard` i strelicu natrag u `TableHeader`. 48 px ide feltu.
- **Medium — Leave u portretu ne postoji, u landscapeu je X tik uz zupčanik.** Portret namjerno nema izlaz
  (`TableHeader.tsx:13`), landscape ima X na 2 px od zupčanika (36 px). Destruktivna akcija s potvrdom je OK,
  ali susjedstvo nije. *Fix*: u oba rasporeda izlaz kao prva stavka u postavkama („Napusti stol”, crveno),
  X maknuti iz kuta — tada je kut samo adut + zupčanik.

**Lens 3 — Visual design & craft**
- **High — Potpis postoji samo u landscapeu** — vidi Craft notes.
- **Medium — Boja tima ONI u svijetloj temi je `tan` #A9713C (3.68:1)**; za oznake (bold) prolazi, za tekst ne.
  Zadržati za crte/prstene, za tekst `tan.fg` → #8C5C2E (5.11:1).

**Lens 4 — Interaction**
- **Medium — „Pregled zvanja” ima tri okidača i tri imena.** Pill „Pregled zvanja” (aria-label „Zvanja — Mi: X,
  Oni: Y” — label-in-name mismatch za Voice Control), dodir pozadine filca (`GameRoomPage.tsx:1863`, nevidljiva
  gesta), u landscapeu cijeli ScoreLine + pill „Zvanja”; naslov overlaya je „Zvanja”.
  *Why*: `accessibility.md › Mobility` (Voice Control: „label interface elements appropriately”).
  *Fix*: vidljivi tekst mora biti prefiks aria-labela („Pregled zvanja, Mi 40, Oni 0”); maknuti dodir filca.
- **Low — `BelaPrompt` nema safe-area** (`bottom 32px` base, `BelaPrompt.tsx:64–73`). Na iPhoneu s home
  indikatorom 34 px je pod indikatorom samo ako je pb manji — dodati `calc(16px + var(--safe-bottom))`.

**Lens 5 — Content**
- **Low** — `TurnPill` kopija je dobra i kratka. „Dalje” na čipu sjedala i „Dalje” u licitaciji znače isto — OK.

#### Ekran 2 — landscape stol (GameRoomLandscape: kutovi, ScoreLine, trake, LayoutToggleButton, RotateToPortrait)

- **High (L1) — ScoreLine 10/11 px na gradijentu.** MI/ONI 10 px bold (`TEAM.us` #7fc496 3.43–7.28:1 ovisno
  o poziciji, ONI #c4a98c 3.15–6.68:1), zbroj 11 px regular `fg.muted` (2.75–5.83:1). Bold prolazi 3:1, regular
  zbroj ovisi o pikselu ispod. *Fix*: C2 (11.5 px monoLabel) + ScoreLine dobiva vlastitu staklenu podlogu
  (`bg.panel` dark 61 % → kompozit #212c29, `fg.muted` 5.62:1) — ili `felt.muted` #D2DDD5.
- **Medium (L1) — gornji desni kut: 4 × 36 px s 2 px razmaka** (StatusChip, TrumpBadge 28 px, toggle, zupčanik, X;
  `GameRoomLandscape.tsx:439–494`). *Fix*: gap 8 px; X u postavke (vidi gore).
- **Medium (L2) — Pills 28 px u landscapeu (md vrijednost jer je širina ≥ 768)** — iznad minimuma, ali odluka
  ovisi o širini, ne o prostoru. `layout.md › Size classes`: „Determine layout based on size classes, not device
  type or orientation.” Ovdje je to obrnuto: širinski breakpoint `md` daje „desktop” veličine telefonu koji je
  nizak. *Fix*: unutar `LANDSCAPE_TABLE` eksplicitno zaključati telefonske veličine (Pill 32, gumbi 36–40).
- **Medium (L4) — `RotateToPortrait`** je full-screen `role="dialog"` bez safe-area paddinga, gumb 36 px.
  `designing-for-iphone-duo.md › Best practices`: „Make your game playable in every device pose … be sure to
  fill the screen as the device pose changes.” Kad se prikazuje (sobe koje nisu u igri u niskom landscapeu),
  bolje je dati obični raspored nego zahtjev za okretanjem. *Fix*: ukloniti gdje god postoji layout koji radi.
- **What works** ovdje: mjerena lepeza (`useFanRect`) umjesto procjene, „nikad preko karte”, `--safe-left/right`
  na svakom kutu, traka karata 48 px drawn × `--hand-k` 0.95–1.15 = **46–55 px** ciljna širina (iznad 44 osim
  na 667×375 gdje je 46 — na granici, OK), `FAN_EXPOSURE` 75 % nakon vlasnikova „teško se tapka”.

#### Ekran 3 — soba / čekaonica (RoomPanel portret + short-landscape, InviteDialog, PlayerModerationMenu)

- **High (L1)** — short-landscape grana: čipovi i gumb šifre 22 px, Ne/Da 28 px, sve ikone 32 px (C3).
- **Medium (L1)** — horizontalno skrolajući red čipova bez vidljivog znaka da skrola (`RoomPanel.tsx:173–174`,
  scrollbar skriven). *Fix*: fade maska na desnom rubu (`mask-image: linear-gradient(90deg,#000 85%,transparent)`).
- **Medium (L4)** — „Ukloni bota” i izlaz iz sobe u LOBBY stanju bez potvrde (namjerno), „Odblokiraj” bez potvrde
  — u redu, reverzibilno. Ali „Pokreni igru” je onemogućen bez objašnjenja (komentar L495–501 kaže da je hint
  namjerno uklonjen). `feedback.md` nisam učitao; po `modality`/principu Agency: onemogućen primarni gumb bez
  razloga je čekanje bez informacije. *Fix*: ispod gumba 12 px `fg.muted` „Čeka se: 2 igrača nisu spremna”.
- **Medium (L3)** — InviteDialog koristi sirove `colorPalette="green"` (→ teal ok) i `"purple"` (→ tan) za
  WhatsApp/Viber: ime palete laže o boji. Ovo nije brand tih servisa niti naš — *Fix*: oba `outline` gray s
  njihovim ikonama u izvornoj boji (ikona nosi brand, gumb ostaje monokromatski — `color.md › Liquid Glass color`:
  „prefer a monochromatic appearance”).
- **Low (L5)** — „🔒 Šifra za ulaz: {code}” — emoji u mono fontu renderira se sistemskim emoji fontom i
  pomiče baseline. *Fix*: `FiLock` ikona 12 px.
- **What works**: boja tima kao 4 px rail + ime para; „Slobodno mjesto”; potvrda blokiranja dobro objašnjava
  posljedice („Ova partija se nastavlja normalno. Blokadu možeš ukloniti…”).

#### Ekran 4 — lobby igre (GameLobbyPage, CreateGameDialog, JoinByCodeDialog, GameIdentityGate)

- **High (L2) — „Pridruži se šifrom” nema ulaz.** Ključ `game.lobby.joinByCode` postoji, ali JoinByCodeDialog
  se otvara samo dodirom privatne sobe (`GameLobbyPage.tsx:367–370`); prijatelj koji ima šifru iz poruke nema
  gumb. *Fix*: sekundarni gumb „Šifra” uz „Nova igra” u donjem docku (2 gumba: 1fr / auto).
- **Medium (L1)** — FilterChip ~35 px (`py 6`, bez lineHeight), bez vlastitog focus ringa; Input 40 px.
  *Fix*: chip `minH 36px` + hit-slop, `focusVisibleRing="outside"`.
- **Medium (L2) — CreateGameDialog je bottom sheet bez grabbera, swipea i X-a, a animira se kao centrirani
  scale.** `sheets.md › Mobile`: „Include a grabber in a resizable sheet”, „Support swiping to dismiss a sheet”;
  `sheets.md › Best practices`: „Provide an alternative to the Done button.” (Ovdje „Odustani” postoji — dobro.)
  *Fix*: `motionPreset="slide-in-bottom"` na telefonu (kao JoinByCodeDialog), 36 × 5 px grabber `bg.emphasized`
  koji je ujedno `Dialog.CloseTrigger` za VoiceOver; swipe-down preko `vaul`-like handlera nije obavezan ako
  grabber zatvara dodirom.
- **Medium (L1) — JoinByCode prazne kućice pokazuju „0”** (`fg.subtle`, opacity .4, L273) — vizualno čita kao
  upisana nula. *Fix*: prazno = `·` ili samo okvir.
- **Medium (L4) — LearnPromptDialog se ne može zatvoriti** (`closeOnEscape=false`, `closeOnInteractOutside=false`,
  bez X). `modality.md › Best practices`: „Always give people an obvious way to dismiss a modal view.”
  `designing-for-games.md › Jump into gameplay`: „consider offering it as a resource … instead of making it a
  prerequisite.” Odgovori „Znam, idemo igrati” je izlaz, ali nema izlaza „kasnije”. *Fix*: X → isto kao „Znam”.
- **Medium (L5)** — „Nova igra” je naslov, gumb u zaglavlju, dock, empty state i submit — pet istih natpisa;
  submit neka bude „Otvori sobu” (akcija kaže što se događa). Status „Čeka početak” vs „Igra u tijeku” OK.
- **What works**: `GameIdentityGate` — „Igraj odmah kao gost”, prijava odgođena (`managing-accounts.md › Best
  practices`: „Delay sign-in for as long as possible”), tri prednosti, „ili”, sekundarna prijava. Empty states
  pozivaju na akciju („Budi prvi — otvori sobu i počni odmah.”). Skeleton + 8 s timeout „Poslužitelj igre se ne
  javlja” s izlazom „Nauči igrati”. JoinByCode tipkovnica 56 px tipke, haptika po tipki, auto-submit.

#### Ekran 5 — dijalozi i sheetovi (GameSettingsSheet, DealSummary, GameOverDialog, TrickHistory, Pregled zvanja, ReportDialog)

- **High (L2) — Sedam modala, pet načina zatvaranja, sedam širina.** Settings: footer „Zatvori”; DealSummary:
  X + auto-close; GameOver: „U redu”; MissedTurn: „Vrati se u igru”; TrickHistory: 32 px X + backdrop;
  Pregled zvanja: X koji odskrola; Report: „Odustani”. Širine 480/384/320/360/460/420/448. Dva sustava
  (Chakra Dialog + ručni portali). `modality.md › Best practices`: „follow the platform conventions people
  already know … a button in the top toolbar or swipe down.” *Fix*: jedan `GameSheet` wrapper: na telefonu
  bottom sheet (grabber, X gore desno 44 px hit, `pb var(--safe-bottom)`), od `sm` centriran 420 px; sadržaj
  ostaje isti.
- **Medium (L2) — GameSettingsSheet nije sheet i nema vidljivi naslov** (`srOnly` title), ima ugniježđeni
  scroll avatara (maxH 124) unutar scrolla dijaloga. *Fix*: vidljivi naslov „Postavke igre”; avatar picker kao
  horizontalni red 44 px bez vlastitog scrolla.
- **Medium (L4) — ReportDialog** naslov „Prijavi sadržaj” ≠ meni „Prijavi igrača”; nema DIALOG_SHORT_LANDSCAPE
  (u landscapeu forma + tipkovnica ne stane). *Fix*: naslov „Prijavi igrača {name}”, dodati
  `DIALOG_SHORT_LANDSCAPE`; nakon slanja ponuditi „Blokiraj i ovog igrača?” (jedan dodir).
- **Medium (L3)** — DealSummary verdict koristi sirove `green`/`red` palete (L172); GameOver koristi uppercase
  widest „MI/ONI”, DealSummary „Mi/Oni” bez verzala. Ujednačiti na `monoLabel`.
- **Low (L3)** — četiri tvrdo upisane sjene `rgba(0,0,0,0.55)` (TrickHistory:89, DeclarationsReveal:146/357,
  MissedTurn:28) umjesto `shadow="overlay"` tokena.
- **What works**: GameOver kopija s karakterom („Bravo, izgleda da si pravi bela majstor!”), potvrda izlaza s
  jasnim posljedicama (karma −1), blokiranje kroz `ConfirmDialog destructive`.

#### Ekran 6 — učenje i probna partija (game/learn)

- **Medium (L1)** — izlaz iz probne partije 32 px bez potvrde, „Savjet” 32 px, „Pogledaj primjere ponovno” 32 px;
  oznaka točno/netočno na MiniTableu je samo točkica u boji (`MiniTable.tsx:230–243`, aria-hidden).
  *Fix*: ✓/✕ ikona u točkici (LessonCard je već ima).
- **Medium (L4)** — napredak lekcija se ne pamti (`useState`, `GameLearnPage.tsx:57–61`); reload vraća na 1.
  *Fix*: `step` u `bela:learn:v1` uz postojeći zapis.
- **Low (L5)** — „Natrag”/„Prethodni”, „Dalje”/„Sljedeći primjer”/„Sljedeći zadatak”, „Dijeljenje {n}” u zaglavlju
  vs „{n}. podjela” u sažetku; „VIŠE” u verzalu u kopiji (`learn.score…`) — naglasak bold-om, ne capsom.
- **What works**: najbolji dio aplikacije s gledišta `designing-for-games.md › Jump into gameplay` („Teach
  through play”): kratke lekcije, primjer → zadatak → probna partija s botovima, potpuna podrška za reduced motion
  (OS ili app postavka), `aria-live` povratna informacija, lekcije preskočive.

#### Ekran 7 — blok (BlokPage, BlokHeader, RoundEntrySheet, DealerTracker)

- **High (L1) — Tipke tipkovnice ovise o visini, ne o širini** — portret 36 px (xs, ≤ 599 px vidljive visine,
  npr. iPhone SE 320×568) do 56 px; landscape `clamp(36px, calc((100dvh − 100px − var(--safe-bottom)) / 4),
  60px)` = 49.75–60 px (`RoundEntrySheet.tsx:208`). Širina je 91–127 px pa je ciljna površina dovoljna, ali
  36 px visine na najmanjem telefonu je ispod 44. *Fix*: donja granica 44 px, a xs korak neka skrolira
  sheet (već postoji `xxs` ponašanje) umjesto da stisne tipke.
- **Medium (L2)** — RoundEntrySheet je `Drawer placement="bottom"` visine 100dvh bez grabbera, swipea i X-a
  (ima „Odustani”). Za unos broja to je pravi full-screen modal (`sheets.md › Best practices`: „For complex or
  prolonged user flows, consider alternatives to sheets … full-screen”) — dobro; samo dodati naslovnu traku s
  „Odustani” gore lijevo i „Spremi” gore desno kao iOS konvencija, a donji par ostaviti za palac.
- **Medium (L1)** — `linkPulse` 1.8 s beskonačno na „Uživo” (`BlokPage.tsx:47–50`) bez reduced-motion guarda;
  Chakra drawer 500 ms bez guarda.
- **Medium (L4)** — „Poništi zadnju” bez potvrde je ispravno (undo), ali je **jedini** undo; brisanje runde ima
  potvrdu a nema undo. `undo-and-redo.md` nisam učitao — moja procjena: toast „Runda obrisana · Poništi” 5 s bi
  zamijenio ConfirmDialog za brisanje runde.
- **Low (L1)** — blok nema haptiku (igra ima `keyTap`); dodati `keyTap` na tipke tipkovnice.
- **What works**: rezultat `clamp(2.75rem, 15cqi, 4.5rem)` (container query — prava „size class” logika),
  dugi pritisak na red otvara potvrdu (nikad ne briše izravno), Σ s sr-only tekstom, `aria-pressed` svugdje,
  fold-raspored bloka (`fold-two-pane-grid`). DealerTracker 76/104 px ciljevi.

#### Ekran 8 — krom aplikacije u nativnoj ljusci (NavBar / MobileTabBar / SiteFooter na games hostu)

- **High (L2) — Navigacija je web zaglavlje, ne tab bar.** Na telefonu: gore znak + segmentirani `GamesSwitch`
  (Igraj | Blok, pilule **32 px**) + hamburger 36 px koji otvara bočnu ladicu s Profilom, Pravilima, Novostima,
  temom, jezikom, instalacijom (!) i odjavom. `MobileTabBar` vraća `null` na games hostu (`MobileTabBar.tsx:291`).
  *Why*: `tab-bars.md › Best practices`: „Use a tab bar to support navigation”, „Make sure the tab bar is visible
  when people navigate to different sections”; `designing-for-ios.md › Best practices`: „it tends to be easier
  and more comfortable for people to reach a control when it’s located in the middle or bottom area”;
  `cross-platform.md › Conventions to check`: „Tab bars, sheets, and back navigation are where people notice.”
  *Trade-off*: vlasnik je 2026-09-20 namjerno izabrao prekidač u zaglavlju jer „stranica ima točno dva mjesta”
  (`DESIGN.md`, „bela.games — zaglavlje na mobitelu”). Za web je to razumno; za nativnu aplikaciju profil/račun
  je treće mjesto i trenutno je zakopan u hamburgeru. *Preporuka*: samo u `isNative` ljusci donji tab bar s
  **tri** taba — Igraj (`CardsIcon`), Blok (`FiEdit3`), Profil (avatar) — 49 pt + `--safe-bottom`, labele
  11.5 px, punjene ikone za aktivni tab, `aria-current="page"`; skriven na `/igra/soba/*` dok se igra (modal-like
  puni ekran je dopuštena iznimka, `tab-bars.md`: „The exception is when a modal view covers the tab bar”).
  Hamburger nestaje; „Instaliraj aplikaciju” se u nativnoj ljusci ionako ne smije prikazivati (provjeriti
  `InstallAppButton` — nisam vidio `isNative` guard u inventaru).
- **High (L2) — Appearance ne prati sustav.** `color-mode.tsx:58` `defaultTheme="light" enableSystem={false}`,
  pre-JS skripta (`index.html:171–178`) eksplicitno ignorira `prefers-color-scheme`; novi korisnik s tamnim iOS-om
  dobiva svijetlu aplikaciju, a Android `windowBackground` i status bar ikone prate OS (`DESIGN.md` napomena) —
  dvije istine. *Why*: `dark-mode.md › Best practices`: „Avoid offering an app-specific appearance setting …
  they may think your app is broken because it doesn’t respond to their systemwide appearance choice.”
  *Poštujući odluku* (prekidač ostaje, sinkroniziran s profilom): zadana vrijednost za korisnika bez spremljene
  postavke neka bude `"system"` (`setColorMode` ga već prihvaća, `color-mode-hooks.ts:17`), a prekidač postaje
  tri stanja Sustav / Svijetlo / Tamno. Bez novog prekidača — isti, s jednom opcijom više.
- **Medium (L2)** — `NavButton` na širokom/landscape nema `aria-current` (`NavBar.tsx:142–185`, obični
  `RouterLink`); `GamesSwitch` ga ima. *Fix*: `NavLink` iz react-routera.
- **Medium (L3)** — `SiteFooter` na games telefonu sakrije sadržaj, ali zadrži `mb="calc(100px + var(--safe-bottom))"`
  (`SiteFooter.tsx:84`) → 100 px praznog prostora na /profil, /pravila. *Fix*: `mb` samo kad postoji tab bar.
- **What works**: sustav sigurnih zona (`--safe-*` = `max(env(), var(--safe-area-inset-*))`, `DESIGN.md`
  „Jedno pravilo”) je ispravan i dosljedan; `StatusBar` stil prati color mode; iOS input zoom guard
  `max(16px, 1em)`.

---

### Craft notes

- **High — Potpis postoji samo u jednom položaju.** Landscape ima `LANDSCAPE_FELT` (brand.600 → 900, vinjeta,
  `feTurbulence` tekstura) — prepoznatljiv stol. Portret je proziran preko krem `bg.canvas` s četiri suit
  ilustracije, pa se igra u portretu ne razlikuje od lobbyja ili profila. Mađarice su i dalje lijepe, ali
  stoje na papiru, ne na stolu. *Why*: `branding.md › Best practices`: „Apply your app’s accent color
  judiciously … use it intentionally” i skill: „Is the boldness spent in one place?” Ovdje je odvažnost
  potrošena na landscape, a portret — gdje je 80 %+ igranja — je predložak. *Fix*: vidi Design improvement §2.
- **Medium — Tri jezika boja timova.** Igra: MI `brand.fg` / ONI `tan`; blok: MI teal `green` / VI `red`;
  Live Activity: MI/VI, zlato #D9A521; stari DESIGN.md: ONI zlato #d9a521. *Fix*: jedan par u cijeloj aplikaciji
  i nativnim widgetima (vidi token plan).
- **Medium — Tri naziva za drugi par: ONI (igra), VI (blok, Live Activity), Tim B (gledatelj).** Blok „VI” je
  tradicija papirnatog bloka — razumljivo; Live Activity pripada igri, pa neka kaže ONI.
- **Low — Tipografija ima tri lica i dobro ih koristi** (Bricolage za naslove i „BELOT”, Instrument Sans za
  UI, JetBrains Mono za brojke i oznake). Mono verzal je pravi glas „bloka za bodove”. Problem je samo veličina
  (C2), ne izbor.
- **Remove one accessory**: vidi §6.

### What works

- **Mađarice kao zadani špil**, četiri špila u 2 × 2 mreži koja stane na 360 px, poleđina jedna za sve (CSS,
  trenutna) — `DESIGN.md §2.1`. To je sadržaj koji se ne može zamijeniti predloškom.
- **Geometrija iz jednog izvora** (`tableGeometry`, invarijanta „nijedna veličina ekrana ne može gurnuti sjedalo u
  štih”), mjerena lepeza u landscapeu, `zoom: var(--hand-k)` koji skalira i hit-area.
- **Četiri kanala za „tko je na redu”** na sjedalu (prsten koji se troši, podizanje, `aria-current`, TurnPill s
  `aria-live="polite"`) — duljina luka nije boja.
- **Prelijevanje bodova** (`useSettleProgress`, 700 + 1300 ms, ease-in-out) i talon s okretom + zlatnim
  prstenom — motion koji nosi informaciju („koje su dvije nove”), uz reduced motion statična slika.
- **Haptika** po događaju (`yourTurn` Light, `trickWon` Success, `turnWarning` Warning, `gameOver` Heavy) —
  `designing-for-games.md › Adopt Apple technologies`: „Support haptics to help players feel the action.”
- **Učenje kroz igru** (Ekran 6) i **gost bez računa** (Ekran 4).
- **Safe-area disciplina** i `GameRoomExitGuard` s jasnim posljedicama izlaska.
- **Dark tema prolazi kontrast svugdje** (fg.muted 6.58:1, brand.fg 8.22:1, tan 7.55:1).

### Platform notes

- **iPhone Duo / fold (`platform/foldable.css`)**: dobra osnova — Android `FoldablePlugin` (Jetpack WindowManager)
  + web `horizontal/vertical-viewport-segments` puni `--fold-*` varijable; blok dobiva pravi dvopanelni raspored
  (glava | šarka | lista), MI/VI gumbi po jedan sa svake strane šarke, dijalozi ograničeni na jedan segment.
  **Medium**: na okomitoj šarki igraća ploča se zatvara u **početni segment** (`foldable.css:77–80`) — pola
  ekrana prazno. `designing-for-iphone-duo.md › Best practices`: „Make your game playable in every device pose
  … be sure to fill the screen as the device pose changes … Prefer changing the amount of content over
  scaling.” Za stol bele prirodnije je: stol (štih + sjedala) na jednom segmentu, ruka + HUD na drugom — „Locate
  controls near the content they affect.” Na vanjskom (širem, nižem) zaslonu landscape upit `max-height: 560px`
  može se upaliti na uređaju koji nije položen — `layout.md › Size classes` (orijentacija nije izvor istine);
  provjeriti na uređaju (limit). Na iPadu se landscape stol nikad ne pali (visina > 560) — ispravno.
- **Live Activity**: dobra pokrivenost (Lock Screen: adut, MI/VI, „do N”, „Tvoj red” + `Text(timerInterval:)`;
  Dynamic Island compact/minimal/expanded; `NSSupportsLiveActivitiesFrequentUpdates`). **High**: stringovi su
  tvrdo hrvatski (`L10n` u `BelaActivityLiveActivity.swift:23–32`) iako aplikacija ima sl/en i backend već
  šalje push na jeziku primatelja — `live-activities.md › Best practices`: „Focus on important information that
  people need to see at a glance” pretpostavlja jezik koji čitaju; *Fix*: `Localizable.strings` (hr/sl/en) u
  widget targetu ili lokalizirani stringovi u `ContentState`. **Medium**: tekst „MI/VI” vs igra „MI/ONI”;
  `caption2` labele — `live-activities.md`: „Use large, heavier-weight text — a medium weight or higher.”
  `useLiveActivity.ts:21–22` komentar („no widget target yet”) je zastario. Napomena: provjereno je
  `ios/App` cijele aplikacije; `ios-games/` ne postoji u repou — treba potvrditi da games target ima isti
  extension i `NSSupportsLiveActivities` (limit).
- **Sign in with Apple (4.8)**: `SocialAuthButtons.tsx:28` — Apple **prvi samo u iOS nativnoj ljusci**, iste
  veličine kao Google, oba 40 px. **Medium**: `sign-in-with-apple.md › Custom buttons with a logo and text`:
  „Use the PNG files only in buttons that are 44 points tall, which is the default (and recommended)…”,
  „Prefer the system font for the title — that is, Sign in with Apple, Sign up with Apple, or Continue with
  Apple.” Trenutno: 40 px, `FaApple` iz react-icons (ne Appleov asset), Instrument Sans. Kopija na prijavi se
  ne slaže: Google „Nastavi s Googleom”, Apple „Prijavi se s Appleom”. *Fix*: oba 44 px (`size="lg"`), Appleov
  SVG logo, `font-family: -apple-system` samo na Apple gumbu, i oba „Nastavi s …” (Apple dopušta „Continue with
  Apple”). `sign-in-with-apple.md › Offering Sign in with Apple`: „Indicate when people are currently signed in”
  — u Profilu dodati „Prijavljen putem Applea”. Prijava je pravilno odgođena (gost može igrati).
- **Brisanje računa**: postoji u aplikaciji (`DeleteAccountCard`, zadnja kartica taba Postavke) i javno
  (`/brisanje-racuna`, radi i na games hostu). Od lobbyja: **hamburger → Profil → scroll do dna → Obriši račun →
  upiši OBRIŠI → Obriši** (4 dodira + tipkanje + scroll). **Medium**: `managing-accounts.md › Deleting accounts`:
  „Provide a clear way to initiate account deletion … Make the link easy to discover.” S tab barom „Profil”
  (Ekran 8) to postaje 3 dodira. Riječ potvrde „OBRIŠI” uspoređuje se samo case-insensitive
  (`DeleteAccountCard.tsx:81`) — korisnik sa slovenskom/engleskom tipkovnicom bez „Š” ne može potvrditi;
  normalizirati dijakritike (`normalize("NFD").replace(/\p{M}/gu,"")`). Tekst kartice spominje turnire i na
  games hostu — maknuti na `isGamesSite`. `managing-accounts.md`: „Tell people when account deletion will
  complete” — toast „Račun je obrisan” to pokriva jer je brisanje trenutno.
- **Report/block (1.2)**: vidi **C4**. Ostatak toka je dobar: prijava radi i za goste (socket), duplikat i rate
  limit imaju poruke, blokiranje skriva avatar, reakcije i sobe. Ime blokiranog igrača ostaje vidljivo za
  zajedničkim stolom — prihvatljivo jer blokada sprječava zajedničko sjedanje u budućnosti.
- **Android vs iOS**: jedna zajednička izvedba za oba (bottom sheetovi, back navigacija preko vlastitih strelica).
  `cross-platform.md` traži da se to kaže eksplicitno: preporuka je ostati na jednom dizajnu, ali Android
  hardverski/gestovni „natrag” mora zatvarati otvoreni sheet/dialog prije izlaska iz sobe (runtime provjera —
  limit).

---

## Design improvement mode

### §1 Ground it in the subject

- **Proizvod**: Belot Games — online bela s botovima i ljudima, plus papirnati blok u digitalnom obliku.
- **Publika**: igrači iz Hrvatske i Slovenije koji znaju belu iz kafića, s obiteljskog stola, iz turnira;
  mnogi stariji od tipičnog mobilnog igrača.
- **Jedini posao ekrana stola**: odigraj pravu kartu u pravo vrijeme i znaj koliko fali do kraja.
- **Vizualni svijet iz predmeta**: zeleni filc kafanskog stola (zelena čoha), krem mađarice (Tell uzorak,
  godišnja doba na asovima), papirnati blok s kemijskom („MI | VI” tablica, crta po sredini), kovani novčić za
  djelitelja, zlatna bundeva (zvono) kao drugi tim. Ništa od toga nije generički „gaming neon”.

### §2 Token plan (kompaktan)

**Boja** — postojeći felt-green brand i mađarice ostaju; mijenja se samo *gdje* žive.

| uloga | light | dark | kontrast |
|---|---|---|---|
| `felt` (stol, OBA moda, portret i landscape) | #2E6343 → #182B21 radijalno | isto | — |
| `onFelt` (tekst na filcu) | #FAFAFA | #FAFAFA | 6.75:1 na #2E6343, 14.31 na #182B21 |
| `onFelt.muted` (zbrojevi, sekundarno) | **#D2DDD5** (novo) | isto | 5.04:1 na #2E6343 |
| `team.us` (MI, oznake bold) | #8ACFA0 (brand.300) na filcu | isto | 3.86:1 (bold ≥ 3:1) |
| `team.them` (ONI, oznake bold) | **#F2C14E** (suit.bell, bundeva) na filcu | isto | 4.20:1 (bold ≥ 3:1) |
| `urgent` (hitni timer na filcu) | **#FFC2B8** | isto | 4.58:1 |
| `chrome` (lobby, blok, postavke) | canvas #F7F2E9 / ink #2A211A | #1c1d20 / #fafafa | 14.15 / 16.15 |
| `gold.fg` (zvanja kao tekst na svijetlom) | **#7E5F12** | yellow.300 #fde047 | 5.33 / 12.78 |

Napomena: `team.them` se vraća na bundevu (izvorni `DESIGN.md §6.1` „naša zelena, njihovo zlato”) — par
zeleno/zlato ne kolabira kod deuteranopije, a tan #A9713C u svijetloj temi bio je 3.68:1. Na krem chromeu
(lobby, sažetak) ONI tekst koristi `tan.fg` #8C5C2E (5.11:1), MI `brand.fg` #265238 (8.03:1). Isti par ide u
Live Activity (`deepGreen` #1E5C36 → #2E6343, gold ostaje) i, opcionalno, u blok (MI/VI) — odluka vlasnika jer
blok trenutno koristi teal/red.

**Tip**
- Display: Bricolage Grotesque 700 — samo „Pobjeda!”, „BELOT”, verdict podjele („Prošli smo”), 28–40 px.
- Body/UI: Instrument Sans — 17 px na prvom čitanju u nativnoj ljusci (`-apple-system-body`), 15 px u HUD-u.
- Utility: JetBrains Mono — `monoLabel` **11.5 px minimum** (MI/ONI, Štihovi, status), `numericSm` 13 px
  (ukupno), `numeric` 26 px (podjela), 30 px na tabletu.
- Ljestvica u igri: 11.5 / 13 / 15 / 17 / 26 / 40. Ništa ispod 11.5.

**Layout** — jedna rečenica: stol je jedan filc od ruba do ruba, HUD lebdi u četiri kuta na staklu, ruka
visi preko donjeg ruba — isti raspored u portretu i landscapeu, samo drugačije razvučen.

```
Compact (portret 390×844, bez NavBara dok se igra)      Regular / landscape (852×393)
┌──────────────────────────────┐                        ┌ MI | ONI ───────────── [♥ Mimi] ⚙ ┐
│ ← Soba  MI 91 │ ONI 37   ⚙   │ ← staklo, 44 pt         │ 91 │ 37      [partner]             │
│      439 / 1001 │ 157        │                        │ 439│157                             │
│ ░░░░░░░░ FILC ░░░░░░░░░░░░░░ │                        │ [prot]     ♠ ♥ štih     [prot]     │
│        [partner]             │                        │                                    │
│ [prot]   ♠ ♥ štih   [prot]   │                        │ Tvoj potez · 5 s  ╲╲╲││╱╱╱    ☺    │
│ ░░░░░░░░░░░░░░░░░░░░░░░░░░░ │                        └────────────────────────────────────┘
│ Tvoj potez · 5 s ━━━━━━      │
│ [K][K][K][K]                 │ ← ruka 4×2, ≥ 53 px karte
│ [K][K][K][K]                 │
│ ☺  👍 😂 😮 😢 👏 🙏         │ ← 44 pt hit
└──────────────────────────────┘
```

**Signature**: **zeleni filc s krem mađaricama — u oba položaja i u oba moda.** Filc je jedina ploha u
aplikaciji koja nije papir; sve ostalo (lobby, blok, postavke) ostaje krem „Pergament”. Pripada proizvodu jer
je to doslovno predmet uz koji se bela igra, a mađarice su jedini dio koji konkurencija nema.

**Motion**: jedan orkestrirani trenutak — vidi §2a.

#### §2a Jedan orkestrirani motion trenutak: „Upis” (kraj podjele)

Danas kraj podjele ima tri odvojena događaja: zadnji štih se pokupi, bodovi se prelijevaju (700 + 1300 ms),
pa iskoči **modal** DealSummary koji se sam zatvori za 2.5 s (C5). Prijedlog: jedan neprekinuti potez od
~1.8 s, bez modala:
1. 0–320 ms: zadnji štih klizi prema pobjedniku (postojeće).
2. 320–700 ms: u sredini filca pojavljuje se **krem kartica „upisa”** iste veličine kao karta `ml` (84 × 126),
   položena kao karta: „{n}. podjela · Prošli smo” (Bricolage 17 px) i dva reda mono brojki.
3. 700–2000 ms: brojke s kartice „lete” u semafor (postojeći `useSettleProgress`), kartica ostaje.
4. Kartica ostaje na filcu dok igrač ne dodirne ili dok ne krene sljedeće dijeljenje; dodir otvara detalje
   (današnji sadržaj DealSummaryja) kao sheet.
Reduced motion: kartica se pojavi fadeom 150 ms, brojke se zamijene bez leta. Haptika `trickWon` na koraku 2.
To je motion koji nosi informaciju (`motion.md › Providing feedback`: „Aim for brevity and precision in feedback
animations”) i ujedno rješava time-boxed modal.

### §3 Kritika plana

- *Bih li isti plan napisao za drugu kartašku igru?* Prva verzija bila je „tamni stol + jedan neon akcent” — to je
  predložak „near-black with one acid accent” iz skilla. Revidirano: boje su izvučene iz **mađarica** (bundeva
  #F2C14E kao drugi tim, krem #FFFDF8 karte) i iz **bloka** (mono verzal MI | ONI, crta po sredini), a felt je
  brand koji već postoji. Taj plan ne bi pristajao pokeru ni Unu — ostaje.
- *Platforma*: navigacija i kontrole ostaju sistemski oblici (tab bar u nativnoj ljusci, sheetovi s grabberom,
  44 pt ciljevi); identitet živi samo u filcu, kartama i tipografiji brojki (`branding.md › Best practices`:
  „Express your brand with familiar components”).
- *Odluke vlasnika*: nema okvira oko „Tvoj potez” (sekunde idu u tekst), nema naziva zvanja na stolu, nema novog
  appearance prekidača (samo opcija „Sustav” u postojećem), mono verzal ostaje (samo veći).

### §4 Konkretne izmjene (u Chakra/React terminima)

1. `system.ts` → `semanticTokens.colors`: `felt.onFelt` #FAFAFA, `felt.muted` #D2DDD5, `team.us` #8ACFA0,
   `team.them` #F2C14E, `team.urgent` #FFC2B8, `gold.fg` #7E5F12 / yellow.300; `tableStyles.ts TEAM` →
   `{ us: "team.us", them: "team.them" }` unutar filca, `brand.fg`/`tan.fg` (#8C5C2E) na chromeu.
2. `tableStyles.ts`: `PLAY_AREA` = `LANDSCAPE_FELT` (preimenovati u `FELT`), korijen portretne sobe u
   `<Theme appearance="dark">` kao landscape (`GameRoomLandscape.tsx:260–273`).
3. Sve `fontSize="9px"|"10px"|"2xs"` u `game/` i `blok/` → `textStyle="monoLabel"` (11.5 px) ili `xs` (12 px).
4. `PillButton` `minH 32px` + hit-slop 44; zupčanik `size="sm"` + `gap 8px`; `DeclarePrompt` track 44/radio 36.
5. `index.html`: `-apple-system-body` root pod iOS `@supports`; `h` → `minH` na tekstualnim kontejnerima.
6. `PlayerModerationMenu` na avatarima sjedala (portret + landscape) i redovima gledatelja.
7. `TrickHistory`, `DeclarationsReveal` → `Dialog.Root`; `DealSummary` → „Upis” kartica (§2a).
8. `App.tsx`: sakriti `NavBar` dok `tablePlaying` i u portretu; nativni tab bar Igraj | Blok | Profil.
9. `color-mode.tsx`: `defaultTheme="system" enableSystem` za korisnike bez spremljene postavke; prekidač s
   tri opcije.
10. `index.css`: globalni `prefers-reduced-motion`, `prefers-contrast: more`, `prefers-reduced-transparency`.
11. `SocialAuthButtons`: 44 px, Appleov logo asset, „Nastavi s Appleom”.
12. `BelaActivityLiveActivity.swift`: lokalizirani stringovi, „ONI”, felt #2E6343.

### §5 Redoslijed

1. **Pristupačnost (prije submissiona)**: C1 (Dynamic Type), C2 (11.5 px), C3 (≥ 28 pt, cilj 44), C5 (modali,
   ključ `game.guest.avatar`), C6 (gold.fg, fg.subtle), reduced motion/transparency/contrast.
2. **Konvencije (prije submissiona)**: C4 (report/block na stolu), Sign in with Apple 44 px, brisanje računa
   dostupnije, appearance „Sustav”.
3. **Craft**: filc u portretu + timske boje + NavBar van stola + nativni tab bar.
4. **Polish**: „Upis” motion, Live Activity lokalizacija, ujednačeni `GameSheet`, kopija (Pregled zvanja,
   Prijavi igrača, podjela/dijeljenje, „Otvori sobu”).

### §6 Ponovna kritika — jedna stvar za ukloniti

**Ukloniti web `NavBar` iz sobe dok se igra, i u portretu.** Landscape je već dokazao da stol ne treba krom;
u portretu NavBar uzima 48 pt + status bar za logo, prekidač Igraj | Blok (koji usred partije vodi van stola)
i hamburger s odjavom i instalacijom — ništa od toga nije akcija na stolu. Izlaz ostaje kroz „←” u
`TableHeader` i `GameRoomExitGuard`. Dobivenih 48 pt ide filcu i ruci.

**Quality floor** (provjera): najmanja širina 320 px — lepeza/ruka imaju `NARROW` pravila, MiniTable je 296 px
fiksno (stane); fokus s tipkovnice — `focusVisibleRing` na PlayingCard, PillButton, DeclarePrompt; FilterChip
nema vlastiti (Medium gore); reduced motion — djelomično (Lens 1); reduced transparency — **nema** (dodati);
najveći tekst — **ne preživljava jer se ne mijenja** (C1). Dok C1 i C2 nisu riješeni, quality floor nije
dosegnut.
