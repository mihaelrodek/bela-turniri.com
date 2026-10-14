# Art director — kritika (2026-10-14)

Dva prolaza po metodi „Designing websites with AI": **(1) kritika**, **(2) lov na tragove generiranog UI-ja**. Pregledano iz koda, tokena i strukture komponenti. Aplikacija nije pokretana. Sve brojke dolaze iz `grep`-a po `frontend/src` na današnji dan. Stol za kartanje nije u opsegu (pregledava ga drugi agent), osim kad dijeli komponentu s ekranom koji jest u opsegu.

**Što ne mogu provjeriti:** stvarni izgled plakata koje korisnici učitavaju, kako se `bg-cards-faded.png` čita iza sadržaja, zamućenje (`backdrop-filter`) na slabijim Android uređajima, preset avatare, crtež logotipa (`bela-turniri-symbol.svg` nisam otvarao), i kakav je dojam dok se lista skrola. Sve što kažem o „dojmu" moja je procjena, a ne mjerenje.

Izvori pravila: `THEME.md`, `game/DESIGN.md`, `frontend/src/system.ts`, `.claude/skills/apple-look/SKILL.md` (Lens 3 i „Design improvement mode": provjera predloška, „makni jedan dodatak"), te `references/hig/branding.md` (brend se povlači pred sadržajem; brand boja ide na primarne akcije i status).

---

## 0. Teza i ono po čemu se pamti

### A — bela-turniri.com
**Teza koju kod implicira:** „oglasna ploča kafića, ali uredna". Papir („Pergament" #F7F2E9), filc zelena (#2E6343) i brojke u JetBrains Monu. To je dobra i specifična polazna točka.
**Presuda:** stranica ima **paletu, ali nema tezu**. Paleta je odluka, a kompozicija nije. Svaki ekran slaže iste dijelove: obrubljenu karticu, ikonu ispred VELIKIM SLOVIMA ispisane oznake i vrijednost u `sm`. Gornji dio tipografske ljestvice ne postoji. `textStyle="display"` i `"title"` definirani su u `system.ts`, a koriste se **0 puta**. `h1` turnira na desktopu ima 14 px.
**Po čemu se pamti:** po **pločici s datumom na plakatu** (PON / 03 / KOL u `ListingCard`). To je jedini element koji je izmišljen za ovaj proizvod, a ne preuzet iz knjižnice. Sve ostalo pamti se po tuđim plakatima, dakle po sadržaju korisnika, a ne po dizajnu.
**Provjera predloška (apple-look Lens 3):** krem podloga, topli tan (#A9713C) i narančasti „live" (#C4661C) opasno su blizu prvog predloška („warm cream + terracotta accent"). Spašavaju je filc zelena kao jedini akcent i grotesk umjesto serifa. Ne dodajte više tople boje.

### B — Belot Games (ekrani izvan stola) i blok
**Teza lobbyja**, zapisana u `game/DESIGN.md` §1–2: „kao bela.fun, samo bolje". To je **izvedena teza po definiciji**. Lobby je lista kartica soba sa značkama i fiksnim zelenim CTA-om, točno uzorak koji je dokument preuzeo. Vidljivog naslova nema (`h1` je `VisuallyHidden`, `GameLobbyPage.tsx` ~455), pa je naslov stranice **ime samog igrača** (`fontSize lg/xl`).
**Po čemu se pamti:** lobby po ničemu. Cijelu osobnost nosi stol.
**Blok** je jedini dio obaju proizvoda s pravom tezom: **„papirnati blok za šankom, ali bez računanja"**. Ogroman rezultat u monu (`BlokHeader.tsx:145`, `clamp(2.75rem, 15cqi, 4.5rem)`), tipkovnica i dva stupca. **Po tome se pamti, i to je najjači tipografski trenutak u cijelom repozitoriju.** Slaba mu je točka boja strana (vidi C2).

---

## 1. PROLAZ 1 — Kritika

Format: **Što** (datoteka i vrijednosti) → **Zašto** → **Popravak** (Chakra v3). Težina: H/M/L.

### Tipografija i hijerarhija

**T1 — H — Ljestvica iz THEME.md nije uključena.**
Što: `system.ts` definira `textStyles` `display`, `title`, `heading`, `body`, `label`, `caption`, `numeric`, `numericSm` i `monoLabel`. Upotreba u `.tsx`: **samo `textStyle="mono"` × 5**. Raspodjela `fontSize`: `sm` 341, `xs` 241, `2xs` 96, `md` 31, `lg` 24, `2xl` 10, `xl` 9, `3xl` 3, plus `9px` × 8 i `10px`/`11px` × 14. **Oko 89 % (703 od 786) svih deklaracija je ≤ 14 px.**
Zašto: hijerarhiju nose veličina i rez. Kad je gotovo sve `sm`/`xs`, oko nema gdje sletjeti, a Bricolage (55 upotreba `fontFamily="heading"`) nikad ne dobije veličinu na kojoj mu se vidi karakter.
Popravak: `textStyle` umjesto ručnih `fontSize`/`fontWeight`/`letterSpacing` trojki. `h1` ekrana → `textStyle="title"`, nadnaslov → `textStyle="caption"`, cijena i rezultat → `textStyle="numeric"`/`"numericSm"`. Ručni `fontSize` na naslovima zabranite pravilom za lint ili u reviewu.

**T2 — H — Naslov turnira ima 14 px.**
Što: `TournamentSidebar.tsx:203–205`, `<Heading as="h1" size="sm">` (Chakra `sm` = 0.875rem). Mobilna traka koristi `size={name.length > 34 ? "sm" : "md"}` (`:287`, 14/16 px). `ProfileHeader.tsx:146/196` daje imenu profila `sm`/`md`. Na početnoj nema ni `h1` ni naslova „Nadolazeći", a „Završeni turniri" dobiva `Heading size="lg"` (`TournamentsPage.tsx:1554`).
Zašto: najvažnija riječ na stranici ima veličinu tijela teksta. Na početnoj je hijerarhija obrnuta: arhiva viče, a ono zbog čega ljudi dolaze šuti.
Popravak: `textStyle="title"` (28 px desktop, `2xl` mobitel) na `h1` turnira i profila. Dugačka imena rješavajte s `lineClamp={2}` i `textWrap="balance"`, ne smanjivanjem fonta. Na početnoj „Završeni" spustite na `textStyle="heading"`, a nadolazećima dajte vlastiti naslov (`caption` nadnaslov + `title`).

**T3 — M — Previše sitnog teksta i VERZALA.**
Što: `fontSize="9px"` u `MobileTabBar.tsx:55`, `NewBadge.tsx:36`, `Seat.tsx:750`, `TableHeader.tsx:279/320`, `ScoreBoard.tsx:398`, `BiddingPanel.tsx:92`, `TrickHistory.tsx:160`. `2xs` (10 px) × 96. `textTransform="uppercase"` × 82.
Zašto: 9–10 px u verzalu s razmakom 0.1em nije čitljivo kod najveće sistemske veličine teksta. Kad je svaka oznaka nadnaslov, nadnaslov više ništa ne znači („Does structure encode information?", Lens 3).
Popravak: donja granica `11px` (`monoLabel`). Verzal samo kroz `textStyle="caption"` i najviše jednom po bloku.

**T4 — M — Novac i vrijeme u detaljima turnira nisu mono, a euro ima ikonu dolara.**
Što: `DetailTile.tsx` vrijednost je `fontSize="md" fontWeight="medium"` (Instrument Sans). `DetailsSection.tsx:261–281` stavlja `FiDollarSign` na kotizaciju i repasaž, a `CreateTournamentPage.tsx:819` stavlja `GroupHeading icon={<FiDollarSign />}`. Valuta je posvuda EUR.
Zašto: THEME kaže „Brojke: JetBrains Mono, rezultati, cijene, vrijeme, datumi". Na kartici liste cijena **jest** mono (`ListingCard`, `fontSize lg mono brand.fg`), pa na detalju ista cijena izgleda kao drugi podatak. Ikona dolara uz € je greška u sadržaju.
Popravak: vrijednost u `DetailTile` za brojke → `textStyle="numericSm"` (ili `numeric` za kotizaciju). Makni `FiDollarSign` sva tri puta, ne zamjenjuj ga `FiEuro`. Oznaka „Kotizacija" je dovoljna.

### Boja

**C1 — H — „Igra se" ima tri boje, ponekad dvije u istoj kartici.**
Što: `TournamentStatusPill` daje stanju STARTED `colorPalette="brand"` (`TournamentSidebar.tsx:73`). Na `ListingCard` je „live" točka `#E58A45`. U `RoomListItem.tsx:139` obrub `live/60` znači PLAYING. U `GameLobbyPage.tsx` `ActiveGameCard`: obrub je `live` za PLAYING (`:71`), a značka **u istoj kartici** `colorPalette="green"` (`:86`, a `green` je teal „plaćeno/uspjeh").
Zašto: jedna boja mora značiti jednu stvar (Lens 3, `color.md`). THEME mapira „badge Igra se" na `--live`. Zelena na STARTED turniru čita se kao „prijave otvorene" (THEME: `brand-subtle`/`brand-fg`).
Popravak: stanje u tijeku posvuda `colorPalette="orange"` (koji `system.ts` već preusmjerava na `live`): `TournamentStatusPill.started`, `ActiveGameCard` značka. Brand na statusu ostaje samo za „prijave otvorene".

**C2 — H — MI/ONI ima tri različita para boja.**
Što: stol `TEAM = { us: "brand.fg", them: "tan" }` (`tableStyles.ts:14`). Blok `SIDE_PALETTE = { us: "green", them: "red" }` (`blokSide.ts:29`), odnosno teal i crvena za grešku. `GameOverDialog` `Side` boji **pobjednika** u `brand.fg` bez obzira na tim, pa je pobjeda protivnika zelena. `RoomListItem.tsx:216` podvlači parove s `TEAM.us/them`, ali „us" je tamo **domaćinov par**, a ne gledatelj. `game/DESIGN.md` §6.1 još uvijek tvrdi `brand.300` / `#d9a521`, pa je i dokumentacija zastarjela.
Zašto: isti pojam u dva proizvoda, a igrač prelazi iz bloka u igru istog dana. Crvena za „ONI" u bloku znači da je protivnikov rezultat „greška". Komentar u `blokSide.ts` kaže da je to vlasnikov izbor (2026-09-21), pa je **ovo kompromis, ne bug**.
Popravak (prijedlog vlasniku): `SIDE_PALETTE.them = "purple"`. `system.ts` već preusmjerava `purple` na `tan`, pa je to izmjena jednog retka i blok dobiva isti par kao stol. U `GameOverDialog` boja ide po timu (`TEAM[side]`), a pobjedu nosi rez i veličina. U lobbyju podcrtavanje parova neka bude neutralno (`border.emphasized`), jer „mi" još ne postoji. Ažurirati DESIGN.md §6.1.

**C3 — M — Na karti „daleko" znači „opasnost".**
Što: `MapPage.tsx:69–71`: ovaj tjedan `#1F6F63` (ok/teal), sljedeći `#B88A24` (gold), kasnije `#B8423C` (red).
Zašto: vrijeme do događaja je uređena veličina i treba je kodirati jednom nijansom različite svjetline. Crvena viče „greška" na turniru za tri tjedna, a zlatna je u igri rezervirana za zvanja i djelitelja.
Popravak: rampa jedne nijanse `brand.solid` → `brand.400` → `gray.400`, pa najbliži turnir ima najjaču oznaku. Literale zamijeniti tokenima.

**C4 — M — Status točke na kartici liste su dvije gotovo iste zelene.**
Što: `ListingCard.tsx` `STATUS_DOT`: `soon #79C08F`, `upcoming #DDE9DC`, na podlozi `rgba(42,33,26,.72)`. Iste vrijednosti su tvrdo upisani heksi iz tamne teme.
Zašto: komentar priznaje da su „sad obje zelene". Razliku nosi tekst, a točka je ukras.
Popravak: točku zadržati samo za `live` (pulsirajući `LiveDot` je već tu), a za ostale je ukloniti.

**C5 — L — Završene kartice blijede cijele.**
Što: `ListingCard` `css={{ filter: "grayscale(0.55)", opacity: 0.86 }}` na cijeloj kartici.
Zašto: THEME, „Provjere prije mergea": „Nijedan tekst ne smije koristiti `opacity`". Ovdje blijedi i ime pobjednika.
Popravak: `grayscale` samo na `<Poster>`, a tekst ostaje u punom tonu.

**C6 — L — Narančasta značka za „Bez zvanja" i minimalni postotak** (`RoomListItem.tsx:181/188`).
Popravak: `colorPalette="gray"`, jer narančasta je „igra se".

### Oblik, razmak, površine

**S1 — H — Devet radijusa, a tokeni l1/l2/l3 su u manjini.**
Što: `rounded="full"` 169, `xl` 114, `md` 97, `lg` 66, **`l2` 40, `l3` 22**, `2xl` 17, `sm` 10, `xs` 1, `"4px"` 1. Kartica ima 16 px u `SectionCard` (`rounded="xl"`), 16 px u `ListingCard`, 12 px u `DetailTile` stacked (`lg`), 10 px u inline varijanti (`md`) i 20 px u `EmptyState` pločici i `CreateGameDialog` (`2xl`).
Zašto: `system.ts` (komentar „Corners") kaže da nijedan poziv ne treba `rounded`. Praksa je obrnuta, pa ugniježđene plohe imaju radijuse koji se ne slažu i sve izgleda „zaobljeno" bez sustava.
Popravak: kartica/dijalog `l3`, kontrola/redak `l2`, kvačica/swatch `l1`, pilula `full`. Kodemod `rounded="xl"` → `"l3"`, `"md"|"lg"` → `"l2"`, a `2xl` samo za sheet (`roundedTop`).

**S2 — M — Nema makro ritma.**
Što: `gap="2"` 351, `"3"` 201, `"1"` 101, `"1.5"` 91, `"4"` 84, **`"6"` 11, `"8"` 1**. U `DetailsSection.tsx` tri reda pločica su `gap="3"`, a razmak među njima je također `gap="3"`.
Zašto: kad je razmak unutar grupe jednak razmaku među grupama, grupe nestaju (Gestalt blizine). Stranica izgleda kao jedan dugi popis.
Popravak: dvije razine. Unutar grupe `2`/`3`, među sekcijama `{ base: "6", md: "10" }`. Sekcije odvajati razmakom, ne novom karticom.

**S3 — M — Tri razdvajanja na jednoj plohi.**
Što: `SectionCard` ima `borderColor="border.emphasized"` + `shadow="sm"` (Chakra stock, a ne THEME `card`) + `bg="bg.panel"` + `rounded="xl"`. Isti klon je u `CreateTournamentPage.tsx:97`, `BracketSection.tsx:249/525`, `PublicProfilePage.tsx:367` i `ProfileHeader.tsx:189`.
Zašto: obrub, sjena i ispuna rade isti posao. THEME za karticu kaže `--bd` + `--sh-card`.
Popravak: `borderColor="border"` + `shadow="card"`, ili samo hairline bez sjene u formama. Pet lokalnih kopija zamijeniti s `SectionCard`.

**S4 — L — Skeleton skače.** `ListingCardSkeleton` plakat je `base: "150px"`, a kartica `118px` (`ListingCard.tsx`). Popravak: ista vrijednost `{ base: "118px", md: "170px" }`.

### Kompozicija

**P1 — H — Detalji turnira su mreža od 10–14 jednakih pločica.**
Što: `DetailsSection.tsx` slaže `DetailTile` (ikona 13 px + VERZAL oznaka `2xs` + vrijednost `md`): organizator, kontakt, datum, vrijeme, parovi, kotizacija, repasaž, repasaž 2, „repasaž do", nagrade… Četiri imaju `accent` traku od 3 px.
Zašto: sve ima istu težinu, pa telefon organizatora vrijedi koliko i datum. Ikona + nadnaslov + vrijednost u pločici je najčešći generirani uzorak za „info panel".
Popravak: **list s činjenicama**. Na vrhu jedan redak `textStyle="title"`: „sub 18. 10. · 18:00" (mono). Ispod mjesto kao link na kartu. Zatim `<dl>` s dva stupca (oznaka `fg.muted` lijevo, vrijednost `numericSm` desno) i hairlineovima `border.subtle` između redaka. Bez ikona i bez traka. Kontakt ide na dno kao jedan redak s pozivom.

**P2 — H — Kartica turnira nosi osam slojeva informacija.**
Što (`ListingCard.tsx`): pločica s datumom, status pilula i pilula s vremenom (tri prekrivača s `blur(6px)` na plakatu), naziv, mjesto + udaljenost, „Popunjenost" + brojevi + traka, `RulesChipLine`, pa podnožje s kotizacijom i repasažom.
Zašto: na 118 px plakata stoje tri plutajuća elementa. „Popunjenost" je izrečen tri puta (oznaka, `12 / 32`, traka).
Popravak (oduzimanje): vrijeme ide **u pločicu s datumom** kao četvrti redak (`18:00` mono), pa pilula s vremenom nestaje. Makni oznaku „Popunjenost", a `12/32` stavi desno od trake. Status pilula ostaje samo za `live` i `full`. „Uskoro" i „nadolazeći" su očiti iz datuma.

**P3 — M — Zamjena za plakat ima četiri ukrasna sloja.**
Što: `linear-gradient(135deg, brand.solid, brand.800)` + `radial-gradient` „spotlight" + `BrandMark` zarotiran −12° na 14 % + `textShadow`.
Popravak: ravni `bg="brand.solid"` (filc), naziv u `heading` fontu `brand.contrast`, i jedan znak boje (motiv 2) u kutu umjesto logotipa.

**P4 — M — Na desktopu je u bočnoj traci turnira red od pet okruglih outline ikona.**
Što: `TournamentChrome.tsx` `iconActions` sadrži Share, Kalendar, QR, Konobar i Prijava, sve `IconButton variant="outline" rounded="full"`. Na mobitelu su iste stvari u `Menu`.
Zašto: generička mreža ikona bez oznaka, a „prijavi turnir" ima istu težinu kao „podijeli".
Popravak: Share kao jedini gumb s tekstom, a ostalo u isti `Menu` kao na mobitelu.

**P5 — M — Početna nema naslov i počinje alatnom trakom.**
Što: `TournamentsPage.tsx:844–`, prvi element je traka za pretragu.
Popravak: `caption` nadnaslov („Nadolazeći · 14") + `title`, bez hero sekcije. Jedan redak, ne banner.

**P6 — M — Kartica sobe u lobbyju je juha od znački.**
Što: `RoomListItem.tsx:177–211`: do četiri `Badge size="sm" variant="subtle"` (cilj mono, zvanja, način završetka, min. %), uz ime, avatare i status.
Popravak: cilj kao velik mono broj lijevo, poput broja stola (motiv 3: `1001`, `numeric`). Ostala pravila u jednom retku `fg.muted` teksta odvojenom s `·`, bez znački.

**P7 — M — Kraj partije stane u dijalog od 320 px.**
Što: `GameOverDialog.tsx:72` `maxW={{ base: "92%", sm: "xs" }}`, rezultat `3xl`, opis „Bravo, izgleda da si pravi bela majstor!" / „Više sreće drugi put!".
Zašto: vrhunac 20 minuta igre ima težinu toasta, a tekst je generički.
Popravak: rezultat u `textStyle="display"` mono (40 px+), boje po timu (C2). Opis ukloniti, jer naslov (Pobjeda/Poraz) već kaže sve. Dva gumba: „Nova partija" (primarni) i „Natrag".

**P8 — L — Retci kao kartice u dijalozima igre.**
Što: `CreateGameDialog.tsx:81/101/112/130/189` i `GameSettingsSheet.tsx:153/185`: `HStack minH="44px" px="3" py="2" rounded="lg" bg="bg.subtle" borderWidth="1px"`, pet do sedam puta po dijalogu.
Popravak: jedna lista s hairlineovima (`borderTopWidth="1px" borderColor="border.subtle"`), bez ispune i radijusa po retku.

**P9 — M — Admin analitika je mreža od 12 jednakih KPI pločica.**
Što: `AdminGameAnalyticsTab.tsx:12` `Stat` (veliki mono broj iznad male oznake) × 12, u mreži 2/5 stupaca. Postotak dovršenosti, jedini omjer koji nešto znači, skriven je kao `hint`.
Popravak: jedna rečenica na vrhu („Dovršeno 74 % od 312 partija, 9 u tijeku"), pa tablica s desno poravnatim mono brojevima. KPI pločice samo za 1–2 broja.

### Slike

**I1 — M — Pozadina s kartama iza svakog ekrana.**
Što: `AppBackground.tsx`, `bg-cards-faded.png`, `opacity {base: 1, _dark: .7}`, fiksno, na **svim** rutama uključujući pravne stranice, forme i admin.
Zašto: motiv je iz proizvoda (dobro), ali je potrošen kao tapeta, pa ne znači ništa. THEME `--art-opacity` je mišljen za **stol**.
Popravak: prikazivati samo na `homePath`, praznim stanjima i lobbyju (prop ili ruta), a drugdje ništa.

**I2 — L — Plakati.** Na listi je portretni A3 plakat sveden na gornjih 118 px (`objectPosition="top center"`), što je ispravan kompromis. Na detalju je plakat prikazan cijeli (`objectFit="contain"`), što je dobro. Bez izmjene.

**I3 — ne mogu provjeriti:** preset avatare i stil `BrandMark`.

### Interakcije i animacija

**M1 — M — Beskonačan puls na gumbu za dijeljenje u bloku.** `BlokPage.tsx:1038`, `linkPulse 1.8s ease-in-out infinite`. Zašto: trajno kretanje na ekranu koji leži na stolu cijelu večer. Popravak: jedan puls (`1` iteracija) kad veza nastane, i ništa poslije.

**M2 — M — Belot slavlje u bloku slaže desetak beskonačnih slojeva.** `BelotShowcase.tsx` (aurora A/B, zrake rotacija + puls, žeravica, duh, sjaj, sjena, valovi slova, svjetlucanje, njihanje lepeze), 7,6 s. Blok pritom izmišlja boju (`randomSuit()`) za ruku koju nije vidio. Owner je to tražio (2026-09-20). Popravak (oduzimanje): lepeza + riječ „BELOT" + jedan zlatni prsten, a zrake, auroru i žeravicu maknuti. U bloku umjesto karata neke boje prikazati **broj** (`1001` u `display`), jer blok zna samo to.

**M3 — L — Preset podizanje kartica.** `ListingCard` i `RoomListItem` imaju `_hover translateY(-2px)` + `shadow raised`. Prihvatljivo je, ali neka bude u jednom tokenu (recept), a ne kopirano.

### Mobitel

Ovo je najjači dio rada. `StickyPageHeader` (full-bleed bez `100vw`), `SHORT_LANDSCAPE` na svim gustim ekranima, kartica od 118 px kako bi se vidjele dvije i blok točne visine bez skrolanja stranice. **Mobitel je doista vlastita kompozicija.** Slabe točke su sitni tekst (T3) i pilule u traci sekcija turnira. Odvojeno ne mogu provjeriti kako `MobileTabBar` disk „Igraj" izgleda kad je igra ugašena.

---

## 2. PROLAZ 2 — Tragovi generiranog UI-ja

| Znak | Gdje (brojke) | Presuda |
|---|---|---|
| **Sve je zaobljena kartica** | `Card.Root`: AdminDashboardTab 12, BracketSection 10, PublicProfilePage 4. `SectionCard`: RulesDocument **7**, DetailsEditForm 4. Obrubljene plohe (`borderWidth="1px"`): AdminDashboardTab 16, MapPage 9, RoomPanel 9. Raw `rounded` xl/lg/md/2xl: **294** prema l2/l3 **62** | Da. Pravila turnira su sedam kartica jedna ispod druge, a dokument treba biti dokument. |
| **Isti razmak među sekcijama** | `gap` 0–4 je 909 od 936 vrijednosti. `gap="8"` se javlja jednom | Da (S2). |
| **Previše zaobljenih pravokutnika** | `DetailTile` × 10–14, `RoomPanel` sjedala `rounded="xl" bg="bg.subtle"` (`:176`), retci u dijalozima (P8), `Stat` × 12 | Da. |
| **Staklo i gradijenti kao ukras** | `backdrop-filter` u: ListingCard × 3 **po kartici** (12+ kartica = 36+ zamućenih slojeva na listi), RoundEntrySheet `Drawer.Backdrop blur(4px)`, CreateTournamentPage `glass.panel`. **`GLASS` u `tableStyles.ts:31` je `bg.panel` (neprozirno) + `blur(12px)`**, pa zamućenje ne radi ništa osim što troši GPU, a DESIGN.md §6.6 opisuje neki drugi `GLASS` (`brand.950/72`). Gradijent + reflektor u zamjeni za plakat (P3) | Da. Pravilo „glass samo za materijal koji lebdi" (system.ts) krši se na tri mjesta. |
| **Generička mreža ikona** | Bočna traka turnira, pet okruglih outline ikona (P4). `EmptyState` = ikona u `rounded="2xl" bg="brand.subtle"` pločici, centrirana (generički uzorak praznog stanja) | Da. |
| **Sve centrirano** | `EmptyState`, `GameOverDialog`, `CreateGameDialog` naslov (`textAlign="center"`) | Djelomično. Liste i forme su lijevo poravnate. |
| **Simetrija bez napetosti** | Detalji: 2 + 2 + N pločica u jednakim stupcima. Admin: 2 × 5 | Da. |
| **Stock hero** | Zamjena za plakat (gradijent + logo pod kutom + naslov u sredini). Pločica s datumom NIJE stock, nju zadržati | Djelomično. |
| **Nepotreban tekst** | „Popunjenost" uz traku i brojeve, „Pobjednik nije upisan" na svakoj završenoj kartici bez pobjednika, „kotizacija" mala oznaka uz cijenu (može ostati), „Bravo, izgleda da si pravi bela majstor!" | Da, malo. |
| **Preset animacije** | `RoomListItem` ulaz s prebačajem `scale(1.005)` i `badgePop` 1.12, hover lift, beskonačni puls (M1), belot slojevi (M2) | Lobby animacije su odmjerene (DESIGN.md „Tri blage animacije"), a problem su M1 i M2. |

**„Makni jedan dodatak" (Lens 3):**
- **A:** `accent` traka na `DetailTile` i `AppBackground` na ne-početnim rutama.
- **B lobby:** red znački na kartici sobe.
- **Blok:** beskonačni puls veze. Ništa više, jer blok je već vitak.

---

## 3. TOP 5 promjena (najveći vizualni učinak)

| # | Promjena | Napor | Datoteke |
|---|---|---|---|
| 1 | **Uključiti tipografsku ljestvicu.** `h1` turnira i profila → `textStyle="title"`, početna dobiva naslov nadolazećih i stišava „Završene", novac/datum/vrijeme → `numeric`/`numericSm`, nadnaslovi → `caption`, donja granica 11 px, makni `FiDollarSign` | **S–M** | `components/TournamentSidebar.tsx`, `pages/profile/ProfileHeader.tsx`, `pages/TournamentsPage.tsx`, `components/DetailTile.tsx`, `pages/tournament/sections/DetailsSection.tsx`, `pages/CreateTournamentPage.tsx`, `game/components/GameOverDialog.tsx`, `components/MobileTabBar.tsx`, `components/NewBadge.tsx` |
| 2 | **Jedna boja po značenju u oba proizvoda.** „Igra se" = `live` posvuda, MI/ONI = brand/tan i u bloku (`purple` → tan je već mapiran), GameOver po timu, pinovi na karti u jednoj nijansi, narančasta samo za live | **S** | `components/TournamentSidebar.tsx` (`TournamentStatusPill`), `game/pages/GameLobbyPage.tsx:86`, `game/components/RoomListItem.tsx`, `blok/components/blokSide.ts`, `game/components/GameOverDialog.tsx`, `pages/MapPage.tsx:69–71`, `components/ListingCard.tsx` (`STATUS_DOT`), `game/DESIGN.md` §6.1 |
| 3 | **Detalji turnira: od mreže pločica do lista s činjenicama.** Datum i vrijeme kao `title` redak, `<dl>` s hairlineovima, bez ikona i traka | **M** | `pages/tournament/sections/DetailsSection.tsx`, `components/DetailTile.tsx` |
| 4 | **Dijeta radijusa i površina.** Raw `rounded` → `l1/l2/l3/full`, jedna granica po plohi (`border` + `shadow="card"`), pet klonova `SectionCard`-a u jedan, `GLASS` bez lažnog zamućenja, `AppBackground` samo na početnoj, lobbyju i praznim stanjima | **M** (kodemod + pregled) | `src/system.ts`, `components/SectionCard.tsx`, `components/ListingCard.tsx`, `components/EmptyState.tsx`, `components/AppBackground.tsx`, `pages/CreateTournamentPage.tsx:97`, `pages/tournament/sections/BracketSection.tsx`, `pages/PublicProfilePage.tsx`, `game/components/{RoomPanel,CreateGameDialog,GameSettingsSheet,tableStyles}.ts(x)` |
| 5 | **Oduzimanje na dvije glavne kartice.** `ListingCard`: vrijeme u pločicu s datumom, bez pilule s vremenom i bez oznake „Popunjenost", status samo live/puno, ravna zamjena za plakat. `RoomListItem`: cilj kao veliki broj stola, pravila u jednom retku teksta, bez znački | **M** | `components/ListingCard.tsx`, `components/listingShared.ts`, `game/components/RoomListItem.tsx` |

Redoslijed: 2 → 1 → 4 → 5 → 3 (prvo značenje, pa ljestvica, pa oblik, pa kompozicija).

---

## 4. Tri motiva iz samog proizvoda (umjesto ukrasa)

### Motiv 1 — **Blok-stupac** (MI | ONI)
Dva stupca, okomita linija u sredini, mono tabularni brojevi, zbroj ispod crte. Tako izgleda papirnati blok na stolu u kafiću, a digitalni blok je već najjači ekran u repozitoriju.
**Gdje se ponavlja:** redak meča u Ždrijebu (`MatchRow.tsx`, umjesto dvije pilule i `:`), `DealSummary`, `GameOverDialog`, poredak (`Standings`), usporedba u admin analitici. **Zamjenjuje:** pločice, značke i KPI kartice. Bez kutija, samo linija i brojke.

### Motiv 2 — **Četiri znaka mađarica** (srce, zvono/bundeva, list, žir)
Jedina ornamentika u sustavu. Mađarice su zadani špil (DESIGN.md §2.1), a znakovi već postoje kao komponente (`SuitGlyph`, `DeckSuitIcon`).
**Gdje se ponavlja:** četiri koraka čarobnjaka za turnir (4 koraka, 4 boje, a čarobnjak je stvarno slijed, pa redni znak govori istinu), prazna stanja (umjesto Feather ikone u zelenoj pločici), zamjena za plakat (jedan znak u kutu umjesto zarotiranog logotipa), `SuitSpinner` (već je ovaj motiv). **Zamjenjuje:** `FiCalendar`/`FiDollarSign`/`FiGift` ikone uz naslove grupa i `AppBackground` tapetu.

### Motiv 3 — **Pločica** (broj stola)
Papirnata pločica s datumom na plakatu (PON / 03 / KOL) jedini je izvorni element stranice. U kafiću je isti predmet **broj stola** na turniru.
**Gdje se ponavlja:** broj stola i runde u Ždrijebu („R3 / 07"), cilj na kartici sobe (`1001`), šifra sobe (`5810`), poveznica blok → stol. Uvijek ista anatomija: `monoLabel` gore, `numeric` u sredini, `caption` dolje, `l2` radijus, `bg.panel`, `shadow="card"`. **Zamjenjuje:** `Badge` s ciljem, pilulu s vremenom i chip „Runda X".

(Odbačeno: kostur ždrijeba / bracket. `RoundService.drawNextRound` ždrijeba parove iznova svake runde, uz repasaž. Fiksno eliminacijsko stablo ne postoji, pa bi crtež stabla bio laž o strukturi.)
