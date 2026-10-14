# bela — dizajnerska načela (NACRT, 2026-10-14)

Ovo je **nacrt**. Sve što je ovdje vlasnik je već odlučio u `THEME.md`, `game/DESIGN.md` i `frontend/src/system.ts`, a ovaj dokument to samo skuplja u sedam rečenica. `THEME.md` ostaje **jedini izvor istine** za vrijednosti boja i fontova, a ovaj dokument kaže kako se te vrijednosti smiju upotrijebiti.

Uz svako načelo stoji status:
- **✔ u kodu**: danas vrijedi i treba ga čuvati.
- **◐ djelomično**: vrijedi, ali ima poznatih iznimki (navedene su).
- **○ cilj**: još ne vrijedi.

Brojke dolaze iz pregleda `art-director-critique.md` (isti datum).

---

## 1. Svijet je stol: filc i mađarice

Brend je ono što se nalazi na stolu za kartanje: **filc zelena** (`brand.*`, #2E6343 / #2F8F52), **krem lice karte** i **četiri znaka mađarica**. Ništa drugo nije ukras.

- **Kako primijeniti:** `brand.solid` samo za primarnu akciju, za tim MI i za traku napretka. Mađarice su zadani špil. Kad treba ornament, to je znak boje (`SuitGlyph` / `DeckSuitIcon`).
- **Što zabranjuje:** generičke Feather ikone kao dekoraciju naslova, logo kao vodeni žig, novu akcentnu boju bez razloga u igri, i tapetu s kartama iza formi i pravnih stranica.
- **Status:** ◐. Filc i mađarice su u kodu ✔. `AppBackground` je na svim rutama, zamjena za plakat ima zarotirani logo, a naslovi grupa koriste Feather ikone.

## 2. Jedna boja, jedno značenje

| Boja | Znači | I ništa drugo |
|---|---|---|
| filc (`brand`) | primarna akcija, MI, prijave otvorene | |
| `live` (narančasta) | igra se / u tijeku | |
| `ok` (teal) | plaćeno, uspjeh | |
| `gold` | zvanja, djelitelj, pobjednik turnira | |
| `tan` | ONI | |
| `red` | greška, destruktivna akcija | |

- **Kako primijeniti:** status ide kroz `colorPalette` koji `system.ts` već preusmjerava (`orange` → live, `green` → ok, `yellow` → gold, `purple` → tan). Isti pojam ima istu boju na stranici turnira, u igri i u bloku.
- **Što zabranjuje:** zelenu značku na sobi koja „igra" (to je live), crvenu za protivnika ili za „daleko u budućnosti", i boju pobjednika koja ne ovisi o timu.
- **Status:** ○. Danas „u tijeku" ima tri boje (brand / live / teal). MI/ONI je brand/tan na stolu, a teal/red u bloku (crvena u bloku je **vlasnikova odluka od 2026-09-21**, pa je ovo otvoreno pitanje, ne naredba). Pinovi na karti koriste red za „kasnije".

## 3. Tri pisma, svako sa svojim poslom

**Bricolage** za naslove, **Instrument Sans** za tekst, **JetBrains Mono** s `tabular-nums` za svaku brojku koja se mijenja: rezultat, cijenu, vrijeme, datum, popunjenost.

- **Kako primijeniti:** samo `textStyle`: `title` za `h1` ekrana, `heading` za naslov sekcije, `caption` za nadnaslov (najviše jedan po bloku), `numeric` / `numericSm` / `monoLabel` za brojke. Najmanja veličina je 11 px.
- **Što zabranjuje:** ručne trojke `fontSize`/`fontWeight`/`letterSpacing` na naslovima, `h1` manji od tijela teksta, cijene u Instrument Sansu, tekst od 9–10 px i VERZAL na svakoj oznaci.
- **Status:** ◐. Mono je posvuda gdje su rezultati (132 upotrebe, a blok je uzor) ✔. Ljestvica `textStyle` se ne koristi (0 upotreba osim `mono`). `h1` turnira ima 14 px. `DetailTile` cijene nisu mono.

## 4. Tri radijusa, jedna granica

`l1` za kvačice i swatcheve, `l2` za kontrole i retke, `l3` za kartice i dijaloge, `full` samo za pilule i avatare. Ploha se odvaja **jednim** sredstvom: hairlineom (`border.subtle`), sjenom (`shadow="card"`) ili ispunom (`bg.subtle`), ne sa sva tri.

- **Kako primijeniti:** komponenta ne piše `rounded`, nego ga nasljeđuje iz recepta. Kad mora, piše token `l1`/`l2`/`l3`. Grupe se odvajaju razmakom (`gap` 6–10), a ne novom karticom.
- **Što zabranjuje:** `rounded="xl" | "lg" | "md" | "2xl"`, karticu u kartici, retke koji izgledaju kao kartice i dokument (pravila turnira) složen od sedam kartica.
- **Status:** ○. Tokeni postoje u `system.ts` ✔, ali raw radijusi 294 : 62 tokena. `SectionCard` ima obrub, sjenu i ispunu.

## 5. Staklo samo kad lebdi; nema sirovih sivih

Prozirnost i `backdrop-filter` pripadaju materijalu koji pluta nad sadržajem: navbaru, mobilnoj traci i dijalozima. Sve u toku stranice je neprozirno `bg.panel`. Neutralne plohe idu samo kroz semantičke tokene (`bg.panel`, `bg.subtle`, `fg.muted`, `border.subtle`).

- **Kako primijeniti:** `layerStyle="glass.bar"` / `"glass.panel"`, s `@supports not` padom na neprozirno. Za neutralnu ispunu `bg.subtle`, a za tekst `fg.muted` / `fg.subtle` (THEME: nikad `opacity` na tekstu).
- **Što zabranjuje:** zamućenje na kartici liste, `blur` na neprozirnoj podlozi, gradijent i „spotlight" kao ukras, `gray.*` / `blackAlpha` za plohe i `opacity` na cijeloj kartici.
- **Status:** ◐. Sirove sive plohe su praktički nestale (0 × `bg="gray.*"`) ✔. Navbar, traka i dijalozi su ispravni ✔. Iznimke su tri `blur(6px)` prekrivača po `ListingCard`, `GLASS` u `tableStyles.ts` (neprozirni `bg.panel` + `blur`) i `opacity: .86` na završenim karticama.

## 6. Jedan trenutak, jedna animacija

Svaki događaj ima najviše jednu izražajnu animaciju (podjela karata, talon, belot, soba je krenula). Sve ostale tranzicije traju ≤ 160 ms. Mirno stanje je zadnji kadar animacije. Smanjeno kretanje (sustavno ili postavka „Smanji animacije") gasi kretanje, ali ne i informaciju.

- **Kako primijeniti:** `keyframes` na razini modula, jedna iteracija. Kod `prefers-reduced-motion` ili `prefs.reduceMotion` prikazuje se statična slika.
- **Što zabranjuje:** `infinite` na bilo čemu što nije stvarno živo stanje (odbrojavanje, „live" točka, učitavanje), slojevite efekte (aurora + zrake + žeravica + sjaj) na jednom trenutku i animaciju koja se ponavlja dok ekran leži na stolu.
- **Status:** ◐. Lobby („tri blage animacije") i ruka su po pravilu ✔. Iznimke su beskonačni puls veze u `BlokPage.tsx` i desetak beskonačnih slojeva u `BelotShowcase`.

## 7. Mobitel je vlastita kompozicija

Telefon nije suženi desktop. Svaki gusti ekran ima vlastiti raspored za uspravni položaj, za ležeći položaj (`SHORT_LANDSCAPE`, `LANDSCAPE_TABLE`) i za široki ekran. Stranice koje se koriste za stolom (blok, stol) ne skrolaju, nego skrolaju samo kutije u njima.

- **Kako primijeniti:** sticky zaglavlja preko cijele širine (`StickyPageHeader`), sigurne zone, cilj dodira ≥ 44 px, i kartice dovoljno niske da se vide dvije (118 px plakat).
- **Što zabranjuje:** `100vw`, isti raspored na svim širinama, skrivanje funkcije na mobitelu umjesto premještanja (u `Menu`, a ne nestanak) i horizontalno skrolanje stranice.
- **Status:** ✔ u kodu. Ovo je najdosljednije provedeno načelo. Treba ga čuvati pri svakoj izmjeni iz načela 1–6.

---

### Otvoreno za vlasnika

1. **Boja ONI u bloku:** ostaje `red` (odluka 2026-09-21) ili prelazi na `tan` kao na stolu (`SIDE_PALETTE.them = "purple"`, jedan redak)?
2. **Tapeta s kartama:** samo početna, lobby i prazna stanja, ili posvuda kao danas?
3. **Belot slavlje:** zadržati puni prikaz ili ga skratiti na lepezu + riječ?
4. `game/DESIGN.md` §6.1 i §6.6 opisuju `TEAM` i `GLASS` drugačije nego što je u kodu. Koje je stanje ugovor?
