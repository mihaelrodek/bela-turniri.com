# Motion review — online igra + blok (2026-10-14)

Read-only pregled svih animacija i interakcija pokretanih gestama u `frontend/src/game`
i u pokretnim dijelovima `frontend/src/blok`, prema skillu `.claude/skills/apple-motion`
(WWDC *Designing Fluid Interfaces*, preneseno na web). Svaki nalaz ima strukturu
**What / Why / Fix**. Nalazi su poredani po utjecaju na osjećaj igre na telefonu (Capacitor
iOS/Android + PWA).

**Metoda:** samo statičko čitanje koda (nisam pokretao dev server, preglednik, simulator ni
testove). Trajanja i easing krivulje prepisane su iz koda; za veličinu biblioteka navodim
približne brojke koje treba potvrditi `vite build`om prije odluke.

**Ograničenja vlasnika koja se poštuju u svakom prijedlogu:**
- nema per-card staggera na zvanjima (sve karte jednog sloja kreću istovremeno);
- nema treptanja osim crvenog urgentnog timera poteza;
- nema podizanja legalnih karata u landscape lepezi, i općenito nikakvog *vizualnog
  preporučivanja* poteza (DESIGN §6.4, pravilo 2 u `Hand.tsx`). Svaki prijedlog press-feedbacka
  ispod reagira samo na **kartu koju je igrač upravo dotaknuo**, i to jednako za legalne i
  ilegalne karte. To je odgovor na dodir, a ne preporuka.

---

## Sažetak: najvažniji nalazi

| # | Nalaz | Skill § | Utjecaj | Trud |
|---|---|---|---|---|
| 1 | Dodir karte u ruci nema nikakvog odziva dok server ne odgovori (bez press stanja, bez optimističnog stanja) | §1, §10 | visok | S→M |
| 2 | Moja karta ne leti iz svog utora u ruci nego iz fiksne točke 170 px ispod sredine | §7, §2 | visok | M |
| 3 | Haptika: `yourTurn`, `trickWon` i `bela` su definirani, ali se nigdje ne pozivaju; za odigranu kartu i ilegalni dodir nema ni haptike ni pokreta | §13 | visok (native dojam) | S |
| 4 | Bottom sheetovi nisu sheetovi: nema grabbera, nema swipe-to-dismiss, `CreateGameDialog` na telefonu ulazi `scale` animacijom | §2, §5, §6, §7, §9 | visok (App Store dojam) | M |
| 5 | Štih se ne može prekinuti: ~2,35 s od zadnje karte do mogućnosti izlaska, za koje vrijeme je ruka zaključana | §3 | srednje-visok | M |
| 6 | Turn timer (traka + prsten) animira `width` / `conic-gradient` iz React stanja na 4 Hz, pa se cijela `GameRoomPage` (2204 linije) re-renderira 4× u sekundi | §11 | srednji | S-M |
| 7 | Reduced motion znači „ništa”, a ne cross-fade; in-app „Smanji animacije” ne dopire do Chakra dialoga/drawera | §14 | srednji | S |
| 8 | Trump overlay: zatamnjenje cijelog ekrana nestaje u jednom frameu kad poleti znak aduta, a let je ravna linija s istim easingom na obje osi | §14, §3, §8 | srednji | S |
| 9 | Nijedno kretanje nije spring; nekoliko overshoot krivulja na stvarima koje se samo pojave | §4 | srednji | M (util) |
| 10 | Keypadi (JoinByCode, blok) daju haptiku/zvuk na `click` (pointer-up), a ne na pointer-down | §1, §13 | srednji | S |

---

## Nalazi (po utjecaju)

### F1 — Dodir karte: nema odziva na pointer-down, a nakon commita nema ničega do RTT-a

**What**
- `game/components/PlayingCard.tsx:121-123`: karta je `chakra.button` s `onClick`. Nema ni
  `_active` ni `onPointerDown`. Postoji samo `_hover` → `translateY(-16px)` (`:154-160`), a
  Chakra v3 ga omata u `@media (hover: hover)` (`preset-base.js:66-69`), pa na
  telefonu **dodir karte nema nikakav vizualni odziv**.
- `game/pages/GameRoomPage.tsx:1305-1312` `playCard` samo radi `socket.send({ t: "game.play" })`.
  Karta ostaje u ruci, nepromijenjena, dok ne stigne `game.state` i dok `useEventQueue` ne
  otpusti `CARD_PLAYED`. Tek tada `TrickArea` pokreće let od 320 ms. Na mobilnoj mreži to je
  100–400 ms „mrtvog” vremena, i baš u tom trenutku igrač gleda kartu.
- Za vrijeme tog RTT-a ruka je i dalje aktivna, pa drugi dodir može poslati drugu kartu
  (server je odbije, ali igrač vidi warning toast za potez koji nije namjeravao).
- Zvuk `card` svira tek kad red otpusti događaj (`GameRoomPage.tsx:1064-1067`), dakle na
  polijetanju leta, a ne na dodiru ni na slijetanju.

**Why** — §1 „Respond on pointer-down, not on release … the moment lag appears, the feeling
of directness falls off a cliff”; §10 „Tap: highlight on touch-down (instant), commit on
touch-up”; §13 Harmony: vizual, zvuk i haptika moraju biti u istom frameu.

**Fix** (dva koraka)
1. *Press stanje (S):* na `PlayingCard` kad je `interactive`, dodati `_active` (Chakra `active`
   uvjet nije u hover media queryju). Vrijedi jednako za svaku kartu, pa ne krši pravilo 2.
   ```tsx
   _active={interactive && !reducedMotion ? { transform: "translateY(-6px) scale(0.98)" } : undefined}
   // tranzicija za pritisak mora biti brža od 140 ms koje sada ima hover:
   transition={reducedMotion ? "none" : "transform 90ms ease-out, opacity 0.14s ease"}
   ```
   U landscape lepezi karte se preklapaju, pa `:active` mora pogoditi samo vršni element. To već
   vrijedi jer je `zIndex={index}` na utoru.
2. *Optimistični commit (M):* `playCard` odmah postavi `pendingPlay = card`. `Hand` tu kartu
   odmah prikazuje kao „otišla” (`hiddenCards`, isti mehanizam kao kod zvanja), cijela ruka
   postaje `disabled`, istog frame-a ide `playHaptic("cardCommit")` (nova, lagana cue), a
   `pendingPlay` se čisti kad stigne state ili `error`. Ako server odbije, karta se vraća
   springom (F9). Ovo ujedno zatvara rupu s dvostrukim dodirom.

---

### F2 — Moja karta leti iz pogrešnog mjesta (prostorna nekonzistentnost)

**What** — `game/components/TrickArea.tsx:65` `FLY_IN = { sm:130, md:170, ml:200 }` i
`:116-120`: svaka karta kreće s `vector × FLY_IN` od sredine stola, s `opacity 0.45`. Za mene
je vektor „bottom”, pa karta uvijek izlazi iz točke ~170 px × `--pile-k` ispod sredine.
Moj utor pak može biti gornji lijevi utor 4×2 mreže, a u lepezi krajnji desni. Karta
**nestane** iz utora i **pojavi se** negdje drugdje. Projekt već ima ispravan obrazac:
`CardFlight.tsx` (FLIP iz pravokutnika u ruci, decode-then-hide handoff), samo ga štih ne
koristi.

Usput: `ThrownCard` pokreće CSS transition jednim `requestAnimationFrame` iz passive
`useEffect`-a (`TrickArea.tsx:98-106`). To je isti krhki obrazac koji je kod zvanja izazvao
treptanje (DESIGN „Bez treptanja”, 2026-10-13). Danas radi zato što React 19 passive efekte za
socket update obično pušta nakon painta, ali to nije zajamčeno.

**Why** — §7 „If something disappears one way, we expect it to emerge from where it came …
anchor interactions to their source”; §2 „touch and content should move together”.

**Fix (M)** — za `entry.seat === mySeat` proslijediti `TrickArea`-i `flyFrom: FlightRect`
(pravokutnik utora, izmjeren u trenutku commita iz F1, `[data-card]` u `Hand`), pa let
pokrenuti WAAPI-jem iz `useLayoutEffect`:
```ts
// ThrownCard, za moju kartu: start = izmjereni utor, end = mjesto u križu
useLayoutEffect(() => {
  if (!flyFrom || reducedMotion) return
  const r = node.getBoundingClientRect()           // krajnji položaj (već je u DOM-u)
  const dx = flyFrom.left + flyFrom.width / 2 - (r.left + r.width / 2)
  const dy = flyFrom.top + flyFrom.height / 2 - (r.top + r.height / 2)
  const k = flyFrom.width / r.width
  const a = node.animate(
    [{ transform: `translate(${dx}px,${dy}px) scale(${k})` }, { transform: "none" }],
    { duration: FLY_MS, easing: "cubic-bezier(0.22, 0.61, 0.36, 1)" })
  return () => a.cancel()
}, [])
```
Tuđe karte i dalje mogu kretati iz vektora sjedala (avatar je ionako približan izvor), ali
iz `useLayoutEffect` + WAAPI, a ne iz rAF + `setState`.

---

### F3 — Haptika i zvuk: definirani znakovi koji se nikad ne pozivaju, i nijedan za ključne trenutke

**What**
- `game/util/haptics.ts:23-36` definira `yourTurn`, `trickWon` i `bela`. Grep pokazuje da se
  pozivaju samo `turnWarning` (`GameRoomPage.tsx:716, 1211`), `turnHurry` (`:1223`), `gameOver`
  (`:1177`) i `keyTap` (`JoinByCodeDialog`). **Kad dođe moj red, kad moj par uzme štih i kad
  netko zove belu, telefon ne radi ništa.**
- Odigrana karta (commit) i ilegalni dodir nemaju haptiku. Ilegalni dodir je samo toast od
  3,2 s (`GameRoomPage.tsx:1314-1328`), bez ikakvog pokreta na samoj karti.
- Keypad koristi zvuk `card` (`JoinByCodeDialog.tsx:131-149`), dakle zvuk bacanja karte za
  pritisak tipke. Uzrok i karakter zvuka se ne poklapaju.

**Why** — §13 Causality (povratna informacija na stvarnom uzročnom događaju, karakter u skladu
s fizikom), Harmony (isti frame) i Utility (rezervirano za commit, uspjeh i grešku). Za
App Store recenzenta i korisnika naviklog na native igre izostanak haptike na „tvoj red” i na
bačenu kartu je najjeftiniji „ne osjeća se native” signal.

**Fix (S)**
```ts
// haptics.ts — nove cue i mapiranje (Capacitor Haptics 8)
| "cardCommit"   // ImpactStyle.Light   — karta je napustila ruku (F1 commit)
| "illegal"      // NotificationType.Error — uz shake karte
| "selection"    // Haptics.selectionChanged() — segment Ne|Da, prekidači
// GameRoomPage: kad turn === mySeat postane true (rub, ne svaki render):
useEffect(() => { if (myTurnEdge) playHaptic("yourTurn") }, [myTurnEdge])
// TRICK_WON kad je winner u mom paru, u frameu kad kreće sweep (collectTo set):
if (teamOf(trickWon.winner) === myTeam) playHaptic("trickWon")
// BELA: u frameu kad se BelaFlash montira
```
Ilegalni dodir: na `Hand` utor pustiti horizontalni shake od 3 ciklusa (isti `SHAKE` kao u
`JoinByCodeDialog.tsx:34-40`, ali ±6 px / 280 ms) + `playHaptic("illegal")` + postojeći toast.
To je reakcija na dodir, ne preporuka (pravilo 2 ostaje). Zvuk karte: ili ga premjestiti na
slijetanje (`FLY_MS × 0.85` nakon otpuštanja), ili zadržati na polijetanju i dodati tihi
„tap” na slijetanju. Za keypad treba zaseban kratki `keyTick` uzorak.

---

### F4 — Bottom sheetovi: nema grabbera, swipe-to-dismiss, detenata ni velocity-ja

**What**
- `CreateGameDialog.tsx:44`: na telefonu `placement="bottom"`, ali **bez `motionPreset`**, pa
  Chakra radi zadani `scale` (`dialog.js:223-228`: scale 0.95→1, 200 ms). Sheet pričvršćen za
  dno ekrana „naraste” iz sredine.
- `JoinByCodeDialog.tsx:214-215` koristi `slide-in-bottom`, ali Chakrin dialog
  `slide-from-bottom` pomiče samo **0,5 rem** (`tokens/keyframes.js:121-123`, var
  `--slide-from-bottom-distance`). To je fade s 8 px, a ne sheet koji izlazi iz ruba.
- `blok/components/RoundEntrySheet.tsx:296-351`: Chakra `Drawer` (dialog ispod haube),
  `slide-from-bottom-full` 500 ms otvaranje / 400 ms zatvaranje, `ease-in-smooth`
  (`cubic-bezier(0.32,0.72,0,1)`, Vaul krivulja, dobar izbor). Na telefonu je visok
  `100dvh`, otvara se **svake podjele** i ne može se povući dolje.
- `GameSettingsSheet.tsx:286` je centriran dialog unatoč imenu (to je u redu, samo bilježim).
- Nijedan od ovih nema grabber ni drag. Zatvaraju se samo X-om ili tapom na backdrop.

**Why** — §2 (1:1 praćenje prsta), §5 (velocity handoff), §6 (projekcija: „standard behavior
in good bottom-sheets … Vaul”), §7 (ulaz i izlaz istim putem: odozdo prema dolje), §9
(rubber-band iznad gornjeg ruba), §10 (hysteresis ~10 px prije zaključavanja smjera). iOS
korisnik sheet bez povlačenja doživljava kao web stranicu.

**Fix (M)** — Ark UI već donosi pravi drawer: Chakra 3.37 pinira `@ark-ui/react@5.39.0`, a u
njemu je `@ark-ui/react/drawer` (zag `@zag-js/drawer` 1.43.3) sa `snapPoints`,
`swipeDirection`, `swipeVelocityThreshold` (default 700 px/s), `closeThreshold` (0,25),
`Grabber`, `GrabberIndicator` i `SwipeArea`. Nema nove ovisnosti (samo ga treba deklarirati
direktno u `package.json` s istom verzijom). Treba mu stil (unstyled), pa jedan zajednički
`GameSheet` wrapper:
```tsx
import { Drawer } from "@ark-ui/react/drawer"
<Drawer.Root open={open} onOpenChange={(e) => onOpenChange(e.open)}
             swipeDirection="down" snapPoints={[1]} swipeVelocityThreshold={500}>
  <Portal><Drawer.Backdrop className="sheet-backdrop" />
    <Drawer.Positioner><Drawer.Content className="sheet">
      <Drawer.Grabber><Drawer.GrabberIndicator /></Drawer.Grabber>
      {children}
    </Drawer.Content></Drawer.Positioner></Portal>
</Drawer.Root>
```
Za `RoundEntrySheet` ograničiti povlačenje na zaglavlje i grabber (`SwipeArea`, ili
`preventDragOnScroll` + `data-no-drag` na keypadu): slučajan swipe preko keypada ne smije
baciti upisane bodove. Detenti: `CreateGameDialog` [visina sadržaja, 1] (prvi prikazuje samo
cilj + „Kreiraj”, drugi i „Više opcija”). Dok se Ark migracija ne napravi, brzi popravak je
`motionPreset="slide-in-bottom"` na `CreateGameDialog` i, za sve sheetove u igri,
`--slide-from-bottom-distance: 100%` na `Dialog.Content`, pa oni barem izlaze iz ruba.

---

### F5 — Štih se ne može prekinuti; ruka je zaključana ~2,35 s

**What**
- `useEventQueue.ts`: `CARD_PLAYED` dwell 800 ms, `TRICK_WON` 1550 ms. `GameRoomPage.tsx:106`
  `TRICK_HOLD_MS = 950`, a sweep traje `COLLECT_MS = 500` (`TrickArea.tsx:71`).
- `GameRoomPage.tsx:547-550`: `turnShown` je false dok traje `TRICK_WON`, ili dok traje
  `CARD_PLAYED` s 4 karte na stolu. `:1458` `handDisabled = busy || !turnShown || …`, a
  `busy = pending > 0 || …` (`:221`).
- Kad ja izlazim, od slijetanja četvrte karte do prvog mogućeg dodira prođe 800 + 1550 ms.
  Igrač koji je već vidio tko je uzeo štih mora čekati, i ne postoji gesta koja ubrzava.
- Isto vrijedi kad bot batch napuni red (`pending > 0` zaključava ruku).

**Why** — §3 „Never lock out input during a transition … the thought and the gesture happen in
parallel”; §1 „audit artificial timers”.

**Fix (M)** — red dobiva `skip()` koji prekida trenutni dwell. `GameRoomPage` ga zove kad igrač
koji izlazi dotakne kartu dok traje `TRICK_WON`:
```ts
// useEventQueue: ubrzaj samo trenutni događaj, redoslijed ostaje
const skip = useCallback(() => {
  if (timerRef.current === null) return
  clearTimeout(timerRef.current); timerRef.current = null; pump()
}, [pump])
// GameRoomPage: dodir karte za vrijeme TRICK_WON → sweep odmah, pa potez
if (active?.type === "TRICK_WON" && view.turn === mySeat) { setCollectTo(trickWon.winner); queue.skip() }
```
Sweep se tada pokreće iz *trenutnog* položaja karata (CSS transition se retargetira od
computed vrijednosti, pa nema skoka), a moja karta polijeće odmah nakon toga. Za vrijeme
`TRICK_WON` ruka ostaje aktivna samo za igrača koji izlazi. Dodir puni `pendingPlay` (F1) i
šalje se nakon sweepa, pa redoslijed događaja ostaje netaknut. Rizik: ovaj ubrzani put nema
reduced-motion varijantu (tamo je ionako 60 + 40 ms). Poravnanje s ostalim igračima nije
potrebno jer je dwell čisto klijentski.

---

### F6 — Turn timer: layout animacija iz React stanja, re-render cijele stranice 4× u sekundi

**What**
- `useTurnCountdown.ts:4,34`: `setInterval(…, 250)` → `setNow`. Poziva se u
  `GameRoomPage.tsx:1190`, dakle **cijela stranica** se re-renderira 4× u sekundi dok traje
  ljudski potez. Isto se događa u `Table.tsx:110` i `DeclarePrompt.tsx:65`.
- `TurnProgressBar.tsx:70-71`: `style.width = percent%` + `transition: width 250ms linear`.
  To je layout svojstvo, a kontinuitet ovisi o tome da main thread stigne svakih 250 ms.
- `Seat.tsx:191`: `conic-gradient(… ${fraction*360}deg …)` se mijenja u koracima od 250 ms
  bez tranzicije (paint svaki tick, vidljivo stepenasto na velikom avataru).
- `ScoreBoard.tsx:543` i `GameRoomLandscape.tsx:622`: `width` transition 160 ms na traci meča.
  Za vrijeme poura (`useSettledScore`, rAF `setState` svaki frame 1,55 s) ta se tranzicija
  restartira svaki frame i vuče 160 ms iza broja.

**Why** — §11 „Animate only compositor-friendly properties — transform and opacity”,
`requestAnimationFrame` kao jedini sat. Main thread zauzet 4 Hz renderom 2200-linijske
stranice baš dok leti tuđa karta povećava rizik od droppanih frameova.

**Fix (S-M)** — jedna deklarativna animacija po roku, bez React ticka:
```tsx
// TurnProgressBar: fill je scaleX, animacija ide od trenutnog udjela do 0 u preostalom vremenu
<Box h="100%" transformOrigin="left" bg={…}
  style={{ transform: `scaleX(${startFraction})`,
           animation: `${DRAIN} ${remainingMs}ms linear forwards` }}
  key={deadline} />            // novi rok = nova animacija
const DRAIN = keyframes({ to: { transform: "scaleX(0)" } })
```
`urgent` boja dolazi iz jednog `setTimeout` na `deadline − 0,25 × total`, a ne iz ticka.
Prsten: SVG `<circle>` sa `stroke-dashoffset` animacijom istog trajanja, ili `@property
--turn-angle` (Safari 16.4+; na iOS 15/16.2 deployment targetu treba fallback na današnji
stepenasti conic). `GameRoomPage` tada treba samo `urgent` i `seconds` za ispis, a sekunde
može renderirati mala `<Seconds deadline>` komponenta koja jedina tika. Traka meča:
`transform: scaleX(progress)` umjesto `width`. Urgentni blink (`TurnPill.tsx:73`,
`TurnProgressBar.tsx:59`, 0,8 s) ostaje kakav jest: to je jedino odobreno treptanje.

---

### F7 — Reduced motion: „ništa” umjesto cross-fadea, a in-app prekidač ne pokriva overlaye

**What**
- Većina komponenti uz `reducedMotion` stavi `transition: none` / bez animacije: `TrickArea`
  (karte se pojave i nestanu), `Hand` (deal-in, FLIP), `DeclarationsOnTable`, `CardFlight`
  (karte se zamijene na mjestu), `TrumpFlight`. **Ispravno** to radi samo `Seat.tsx:357-363`
  (balon: `FADE_IN`/`FADE_OUT` 150 ms).
- `BelaPrompt.tsx:90`, `TrickHistory.tsx:73`, `TableHeader`, `ScoreBoard` i
  `RoundEntrySheet` uopće ne čitaju reduced motion. `BelaPrompt`, `DeclarePrompt`,
  `TrickHistory` i `DeclarationsReveal` k tome koriste ugniježđeni `"@keyframes"` u `css`
  propu, a za to DESIGN.md (BelotShowcase, 2026-09-20) navodi da ponekad ne radi.
- Chakra dialozi i draweri (Create, JoinByCode, GameOver, DealSummary, MissedTurn,
  RoundEntrySheet) ne znaju za `useGamePrefs().reduceMotion`. Prekidač „Smanji animacije”
  ih ne dira.
- `prefers-reduced-transparency` se nigdje ne čita, a `GLASS` / `backdropFilter` su posvuda.

**Why** — §14 „Reduced motion doesn't mean no feedback — gentler, non-vestibular equivalent …
replace slides/springs with short opacity cross-fades”. Karta koja se pojavi u jednom frameu
gubi informaciju „tko je bacio”, koju kratki fade s tilt-om prema sjedalu još nosi.

**Fix (S)**
1. Jedan izvor istine: `useGamePrefs` postavlja `document.documentElement.dataset.reduceMotion`
   kad je reducirano (sustav ILI prekidač). Globalni CSS u game scopeu:
   ```css
   [data-reduce-motion] [data-scope="dialog"][data-part="content"],
   [data-reduce-motion] [data-scope="drawer"][data-part="content"] {
     animation-name: fade-in !important; animation-duration: 150ms !important; }
   [data-reduce-motion] [data-scope="dialog"][data-part="content"][data-state="closed"] {
     animation-name: fade-out !important; }
   @media (prefers-reduced-transparency: reduce) { .glass { backdrop-filter: none; background: var(--chakra-colors-bg-panel); } }
   ```
2. U `TrickArea`/`DeclarationsOnTable`/`CardFlight` reduced grana radi `opacity 0→1` u 120 ms
   na odredištu umjesto trenutnog pojavljivanja.
3. Ugniježđene `@keyframes` (BelaPrompt, DeclarePrompt, TrickHistory, DeclarationsReveal)
   prebaciti na module-scope `keyframes()` po pravilu iz DESIGN.md.

---

### F8 — Trump: tamni backdrop nestaje u jednom frameu, let je ravna crta

**What**
- `GameRoomPage.tsx:488-499`: nakon `TRUMP_FLASH_MS` (1500) `setTrumpFlash(null)` unmounta
  `TrumpFlash`, s backdropom `blackAlpha.500` + `blur(2px)` (`DeclarationsReveal.tsx:125`), u
  istom commitu u kojem se montira `TrumpFlight`. Cijeli ekran posvijetli u 16 ms, a
  izlazne animacije nema.
- `TrumpFlight.tsx:72-77`: jedan `translate+scale`, 650 ms, `cubic-bezier(0.45,0,0.25,1)`
  (simetrični ease-in-out) na obje osi, dakle ravna linija. Animacija kreće iz `useEffect`
  (`:54`), ne iz `useLayoutEffect` kao `CardFlight`.

**Why** — §14 „avoid abrupt brightness jumps … fade big surfaces out”; §3 „Decompose 2D motion
into independent X and Y springs”; §8 putanja treba „telegrafirati” cilj. Luk izgleda kao
bačen predmet, a ravna crta kao pomaknut.

**Fix (S)** — backdrop dobiva izlaz od 200 ms (`leaving` prop → `opacity 1→0`, ease-in), a
unmount ide tek nakon toga. Kartica s tekstom može nestati odmah, jer je njezin znak već u
letu. Let razdvojiti po osima: X ide ease-out, Y ease-in (ili obrnuto ovisno o smjeru), pa
nastaje luk. Trajanje od 650 ms koje je vlasnik tražio ostaje:
```ts
const kf = [0, .25, .5, .75, 1].map((p) => {
  const ex = 1 - (1 - p) ** 2, ey = p * p          // X brzo, Y kasni → luk prema bedžu
  return { transform: `translate(${dx * ex}px, ${dy * ey}px) scale(${1 + (scale - 1) * p})` }
})
node.animate(kf, { duration: TRUMP_FLIGHT_MS, easing: "linear", fill: "forwards" })
```
Efekt prebaciti na `useLayoutEffect` radi istog first-frame jamstva kao kod zvanja.

---

### F9 — Sve je fixed-duration cubic-bezier; overshoot je tamo gdje nije bilo geste

**What** (popis vrijednosti)
| Mjesto | Trajanje / easing | Napomena |
|---|---|---|
| `Hand.tsx:72-82` DEAL_IN | 420 ms, stagger 60, `(0.22,1,0.36,1)` + keyframe overshoot −4 px | dijeljenje: overshoot je opravdan (karta je bačena) |
| `Hand.tsx:89-102` TALON_IN | 520 ms, delay 140 + 110/karti | ok |
| `Hand.tsx:104-105,348-351` FLIP resort | 380 ms `(0.22,1,0.36,1)` | čita živi rect, dobro; ali nije interruptible spring |
| `TrickArea.tsx:70-71,138` | let 320 / collect 500, `(0.22,0.61,0.36,1)` | collect je *izlaz*, a ima ease-out krivulju |
| `CardFlight.tsx:63-76` | 180 lift + **160 hold** + 280 throw `(0.22,1.2,0.36,1)`; povratak 320 | vlasnik ga je potvrdio, ne dirati osjećaj |
| `DeclarationsOnTable.tsx:78-93` | isto + izlaz 220 ease-in | izlaz kreće od hardkodiranog `translate(0,0)` |
| `TrumpFlight.tsx:29,77` | 650 `(0.45,0,0.25,1)` | vidi F8 |
| `DeclarePrompt.tsx:123`, `BelaPrompt.tsx:90` | 160 ms `(0.22,1.2,0.36,1)` | overshoot na panelu koji se samo pojavi |
| `DeclarationsReveal.tsx:62,150,366` | 220/180/220 overshoot scale | isto |
| `ReactionsBar.tsx:54-59` | otvaranje 220 `(0.34,1.36,0.64,1)`, stagger 25; zatvaranje 180 ease-in | prostorno dobro (izlazi iz smajlića i vraća se u njega) |
| `Seat.tsx:283-297` balon | 320 overshoot / 200 izlaz, `transformOrigin` na avataru | dobro (§7) |
| `TrumpBadge.tsx:41-46` LAND_POP | 260 overshoot | opravdano: završetak leta |
| `RoomListItem.tsx:67-85` | ulaz 480, start puls 1100 (`box-shadow`), badge 420 | hover lift nema transform transition (skače 2 px) |

**Why** — §4 „Reach for springs for anything a user can touch … damping 1.0 default; bounce
(~0.8) only when the gesture itself carried momentum. Overshoot on a menu that just faded
in feels wrong.” §3: fixed-duration animacija ne može se preuzeti ni preusmjeriti bez skoka.

**Fix (M)** — mali hand-rolled `game/util/spring.ts` (vidi Preporuku i Dodatak A) koji
Appleove `(damping, response)` pretvara u WAAPI keyframeove i zna nastaviti iz trenutnog
položaja s trenutnom brzinom. Primjena:
- povratak karte iz zvanja (`CARD_RETURN_MS`) i povratak odbijene karte (F1): `damping 1.0,
  response 0.35`;
- Hand FLIP resort: `damping 1.0, response 0.38`, s prekidom iz živog rect-a, što je već tako;
- TrickArea collect: izlaz s ubrzanjem (`ease-in` ili spring s početnom brzinom prema
  pobjedniku), a ne ease-out;
- DeclarePrompt / BelaPrompt / reveal panel: bez overshoota (`cubic-bezier(0.22,1,0.36,1)`);
- **ne dirati** throw-in od 620 ms (vlasnik je tražio „jače” i potvrdio ga), osim što
  `HOLD_MS 160` ostaje čisto stilska odluka. Bilježim samo da je to umjetno čekanje (§1), bez
  prijedloga promjene.
- `RoomListItem` hover: dodati `transform 150ms` u `transition` i `_active={{ transform:
  "scale(0.98)" }}`.

---

### F10 — Keypadi i ostali gumbi daju odziv na pointer-up

**What**
- `JoinByCodeDialog.tsx:296` (`onClick={() => appendDigit(…)}`) → haptika i zvuk na `click`.
  Vizualno je tu samo Chakra outline `_active` boja.
- `blok/components/Keypad.tsx:46-47`: `_active: { bg: "bg.emphasized" }`, i ništa više: bez
  haptike, bez scale-a. Blok se koristi „jednom rukom, s kartama u drugoj” (komentar u
  datoteci), a svaki upis podjele je 2–4 dodira.
- `BiddingPanel.tsx:84-85`, `MissedTurnDialog`, `BelaPrompt`: `_active` samo mijenja boju.

**Why** — §1 (pointer-down), §13 Harmony. iOS tipkovnica i telefonski dialer odgovaraju na
touch-down; odgoda do touch-upa (~80–120 ms tipičnog tapa) se osjeti kod brzog tipkanja.

**Fix (S)** — haptika i zvuk na `onPointerDown` (vizual ostaje `:active`), a commit znamenke
ostaje na `click`, da se skliznuće s tipke može otkazati (§10):
```tsx
<IconButton onPointerDown={(e) => { if (e.button === 0) { playHaptic("keyTap"); playSound("keyTick") } }}
            onClick={() => appendDigit(key.value)}
            _active={{ transform: "scale(0.96)", bg: "bg.emphasized" }}
            transition="transform 80ms ease-out, background-color 80ms" … />
```
Za blok `Keypad` uvesti istu `playHaptic("keyTap")` (blok je izvan `game/`, pa treba
izvući `haptics.ts` u `src/platform/` ili ga uvesti relativno). Global press-scale tokena za
Chakra `Button` recept ne preporučujem, jer bi promijenio cijelu turnirsku aplikaciju. Bolje
je lokalni `layerStyle="pressable"` u igri i bloku.

---

### F11 — Long-press na podjeli (blok): dobra hysteresis, ali bez napretka i bez potvrde

**What** — `blok/components/RoundsList.tsx:45-47,150-218`: 500 ms, tolerancija 10 px,
pritisnuto stanje na pointer-down (dobro, §10). Za vrijeme držanja ne vidi se napredak, a kad
long-press okine nema haptike.

**Why** — §1 „feedback continuous during the interaction”, §13 commit = haptika.

**Fix (S)** — pozadinski fill `transform: scaleX(0→1)` 500 ms linear na `::before` dok je
`pressed`, te `Haptics.impact({ style: Medium })` u trenutku okidanja.

---

### F12 — Popoveri i picker ne izlaze iz svog okidača

**What**
- `ScoreBoard.tsx:200-230,320+`: povijest se montira i demontira trenutno, bez animacije i bez
  `transform-origin` prema chevronu.
- `blok/components/DealerTracker.tsx:109`: dealer picker je centrirani dialog koji raste iz
  sredine ekrana, a ne iz gumba „Dijeli: …” koji ga je otvorio.
- Landscape reakcije (`GameRoomLandscape.tsx:220-237`) imaju outside-tap close, ali bez
  ulazne animacije.

**Why** — §7 „set transform-origin to the trigger, so the spatial relationship between button
and content is obvious”.

**Fix (S)** — povijest: `transformOrigin="top left"`, ulaz `opacity 0→1 + scale(0.96→1)` u
160 ms, izlaz isti put unatrag (`data-state` + Presence). Dealer picker: pri otvaranju
izmjeriti rect gumba i postaviti `transformOrigin` na `Dialog.Content` na tu točku
(`--origin-x/y`). Chakra `scale-in` tada raste iz gumba.

---

### F13 — Zvanja: izlaz ne kreće iz prikazanog položaja (rubni slučaj)

**What** — `DeclarationsOnTable.tsx:414-441`: deal-out uvijek kreće od
`{ transform: "translate(0, 0)", opacity: 1 }`. Ako `leaving` stigne dok throw-in (620 ms) još
traje (kratak prozor, reconnect, brzo zatvaranje „X”), izlaz preskoči na krajnji položaj pa
krene natrag.

**Why** — §3 „Always animate from the presentation (current) value”.

**Fix (S)** — prije `animate` pročitati `getComputedStyle(node).transform` i `opacity` i
koristiti ih kao prvi keyframe, a staru animaciju `cancel()` tek nakon toga. Danas se to
praktički ne vidi jer dwell od 4000 ms ≫ 620 ms. Nizak prioritet.

---

### F14 — Lobby lista soba: ulaz animiran, izlaz i reflow nisu

**What** — `RoomListItem.tsx:134-140`: nova soba ulazi 480 ms, ali ostale kartice skoče za
njezinu visinu u jednom frameu. Soba koja nestane (popunjena, zatvorena) nestane bez izlaza.
`roomStarted` animira `box-shadow` (paint) 1,1 s.

**Why** — §7 (enter/exit istim putem), §11 (compositor-only).

**Fix (M)** — FLIP na listi (isti obrazac kao `Hand` resort: izmjeriti `top` po `room.id`
prije i poslije, invertirati, spring `damping 1, response 0.35`) i izlaz `opacity + translateY(-8px)`
prije uklanjanja. Puls prstena: pseudo-element s `transform: scale` + `opacity` umjesto
`box-shadow` spreada.

---

### F15 — Drag-to-throw ne postoji (prilika, ne bug)

**What** — Karta se može samo dotaknuti. Ne postoji drag, `setPointerCapture`, velocity
tracking ni projekcija (grep: jedini `onPointerDown` u igri je outside-close u `ScoreBoard` i
landscape reakcijama).

**Why** — §2, §5, §6 i Quick Reference „1:1 drag, respect the grab offset … hand off release
velocity … project momentum”. U kartaškoj igri bacanje karte prstom je *the* fluid gesta.

**Fix (L, opcionalno, iza postavke)** — vidi Preporuku 2.4 i Dodatak B. Tap i dalje igra
kartu. Drag je aditivan, s hysteresisom od 10 px, pa ne krade tap.

---

## Tipografija (§15) — tracking i leading u igri

| Mjesto | Vrijednost | Ocjena |
|---|---|---|
| `ScoreBoard.tsx:341,447`, `TableHeader.tsx:245`, `GameOverDialog.tsx:119`, `GameRoomLandscape.tsx:627` | 9–10 px / `2xs` uppercase, `wider`/`widest` | **ispravno**: sitni verzal želi pozitivan tracking |
| `ScoreBoard.tsx:461-468` veliki broj podjele | `2xl`/`3xl` mono bold, `lineHeight 1.05`, tracking 0 | **neusklađeno s blokom**: `BlokHeader.tsx:155-158` isti tip broja ima `-0.02em`. Monospace znamenke na 24–30 px izgledaju razmaknuto. Preporuka: `letterSpacing="-0.02em"` (tabular-nums ostaje) |
| `BelotShowcase.tsx:635-638` riječ BELOT 48–128 px | `+0.06em` | display veličina želi ≤ 0. Verzal opravdava malo zraka, ali `+0.06em` na 128 px je ~8 px po razmaku. Preporuka: `0.02em` ili `clamp`-ani tracking koji pada s veličinom |
| `BelotShowcase.tsx:617` kicker 18–34 px | `0.22em` + `mr:-0.22em` kompenzacija | stilska odluka, kompenzacija je pravilna. Ostaviti |
| `InviteDialog.tsx:108` šifra `xl` mono | `widest` | ostaviti: razmak između znamenki šifre je funkcionalan (čitanje naglas) |
| `VectorFace.tsx:109` indeks karte | `-0.5px` fiksno | crta se u jednoj veličini po špilu pa je ok. Bolje `-0.03em` da skalira s `--hand-k` |
| `DeclarationsReveal.tsx:388`, `TrickHistory.tsx:112` `sm` heading | `wide` | malo previše za 14 px bold heading. `0` je dovoljno |

Leading: brojevi `1.05`, labeli `1.2–1.4`, sve u skladu sa §15. Fiksni `px` fontovi
(`9px`, `10px`, `22px` u SHORT) ne prate Dynamic Type. Za igraći stol to je prihvatljiva
odluka (geometrija stola je u px), ali dialoge i sheetove (Create, JoinByCode, Settings)
treba držati u `rem`.

---

## Pokrivenost inventara

| Komponenta | Stanje |
|---|---|
| `Hand.tsx` | F1, F3, F9 (FLIP dobar, čita živi rect); lepeza bez lift-a poštuje vlasnika |
| `PlayingCard.tsx` | F1 (nema `_active`), `touchAction: manipulation` dobar |
| `TrickArea.tsx` | F2, F5, F7, F9 |
| `TrumpFlight.tsx` / `TrumpBadge.tsx` | F8; LAND_POP overshoot opravdan |
| `CardFlight.tsx` | decode-then-hide handoff je uzoran. Klon se crta na `sm` i skalira gore (web `ml` ≈ ×1,4) uz `will-change: transform`, pa WebKit/Chrome mogu rasterizirati na `sm` i pokazati mekanu kartu u letu. Ako se primijeti: crtati klon na odredišnoj veličini i skalirati *dolje* |
| `DeclarationsOnTable.tsx` | F13; layout-effect start dobar; bez staggera (vlasnik) |
| `ScoreBoard.tsx` + `useSettledScore.ts` | F6 (traka), F12 (popover), §15. Pour (700 + 1550 ms, cubic in-out, tabular-nums) je dobar |
| `TurnPill` / `TurnProgressBar` / `useTurnCountdown` | F6; urgentni blink ostaje |
| `DeclarePrompt.tsx` | segment klizi `transform` 180 ms (dobro, CSS transition se retargetira). Thumb se ne može povući (iOS segment može, nizak prioritet). F9 overshoot, F7 nested keyframes. `selection` haptika na promjenu (F3) |
| `ReactionsBar.tsx` | prostorno dobar. Na brzom reverse-u stagger delay pauzira krajnje kružiće do 125 ms. Za zatvaranje delay `0` ako je otvaranje još u tijeku. Slanje reakcije bez haptike |
| `Seat.tsx` | balon uzoran (origin, reduced = fade); prsten F6 |
| `BelaPrompt.tsx` | F7, F9, F10 |
| `DealSummary` / `GameOverDialog` / `MissedTurnDialog` / `InviteDialog` | Chakra scale 200/100 ms; F7 (prekidač ne djeluje). GameOver haptika + zvuk u istom trenutku, dobro |
| `GameSettingsSheet` / `CreateGameDialog` / `JoinByCodeDialog` | F4, F10; JoinByCode shake + reduced dobar |
| `TrickHistory.tsx` | fade 180 ms, nema izlaza, F7 |
| `RoomPanel.tsx` | nema pokreta; gumbi bez press feedbacka (F10) |
| `GameLobbyPage` / `RoomListItem` | F14, F9 hover |
| `GameRoomLandscape.tsx` | F6 (ScoreLine width), F12; lepeza: pritisak iz F1 vrijedi jednako za sve karte |
| `useEventQueue.ts` | F5. Dwell lanac (BID 800 → TRUMP 1600 → HAND 1600 → DECL 4000 = 8000) je usklađen sa serverom, ne dirati zbroj |
| `useTurnCountdown.ts` | F6 |
| blok `RoundEntrySheet` + `Keypad` | F4, F10 |
| blok `DealerTracker` | F12 |
| blok `RoundsList` | F11 |
| blok „score pour” | u bloku ne postoji animirani pour (`BlokHeader` nema tranziciju na broju), pa nema nalaza |

---

## Preporuka

### 1. Spring biblioteka ili hand-rolled springovi na WAAPI-ju?

**Preporuka: hand-rolled `spring.ts` (~1 KB) + Ark `Drawer` za sheetove. `motion` sada ne
uvoditi.** Razlozi:

1. **Postojeći letovi su WAAPI FLIP s teško stečenim flicker popravcima** (`img.decode()`,
   layout-effect start, `fill: both` + dvoframeski handoff, `onfinish` + timer fallback za
   skriveni tab). Motionov `animate()` je također WAAPI ispod haube, ali bi zamjena enginea
   tražila ponovnu verifikaciju upravo onoga što je vlasnik prijavio s iPhonea 2026-10-13.
   Spring util koji samo *generira keyframeove* uklapa se u postojeće `node.animate(...)`
   pozive bez promjene handoff logike.
2. **Bundle i offline precache.** `GameRoomPage` chunk je danas ~93 KB raw (`dist/assets`).
   Približno (potvrditi buildom): `motion` `animate` (hybrid) dodaje ~15–18 KB gz,
   `motion/react` s `LazyMotion`+`domMin` ~15 KB, a pun `motion` komponent ~30+ KB gz. Sve to
   ulazi u `tiers.game` precache. Hand-rolled spring je ispod 1 KB.
3. **iOS deployment target 15.0 / 16.2** (`ios/App/App.xcodeproj`): CSS `linear()` easing
   (preko kojeg `motion/mini` i moderni pristupi kodiraju spring u WAAPI) postoji tek od
   Safarija 17.2. **Uzorkovani keyframeovi** (spring izračunat u JS-u, 60 točaka/s, `easing:
   linear`) rade na svakom WAAPI-ju od iOS 13.4 naovamo.
4. **Chakra/Emotion suživot.** `chakra(motion.div)` radi, ali isti element tada ima dva
   vlasnika `transform`a (Emotion `animation`/`transform` prop i Motion `style`). Na stolu, gdje
   je `transform` već nositelj nagiba lepeze i FLIP-a (`Hand.tsx:440-450`), to je izvor
   suptilnih bugova.
5. **Sheetovi su najveći dio „gesture” posla, a za njih rješenje već postoji u stablu**:
   `@ark-ui/react/drawer` (5.39.0, transitive od Chakre) sa swipe-om, velocity pragom,
   snap pointovima i grabberom.

**Kad promijeniti odluku:** ako se drag-to-throw (2.4) pokaže kao hit i za njim krenu layout
animacije liste soba, reorder i shared-element prijelazi, tada uvesti `motion` (`motion/react`
+ `LazyMotion` + `domMin`) **samo u game chunk**, iza istog `spring.ts` API-ja, da se pozivna
mjesta ne mijenjaju.

### 2. Gdje bi springovi/geste najviše promijenili osjećaj (po redu)

1. **Pritisak + optimistični commit + let iz utora** (F1 + F2 + F3 `cardCommit`). Najčešća
   akcija u igri (8 puta po podjeli). Danas: dodir, tišina od 100–400 ms, pa karta izleti s
   pogrešnog mjesta. Poslije: karta odgovori istog frame-a, telefon kucne, karta izleti iz
   svog utora. Ovo je najveća dobit za najmanje rizika.
2. **Swipe-to-dismiss sheetovi s grabberom i velocity-jem** (F4): `RoundEntrySheet` (svaka
   podjela u bloku), `CreateGameDialog`, `JoinByCodeDialog`. Ovo recenzent App Storea
   primijeti u prvih 30 sekundi. Spring na otpuštanju: `damping 0.8, response 0.3`
   (tablica u §4 za drawer/sheet) kad je zatvaranje bacanjem, `damping 1.0` kad se vraća.
3. **Prekidiv štih** (F5): dodir za ubrzanje sweepa kad ja izlazim. Uklanja najdulju
   „čekaj animaciju” pauzu u igri (~2,35 s po štihu, 8 puta po podjeli).
4. **Drag-to-throw karte** (F15): aditivno uz tap, iza postavke „Bacanje povlačenjem”
   (zadano isključeno dok se ne testira na uređajima). Karta prati prst 1:1 s grab offsetom,
   lagani nagib po horizontalnoj brzini (rotacijski spring `0.8 / 0.4`), projekcija
   `project(v, 0.99)` odlučuje commit ili povratak. Ilegalna karta dobiva rubber-band otpor
   iznad ruke i vraća se springom `1.0 / 0.35` uz `illegal` haptiku. Commit predaje
   izmjereni rect i brzinu letu u štih (F2), pa nema šava između prsta i animacije (§5).
   K/Q aduta s belom: karta lebdi iznad ruke dok `BelaPrompt` čeka odgovor.
5. **Haptika na „tvoj red” / štih / bela** (F3). Nije spring, ali za native dojam vrijedi
   kao 1–3 zajedno, a košta 30 linija.

### 3. Redoslijed migracije

| Faza | Sadržaj | Trud | Rizik | Napomena |
|---|---|---|---|---|
| 0 | F3 haptika (mrtve cue + `cardCommit` / `illegal` / `selection`), F10 pointer-down na keypadima, F11 long-press fill | **S** | nizak | sve je iza postojećeg `sound` prefa; web build ne učitava plugin |
| 1 | F1 korak 1 (`_active` na karti), F7 (`data-reduce-motion` + cross-fade + nested keyframes), F8 (backdrop fade + luk), `CreateGameDialog` `motionPreset` + `--slide-from-bottom-distance: 100%` | **S** | nizak | čisti CSS i props, bez promjene toka događaja |
| 2 | F6 timer (`scaleX` animacija po roku, SVG ili `@property` prsten s fallbackom, `Seconds` komponenta), traka meča `scaleX` | **S-M** | nizak-srednji | provjeriti urgentni prijelaz boje i reconnect usred poteza |
| 3 | `game/util/spring.ts` (Dodatak A) + primjena na povratke (zvanja, odbijena karta), Hand FLIP, collect kao izlaz, ukidanje overshoota na promptovima (F9), F13 | **M** | srednji | throw-in od 620 ms ostaje kako ga je vlasnik potvrdio |
| 4 | F1 korak 2 (optimistični `pendingPlay`) + F2 (FLIP iz utora u štih, WAAPI iz layout effecta) | **M** | srednji | dirati `GameRoomPage` play/queue tok; testirati odbijanje, belu i reconnect |
| 5 | F4 `GameSheet` na Ark `Drawer` (Create, JoinByCode, RoundEntrySheet s drag zonom samo na zaglavlju) | **M** | srednji | deklarirati `@ark-ui/react` pinned na 5.39.0; glass stil; landscape `100dvh` ponašanje u bloku |
| 6 | F5 prekidivi štih (`queue.skip()`), zatim F15 drag-to-throw iza postavke, F14 FLIP lobby liste | **M → L** | srednji → visok | drag samo nakon što su 4 i 5 stabilni na stvarnim uređajima. Ažurirati game/DESIGN.md po fazi |

---

## Dodatak A — `spring.ts` skica (Apple damping + response → WAAPI keyframeovi)

```ts
/** Displacement from target per 1/60 s for Apple's (damping, response) spring.
 *  x0 = from − to (px), v0 = initial velocity (px/s, same sign convention). */
export function springSamples(x0: number, v0: number, damping = 1, response = 0.35): number[] {
  const w = (2 * Math.PI) / response
  const wd = w * Math.sqrt(Math.max(0, 1 - damping * damping))
  const out: number[] = []
  for (let t = 0; t < 2; t += 1 / 60) {
    const e = Math.exp(-damping * w * t)
    const x = damping >= 1
      ? (x0 + (v0 + w * x0) * t) * e
      : e * (x0 * Math.cos(wd * t) + ((v0 + damping * w * x0) / wd) * Math.sin(wd * t))
    out.push(x)
    if (t > 0.1 && Math.abs(x) < 0.25) break
  }
  return [...out, 0]          // duration = (length − 1) / 60 s, easing "linear"
}
```
X i Y se računaju odvojeno (§3) i spajaju u `translate(xs[i], ys[i])` (kraći niz se dopuni
nulama). Za prekid: zadržati nizove i `startTime`, iz `animation.currentTime` izračunati indeks,
pa trenutni položaj = `samples[i]`, brzina = `(samples[i+1] − samples[i]) × 60`. Novi spring
kreće odatle, pa nema „brick walla” (§3).

## Dodatak B — drag-to-throw skica (Pointer Events)

```ts
const project = (v: number, d = 0.99) => (v / 1000) * d / (1 - d)             // §6
const rubber = (o: number, dim: number, c = 0.55) => (o * dim * c) / (dim + c * Math.abs(o)) // §9
onPointerDown = (e) => { el.setPointerCapture(e.pointerId); s = { x: e.clientX, y: e.clientY }; hist = [] }
onPointerMove = (e) => {
  const dx = e.clientX - s.x, dy = e.clientY - s.y
  if (!dragging && Math.hypot(dx, dy) < 10) return                          // §10 hysteresis
  dragging = true; hist = [...hist.slice(-4), { y: dy, t: e.timeStamp }]
  const y = !legal && dy < 0 ? -rubber(-dy, 80) : dy                          // ilegalna: otpor
  el.style.transform = `translate(${dx}px, ${y}px) rotate(${dx * 0.04}deg)`  // 1:1, grab offset
}
onPointerUp = () => {
  const vy = velocity(hist)                                                    // px/s, − = gore
  if (dragging && legal && y + project(vy) < -THROW_LINE) commit(card, el.getBoundingClientRect(), vy)
  else springBack(el, { v: vy, damping: legal ? 0.8 : 1, response: 0.35 })   // §4/§5
}
```
Ako `dragging` nikad ne postane true, `click` i dalje igra kartu. Tap i drag se prepoznaju
paralelno od prvog `pointermove` (§10).
