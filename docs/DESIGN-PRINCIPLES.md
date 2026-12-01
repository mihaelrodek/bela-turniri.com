# bela — dizajnerska načela

Službeno od 2026-10-14 (vlasnik prihvatio nacrt iz `docs/design/review-2026-10-14/design-principles-DRAFT.md`).

Ovaj dokument ne uvodi nove vrijednosti. Boje, fontove i radijuse odlučuju `THEME.md` (jedini izvor istine za vrijednosti), `game/DESIGN.md` (igra) i `frontend/src/system.ts` (tokeni). Ovdje piše **kako** se te vrijednosti smiju upotrijebiti, u sedam pravila za oba proizvoda: bela-turniri.com i Belot Games (igra + blok).

Status uz svako pravilo:

- **✔ u kodu**: vrijedi danas, čuvati ga.
- **◐ djelomično**: vrijedi, uz poznate iznimke (navedene).
- **○ cilj**: još ne vrijedi; izmjena koja ga krši se ne prima, izmjena koja ga približava je dobrodošla.

Brojke su iz pregleda 2026-10-14 (`docs/design/review-2026-10-14/`). Promjene iz tog pregleda stoje iza zastavica u `frontend/src/designFlags.ts` (`DESIGN.*`), pa se svaka može vratiti jednim retkom.

---

## 1. Svijet je stol: filc i mađarice

Brend je ono što leži na stolu za kartanje: **filc zelena** (`brand.*`), **krem lice karte** i **četiri znaka mađarica**. Ništa drugo nije ukras.

- **Primjena:** `brand.solid` samo za primarnu akciju, tim MI i traku napretka. Mađarice su zadani špil. Kad treba ornament, to je znak boje (`SuitGlyph` / `DeckSuitIcon`).
- **Zabranjeno:** Feather ikone kao dekoracija naslova, logo kao vodeni žig, nova akcentna boja bez razloga, tapeta s kartama iza formi i pravnih stranica.
- **Status: ◐.** Filc i mađarice ✔. Iznimke: `AppBackground` na svim rutama, zamjena za plakat sa zarotiranim logom, Feather ikone u naslovima grupa.

## 2. Jedna boja, jedno značenje

| Boja | Znači | I ništa drugo |
|---|---|---|
| filc (`brand`) | primarna akcija, MI, prijave otvorene | |
| `live` (narančasta) | igra se / u tijeku | |
| `ok` (teal) | plaćeno, uspjeh | |
| `gold` | zvanja, djelitelj, pobjednik turnira | |
| `tan` | ONI | |
| `red` | greška, destruktivna akcija | |

- **Primjena:** status ide kroz `colorPalette` koji `system.ts` preusmjerava (`orange` → live, `green` → ok, `yellow` → gold, `purple` → tan). Isti pojam ima istu boju na stranici turnira, u igri i u bloku.
- **Zabranjeno:** zelena značka na sobi koja „igra" (to je live), crvena za protivnika ili za „daleko u budućnosti", boja pobjednika koja ne ovisi o timu.
- **Status: ◐** (`DESIGN.oneColourOneMeaning`).
  - ✔ Lobby: `ActiveGameCard` — obrub i značka „Igra u tijeku" su oboje `live` (prije obrub live + značka teal).
  - ✔ Blok: ONI je `tan` kao na stolu (`SIDE_PALETTE.them = "purple"`, **odluka vlasnika 2026-10-14**; crvena iz 2026-09-21 je povučena).
  - ○ Blok: MI je još `green` (teal = „uspjeh"), a stol ima `brand`. Otvoreno pitanje za vlasnika.
  - ○ `TournamentStatusPill` (STARTED = `brand`, treba `orange`), `RoomListItem` (narančaste značke „Bez zvanja" / postotak → `gray`), `GameOverDialog` (pobjednik u `brand.fg` bez obzira na tim), pinovi na `MapPage` (teal/gold/red za udaljenost), `ListingCard.STATUS_DOT` (dvije gotovo iste zelene).

## 3. Tri pisma, svako sa svojim poslom

**Bricolage** za naslove, **Instrument Sans** za tekst, **JetBrains Mono** s `tabular-nums` za svaku brojku koja se mijenja: rezultat, cijenu, vrijeme, datum, popunjenost.

- **Primjena:** `textStyle` — `title` za `h1` ekrana, `heading` za naslov sekcije, `caption` za nadnaslov (najviše jedan po bloku), `numeric` / `numericSm` / `monoLabel` za brojke. Najmanja veličina je 11 px.
- **Zabranjeno:** ručne trojke `fontSize`/`fontWeight`/`letterSpacing` na naslovima, `h1` manji od tijela teksta, cijene u Instrument Sansu, tekst od 9–10 px, VERZAL na svakoj oznaci.
- **Status: ◐.** Mono na rezultatima ✔ (blok je uzor). Ljestvica `textStyle` je počela ulaziti (prolaz 2026-10-14), ali većina naslova još ima ručne veličine. Donja granica 11 px provedena je u igri (HIG prolaz); `LiveRoomsBadge` (9 px) i dalje je iznimka.

## 4. Tri radijusa, jedna granica

`l1` za kvačice i swatcheve, `l2` za kontrole i retke, `l3` za kartice i dijaloge, `full` samo za pilule i avatare, `2xl` samo za gornje kutove bottom sheeta. Ploha se odvaja **jednim** sredstvom: hairlineom (`border.subtle`), sjenom (`shadow="card"`) ili ispunom (`bg.subtle`), ne sa sva tri.

- **Primjena:** komponenta ne piše `rounded`, nasljeđuje ga iz recepta; kad mora, piše `l1`/`l2`/`l3`. Grupe se odvajaju razmakom (`gap` 6–10), ne novom karticom.
- **Zabranjeno:** `rounded="xl" | "lg" | "md"` na novim plohama, kartica u kartici, retci koji izgledaju kao kartice.
- **Status: ○.** Tokeni postoje ✔; sirovih radijusa je još ~100 (bilo 294). `SectionCard` i klonovi su djelomično svedeni.

## 5. Staklo samo kad lebdi; nema sirovih sivih

Prozirnost i `backdrop-filter` pripadaju materijalu koji pluta nad sadržajem: navbaru, donjoj traci (web i nativnoj), dijalozima i sheetovima. Sve u toku stranice je neprozirno `bg.panel`. Neutralne plohe idu kroz semantičke tokene (`bg.panel`, `bg.subtle`, `fg.muted`, `border.subtle`).

- **Primjena:** `layerStyle="glass.bar"` / `"glass.panel"` (s `@supports not` padom na neprozirno). Tekst `fg.muted` / `fg.subtle`, nikad `opacity` na tekstu.
- **Zabranjeno:** zamućenje na kartici liste, `blur` na neprozirnoj podlozi, gradijent i „spotlight" kao ukras, `gray.*` / `blackAlpha` za plohe, `opacity` na cijeloj kartici.
- **Status: ◐.** Sirove sive plohe ✔, navbar / trake / dijalozi / sheetovi ✔. Iznimke: zamućenja po `ListingCard`, `GLASS` u `tableStyles.ts` (neprozirno + blur), `prefers-reduced-transparency` se ne čita.

## 6. Jedan trenutak, jedna animacija

Svaki događaj ima najviše jednu izražajnu animaciju (podjela, talon, belot, soba je krenula). Ostale tranzicije traju ≤ 160 ms. Mirno stanje je zadnji kadar animacije. Smanjeno kretanje (sustav ili „Smanji animacije") gasi kretanje, ne informaciju: **kratki cross-fade, ne rez**.

- **Primjena:** `keyframes` na razini modula, jedna iteracija. Sheet ulazi i izlazi istim rubom, a gesta (povlačenje) se može prekinuti i nosi brzinu.
- **Zabranjeno:** `infinite` na bilo čemu što nije stvarno živo stanje (odbrojavanje, „live" točka, učitavanje), slojeviti efekti na jednom trenutku, animacija koja se vrti dok ekran leži na stolu.
- **Status: ◐.** Lobby, ruka i sheetovi ✔: pravi bottom sheetovi na telefonu (`components/sheet/AdaptiveSheet.tsx`, `DESIGN.nativeSheets`) s grabberom i swipe-to-dismiss; dijalozi, draweri i sheetovi pod `data-reduce-motion` rade 150 ms fade (`index.css`). Iznimke: beskonačni puls veze u bloku, slojevi u `BelotShowcase`.

## 7. Mobitel je vlastita kompozicija

Telefon nije suženi desktop. Svaki gusti ekran ima raspored za uspravni položaj, za ležeći (`SHORT_LANDSCAPE`, `LANDSCAPE_TABLE`) i za široki ekran. Stranice koje se koriste za stolom (blok, stol) ne skrolaju; skrolaju samo kutije u njima. U nativnoj ljusci navigacija je platformska: donja tab traka, sheetovi, stol bez krome.

- **Primjena:** sticky zaglavlja preko cijele širine, sigurne zone (`--safe-*`), cilj dodira ≥ 44 px, stol bez web zaglavlja dok se igra (`DESIGN.hideNavInRoom`), u Belot Games nativnoj aplikaciji tab traka Igraj · Blok · Profil (`DESIGN.nativeTabBar`).
- **Zabranjeno:** `100vw`, isti raspored na svim širinama, skrivanje funkcije na mobitelu umjesto premještanja, horizontalno skrolanje stranice.
- **Klase uređaja:** telefon, fold-wide, tablet, cover i položaji tabletop/book definirani su jednom, u `frontend/src/utils/tablet.ts` i `utils/formFactor.ts`; ponašanje po ekranu opisano je u `docs/FOLDABLES.md`. Novi raspored ide pod ključ klase (`html[data-…] &`), nikad pod golim upitom po širini.
- **Status: ✔.** Najdosljednije provedeno načelo; čuvati ga pri svakoj izmjeni iz načela 1–6.

---

### Otvoreno za vlasnika

1. MI u bloku: ostaje `green` (teal) ili prelazi na `brand` kao na stolu?
2. Tapeta s kartama: samo početna, lobby i prazna stanja, ili posvuda kao danas?
3. Belot slavlje: puni prikaz ili lepeza + riječ?
4. `game/DESIGN.md` §6.1 i §6.6 opisuju `TEAM` i `GLASS` drugačije nego kod. Koje je stanje ugovor?
