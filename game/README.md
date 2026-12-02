# Belot Games — igranje bele u pregledniku

Samostalan podsustav za **igranje** bele (4 igrača, 2 para, do 1001), odvojen od
organizacijskog dijela aplikacije (turniri, parovi, cjenik). Sve što je logika
igre, botovi, sobe i realtime živi ovdje u `game/`; jedino React ekrani žive u
`frontend/src/game/` jer moraju dijeliti temu, auth, router i i18n SPA-a.

```
game/
  README.md                 ← OVAJ DOKUMENT je ugovor. Pravila, arhitektura, odluke.
  package.json              npm workspaces (packages/*), scripts: test / typecheck / dev:server
  tsconfig.base.json
  packages/
    protocol/   @bela/protocol  — tipovi poruka klijent⇄server + view modeli (zero deps)
    engine/     @bela/engine    — čista pravila bele: špil, dijeljenje, zvanje aduta,
                                  zvanja, štihovi, bodovanje, state machine (zero deps,
                                  deterministički uz seeded RNG, redaktirani pogled po sjedalu)
    bots/       @bela/bots      — strategije botova nad engine API-jem (zero deps)
    server/     @bela/server    — Node WebSocket server: lobby, sobe, sjedala, botovi,
                                  timeri, reconnect, Firebase auth. Autoritativan.
frontend/src/game/            — React: lobby, soba, stol, ruka, animacije, hooks (UI)
```

Runtime: Node ≥ 22, TypeScript, ESM. `engine`/`protocol`/`bots` **nemaju runtime
dependencyja** i frontend ih uvozi izravno iz izvora preko Vite aliasa
(`@bela/engine` → `game/packages/engine/src/index.ts`). Zato moraju poštovati
frontendov `erasableSyntaxOnly`: **bez `enum`, bez parameter properties,
bez namespace-a** — koristi `as const` objekte i union tipove.

Portovi (shema projekta "85"): game server **8285**. Javna WS putanja
`/ws/game` (Caddy u produkciji, Vite proxy u devu → `ws://localhost:8285`).
Health: `GET /health` na 8285.

---

## 1. Pravila bele (hrvatska bela, 4 igrača) — NORMATIVNO

Engine implementira **točno ovo**. Tamo gdje postoje varijante, odabir je
naveden i ne mijenja se bez izmjene ovog dokumenta.

### 1.1 Karte i igrači
- 32 karte, 4 boje × 8 vrijednosti. Boje (hrvatski nazivi, francuski simboli za
  render): `HERC` ♥, `KARA` ♦, `PIK` ♠, `TREF` ♣. Vrijednosti:
  `7, 8, 9, 10, J (dečko), Q (dama), K (kralj), A (as)`.
- Sjedala `0..3`. **Timovi: sjedala 0 i 2 = tim A, sjedala 1 i 3 = tim B.**
- Redoslijed poteza: `next(seat) = (seat + 1) % 4`. Vizualni smjer (u
  smjeru suprotnom od kazaljke, kako se bela igra) je stvar UI-a, ne enginea.
- Djelitelj (`dealer`) rotira: prva podjela nasumični djelitelj, zatim
  `next(dealer)`.

### 1.2 Dijeljenje i zvanje aduta
1. Špil se miješa **seeded RNG-om** (engine je deterministički za dani seed).
2. Svakom igraču se podijeli **6 karata** (3+3). Preostalih 8 čeka.
3. **Zvanje aduta** kreće od `next(dealer)` i ide redom. Igrač bira jednu od 4 boje
   ili kaže **"dalje"**. Prvi koji zove postavlja adut — nema nadmetanja.
4. Ako sva trojica kažu dalje, **djelitelj mora zvati** ("mus") — ne može reći dalje.
5. Tim igrača koji je zvao = **zvao je** (`callerTeam`). On mora "proći" (v. 1.6).
6. Nakon zvanja svakom se podijele **još 2 karte** (ukupno 8). Talona nema.

**Belot (osam karata iste boje).** Kad su podijeljene zadnje dvije karte,
engine provjerava drži li jedan igrač svih osam karata jedne boje. Takav belot
odmah završava partiju prije prvog štiha: njegovu timu upisuje se puni
`targetScore` (163/501/701/1001), drugom timu 0. Nije obično zvanje, ne ovisi o
postavkama `noDeclarations` ni `allowBela`, a zvač i odabrani adut ne mogu ga
poništiti. Miješanje ostaje jednoliko i nema umjetno povećane šanse; ishod je
samo prirodno vrlo rijedak. Engine emitira `BELOT`, `DEAL_SCORED` i `GAME_OVER`.

### 1.3 Rang i vrijednost karata
| | Adut (redoslijed, jačina) | Ne-adut |
|---|---|---|
| Jačina | J > 9 > A > 10 > K > Q > 8 > 7 | A > 10 > K > Q > J > 9 > 8 > 7 |
| Bodovi | J 20, 9 14, A 11, 10 10, K 4, Q 3, 8 0, 7 0 | A 11, 10 10, K 4, Q 3, J 2, 9 0, 8 0, 7 0 |

Zbroj svih bodova u kartama = **152**, + **10 za zadnji štih** = **162** po podjeli.

### 1.4 Zvanja (deklaracije)
Engine **automatski detektira i prijavljuje** sva zvanja iz ruke od 8 karata
(nema ručnog biranja — odluka za online igru; izbjegava dodatni UI korak).

| Zvanje | Bodovi |
|---|---|
| 4 dečka (J) | 200 |
| 4 devetke | 150 |
| 4 asa / 4 desetke / 4 kralja / 4 dame | 100 |
| Niz od 5+ u boji (`7-8-9-10-J-Q-K-A` redoslijed) | 100 |
| Kvarta (niz 4) | 50 |
| Terca (niz 3) | 20 |
| **Bela** (K + Q u adutu) | 20 |

Pravila:
- Niz koristi **prirodni** redoslijed `7 8 9 10 J Q K A` (ne adutski).
- Ista karta može biti i u nizu i u "četiri iste" — oboje vrijedi.
- Nizovi u istoj boji se ne preklapaju: najdulji mogući niz se uzima; niz od 8 = 100.
- **Samo tim s najjačim pojedinačnim zvanjem boduje sva svoja zvanja**; sva zvanja
  drugog tima propadaju. Usporedba: veći bodovi > ; kod jednakih bodova niz s
  višom najvišom kartom > ; ako je i to jednako, pobjeđuje igrač **bliži
  `next(dealer)`** u redoslijedu poteza (tj. tko je "prije na redu").
  "Četiri iste" vs niz iste vrijednosti (100): četiri iste pobjeđuju.
- **Bela se boduje** timu koji je drži, neovisno o gornjoj usporedbi, i ne
  sudjeluje u usporedbi "najjače zvanje". **Ali se ne prijavljuje sama** — v.
  "Bela je izbor" niže.
- Zvanja se računaju i otkrivaju **nakon izbora aduta i dijeljenja 8 karata**,
  prije prve odigrane karte (`DECLARATIONS_REVEALED`) — ali tek **po isteku
  prozora za zvanja** (niže). Poslužitelj tijekom početnog prikaza blokira
  igrače i botove (`declarationsPending`, `declarationsMs` 5 s; kad nitko nema
  zvanja samo `declarationsNoneMs` 2 s), a zatim
  pokreće puni timer prvog poteza. Gumb „Zvanja” ponovno otvara zvanja
  trenutačne podjele, uključujući nakon ponovnog povezivanja.

**Prozor za zvanja — NORMATIVNO (2026-10-08).** Uspješno zvanje aduta (bez
belota, s uključenim običnim zvanjima) ne otvara igru odmah nego fazu
**`DECLARING`**: `declaringMs` (6,5 s, §3.1; od toga je pitanje na ekranu
`declarePromptMs` = 4 s, ostatak klijent troši na vlastitu animaciju zvanja
i talona) u kojima svako sjedalo može
**isključiti prijavu vlastitih zvanja** za tu podjelu. Razlog je isti kao kod
bele: na podjeli koju zvačev par gubi svi bodovi idu protivniku, pa je
otkrivena terca 20 poklonjenih bodova.
- **Zadano = prijavljuje.** `state.declaring[seat]` je `true` za sva četiri
  sjedala na početku svake podjele; šutnja prijavljuje, kao i kod bele. Botovi
  i odsutna sjedala nikad ne odgovaraju, dakle uvijek prijavljuju.
- Odgovor je akcija `DECLARE {seat, declare}` (klijent: `game.declare
  {declare}`, §3): legalna samo u `DECLARING`, idempotentna, ponovljiva —
  vrijedi **zadnji** odgovor prije isteka, pa je „isključi pa uključi” u redu.
  Nema događaja za nju: tuđi odgovor nitko ne vidi (`PlayerView.myDeclaring`
  nosi samo vlastiti).
- Istek prozora je akcija `FINISH_DECLARING` (šalje je **poslužitelj**, ne
  igrač): tek tada `findDeclarations` po sjedalu — **prazno za sjedalo koje je
  isključilo** — zatim usporedba „najjače zvanje”, `DECLARATIONS_REVEALED`,
  `phase: "PLAYING"`, vodeći prvog štiha. Isključeno sjedalo za podjelu
  jednostavno **nema** zvanja: ne boduje ih i ne sudjeluje u usporedbi; svi
  ostali se računaju normalno. Utrka na `dosta` (§1.7) pita se tu, ne na BID-u.
- U `DECLARING` **nitko nije na potezu**: `turn` je null, `legalMoves` prazan,
  `PLAY`/`BID`/`NEXT_DEAL` bacaju `BAD_PHASE`, timer poteza ne teče,
  `declarationsRevealed` je false (adut jest postavljen).
- Bez prozora: `noDeclarations` (nema što prijaviti → odmah `PLAYING`, kao
  prije) i belot (igra je gotova prije nego što se itko pita).
- UI: prozor vidi **svako** sjedalo s čovjekom, imalo zvanje ili ne (da sam
  izostanak pitanja ne oda „ovdje nema što prijaviti”), kao prekidač „Želiš li
  prijaviti zvanja?” na mjestu trake reakcija, s crticom koja prati
  `declaringUntil`; pojavi se tek kad klijentu talon sleti na ekran. Traka
  reakcija je za to vrijeme skrivena, pilula kaže „Provjera zvanja…”. Vježba
  (`@bela/bots` `botAction`) prozor zatvara odmah.

**Bela je IZBOR — NORMATIVNO (2026-09-08).** Bela se prije prijavljivala
automatski, čim igrač odigra prvu od K/Q aduta. Sada se igrača **pita**.

- **Zašto.** Na podjeli koja **pada** svi bodovi podjele idu protivnicima
  (§1.6), pa prijavljena bela znači **20 bodova poklonjenih protivniku**. Tko
  vidi da pada, želi šutjeti — i to je jedini razlog zbog kojeg pitanje postoji.
- **Pita se jednom**, kad se baca **prva** od te dvije karte, i odgovor vrijedi
  **za cijelu podjelu**. „Ne” ubija belu: druga karta se poslije igra kao svaka
  druga — ne pita se ponovno i ne boduje se ništa. (Razmotreno i odbačeno:
  pitati ponovno na drugoj karti.)
- **Bez odgovora bela SE PRIJAVLJUJE.** Istek `turnTimeoutMs` (15 s), odsutan
  igrač kojemu bot odigra potez i **svaki botov potez** stižu bez odgovora, a
  20 bodova je dobitak na velikoj većini podjela — šutnja to ne smije stajati.
  Bot uvijek zove (§5).
- **Odgovor putuje na samom potezu**, kao zastavica: engine akcija
  `{ type: "PLAY"; seat; card; bela?: boolean }`, na žici `game.play {card, bela?}`
  (§3). Nema nove faze, nema dodatnog kruga poruka i nema stanja u kojem
  poslužitelj nekoga čeka: pitanje se cijelo odvija **na klijentu, prije slanja
  poteza**, a poslužitelj vidi jedan običan potez.
- **Klijent nije mjerodavan.** Postoji li bela uopće izvodi **engine**, iz ruke,
  točno kao i dosad; zastavica belu može samo **ugasiti**, nikad stvoriti. Zato
  se `bela: true` koje ruka ne pokriva (sjedalo nema i K i Q aduta, ili karta
  nije jedna od njih) **ignorira, a ne odbija**: takva tvrdnja ionako ne bi
  ništa bodovala, a odbiti inače legalnu kartu usred štiha zbog zastale
  zastavice (stara verzija klijenta, reconnect koji je pogodio krivo) kaznilo bi
  igrača za bezopasnu tvrdnju. Isto vrijedi za `bela: false` kad nema što odbiti.
- **Odbijanje živi u stanju, ne u klijentu**: `GameState.belaRefused: Seat | null`
  (§2). Tako ga ne može uskrsnuti ni ponovno spojen klijent, ni bot na isteku
  timera, ni bot koji je trajno preuzeo sjedalo — svi vide istu mrtvu belu, tko
  god odigrao drugu kartu. Briše se s podjelom.
- **Odbijanje je tiho: nema događaja za njega.** „Sjedalo 2 nije zvalo belu” je
  ista rečenica kao „sjedalo 2 drži K+Q aduta”, a to je upravo ono što igrač
  skriva. Iz istog razloga `belaRefused` **nije u `PlayerView`** i nikad ne
  izlazi iz enginea.
- **`allowBela: false` (i `noDeclarations`) rade točno kao prije**: kad bela ne
  može bodovati, ne pita se ništa i odbijanje se ne bilježi.
- **`declarationPoints` ostaje jedan broj u oba smjera** (§2): odbijena bela u
  njemu ne postoji, prijavljena postoji, i semaforski „+x” i
  `DealScore.declarationPoints` na obračunu i dalje daju isto.
- Testovi: `packages/engine/test/game.test.ts` („bela is a choice”),
  `packages/engine/test/view.test.ts` (redakcija odbijanja),
  `packages/bots/test/heuristicBot.test.ts` (bot zove).

**Vidljivost zvanja — NORMATIVNO (2026-09-08).** Otkrivaju se **samo zvanja
para koji boduje**. Zvanja drugog para propadaju i **nikad se ne šalju ni ne
prikazuju** — ni preko `PlayerView`, ni u događaju.

| Primatelj | Što vidi |
|---|---|
| igrač čiji par **boduje** | svoja + partnerova (dakle sva zvanja svog para) |
| igrač čiji par **propada** | **samo svoja** + zvanja para koji boduje |
| gledatelj | samo zvanja para koji boduje |
| prije izbora aduta | samo svoja (gledatelj ništa) |

- **Zašto.** Tuđa terca su tri **imenovane karte ruke koja još nije odigrana**.
  Prije je `viewFor` nakon izbora aduta slao zvanja *svih* sjedala *svima*, a
  overlay ih je i crtao — besplatna informacija svake podjele. Svoja zvanja
  igrač vidi uvijek: to su njegove vlastite karte, tu nema što procuriti.
- **Redakcija je u `viewFor`** (kao i §1.8), plus u samom događaju: `game.events`
  se emitira kao **jedan isti okvir svima za stolom**, pa `DECLARATIONS_REVEALED`
  nosi `perSeat` **samo za sjedala tima koji boduje** (`Partial<Record<Seat,…>>`
  — sjedalo koje ne boduje nema unos, a ne prazan niz). Redakcija po vezi bila
  bi drugi mehanizam za isto pravilo; ovako okvir ostaje jedan i siguran za
  svakog primatelja.
- `state.declarations` i dalje drži **sve** — bodovanje ga treba (§1.6). Reže se
  samo ono što izlazi iz enginea.
- Posljedica za botove: `@bela/bots` čita `PlayerView.declarations` i time
  gubi zaključivanje o protivničkim zvanjima
  (`seatProvablyLacksTrumpJack`) kad protivnik nije bodovao — namjerno, jer
  je bot dotad znao ono što čovjek za stolom ne zna.
- Testovi: `packages/engine/test/view.test.ts` (redakcija po sjedalu, gledatelj,
  negativan slučaj „nijedna karta protivničkog zvanja nije u okviru”, te isti
  test nad `DECLARATIONS_REVEALED`).

### 1.5 Igranje štihova
Prvi štih otvara `next(dealer)`; svaki sljedeći otvara pobjednik prethodnog.
Legalan potez (`legalMoves(state, seat)`), gdje je `L` boja prve karte, `T` adut:

1. **Imaš `L`** → moraš igrati `L`, i to **jaču kartu od one koja trenutno
   drži štih** ako je imaš ("mora se ići preko") — u svakoj boji, ne samo u
   adutu, i preko vlastitog partnera. Jačina: ne-adut `7 8 9 J Q K 10 A`,
   adut `7 8 Q K 10 A 9 J`. Nemaš jaču → bilo koja karta boje `L`.
   - Ako je štih **već presječen adutom**, a `L` nije adut, obveza „preko”
     otpada (nijedna karta boje `L` ne može nadjačati adut) → bilo koja `L`.
2. **Nemaš `L`**:
   - Ako imaš adut → **moraš adutirati**, bez obzira na to tko drži štih —
     **nema iznimke za partnera** (promjena 2026-09-09; prijašnje „partner drži
     štih → bilo što” dvaput je prijavljeno kao krivo). Ako je već adut u štihu,
     moraš igrati **jači adut** ako ga imaš, inače bilo koji adut (i manji).
   - Ako nemaš adut → bilo što.

Pobjednik štiha: najjači adut ako ima aduta; inače najjača karta boje `L`.

### 1.6 Bodovanje podjele
- Svaki tim zbraja bodove karata iz osvojenih štihova. Tim koji uzme zadnji
  štih dobiva **+10**.
- **Štiglja**: tim koji osvoji **svih 8 štihova** dobiva **+90** (ukupno 252 iz karata).
- Zvanja (1.4) se dodaju timu koji ih je obranio; bela svome timu.
- **Zvanja se POTVRĐUJU štihom** (2026-09-20): zvanja i bela vrijede paru samo
  ako u toj podjeli uzme **barem jedan štih** — može biti i štih od 0 bodova.
  Par koji ostane bez ijednog štiha **predaje sva svoja zvanja, i belu,
  protivnicima**, isto kao kod pada. Primjer: oni zovu 150 i ne uzmu štih →
  mi 162 + 90 (štiglja) + 150 = **402**, oni 0. Prijenos ide **prije** presude
  prolaz/pad, pa zvač koji uzme sve prolazi i na tuđim zvanjima, a zvač bez
  štiha pada s ničim. `DealScore.declarationPoints` nosi stanje NAKON
  prijenosa; semafor tijekom podjele i dalje pokazuje što je tko ZVAO
  (`declarationPoints`), jedan izvor za obračun je `confirmedDeclarationPoints`.
- **Prolaz / pad**: neka je `C` = zbroj tima koji je zvao (karte + zvanja), `O` =
  zbroj protivnika. Tim koji je zvao **prolazi ako je `C > O`**. Inače je **pad**:
  protivnici dobivaju **sve** bodove podjele (`C + O`), tim koji je zvao 0.
- Nema zaokruživanja bodova (varijanta "zaokruži na desetice" se NE koristi).

### 1.7 Kraj igre
- Cilj: `targetScore` (default **1001**, opcije **163**/501/701/1001) i pravilo
  `gameEndRule` (default **`prolaz`**):
  - **prolaz** — partiju dobiva par koji nakon obračuna podjele ima cilj ili
    više i vodi u ukupnom rezultatu. **Nije bitno tko je zvao ni tko je
    prošao** — gledaju se samo bodovi. Cilj se gleda **tek kad je
    podjela odigrana do zadnje karte i obračunata** — usred podjele se ne
    gleda nikad, koliko god bodova par već držao;
  - **dosta** — „tko prvi dođe do cilja”: partija završava **odmah, usred
    podjele**, u trenutku u kojem zbroj jednog para (dotadašnji ukupni
    rezultat + ono što je u tekućoj podjeli **dokazano** skupio) dosegne cilj.
    Ostatak podjele se ne igra, ni ostatak štiha — karte idu dolje. V. „Utrka
    na `dosta`” niže.
  Kod oba pravila izjednačenje na cilju ili iznad njega znači još jednu
  podjelu (na `dosta` i: utrka se nastavlja, do prvih bodova koji razlikuju
  zbrojeve).

**„Brza 163" — NORMATIVNO (2026-09-20, zahtjev korisnika: „samo brza igra …
igraju se do 3 dijeljenja, ili pobijediš ili izgubiš").** `targetScore: 163`
nije zaseban način igre nego **disciplina izražena ciljem**: sve što već nosi
`targetScore` (soba, redak u predvorju, `PlayerView`, statistika) nosi i nju,
bez ijedne nove zastavice na žici. Mijenja se samo pitanje „je li partija
gotova", i to ovako:

- prvi djelitelj je **nasumičan** (kao i inače), a djeljenje se dalje rotira;
- Soba se igra **bez zvanja, uz dopuštenu belu** (`noDeclarations: true`,
  `allowBela: true`). Stvaranje i izmjena sobe uvijek postavljaju te vrijednosti;
  u dodatnim opcijama i postavkama sobe obje su zaključane dok je cilj 163.
- **na kraju podjele**: ako je tim na **163 ili više** → pobjeđuje; ako su oba,
  pobjeđuje **veći zbroj**;
- inače, čim je **obračunata treća podjela** (`QUICK_MAX_DEALS = 3`) →
  pobjeđuje veći zbroj, koliko god malen bio (87:75 je pobjeda);
- **točno izjednačenje** nakon treće podjele → igra se još jedna, i tako dok se
  zbrojevi ne raziđu. **Uvijek postoji pobjednik i gubitnik, nikad neriješeno.**
- **Nema uvjeta o zvaču.** Za razliku od `prolaz`a, ne traži se da je tim koji
  je zvao prošao: to je čista usporedba ukupnih zbrojeva na kraju podjele.
- **`gameEndRule` je ovdje bez značenja** i normalizira se na `prolaz` —
  u engineu (`newGame`), na serveru (`Room`, i pri `room.create` i pri
  `room.setOptions`) i u browser mocku. Inače bi soba u predvorju oglašavala
  `dosta` dok engine igra `prolaz`.
- Sve ostale invarijante vrijede nepromijenjeno: podjela koja odluči partiju
  ide **ravno u `GAME_OVER`**, a `DEAL_DONE` i dalje znači točno jedno —
  **slijedi još jedna podjela**.
- `PlayerView.maxDeals` = `3` u brzoj igri, `null` u svima ostalima. To je
  **plan**, ne tvrda granica: izjednačenje kupuje još jednu podjelu, pa
  `dealNo` smije prijeći `maxDeals`.
- **Gdje se to događa (odluka, 2026-09-08).** "Kraj podjele" znači **trenutak
  obračuna**, a ne sljedeća akcija: `reduce` na četvrtoj karti osmog štiha
  obračuna podjelu i, ako odabrano pravilo daje pobjednika, odmah
  postavlja `phase: "GAME_OVER"` i emitira `DEAL_SCORED` pa `GAME_OVER` u
  istom nizu događaja. Prije je igra završavala tek na `NEXT_DEAL`, pa je
  `DEAL_DONE` izgledao jednako i kad iduće podjele nema — klijent je nudio
  „Sljedeća podjela” za podjelu koja se nikad neće odigrati, a soba se
  otvarala tek nakon klika.
  - **Zašto u engineu, a ne u `gameRoom.ts` ili klijentu.** Kraj igre je
    pravilo (§1.7), a ne prikaz. Auto-`NEXT_DEAL` na poslužitelju značio bi da
    ista sekvenca akcija daje različita stanja ovisno o tome tko je pokreće
    (server vs. `bots` simulacija vs. test), a skrivanje gumba u UI-u ostavilo
    bi lažni `DEAL_DONE` u protokolu. Ovako je `DEAL_DONE` jednoznačan:
    **slijedi još jedna podjela**. Engine ostaje deterministički — isti seed +
    iste akcije daju isto stanje, samo je akcija manje.
  - `NEXT_DEAL` i dalje provjerava isto pravilo i završava igru ako mu netko
    preda već odlučen `DEAL_DONE` (ručno složeno stanje, test, budući server
    koji korigira rezultat između podjela). Izjednačenje na cilju ne završava
    ništa — igra se još jedna podjela, koliko god oba tima bila preko cilja.
  - Posljedica za UI: zadnja podjela nema svoj `DEAL_DONE`, pa ni sažetak
    podjele; njezini brojevi ostaju u `history` (povijest na semaforu), a
    kraj partije objavljuje **jedan** dijalog s konačnim rezultatom.

**Utrka na `dosta` — NORMATIVNO (2026-09-20).** `dosta` se prije ponašala
jednako kao `prolaz`, samo bez uvjeta o zvaču: cilj se gledao **nakon
obračuna**. To je krivo — na `dosta` se za stolom staje čim se dođe do 1001,
usred podjele. Sada je tako i u engineu.

- **Što se broji** (`provisionalDealPoints`) — ono što nitko više ne može
  oduzeti:
  - bodovi karata iz **već pokupljenih** štihova (karte na stolu nisu ničije
    dok se štih ne pokupi);
  - **zvanja para koji boduje** (§1.4) i **bela 20** — ali tek kad ih je taj
    par **potvrdio štihom** (§1.6, 2026-09-20). Do prvog vlastitog štiha par
    svoja zvanja ne može dokazati, pa na njima ne može „izaći”: par koji je
    200 od cilja i otvori četiri dečka mora prvo uzeti štih. Prije je ovdje
    pisalo suprotno, jer je i obračun plaćao zvanja neovisno o štihovima;
    obračun se promijenio, pa se utrka mijenja s njim. Od trenutka potvrde
    bela i dalje može pomaknuti zbroj **usred štiha**. Kad je svih osam
    štihova pokupljeno, zvanja para bez štiha broje se protivnicima;
  - **+10 za zadnji štih i +90 za štiglju tek kad je osmi štih pokupljen** —
    do tada ne postoje.
- **Što se ne broji: pad.** Pad (§1.6) se izriče na obračunu, a utrka je
  odlučena ranije — u trenutku prelaska. Par koji je zvao, prešao cilj i bio
  bi pao **već je pobijedio**: obračuna nema jer podjela nikad nije
  dovršena. Isto vrijedi i na osmom štihu: utrka se pita **prije** obračuna.
- **Oba para se knjiže sirovo.** Konačni `score` je dotadašnji rezultat plus
  gore nabrojeno **za svaki par posebno**; ništa se ne preraspodjeljuje.
  Protivnik zadržava ono što je do tog trena skupio.
- **Izjednačen zbroj ne odlučuje ništa** — isto pravilo kao gore: s oba para
  na cilju ili iznad njega i jednakim zbrojem utrka se nastavlja (do sljedećih
  bodova, odnosno u sljedeću podjelu).
- **Događaji i knjiženje.** Nedovršena podjela se **ne obračunava**: nema
  `DealScore`, nema unosa u `history`, nema `DEAL_SCORED`. `GAME_OVER` ide
  odmah iza događaja koji ga je izazvao — `TRICK_WON`, `BELA` ili
  `DECLARATIONS_REVEALED` — pa UI (red događaja, `useEventQueue`) prvo odigra
  taj trenutak, a tek onda otvori dijalog kraja partije. `dealScore` je tada
  `null`, sažetka podjele nema, a `GameOverDialog` i ne treba ništa osim
  `winner` i `score`. Statistika (§8) broji `history.length`, pa nedovršena
  podjela u `dealsCount` ne ulazi — nije ni odigrana.
- Testovi: `packages/engine/test/game.test.ts` („dosta ends the game mid-deal”,
  „dosta and the declarations”).

### 1.8 Gledanje štihova — NORMATIVNO (2026-09-08)

Postavka **sobe** s tri stanja (`TrickReview`), bira se pri otvaranju sobe,
vrijedi za cijelu sobu i vidi je svatko tko je u njoj. **Zadano je
`off`.** Kad je uključena, pregled prikazuje **tko je odigrao koju kartu** u
svakom dovršenom štihu tekuće podjele.

| Vrijednost | Tko smije pregledavati odigrane štihove |
|---|---|
| `off` | **nitko** (zadano) |
| `leaderPair` | sjedalo koje **započinje** trenutni štih i **njegov par** |
| `all` | svi za stolom, uključujući gledatelje |

- `leaderPair` je par igrača koji je **otvorio** štih (`trick.leader`) — **ne**
  onaj tko je trenutno na potezu. Nakon što štih završi, `trick.leader` je
  pobjednik tog štiha, pa je odgovor definiran u svakom trenutku podjele
  (uključujući `DEAL_DONE`/`GAME_OVER`).
- **Redakcija je na poslužitelju, u `viewFor`.** Tim koji ne smije gledati ne
  dobiva povijest **uopće**: `PlayerView.trickHistory` je `null`. Skrivanje u
  UI-u bilo bi ukrasno — podatak bi i dalje bio u okviru koji stiže u
  preglednik. Test: `packages/engine/test/trickReview.test.ts` (uključujući
  negativni slučaj — pogrešan tim ne dobije ništa).
- **Podatkovni model.** Štih se pamti onako kako je odigran:
  `WonTrick { no, leader, winner, plays: {seat, card}[], cards }`. Prije je
  `WonTrick` bio `{ winner, cards }` — bez sjedala, dakle "tko je što odigrao"
  se iz njega nije moglo prikazati, a redoslijed štihova i njihove voditelje
  `view.ts` je rekonstruirao hodanjem lanca pobjednika unatrag. Sada je
  redoslijed obično sortiranje po `no`. `winner` i `cards` **ostaju i uvijek su
  popunjeni** (`cards === plays.map(p => p.card)`) jer ih čitaju `scoreDeal`,
  `@bela/bots` i UI.
- **Zašto je u `GameConfig`, a ne izvan enginea.** Ovo **nije** pravilo igre:
  `reduce`, `legalMoves`, `legalBids` i `scoreDeal` ga nikad ne čitaju i ista
  partija s `off` i s `all` daje bit-po-bit isto stanje (test
  „visibility rule, not a rule of play"). Ali redakcija smije živjeti **samo**
  u `viewFor(state, seat)`, a `state` je jedini ulaz te funkcije — pa
  postavka putuje u `state.config`, isto kao `noDeclarations`. Da je pravilo
  sobe treći argument `viewFor`-u, svaki bi ga pozivatelj morao pamtiti i jedan
  zaboravljeni poziv bi ga procurio; ovako je zadano stanje uvijek redaktirano.
- **Botovi uvijek pamte sve — `viewFor(state, seat, { recallTricks: true })`
  (2026-09-09).** Postavka sobe kaže što smije pregledavati **čovjek**: to je
  pomagalo u sučelju. Bot nije čovjek koji nešto naknadno gleda — on je
  **bez pamćenja** između poteza (`chooseCard(view, legal, rng)` ne nosi ništa
  iz prošlog poziva), pa bi sa zadanim `off` vidio samo `lastTrick` i ravni,
  bezsjedalni `played`: ne bi mogao znati tko je bacio što prije dva štiha —
  a to svaki igrač za stolom pamti besplatno. Koje su **javne** karte pale i
  iz čije ruke nije skrivena informacija, pa je ovo pamćenje, ne varanje.
  - Zastavicu postavlja **samo** `actForSeat` u `packages/server/src/gameRoom.ts`,
    i to i kad bot igra **umjesto čovjeka** (istek poteza ili prekid veze,
    `autoPlayed`) — čovjek kojeg mijenja pamtio bi istu javnu igru.
  - Ne širi **ništa** drugo: tuđe ruke, talon i zvanja para koji je izgubio
    natjecanje ostaju redaktirani i botu kao i čovjeku. Zadana vrijednost je
    točno današnje ponašanje, pa okvir koji ide u preglednik (`stateMessage`)
    i dalje sluša `trickReview`. Testovi: `packages/engine/test/trickReview.test.ts`
    („recallTricks (bot memory)") i `packages/server/test/oneGame.test.ts`
    („keeps the bots' full recall out of the broadcast").
- `lastTrick` **nije** dio ovog pravila: to je štih koji je upravo pokupljen s
  otvorenog stola i UI ga animira; njega vide svi, uvijek.

---

## 2. Engine (`@bela/engine`) — javni API (UGOVOR)

Čisti funkcijski reducer nad **nepromjenjivim** stanjem; nikad ne mutira ulaz.

```ts
// Osnovno
type Suit = "HERC" | "KARA" | "PIK" | "TREF"
type Rank = "7" | "8" | "9" | "10" | "J" | "Q" | "K" | "A"
type Card = `${Rank}${Suit}`            // npr. "JHERC", "10PIK" — string id, stabilan za mrežu
type Seat = 0 | 1 | 2 | 3
type Team = "A" | "B"                   // teamOf(seat): 0,2 → A; 1,3 → B

// Faze podjele. DEAL_DONE znači "podjela je obračunata i SLIJEDI još jedna";
// podjela koja odluči partiju ide ravno u GAME_OVER (§1.7). Na `dosta` u
// GAME_OVER se može ući i usred podjele, s kartama još u rukama (§1.7).
// DECLARING (2026-10-08) je prozor za zvanja (§1.4): adut postavljen, ruke
// pune, nitko na potezu; zatvara ga FINISH_DECLARING. Preskače se uz
// `noDeclarations` i uz belot.
type Phase = "BIDDING" | "DECLARING" | "PLAYING" | "DEAL_DONE" | "GAME_OVER"

type TrickReview = "off" | "leaderPair" | "all"   // §1.8; default "off"
type GameEndRule = "prolaz" | "dosta"             // §1.7; default "prolaz"

// „Brza 163" (§1.7): disciplina, ne način igre. Engine izvozi i
// QUICK_TARGET = 163, QUICK_MAX_DEALS = 3, isQuickGame(targetScore) i
// TARGET_SCORES; @bela/protocol ih zrcali da klijent ne mora povlačiti
// engineov runtime.
type TargetScore = 163 | 501 | 701 | 1001         // §1.7
interface GameConfig {
  targetScore: TargetScore; seed: string
  gameEndRule?: GameEndRule             // kraj partije (§1.7); default "prolaz"
  noDeclarations?: boolean; allowBela?: boolean
  trickReview?: TrickReview            // vidljivost, NE pravilo igre (§1.8)
}

interface GameState {                   // PUNO stanje — samo server ga vidi
  config: GameConfig
  dealNo: number                        // 1-based
  dealer: Seat
  phase: Phase
  hands: Record<Seat, Card[]>           // karte u ruci (sortirane deterministički)
  bidding: { turn: Seat; passes: Seat[]; trump: Suit | null; caller: Seat | null }
  trick: { leader: Seat; turn: Seat; cards: { seat: Seat; card: Card }[] }
  tricksWon: Record<Team, WonTrick[]>            // po timu; globalni red je `no`
  declarations: Record<Seat, Declaration[]>      // izračunato na FINISH_DECLARING;
                                                 // [] za sjedalo koje je isključilo
  declaring: Record<Seat, boolean>               // prozor za zvanja (§1.4): hoće li
                                                 // sjedalo prijaviti; zadano true.
                                                 // Tuđe NIKAD u PlayerView
  belaDeclared: Team | null
  belaRefused: Seat | null               // sjedalo koje NIJE zvalo belu (§1.4);
                                         // konačno za podjelu, NIKAD u PlayerView
  dealScore: DealScore | null            // popunjeno u DEAL_DONE
  score: Record<Team, number>            // ukupno kroz igru
  history: DealScore[]                   // sve završene podjele
  rng: RngState
  winner: Team | null
}

interface Declaration { kind: "FOUR" | "SEQUENCE" ; cards: Card[]; points: number }
// Štih onako kako je odigran (§1.8). `cards === plays.map(p => p.card)`.
interface WonTrick { no: number; leader: Seat; winner: Seat
                     plays: { seat: Seat; card: Card }[]; cards: Card[] }
interface DealScore {
  dealNo: number; trump: Suit; caller: Seat; callerTeam: Team
  cardPoints: Record<Team, number>       // uklj. +10 zadnji štih i +90 štiglja
  declarationPoints: Record<Team, number>// samo obranjena zvanja + bela
  stiglja: Team | null
  belot?: Team | null                    // osam karata iste boje; podjela se ne igra
  passed: boolean                        // je li zvač prošao
  total: Record<Team, number>            // ono što se stvarno dodaje score-u
}

// Akcije (input reducer-a)
type GameAction =
  | { type: "BID"; seat: Seat; trump: Suit }
  | { type: "PASS"; seat: Seat }
  // `bela` je odgovor na „Zovi belu?” (§1.4): nema ga ili je `true` → prijavi
  // (šutnja zove); `false` → ne zovi, konačno za podjelu. Zastavica belu može
  // samo ugasiti — onu koju ruka ne pokriva engine IGNORIRA, ne odbija.
  | { type: "PLAY"; seat: Seat; card: Card; bela?: boolean }
  // Prozor za zvanja (§1.4): odgovor sjedala, samo u DECLARING, idempotentno,
  // vrijedi zadnji; bez događaja.
  | { type: "DECLARE"; seat: Seat; declare: boolean }
  // Istek prozora (šalje poslužitelj): računa zvanja (prazno za `declaring:
  // false`), emitira DECLARATIONS_REVEALED, phase → PLAYING.
  | { type: "FINISH_DECLARING" }
  | { type: "NEXT_DEAL" }                // iz DEAL_DONE → nova podjela (§1.7)

// Funkcije
newGame(config: GameConfig): GameState            // odmah dijeli prvu podjelu (6 karata), phase BIDDING
reduce(state, action): { state: GameState; events: GameEvent[] }   // baca EngineError na ilegalnu akciju
legalMoves(state, seat): Card[]                   // [] ako nije na potezu / nije PLAYING
legalBids(state, seat): { canPass: boolean; suits: Suit[] }
interface ViewOptions { recallTricks?: boolean }  // §1.8; SAMO za odluke botova
viewFor(state, seat: Seat | null, opts?: ViewOptions): PlayerView
                                                  // REDAKTIRANO stanje (tuđe karte → samo broj); null = promatrač
                                                  // bez `opts` = točno kao prije; `recallTricks` dira SAMO trickHistory
// PlayerView.currentDealPoints: Record<Team, number> — "bodovi mješanja", zbroj
// karata iz **dovršenih** štihova tekuće podjele. Nije tajna: te su karte pale
// otvoreno pred sva četiri igrača, pa ih svatko može zbrojiti i sam. Iz njega
// je namjerno izostavljeno sve što JEST tajna ili još nije odlučeno: karte u
// štihu u tijeku, karte u rukama, zvanja (§1.4 — vidljiva su tek nakon izbora
// aduta i ionako su zaseban podatak u view-u), završnih +10, štiglja i
// eventualni pad — sve to primjenjuje `scoreDeal` u trenutku obračuna.
// Prije aduta je `{A: 0, B: 0}`. UI ovo prikazuje kao VELIKI broj po timu,
// s ukupnim rezultatom partije (`score`) malim ispod.
// PlayerView.maxDeals?: number | null — koliko podjela disciplina PLANIRA:
// `QUICK_MAX_DEALS` (3) u „Brzoj 163" (§1.7), `null` u svima ostalima, pa stol
// može pisati „dijeljenje 2/3" a da ne poznaje pravilo. Plan, ne tvrda
// granica: izjednačenje nakon zadnje podjele kupuje još jednu, pa `dealNo`
// smije biti veći. Opcionalno iz istog razloga kao `targetScore`.
// PlayerView.trickHistory?: WonTrick[] | null — dovršeni štihovi tekuće
// podjele, redom, SA sjedalima (§1.8). `null` = ovo sjedalo ne smije
// pregledavati, i tada podatka u okviru nema. Postavka sobe `trickReview`
// vrijedi za ČOVJEKA; odluka bota gradi se s `{ recallTricks: true }` i uvijek
// dobiva punu listu — pamćenje javno odigranih karata nije povlaštena
// informacija (§1.8). Opcionalno polje jer `@bela/bots` sam sastavlja
// PlayerView za svoje simulacije.
// PlayerView.declarations: Partial<Record<Seat, Declaration[]>> — svoja uvijek,
// plus zvanja para koji BODUJE nakon izbora aduta. Zvanja para koji propada
// nikad ne izlaze iz enginea (§1.4, tablica vidljivosti).
// PlayerView.myDeclaring?: boolean | null — VLASTITI odgovor u prozoru za
// zvanja (§1.4): true (zadano) / false; null za gledatelja i u svakoj drugoj
// fazi. Tuđi odgovori ne postoje ni u jednom pogledu.
// PlayerView.declarationPoints?: Record<Team, number> — koliko dodatnih bodova
// iz zvanja tim ima u ovoj podjeli: zbroj zvanja para koji boduje, **plus 20
// za prijavljenu belu** timu koji ju je prijavio. Bela je UNUTRA namjerno:
// nije dio natjecanja „najjače zvanje” (§1.4), ali jest bod iz zvanja, javna
// je čim se odigra prva od K/Q aduta, i `DealScore.declarationPoints` ju je
// oduvijek uključivao — da je nema, semaforski „+x” bi na obračunu skočio za
// 20 bez vidljivog razloga. NE uključuje bodove iz karata, +10 za zadnji štih,
// štiglju ni pad. Prije aduta `{A: 0, B: 0}`; tim koji je izgubio natjecanje
// ima 0 (osim eventualne bele). Ista aritmetika kao `DealScore.declarationPoints`
// — jedna funkcija (`declarationPoints(state)`), pa se semafor i sažetak
// podjele ne mogu razići. UI ga crta kao mali „+150” uz veliki broj podjele,
// samo kad nije nula. Opcionalno iz istog razloga kao `trickHistory`.
teamOf(seat): Team ; nextSeat(seat): Seat ; partnerOf(seat): Seat
cardPoints(card, trump): number ; trickWinner(cards, trump): Seat
findDeclarations(hand: Card[]): Declaration[]     // čisto, testabilno
declarationPoints(state): Record<Team, number>    // bodovi iz zvanja + bela (v. gore)
provisionalDealPoints(state): Record<Team, number>// što je svaki par DOKAZANO
                                                  // skupio u tekućoj podjeli —
                                                  // brojka na kojoj stoji utrka
                                                  // na `dosta` (§1.7); bez pada
```

`GameEvent` (za animacije/UI, isti tipovi su u `@bela/protocol`):
`DEALT`, `BID` {seat,trump}, `PASS` {seat}, `TRUMP_SET` {trump,caller}, `HAND_COMPLETED`
(8 karata), `CARD_PLAYED` {seat,card}, `BELA` {seat}, `TRICK_WON` {winner, cards, points},
`DECLARATIONS_REVEALED` {perSeat, scoringTeam} — `perSeat` je
`Partial<Record<Seat, Declaration[]>>` i nosi **samo sjedala tima koji boduje**
(§1.4); okvir je jedan i isti za sve za stolom, pa ne smije sadržavati ništa
tuđe. Od 2026-10-08 ga emitira `FINISH_DECLARING`, ne `BID`: nakon zvanja
aduta stižu samo `BID`, `TRUMP_SET`, `HAND_COMPLETED`, a otkrivanje tek po
isteku prozora za zvanja. `DEAL_SCORED` {dealScore}, `GAME_OVER` {winner, score}.
Zadnja karta partije nosi `CARD_PLAYED`, `TRICK_WON`, `DEAL_SCORED` **i**
`GAME_OVER` u jednom nizu (§1.7) — UI ih odigrava redom, pa se zadnji štih
pokupi prije nego što se objavi kraj partije. Na `dosta` partija može završiti
usred podjele: tada `DEAL_SCORED` **nema** (podjela nije obračunata), a
`GAME_OVER` ide odmah iza `TRICK_WON`, `BELA` ili `DECLARATIONS_REVEALED`
(§1.7, „Utrka na `dosta`”).

Engine je **deterministički**: `newGame({seed})` + isti niz akcija ⇒ isto stanje.
Test-suite (vitest) mora pokriti: kompletnu podjelu iz seeda, sva pravila
legalnih poteza (svaka grana 1.5), svako zvanje i usporedbu, štiglja, pad,
belu (i njezino **odbijanje**, §1.4), kraj igre, mus djelitelja.

Za odbijenu belu **nema događaja**: `BELA` postoji samo za prijavljenu (§1.4).
Šutljivo odbijanje je namjerno — događaj bi objavio da to sjedalo drži K+Q
aduta.

## 3. Protokol (`@bela/protocol`) — poruke preko WS

JSON tekstualni okviri, `{ "t": "<tip>", ...payload }`. Klijent prvo šalje `hello`.
Vidi `packages/protocol/src/index.ts` — to je izvor istine za tipove.
Server nikad ne šalje tuđe karte: klijent dobiva `PlayerView` iz `viewFor`.

Ključni tokovi:
- **Auth**: `hello { token }` → `hello.ok { user }` ili `error`. Token = Firebase ID
  token (verifikacija JWKS `securetoken.google.com`, issuer
  `https://securetoken.google.com/<FIREBASE_PROJECT_ID>`). U devu
  `GAME_DEV_ALLOW_ANON=1` dopušta `hello { devName }` bez tokena.
- **Lobby**: `lobby.subscribe` → server šalje `lobby.rooms` na svaku promjenu.
  `RoomSummary` je **javan** — ide svakom pretplatniku, i onome tko nikad neće
  ući u sobu — pa nosi samo ono što smije vidjeti bilo tko: uz `name`, `status`,
  `targetScore`, `private`, `allowSpectators`, `seatsTaken`, `humans` i
  `createdAt` još i `occupants` (4 mjesta redom, `RoomOccupant` = javno ime,
  `connected` i id ugrađenog avatara, ili `{kind:"BOT",name}`, ili `null`) te `joinable`. Nema uid-a
  (`hostUid` živi na `RoomState`, ne na sažetku) i nema šifre privatne sobe —
  `code` je `""` svima osim članovima te sobe. `joinable` je serverov vlastiti
  odgovor na „može li netko novi uopće ući” (`Room.canAdmitNewcomer`, ista
  provjera koju `assertCanJoin` primjenjuje), pa predvorje odbija punu sobu
  **unaprijed** i ne može tvrditi „puna” dok sjedalo još postoji. Šifra
  privatne sobe nije dio te procjene i provjerava se zasebno.
- **Soba**: `room.create {name, targetScore, gameEndRule?, private, allowSpectators?, noDeclarations?, allowBela?,
  trickReview?}` → `room.joined {room}`; `allowSpectators` je zadano `false` i
  vrijedi **cijelo vrijeme**, ne tek od početka partije: tko ne može sjesti u
  sobu bez gledatelja, taj se **odbija** (`ROOM_FULL` prije početka,
  `SPECTATORS_DISABLED` u započetoj partiji) umjesto da tiho postane gledatelj.
  Iz istog razloga `room.stand` u takvoj sobi vraća `SPECTATORS_DISABLED` —
  izlaz iz stolice je `room.leave`. (Uklanjanje gledatelja pri `room.start`
  ostaje kao obrana, ali ih po ovim pravilima više ne može ni biti.)
  `targetScore` je `163 | 501 | 701 | 1001` (`isTargetScore`); **163 je „Brza
  163"** (§1.7), pa soba s tim ciljem svoj `gameEndRule` normalizira na
  `prolaz` — i pri `room.create` i pri `room.setOptions`, u kojem god smjeru se
  cilj mijenja (2026-09-20). `trickReview` (§1.8) je `off` ako ga
  nema, bira se pri stvaranju sobe (i mijenja `room.setOptions` dok je soba u
  `LOBBY`) te putuje u `RoomState.trickReview`
  (dakle vidi ga svatko u sobi) te u `GameConfig` pokrenute partije;
  `room.join {roomId}`; `room.sit {seat}` (premještanje unutar stola);
  `room.stand`; `room.addBot {seat}`;
  `room.removeBot {seat}`; `room.ready {ready}`; `room.start` (može pokrenuti bilo
  koji igrač za stolom kada su sva četiri mjesta popunjena i svi ljudski igrači
  spremni; svaki član sobe može dodati ili ukloniti bota prije pokretanja); `room.leave`. Server emitira
  `room.state` svima u sobi.
- **Postavke sobe**: `room.setOptions {targetScore?, gameEndRule?, allowSpectators?,
  noDeclarations?, allowBela?, trickReview?}` — domaćin mijenja pravila **već
  otvorene** sobe (2026-09-09). Postavke su prvo što lista sheet „postavke ove
  igre”, pa moraju biti promjenjive dok se čeka četvrti, a ne samo u dijalogu za
  stvaranje.
  - **Svako polje je neobavezno i izostanak znači „ne diraj”**, pa klijent šalje
    jedan prekidač bez ponavljanja ostalih pet. Vrijednost koja *jest* poslana,
    a nije valjana, vraća `BAD_REQUEST` — ne tiho se ispravlja, jer bi prekidač
    kod domaćina ostao prikazivati postavku koju soba nikad nije primila.
  - **Samo domaćin** (`NOT_HOST`) mijenja ova pravila sobe.
  - **Samo u `LOBBY`** (`ALREADY_STARTED`): ovo su pravila *podjele*, a
    `GameRoom` ih je pri `room.start` već prepisao u `GameConfig` — promjena u
    tijeku partije ostavila bi sobu koja oglašava jednu igru i engine koji
    boduje drugu. `private` zato ovdje **nije**: privatnost nije pravilo
    podjele, mijenja se i tijekom igre i već ima `room.setPrivate` (dva puta za
    upis iste zastavice je način da se te dvije razidu).
    `room.setPrivate` smije poslati **svaki igrač za stolom**, ne samo domaćin
    (2026-09-20) — isto pravilo kao `room.start`; gledatelj bez mjesta ne smije.
  - `noDeclarations` i `allowBela` rješavaju se **zajedno**, istim pravilom koje
    primjenjuje `room.create` (`belaCounts` u `room.ts`): uz uključena zvanja
    bela je zvanje kao i svako drugo i **uvijek** se broji, pa `allowBela: false`
    sam za sebe ne mijenja ništa. Samo soba bez zvanja bira „…ali belu zovi”
    (zadano) ili „ni belu”.
  - Nakon promjene soba emitira `room.state` svima u sobi **i** osvježi
    predvorje (`targetScore`, `gameEndRule`, `noDeclarations` i
    `allowSpectators` stoje i na javnom `RoomSummary`) — isti fan-out koji radi
    `room.setPrivate`. Rate-limit je opći, po vezi (`LIMITS.messagesPerSecond`).
  - Testovi: `packages/server/test/roomOptions.test.ts`.
- **Ime za igru**: `profile.setName {name}` → `profile.name {name, nextChangeAt}`
  (2026-09-09). Ime koje igrač nosi **za stolom**, odvojeno od imena računa.
  - **Ide preko socketa, ne preko REST-a**, jer isti kontrolnik mora posluživati
    i gosta: gost nema bearer token, njegov identitet postoji samo kao uid koji
    je ovaj server izveo iz tajne u pregledniku (`guest:<sha256(secret)>`) — a
    upravo se protiv tog uid-a mjeri ograničenje.
  - **Jedna promjena u sedam dana.** Pravilo drži backend
    (`GameNameService.CHANGE_INTERVAL`), koji ima sat i redak; server ga samo
    prenosi. Odbijenica je `NAME_RATE_LIMITED`.
  - **Prije odbijenice server pošalje `profile.name` s nepromijenjenim imenom i
    s `nextChangeAt`**: `error` okvir nema gdje nositi vrijeme, a klijent koji je
    čuo samo „ne” ne može reći kad da se vrati.
  - Pohranjeno ime **nadjačava** ime računa i ime koje gost tipka (`withAppProfile`
    u `auth.ts`) — inače bi gost brisanjem `localStorage`-a zaobišao ograničenje.
  - Nakon uspjeha soba prepisuje svoje kopije sjedala (`renameOccupant`) i emitira
    `room.state` + osvježi predvorje; nema zasebne poruke za ostale.
  - Testovi: `packages/server/test/gameName.test.ts`, `guest.test.ts`,
    `profiles.test.ts`.
- **Igra**: `game.bid {trump}` / `game.pass` / `game.declare {declare}` /
  `game.play {card, bela?}` / `game.nextDeal`
  → server emitira `game.state {view}` + `game.events {events}`. `view` je uvijek
  `PlayerView` iz `viewFor`, pa uz `score` (ukupno kroz partiju) nosi i
  `currentDealPoints` — bodove tekuće podjele iz **dovršenih** štihova (§2) —
  te `declarationPoints`, dodatne bodove iz zvanja (+ bela) po timu.
  Semafor prikazuje bodove podjele veliko, uz njih mali „+150” kad zvanja
  postoje, a `score` malo ispod. Zvanja u `view.declarations` su redaktirana
  (§1.4): svoja + para koji boduje.
  `game.nextDeal` je smislen **samo** u `DEAL_DONE`; podjela koja odluči
  partiju stiže već kao `GAME_OVER` (§1.7) i server takav zahtjev tiho
  ignorira. To je **potvrda sjedala**, ne naredba: stol krene tek kad potvrde
  sva povezana ljudska sjedala, inače na `dealDoneAutoMs` (§3.1).
  `game.declare {declare: boolean}` je odgovor sjedala u prozoru za zvanja
  (§1.4, faza `DECLARING`): `false` = ne prijavljuj moja zvanja ove podjele,
  `true` = prijavi (zadano, pa klijent koji ništa ne pošalje prijavljuje).
  Poslužitelj provjerava samo oblik (boolean, inače `BAD_REQUEST`); izvan
  prozora engine vraća `BAD_PHASE` (→ `BAD_REQUEST`), gledatelj dobiva
  `NOT_YOUR_TURN`. Nema odgovora-okvira: stanje se emitira i vlastiti odgovor
  stiže kao `view.myDeclaring`. Dok prozor traje `game.state` nosi
  `declaringUntil` (apsolutni epoch ms, kao `turnDeadline`), inače null.
  `game.play.bela` je odgovor na „Zovi belu?” (§1.4), koji je klijent postavio
  **prije** slanja poteza — nema zasebne poruke ni faze. Poslužitelj provjeri
  samo **oblik** (boolean ili ništa; sve drugo je `BAD_REQUEST`), a je li
  sjedalo doista drži K+Q aduta odlučuje engine. Zastavicu koju ruka ne
  pokriva engine **ignorira** (ne odbija potez), pa `bela: true` iz krivotvorenog
  ili zastarjelog klijenta ne može stvoriti bodove.
- **Reakcije**: `chat.react {reaction}` → `chat.reaction {from, seat, reaction, at}`,
  jedna od fiksnog skupa `REACTIONS` (6 emojija) — **nema slobodnog teksta**
  između igrača, namjerno (app store zahtjev). Rate-limit
  `LIMITS.reactionCooldownMs` (3 s) po vezi; gledatelj bez sjedala dobiva
  `BAD_REQUEST`. Bez povijesti — prolazni mjehurić uz sjedalo pošiljatelja.
  Stara soba-chat (`chat.send`/`chat.msg`, slobodan tekst) je **uklonjena**
  (2026-09-20); poruka tog tipa danas ne prolazi `isClientMessage` i vraća
  obični `BAD_REQUEST`, ne ruši vezu.
- **Aktivno sjedalo**: `game.active { seat: ActiveSeatInfo | null }` — server→klijent,
  bez zahtjeva. Kaže *koja soba još drži sjedalo za ovog korisnika* i do kada:
  `{ roomId, roomName, code, status, targetScore, seat, present, holdUntil }`.
  Šalje se odmah nakon `hello.ok`, uz **svaki** `lobby.rooms` fan-out (isti
  `changed()` okida i početak i kraj čuvanja) te nakon join/leave. `present` je
  true dok smo stvarno u sobi; `holdUntil` je apsolutni epoch ms (nikad trajanje
  — tako suspendirani tab pokaže istinu čim se probudi). Predvorje na temelju
  ovoga prikazuje karticu „Imaš aktivnu igru”.

### 3.1 Timeri i čuvanje sjedala — NORMATIVNO

- **Prozor za zvanja (`declaringMs`, default 6 500 = `DEFAULTS.declaringMs`;
  klijent pita tek kad mu talon sleti na ekran i pokazuje odbrojavanje od
  `DEFAULTS.declarePromptMs` = 4 s)**
  — NORMATIVNO, 2026-10-08. Ulaskom u `DECLARING` poslužitelj naoruža
  **jedan** timer i po isteku primijeni `FINISH_DECLARING` (`autoPlayed:
  false` — prozor se zatvorio, nitko nije odigrao ništa). Rok je fiksiran pri
  otvaranju prozora: `game.declare` ga **ne** produljuje (svaki odgovor ide
  kroz isti `apply`/`schedule`, timer se naoruža za ono što je *preostalo*).
  Timer poteza i odbrojavanje ne teku; prisutnost ne mijenja ništa (odgovor
  sjedala ostaje, zadano „prijavljuje”). `dispose` ga briše. Odmah iza
  prozora slijedi dosadašnji prikaz zvanja (`declarationsMs`, 5 s; 2 s kad nema
  zvanja).
- **Potez**: `turnTimeoutMs` (default 15 000). Istekom bot odigra **jedan**
  potez za igrača; `game.state.autoPlayed` to označava. Taj potez ide **bez
  `bela` zastavice**, pa se eventualna bela prijavljuje — nitko nije odgovorio,
  a šutnja zove (§1.4). U **zvanju aduta** istek za čovjeka znači **„dalje"**
  (2026-09-20): bot bira adut umjesto njega samo kad „dalje" nije dopušteno
  (mus).
- **Kraj podjele (`dealDoneAutoMs`, default 5 000)** — NORMATIVNO, 2026-09-20.
  `game.nextDeal` je **potvrda po sjedalu**, a ne „prvi klik pomiče stol":
  server ga pamti za podjelu koja je na ekranu i dijeli sljedeću čim su je
  potvrdila **sva povezana ljudska sjedala**. Botovi i sjedala na čuvanju
  (`connected: false`) ne glasaju, gledatelji ne mogu potvrditi
  (`NOT_YOUR_TURN`), a potvrde se brišu sa svakom novom podjelom.
  `dealDoneAutoMs` je samo **zaštitni timer** za potvrdu koja nikad ne stigne
  (stari klijent, uspavana kartica). Klijent (`DealSummary.tsx`) zatvori svoj
  sažetak — sam od sebe nakon `AUTO_CLOSE_MS` ili na ✕ — i **tek tada** šalje
  potvrdu, pa nova podjela nikad ne stigne iza otvorenog dijaloga.
  Ranije je ovo bilo fiksnih 8 s bez ikakve potvrde, što je na stolu s
  botovima značilo „Čekaj…” dulje nego što je itko trebao za čitanje računa.
- **Čuvanje sjedala (`reconnectGraceMs`, default 120 000 = 2 min)** vrijedi
  samo dok je soba `PLAYING`. Pokreće ga pad socketa. Izričit `room.leave` u
  aktivnoj partiji pokreće ga samo ako nakon izlaska za stolom ostanu najmanje
  dvije osobe. Za to vrijeme:
  - sjedalo i dalje pripada tom uid-u; soba ga prikazuje kao
    `connected: false` uz `holdUntil` (`SeatInfo.occupant`), **ne** kao bota;
  - njegovi potezi se **ne** igraju odmah — teče obični `turnTimeoutMs`, i tek
    istekom bot odigra jedan potez (`autoPlayed`). Bot ne „preuzima” stol;
  - povratak (`room.join`, `room.joinByCode`, ili `hello` kad je razlog pada
    bio disconnect) vraća sjedalo i poništava čuvanje;
  - istekom čuvanja bot trajno preuzima sjedalo do kraja partije.
- **Raspad partije**: ako izričit izlazak tijekom igre ostavi manje od dvije
  osobe, cijela soba se odmah uklanja. To obuhvaća 1 osobu + 3 bota i
  2 osobe + 2 bota kada jedna osoba izađe. Preostali članovi dobivaju
  `room.left`, vraćaju se u predvorje, a soba se više ne oglašava kao aktivna.
  Kod puknute veze soba pričeka dvominutni reconnect; ako bi nakon isteka
  ostala ista takva postava, tada se također raspušta umjesto da ostane puna
  botova.
- **Razlog čuvanja** (`HoldReason` u `room.ts`) razlikuje `disconnect` od `left`:
  novi `hello` automatski vraća u sobu **samo** kod `disconnect`. Nakon
  izričitog izlaska korisnik dobiva `game.active` i vraća se gumbom — inače bi
  otvaranje predvorja tiho poništilo čuvanje i sjedalo se ne bi nikad izgubilo.
- U `LOBBY` statusu izričit `room.leave` oslobađa sjedalo odmah (nema aktivne
  partije koju bi trebalo čuvati). **Prekid veze** ga i tu čuva puni
  `reconnectGraceMs` (od 2026-10-08: na mobitelu prebacivanje na drugu
  aplikaciju ruši socket, a soba koju je igrač upravo postavio nestajala mu je
  ispod ruku): sjedalo je `connected: false` uz `holdUntil`, novi `hello` vraća
  u sobu, a `room.start` dotad odbija (`BAD_REQUEST`). Ako nakon izlaska ili
  isteka čuvanja ne ostane nijedan ljudski član sobe, soba se briše; botovi
  sami ne mogu održavati sobu aktivnom niti vidljivom u predvorju.
- **Greške**: `error { code, message }`, `code` ∈ `UNAUTHENTICATED | ROOM_NOT_FOUND |
  ROOM_FULL | ROOM_CODE_REQUIRED | SPECTATORS_DISABLED | SEAT_TAKEN | NOT_HOST | NOT_IN_ROOM | NOT_YOUR_TURN | ILLEGAL_MOVE |
  RATE_LIMITED | BAD_REQUEST | ALREADY_STARTED | NOT_ENOUGH_PLAYERS | ALREADY_IN_GAME`.
  Poruke su hrvatske, ali klijent prevodi po `code` (hr/sl).

### 3.2 Jedno sjedalo po osobi — NORMATIVNO (2026-09-08)

Tko već ima sjedalo u nekoj sobi **ne može** otvoriti novu ni ući u tuđu:
`room.create`, `room.join` i `room.joinByCode` u **drugu** sobu vraćaju
`error ALREADY_IN_GAME` (`Lobby.requireNoSeatElsewhere`, provjera **prije**
napuštanja trenutne sobe — inače bi izlazak iz `LOBBY` sobe oslobodio sjedalo
i propustio provjeru).

- Ranije je bilo obrnuto: ulazak bilo gdje drugdje tiho je **prepustio** staro
  sjedalo botu (`Lobby.abandonSeatsExcept`, sada uklonjeno). Jedan promašen
  klik u predvorju značio je izgubljenu partiju, bez upozorenja i bez povratka.
- **Povratak u vlastitu sobu nikad nije blokiran**: `keepRoomId` je soba u koju
  se ulazi, pa `room.join`/`room.joinByCode` u sobu koja nam čuva sjedalo i
  dalje rade, kao i automatski reconnect nakon pada socketa (§3.1).
- Izlaz je namjeran: `room.leave` (u predvorju „Napusti igru", koja odustaje i
  od čuvanja) oslobodi sjedalo, i tek tada je nova soba moguća.
- Klijent to isto stanje već zna iz `game.active`, pa predvorje **onemogući**
  „Nova igra", „Pridruži se šifrom" i retke tuđih soba i objasni zašto —
  umjesto da šalje zahtjev koji sigurno pada. Poslužiteljska provjera ostaje
  mjerodavna (klijent nije granica sigurnosti).
- Gledatelj (bez sjedala) nema ograničenje „jedna igra”, ali u započetu sobu
  smije ući samo kada je domaćin pri stvaranju uključio gledatelje.
- Testovi: `packages/server/test/oneGame.test.ts`.

### 3.3 Ulazak = sjedalo — NORMATIVNO (2026-09-08)

**Ako postoji slobodno sjedalo, onaj tko ulazi ga dobiva.** Nema više „ušao
sam, a sad nekako sjedni”: `Room.attach` — jedina točka kroz koju prolaze sva
četiri ulaza (`hello` reconnect, `room.join`, `room.joinByCode`,
`Lobby.create`) — u statusu `LOBBY` posjedne pridošlicu na **prvo slobodno
sjedalo iz `SEAT_FILL_ORDER`**. `room.sit` ostaje, ali sada služi samo
premještanju za stolom.

**Redoslijed popunjavanja je `0 → 2 → 1 → 3`, ne `0 → 1 → 2 → 3`.** Sjedala se
izmjenjuju po timovima (0+2 su jedan par, 1+3 drugi, §1.1), pa bi „najniže
slobodno” drugoga posjelo **nasuprot** domaćinu, trećega uz njega, i oba bi
para ostala polovična dok ne stigne četvrti: izvana stol izgleda kao da
posjeda nasumično, a domaćin gleda kako mu „oni” raste prije nego što je „mi”
uopće cijelo. `0 → 2 → 1 → 3` popuni **prvi par do kraja, pa drugi** — dvoje za
stolom su uvijek suigrači, troje su uvijek pun par plus jedan.

Redoslijed stoji na **jednom** mjestu, konstanti `SEAT_FILL_ORDER` u
`packages/server/src/room.ts`. Čita ga `Room.nextSeatForNewcomer()` (dodjela
sjedala) i preko njega `Room.canAdmitNewcomer()` (odbijanje i
`RoomSummary.joinable`), pa se promjena redoslijeda ne može dogoditi samo na
jednoj strani. `frontend/src/game/mock/mockGameServer.ts` drži identičnu
kopiju — mock koji posjeda drukčije uči UI stol kakav server nikad ne složi.

Odbijanje i posjedanje računa **ista** funkcija `Room.canAdmitNewcomer()`:

| stanje sobe | novi korisnik |
|---|---|
| `LOBBY`, ima slobodno sjedalo | sjeda (`yourSeat` ≠ null) |
| `LOBBY`, puna, `allowSpectators` | gledatelj |
| `LOBBY`, puna, bez gledatelja | `error ROOM_FULL` |
| `PLAYING`, `allowSpectators` | gledatelj |
| `PLAYING`, bez gledatelja | `error SPECTATORS_DISABLED` |

Ista se funkcija objavljuje kao `RoomSummary.joinable`, pa poruka i stanje ne
mogu razići: predvorje ne može reći „puna” sobi koja ima sjedalo, ni pustiti
klik u sobu koja će ga odbiti. Provjera i posjedanje događaju se u istoj
sinkronoj obradi jedne poruke (Node, jedna dretva), pa se dva istovremena
ulaska ne mogu potući oko istog sjedala — drugi vidi stol već popunjen.

- Uzrok bugova koje je ovo zamijenilo: klijent je (redizajnom sobe) izgubio
  gumb „Sjedni” i pretpostavio da server posjeda, a server to nikad nije radio.
  Drugi igrač je tako u sobi s tri prazna sjedala vidio „Sva su mjesta
  zauzeta — gledaš igru”, a soba s badgeom „Bez gledatelja” je istovremeno
  imala gledatelja.
- Testovi: `packages/server/test/joinSeating.test.ts` — uključujući svojstvo
  koje stoji iza redoslijeda, izrečeno bez brojeva sjedala: nakon svakog
  ulaska parovi se razlikuju za najviše jedan.

**Strane stola su vezane uz domaćina, ne uz gledatelja (2026-09-08).** Timovi
su na žici već apsolutni (A = sjedala 0+2, B = 1+3); klijent ih je u sobi
prelabelirao u „MI”/„ONI” prema tome tko gleda, pa je isti stol dvojici za
njim izgledao zrcalno i „sjedni lijevo od mene” nije značilo isto mjesto.
`RoomPanel` sada lijevo uvijek prikazuje **domaćinov par** (izveden iz
`hostUid`, jer ga `room.sit` može premjestiti), za sve jednako — tko sjedne u
drugi par, vidi se u drugom paru. Naslovi „MI”/„ONI” i brojači „1/2” su
maknuti: sjedala pokazuju tko je tu, a brojač je prazno sjedalo pretvarao u
statistiku. Grupiranje nose dvije kartice (+ `role="group"` i `aria-label`
„Par 1” / „Par 2” za čitač ekrana). Rezultat u igri (`ScoreBoard`,
`DealSummary`, `GameOverDialog`, `ActiveRoomWidget`) ostaje relativan prema
igraču — „moji bodovi” su moji — jer to je bodovanje, ne raspored sjedenja.

### 3.4 Live Activity (iOS) / Live Update (Android) — N4.3

Zaključani ekran prikazuje stanje partije. Klijent u prvom planu ga osvježava
sam iz socketa; server pokriva ostalo, preko backenda
(`POST /api/internal/live-activity`, `X-Internal-Token`, isti tajni ključ kao
§8.4), koji poruku šalje kroz FCM. Kod: `packages/server/src/liveActivity.ts`.

- **Poruka** (samo iOS): `liveActivity.tokens { activityToken?, pushToStartToken? }`
  — barem jedno polje, svako neprazan string ≤ `LIMITS.liveActivityTokenMax`
  (512), inače `BAD_REQUEST`. Pohrana po uid-u, spaja se s prethodnom, TTL
  12 h (Appleov strop za Live Activity). Android ne šalje ništa — FCM token
  uređaja već je u `push_devices`.
- **ContentState** (`LiveActivityState` u protokolu) gradi se **po primatelju**:
  `scoreUs`/`scoreThem`, `yourTurn` i `winner` ovise o njegovu sjedalu (0/2 = A,
  1/3 = B). Sva polja su uvijek prisutna.
- **`update`** ide sjedećem čovjeku (ne gostu) samo kad (a) mu je veza **pala**
  (`connected: false`, čuvanje sjedala §3.1) **ili** je registrirao iOS token,
  **i** (b) se nešto što aktivnost prikazuje stvarno promijenilo (bodovi,
  sjedalo na potezu, faza, adut, rok). Usporedba se radi na svakom
  `gameRoom.broadcastState` i s onim što je igrač zadnje vidio **i dok je bio
  spojen** — sam pad veze ne šalje ništa.
- **Throttle**: najviše 1 `update` po uid-u u sekundi, trailing edge — prvi
  odmah, zadnji iz naleta kad sekunda istekne.
- **`end`** (faza `gameOver`, `winner` ako ga engine ima) svakom sjedećem
  čovjeku: na `GAME_OVER`, na izričit `room.leave`/napuštanje sjedala, na
  istek čuvanja, i kad se soba s partijom u tijeku ukloni. Nakon `end` tokeni
  tog uid-a se brišu i više nema `update`-a dok se ne vrati (`attach`) ili ne
  krene nova partija.
- Notifier nikad ne baca i ne blokira igru (3 s timeout); bez
  `GAME_RESULTS_TOKEN` je isključen uz jednu log liniju.
- **Backend**: Android dobiva FCM DATA poruku (`type=bela_live_update`, `event`,
  `state` kao JSON string, prioritet HIGH) na svaki `android` uređaj; mrtvi
  tokeni se brišu kao u `PushService`. iOS šalje preko
  `ApnsConfig.Builder#setLiveActivityToken` iz firebase-admin 9.10.0 (pinano od
  2026-09-13); bez te metode na classpathu grana je no-op uz jedan WARN, a
  `LiveActivitySenderTest` to prvi uhvati.
  Push-to-start se preskače (nijedan firebase-admin ga ne podržava).
- Testovi: `packages/server/test/liveActivity.test.ts`,
  `LiveActivityInternalControllerTest`, `LiveActivitySenderTest`.

### 3.5 Prijava i blokiranje — NORMATIVNO (2026-10-12, App Store 1.2)

Jedini korisnički sadržaj za stolom je ime za igru i učitana fotografija
drugog igrača, pa se oboje može prijaviti i blokirati — gost jednako kao
prijavljeni igrač. Zato ide preko ovog socketa, a ne REST-a: gost nema
Firebase token, a server ionako jamči za njegov `guest:<64 hex>` uid.

| Klijent → server | Odgovor | Pravilo |
|---|---|---|
| `player.report { uid, reason, message? }` | `player.reported { uid }` | `uid` mora biti u tvojoj trenutnoj sobi (sjedalo ili gledatelj); `reason` ∈ `REPORT_REASONS` (`SPAM`, `OFFENSIVE`, `PERSONAL_DATA`, `OTHER`); `message` ≤ `LIMITS.reportMessageMax` |
| `player.block { uid }` | `player.blocks { blocked }` | `uid` mora biti u tvojoj sobi; idempotentno |
| `player.unblock { uid }` | `player.blocks { blocked }` | bilo koji uid s tvog popisa (lista u postavkama igre) |

Odbijanje je `error` s `ref` = tip poruke: `ALREADY_REPORTED` (već imaš
otvorenu prijavu na tog igrača), `RATE_LIMITED` (10 prijava na sat),
`BAD_REQUEST` (sebe, igrač nije u sobi, backend nedostupan).

Server prijave i blokade samo prosljeđuje backendu
(`/api/internal/game-moderation/*`, isti `X-Internal-Token` kao profili i
rezultati — `moderation.ts`); pohrana je ista tablica `user_blocks` koju piše
web profil, pa blokada vrijedi na oba mjesta. Nakon svakog `hello` server
pročita blokade igrača u oba smjera (`GET …/blocks/{uid}`, nikad ne koči
prijavu — do odgovora igrač nema poznatih blokada), složi ih u `BlockGraph`
i pošalje `player.blocks`.

Što blokada radi, uvijek **u oba smjera**:

- **reakcije** (`chat.reaction`) se ne isporučuju između njih dvojice;
- **lobby** (`lobby.rooms`) ne prikazuje stol za kojim sjedi ili gleda netko
  s kim si u blokadi (osim stola na kojem već imaš sjedalo);
- **ulazak** (`room.join` / `room.joinByCode`) za novopridošlog je `error
  BLOCKED` („Ne možeš ući u ovu sobu.") ako je za stolom netko s kim je u
  blokadi — namjerno ne kaže tko, i vrijedi za javne i privatne sobe. Igrač
  koji se vraća na **svoje** sjedalo prolazi: blokada ne izbacuje nikoga iz
  partije koja je već u tijeku.
- **klijent** briše `avatarUrl` blokiranog igrača iz svakog `room.state`
  (`gameConnection.ts#scrubBlocked`), pa sjedalo pokazuje nacrtano lice ili
  inicijale. Ime ostaje — stol mora ostati igriv.

Nema „brzog spajanja" (matchmakinga) koji bi morao preskakati blokirane:
stol se uvijek bira iz lobbyja ili kodom, a oba su puta gore pokrivena.

UI: `frontend/src/game/components/PlayerModerationMenu.tsx` (⋮ uz svakog
drugog čovjeka u retku sjedala u `RoomPanel`; prijava je app-ov
`ReportDialog` sa `submit` preko socketa) i `BlockedPlayersList` u
postavkama igre. Admin vidi prijave tipa `GAME_PLAYER` u istom redu
„Prijave" kao i ostale.

## 4. Server (`@bela/server`)
- `ws` biblioteka, jedan proces, sve u memoriji (v1: bez baze). Namjerno
  napuštena prazna soba nestaje odmah; nakon puknute veze vrijedi reconnect
  prozor i prazne sobe imaju sigurnosni TTL od 5 min. Završene nestaju nakon
  10 min.
- Struktura: `config.ts` (env), `auth.ts` (JWKS, `jose`), `ws.ts` (konekcije, parse,
  rate-limit, heartbeat ping 25 s), `lobby.ts`, `room.ts` (sjedala, ready, host,
  **primanje u sobu** — `firstFreeSeat`, `canAdmitNewcomer`, `assertCanJoin`,
  auto-posjedanje u `attach` (§3.3),
  **čuvanje sjedala** — `holds: Map<uid, SeatHold>`, `holdFor`, `activeSeatFor`,
  `abandonSeat`), `gameRoom.ts` (drži `GameState`, poziva `reduce`, botove,
  timere, šalje `viewFor` svakom sjedalu), `bots/` adapter na `@bela/bots`.
- `gameRoom.isBotControlled(seat)` je **isključivo** „je li na sjedalu bot”.
  Odsutan čovjek nije bot: njemu teče normalan `turnTimeoutMs` i bot odigra tek
  na isteku (§3.1). Ranije je vraćalo `!slot.connected`, pa je bot počinjao
  igrati istog trenutka kad bi nekome puknula veza.
- Botovi igraju s mirnijim kašnjenjem (1300–2300 ms) da se svako zvanje i odigrana
  karta mogu jasno pratiti, a tempo i dalje ostane prirodan.
- Env:

  | Varijabla | Zadano | Značenje |
  |---|---|---|
  | `GAME_PORT` | `8285` | Port poslužitelja (mora se poklapati s `EXPOSE` u Dockerfileu). |
  | `GAME_HOST` | `0.0.0.0` | Sučelje na koje se veže. |
  | `FIREBASE_PROJECT_ID` | — | Provjera Firebase ID tokena (isto kao backend). |
  | `GAME_DEV_ALLOW_ANON` | isključeno | `1` → `hello { devName }` bez tokena (samo razvoj). |
  | `GAME_CORS_ORIGINS` | bez provjere | Popis dopuštenih `Origin` vrijednosti na WS rukovanju. |
  | `GAME_LOG_LEVEL` | `info` | `error` / `warn` / `info` / `debug`. |
  | `BACKEND_INTERNAL_URL` | `http://localhost:8085/api` | Baza za server-to-server pozive (§8.4). |
  | `GAME_RESULTS_TOKEN` | — | `X-Internal-Token`; bez njega se statistika ne šalje. |
  | `GAME_DEMO_LOBBY` | isključeno | **SAMO PRED LANSIRANJE.** `1` → lobby se puni lažnim ljudima (`game/DEMO-LOBBY.md`). Mora biti ugašeno prije lansiranja i prije svake predaje u trgovinu. Pri pokretanju ide glasan `WARN`. |
  | `GAME_DEMO_ROOMS` | `8-12` | Raspon ukupnog broja demo soba. |
  | `GAME_DEMO_PLAYING` | `5-6` | Koliko ih je u igri. |
  | `GAME_DEMO_WATCHABLE` | `2` | Koliko tih dopušta gledatelje. |
- Dockerfile (multi-stage, node:22-alpine), `docker-compose.prod.yaml` servis `game`,
  Caddy: `handle /ws/game* { reverse_proxy game:8285 }` **prije** generičkog `/ws/*`.

## 5. Bot (`@bela/bots`)
```ts
interface Bot {
  chooseBid(view: PlayerView, legal: {canPass: boolean; suits: Suit[]}, rng: () => number): Suit | "PASS"
  chooseCard(view: PlayerView, legal: Card[], rng: () => number): Card
}
createBot(): Bot
```
**Postoji točno JEDAN bot** (`heuristicBot`) — razine težine ukinute su
2026-09-08. `createBot()` ne prima argument, `Bot` nema polje za težinu, a
`SeatInfo.occupant` bota nosi samo `name`. Bot je bez stanja, pa jedna
instanca posluži sva botovska sjedala u sobi.

**Bot uvijek zove belu.** `Bot` nema metodu za taj izbor i `gameRoom` botov
potez šalje **bez `bela` zastavice**, a bez odgovora se bela prijavljuje
(§1.4) — 20 bodova je dobitak na velikoj većini podjela. Isti put prolazi i
potez koji bot odigra umjesto čovjeka kojemu je istekao timer ili je otišao
(§3.1), pa je pravilo jedno za sve „nitko nije odgovorio” slučajeve.
- **Heuristika: `game/BOT.md`.** Botova logika je zaseban normativni dokument,
  jer je prerasla ovaj odjeljak: što bot misli, zašto, i iz kojeg nepisanog
  pravila bele to dolazi (izvor je korisnikov dokument s trikovima, primijenjen
  2026-09-09). Ukratko: zvanje se ocjenjuje po **cijeloj ruci**
  (`handTricks`) uz minimum u samoj adutskoj boji; odbacivanje na štih koji
  nosi NAŠ par je **poruka** suigraču (`signalDiscard`), a ta se poruka i
  **čita** (`partnerSignal`); otvaranje ide po redoslijedu iz BOT.md §5.
  Mijenjaš li heuristiku, prvo BOT.md pa kod.

- **Bot pamti sve odigrano.** `gameRoom.actForSeat` gradi pogled s
  `viewFor(st, seat, { recallTricks: true })`, pa bot uvijek ima
  seat-atribuiranu povijest štihova bez obzira na sobnu opciju `trickReview`
  (§1.8). To nije povlaštena informacija — čovjek za stolom pamti iste javno
  odigrane karte — a bez toga signalizacija iz §2 BOT.md ne bi bila moguća jer
  je bot bez stanja. Sve ostalo ostaje skriveno i botu: tuđe ruke, talon,
  zvanja para koji je izgubio natjecanje zvanja.

- **Mjerenje 2026-09-09.** Seeded self-play, novi bot protiv prethodnog, svaki
  seed odigran u **obje** postave sjedala (bez toga harness daje 46 % za dva
  IDENTIČNA bota — postava sjedala sama nosi tu razliku). Tri odvojena skupa
  seedova, 800 partija do 501 po skupu:

  | skup seedova | pobjede isporučenog bota |
  |---|---|
  | prvi (na kojem je ugađano) | 59,4 % |
  | drugi (neviđen) | 60,5 % |
  | treći (neviđen) | 60,5 % |

  Protivnik je bot od **prije oba današnja zahvata**, a mjereno je pod **novim**
  §1.5, za koji stari bot nije pisan — dio te razlike je taj nesklad, ne sama
  heuristika. Mjereno samo protiv bota od neposredno prije ove promjene (dakle
  već s ispravljenim §1.5), dobitak je 56,5 / 53,6 / 54,4 % po istim skupovima
  seedova.

  Doprinosi, mjereni pojedinačno na istom harnessu (50,0 % = nema razlike):
  - **zvanje** je cijeli dobitak. Najveći dio nije nova ocjena ruke nego to što
    je stari prag bio prestrog: sam spust `suitStrength ≥ 5.5` na `≥ 5.0` daje
    54,6 %. Ocjena cijele ruke uz minimum u adutu dodaje na to još ~1 pp.
    Stari prag je značio da je **34,3 % svih zvanja bilo na „mus”** — trećina
    podjela odlučena prisilnim zvanjem djelitelja na ruci koju nitko nije htio;
    sada je to 5,4 %, uz porast padova s 25,5 % na 29,0 %;
  - **igra** (signalizacija, punjenje, otvaranje) mjeri se **neutralno**
    (50,0 %). Zadržana je jer ispravlja konkretne prijavljene greške, ne zato
    što jača bota;
  - pozicijske korekcije praga (suigrač prvi na igri, bez dečka pod protivnikom,
    spašavanje suigrača iz musa) su unutar šuma na tri skupa seedova. Zadržane
    su jer su izravno iz dokumenta.

  **Drugi krug istog dana** — preostala pravila iz BOT.md (obrambena otvaranja,
  čitanje protivničkih zvanja, izbor A/10 po zvaču, devetka na suigračev niski
  adut, brojanje prolaza, istjerivanje zadnjeg aduta). Zajedno **51,0 %** na
  ista tri skupa seedova (51,0 / 51,5 / 50,5), dakle mali ali dosljedan
  dobitak. Pojedinačno, na istih 2400 partija:

  | pravilo | mjera | ishod |
  |---|---|---|
  | obrambena otvaranja | 50,6 % | ušlo |
  | protivnička zvanja usmjeravaju otvaranje | 50,3 % | ušlo |
  | prolaz nosi potkovanu 10 | 50,2 % | ušlo |
  | istjerivanje zadnjeg aduta | 50,0 % | ušlo |
  | A/10 po zvaču + devetka na niski adut | 49,9 % | ušlo (rijetko se okidaju) |
  | „zadnja boja koju nitko nema” | 49,3 % | **izvan**, BOT.md §11 |
  | „vrati aduta” | 49,6 % | **izvan**, BOT.md §11 |

  Obrambena otvaranja su morala biti **sužena na četiri oblika ruke** iz
  dokumenta; verzija koja se okidala na svako obrambeno otvaranje koštala je
  pola postotnog boda. Pravilo „K ili Q na suigračevu malu kartu” pokazalo se
  suvišnim: ispravljeni §1.5 ga već prisiljava, pa se funkcija nije okinula
  nijednom u 800 partija.

  **Treći krug (isti dan), na izričit zahtjev.** Četiri pravila koja je
  mjerenje bilo izbacilo vraćena su u bota, plus ciljanje štiglje koje dotad
  nije bilo napisano. Cijena je izmjerena i stoji u BOT.md §11: sva četiri
  zajedno **45,8 %** protiv verzije prije njih, a bez „dečka u glavu” 49,3 % —
  dakle dečko je gotovo cijela razlika (−3,5 pp sam). Regresijski guard protiv
  nasumičnog igrača pao je s 27/30 na 25/30 (prag je 18/30). Ciljanje štiglje
  mjeri se neutralno i po prirodi je rijetko (štiglja pada u oko 0,4 % podjela).
  Jedino blefiranje ostaje neimplementirano.

  **Četvrti krug: zaključivanje (BOT.md §11).** Bot je dotad brojao što je
  VIĐENO, ali ne i što je REČENO. Dodano: zvanja **imenuju točne karte**, pa se
  svaka karta iz vidljivog zvanja locira u tu ruku; adutsko otvaranje se čita
  kao rečenica (zvač izašao asom → ima dečka i devetku; K ili Q → nema dečka);
  bela se veže uz **sjedalo** koje je odigralo K ili Q, jer je u pogledu samo
  tim. Sve to ulazi u jedno mjesto — procjenu mogu li protivnici presjeći — pa
  svako pitanje nizvodno dobiva točniji odgovor. Uz to bot sad i **šalje** belu
  po konvenciji (kralj, a s devetkom baba).

  Mjereno **50,7 %** (50,7 / 50,6 / 50,7 po skupovima), pozitivno na sva tri.
  Regresijski guard se vratio s 25/30 na 26/30.

  Probano i obrisano: „najjača karta protiv protivnika” umjesto obične najjače,
  −0,5 do −0,9 pp u svakoj kombinaciji. Razlog je poučan: pod ispravljenim §1.5
  partnerova jača karta pri **vođenju** nije prednost nego teret, jer ga pravila
  tjeraju da prijeđe preko mene i potroši je na moj štih.

  Što je nestalo iz ponašanja (brojano na 60 seedanih partija u self-playu):
  odbacivanja **golog asa** 29 → **0**; otvaranja solo kartom 440 → 272.
  Karata od ≥10 bodova upunjenih u suigračev štih koji protivnik onda ukrade:
  **0** — to je bila prijava „bot bezveze puni s jakim kartama”. Preostali
  „darovi” protivniku dolaze isključivo iz **vođenja** asa (namjeran rizik koji
  `shouldSpendAce` odvaguje), a ne iz odbacivanja.

- **Regresijski guard.** `packages/bots/test/simulation.test.ts` drži lokalni
  *test-baseline*: nasumičan legalan igrač (pasira kad smije, u musu zove
  najjaču boju). To NIJE bot — ne izvozi se i ne smije se ugraditi u server —
  nego fiksno mjerilo protiv kojega bot mora dobiti **≥ 60 % od 30 seedanih
  partija** (zadnje mjereno 27/30 = 90,0 %; prije ove promjene 26/30 = 86,7 %). To je jedini detektor regresije
  koji botovska heuristika ima; ne briši ga bez zamjene.

## 6. UI (`frontend/src/game/`)
Rute: `/igra` (lobby) i `/igra/soba/:roomId`. Lazy chunk, `GameIdentityGate`.
Gosti unose ime spremljeno u pregledniku. `hello { guest: { name, secret } }`
koristi nasumičnu 256-bitnu tajnu za stabilan identitet; poslužitelj objavljuje
samo njezin SHA-256 identifikator. Tajna se ne šalje drugim igračima.
Statistika gosta nema UID (`isGuest: true`, `isBot: false`) i ne veže se uz profil;
prijavljeni suigrači zadržavaju svoju statistiku prema pravilima prihvatljivosti.
- `game/gameConnection.ts` — **jedna WS konekcija po kartici, izvan Reacta**
  (modul-singleton), a `hooks/useGameSocket.ts` je samo `useSyncExternalStore`
  nad njim + „retainer”. Odluka i zašto baš tako:
  - članstvo u sobi mora **preživjeti odlazak s `/igra/*`** (v. `ActiveRoomWidget`
    i „ostani u sobi” niže). Dok je socket živio unutar stranice, odlazak je
    rušio vezu, server je vidio disconnect i sjedalo je bez razloga trošilo
    svoje čuvanje;
  - **nije** provider u `main.tsx`: to bi otvaralo WebSocket **svakom**
    posjetitelju stranice i uvuklo game-chunk u kritični bundle. Ovako se modul
    uvozi samo iz `src/game/**`, ne otvara ništa dok ga netko *aktivno* ne
    zadrži (game stranica, ili widget kad postoji „sticky” članstvo) i sam se
    zatvara 3 s nakon zadnjeg korisnika;
  - `sessionStorage["bela:game:room"]` (`game/activeRoomKey.ts`, modul bez
    ijedne dependencyje da ga `App.tsx` smije uvesti) pamti sobu čije članstvo
    svjesno držimo, pa reload na bilo kojoj ruti vraća widget.
- `components/ActiveRoomWidget.tsx` — mali „aktivna soba” dock dolje desno na
  **svim rutama osim `/igra*`** (stol je stol, a predvorje ima svoju veću
  karticu): ime sobe, tko je za stolom, povratak, izlaz; sklopiv i odbaciv.
  Diže se iznad `MobileTabBar`-a preko `MOBILE_TABBAR_CLEARANCE`.
- `components/GameRoomExitGuard.tsx` — klik iz aktivne partije na ne-game rutu
  pita „ostani u sobi ili izađi”; iz čekanja ili završene partije odmah šalje
  `room.leave`. **Ne** koristi `useBlocker` jer aplikacija ima
  obični `<BrowserRouter>` (blocker traži data router), nego hvata klik na
  `<a href>` u capture fazi prije react-routera. Pita samo kad stvarno sjedimo
  za stolom; gledatelj prolazi bez pitanja.
- `components/ReconnectBanner.tsx` + `hooks/useHoldCountdown.ts` — odbrojavanje
  čuvanja sjedala, isto i nad stolom i u predvorju. Stol prosljeđuje
  `socket.holdUntil`: to je **izvedena** vrijednost (trenutak pada socketa +
  `DEFAULTS.reconnectGraceMs`), jer kad veza pukne server nema kome javiti
  svoj rok; predvorje koristi mjerodavni `activeSeat.holdUntil` sa servera.
- Komponente: `GameLobbyPage`, `GameRoomPage`, `Table` (4 sjedala oko stola,
  moj sjedalo uvijek dolje), `Seat` (avatar/ime/bot badge/timer prsten),
  `Hand` (lepeza, legalne karte podignute, ilegalne zatamnjene), `PlayingCard`
  (DOM/CSS karta, francuski simboli, hrvatske boje u tooltipu), `TrickArea`
  (4 karte, animacija "let" iz sjedala u centar, pobjednik skuplja), `BiddingPanel`,
  `ScoreBoard` (tekuće + povijest podjela), `DeclarationsReveal`,
  `TrickHistory` (gledanje štihova, §1.8 — otvara se gumbom „Štihovi" na stolu
  i prikazuje se samo ako soba to dopušta; sadržaj dolazi gotov iz
  `view.trickHistory`), `RoomPanel` (sjedala, botovi, ready, start; „Sva su
  mjesta zauzeta” piše **samo** kad slobodnog sjedala doista nema, inače nudi
  „Sjedni ovdje”), `RoomListItem` (redak predvorja: `occupants` po imenima,
  botovi kao botovi, badge „Puna” i odbijanje klika kad `joinable` nije
  istinit), `ReactionsBar` (šest emoji reakcija — jedini oblik komunikacije
  između igrača, nema slobodnog teksta).
  Završena partija vraća istu sobu u LOBBY, uz konačni rezultat, sačuvana
  mjesta i pravila. Nova partija resetira rezultat i povijest.
- Animacije: CSS transitions/keyframes (bez novih dependencyja): dijeljenje
  (karte "izlaze" iz djelitelja), bacanje (translate iz sjedala u centar 250 ms),
  skupljanje štiha (klizi prema pobjedniku, 400 ms), `prefers-reduced-motion`.
- Sve stringove u `i18n/{hr,sl}/game.ts` (novi namespace `game` — registrirati u
  oba `index.ts` composera). Plurali kroz `usePlural`.
- Mobitel: stol full-height (`100dvh - chrome`), ruka je scrollabilna lepeza,
  `MobileTabBar`/`SiteFooter` skriveni na `/igra/*` (isti obrazac kao `/turniri/novi`).

## 7. Odluke (zašto)
- **TS engine dijeljen server/klijent** umjesto Jave u Quarkusu: jedan jezik za
  pravila, botove i UI; klijent može lokalno računati legalne poteze za UX bez
  round-tripa; engine je čist i testabilan bez kontejnera.
- **Zaseban Node proces** umjesto proširenja Quarkusa: izolacija (pad igre ne
  ruši turnire), horizontalno neovisan deploy, zero-dep engine u istom jeziku.
- **Auto-zvanja**: manje UI-a, nema "zaboravio sam zvati"; jasno dokumentirano.
- **Bez perzistencije v1**: sobe u memoriji. Statistika je perzistentna od v2
  (§8) — living u glavnoj Postgres bazi (backendu), ne u Node procesu; sobe
  same ostaju in-memory, samo je gotova partija ono što se sprema.

## 8. Statistika igrača (v2)

Perzistencija živi u **glavnoj aplikaciji** (Postgres, Quarkus backend), ne u
`game/`-u — jedna baza, jedan Liquibase changelog, isti obrazac kao
`UserProfile` (keyed po Firebase UID-u). Node game server je samo
**izvjestitelj**: na `GAME_OVER` javlja gotovu partiju backendu preko
internog, ne-javnog endpointa; ne drži ništa perzistentno sam.

> **Dva različita pravila, ne miješati ih (2026-09-22):** §8.1 kaže što se
> **broji u statistiku** (igračev omjer pobjeda/poraza i karma), §8.7 kaže što
> se **zabilježi za analitiku**. Node od 2026-09-22 javlja backendu *svaku*
> gotovu partiju u kojoj je sjedio barem jedan pravi čovjek, a §8.1-verdikt
> nosi u polju `eligible`; backend ga sprema na `game_results.eligible` i svaki
> natjecateljski upit filtrira po njemu.

### 8.1 Pravilo brojanja — NORMATIVNO
**Partija se broji u statistiku samo ako OBA tima imaju barem jednog
čovjeka.** Ekvivalentno: ne broji se ako je jedan cijeli tim (oba sjedala)
sačinjen isključivo od botova — to pokriva najčešći slučaj (1 čovjek + 3
bota, zadani tijek kad netko sam pokrene igru) i simetrični slučaj obrnuto.
Par čovjek+bot naspram dva čovjeka **se broji** — igrač je stvarno igrao
protiv pravih ljudi, bot-partner ne obezvrjeđuje to. Ovu odluku donosi
**Node server** (`gameRoom.ts`/`room.ts` u trenutku `GAME_OVER`, zna točno
tko je čovjek/bot po sjedalu) — backend ga ne preispituje, nego ga sprema kao
`eligible` i po njemu filtrira sve natjecateljske upite (`statsFor`,
`countGamesSince*` za karmu).

**Što se NE mijenja:** gost (čovjek bez računa) je i dalje čovjek za §8.1,
demo lutka (`kind: "DEMO"`) i bot nisu. Partija 1 čovjek + 3 bota je i dalje
`eligible: false` i ne ulazi ni u čiji omjer ni u karmu — od 2026-09-22 se
samo **zabilježi** (§8.7) umjesto da nestane.

**Partije protiv botova se ne broje (2026-10-12, vlasnik potvrdio):** stol s
manje od dva čovjeka (1 čovjek + 3 bota) nikad ne ulazi u statistiku, omjer
pobjeda ni karmu. To već slijedi iz pravila gore — s jednim čovjekom jedan tim
je uvijek sav od botova — pa nije trebalo novo pravilo; s dva ili više ljudi
vrijedi isto pravilo "oba tima imaju čovjeka" (dva čovjeka u istom paru protiv
dva bota se također NE broje). Napuštanje partije skida karmu samo kad je za
stolom ostao još neki pravi čovjek (`Room.reportConfirmedAbandonment`). Lokalni
brojač partija za upit za ocjenu u trgovini (`frontend/src/game/util/appReview.ts`)
namjerno broji i partije s botovima — on mjeri koliko netko igra, nije
statistika.

### 8.2 Kategorije
Kategorija = `targetScore` partije: `163 | 501 | 701 | 1001`. Globalna
statistika = zbroj preko svih kategorija. „Brza 163" (§1.7) ima **svoju**
kategoriju — zahtjev korisnika, 2026-09-20: „posebno je statistika za nju" —
i to bez ijednog novog polja, jer je kategorija ionako ciljni rezultat. Nema
drugih kategorija u v2 (razina botova, adut i sl. NE ulaze u kategorizaciju).

### 8.3 Shema (Postgres, Liquibase, backend)
Dvije tablice, changeset id `2026-09-08-game-stats`, autor `mrodek`:

```sql
game_results (
  id            BIGSERIAL PRIMARY KEY,
  uuid          UUID NOT NULL UNIQUE,      -- idempotency key, generira ga Node
  played_at     TIMESTAMPTZ NOT NULL,
  target_score  SMALLINT NOT NULL CHECK (target_score IN (163, 501, 701, 1001)),
  winner_team   CHAR(1) NOT NULL CHECK (winner_team IN ('A','B')),
  score_a       INTEGER NOT NULL,
  score_b       INTEGER NOT NULL,
  deals_count   SMALLINT,
  -- 2026-09-22, changeset `2026-09-22-game-results-analytics`:
  eligible      BOOLEAN DEFAULT TRUE       -- §8.1-verdikt koji javlja Node
)

game_result_players (
  id               BIGSERIAL PRIMARY KEY,
  game_result_id   BIGINT NOT NULL REFERENCES game_results(id) ON DELETE CASCADE,
  seat             SMALLINT NOT NULL CHECK (seat BETWEEN 0 AND 3),
  team             CHAR(1) NOT NULL CHECK (team IN ('A','B')),
  uid              VARCHAR(128),           -- NULL za bota
  is_bot           BOOLEAN NOT NULL,
  won              BOOLEAN NOT NULL,       -- team = winner_team, denormalizirano radi jednostavnog upita
  -- 2026-09-22, isti changeset:
  player_name      VARCHAR(64),            -- ime kako je pisalo iznad sjedala; jedini "identitet" gosta
  player_kind      VARCHAR(8),             -- PLAYER | GUEST | BOT | DEMO
  UNIQUE (game_result_id, seat)
)
-- index: game_result_players(uid), game_result_players(uid, ...) preko join na game_results.target_score
```
Statistika je uvijek **izračunata upitom** (GROUP BY po `target_score`, i bez
filtra za globalno) — nema odvojene agregatne tablice koja bi mogla otići iz
sinkronizacije.

### 8.4 Interni endpoint (Node → Java) — NIJE za korisnike
`POST /api/internal/game-results` — zaštićen dijeljenom tajnom, NE Firebase
tokenom (ovo je server-server poziv). Header `X-Internal-Token: <GAME_RESULTS_TOKEN>`,
ista env varijabla na oba servisa; 401 bez nje/pogrešne. Caddy mora **blokirati
ovaj put izvana** (404), isto kao `/api/q/*` — interni promet ide preko
`bela_internal` docker mreže, token je dodatni sloj obrane, ne jedini.

Tijelo (Node šalje ovo TOČNO nakon `GAME_OVER` za svaku partiju s barem jednim
pravim čovjekom — §8.7; §8.1 putuje kao `eligible`):
```json
{
  "resultId": "uuid-v4",
  "playedAt": "2026-09-08T20:00:00Z",
  "targetScore": 1001,
  "winnerTeam": "A",
  "scoreA": 1041, "scoreB": 789,
  "dealsCount": 10,
  "eligible": true,
  "players": [
    { "seat": 0, "team": "A", "uid": "firebase-uid-1", "isBot": false, "name": "Ivan",  "kind": "PLAYER" },
    { "seat": 1, "team": "B", "uid": null, "isBot": false, "isGuest": true, "name": "Gost123", "kind": "GUEST" },
    { "seat": 2, "team": "A", "uid": null, "isBot": true,  "name": "Bot Marko", "kind": "BOT" },
    { "seat": 3, "team": "B", "uid": "firebase-uid-3", "isBot": false, "name": "Ana", "kind": "PLAYER", "abandoned": true }
  ]
}
```
Od 2026-09-23 tijelo može nositi i neobavezno polje **`replay`** — puni zapis
partije (§8.8). Isti zahtjev, isti `resultId`, isti token; ako ga nema,
partija se bilježi kao i dosad.

`eligible`, `name` i `kind` su dodani 2026-09-22 i na backendu su
**opcionalni**: stariji game server ih ne šalje, pa backend izvede `eligible`
iz starog pravila (oba tima imaju ne-bot sjedalo), a `kind` iz
`isBot`/`isGuest`/`uid`. `uid`/`isBot`/`isGuest` ostaju u tijelu radi
kompatibilnosti unatrag. `DEMO` sjedalo šalje `isBot: true` i `uid: null` —
uid lažne osobe (`demo:`) **nikad** ne napušta Node proces.
Backend: upsert na `uuid` (ON CONFLICT DO NOTHING, isti obrazac kao
`IdempotencyService` — retry s istim `resultId` ne smije duplo zabrojiti,
Node ne pamti je li POST prošao ako veza padne usred odgovora).
Odgovor `200 { "recorded": true|false }`.

**Napuštena sjedala — `abandoned` (2026-12-02).** Igrač koji tijekom partije
konačno preda sjedalo (`Room.abandonSeat` — „Napusti igru“ — ili istek
reconnect holda) više ne nestaje iz rezultata. `GameRoom` za svaku partiju
(run) pamti po sjedalu **zadnjeg** pravog čovjeka (račun ili gost) koji ga je
napustio. Na `GAME_OVER`, po sjedalu:
- na kraju sjedi pravi čovjek (`PLAYER`) → javlja se on, kao i dosad (i kad je
  prije njega netko drugi napustio to sjedalo);
- na kraju sjedi bot (ili je stolica prazna, što je također bot) i čovjek je to
  sjedalo napustio u ovoj partiji → javlja se **taj čovjek** u svom sjedalu:
  `kind: "PLAYER"`/`"GUEST"`, njegov `uid` (gost bez uida, s `isGuest`), ime,
  `isBot: false` i **`"abandoned": true`**;
- inače kao i dosad. **Demo lutka ima prednost** pred napuštačem: u demo sobi
  direktor napuštenu stolicu popuni novom lažnom osobom i to se sjedalo javlja
  kao `DEMO`, bez napuštača.

`abandoned` se šalje samo kad je `true` (inače ga nema). Backend za takav red
**uvijek** sprema `won = false` — napustiti partiju nije način da se podijeli
pobjeda. §8.1 (`eligible`) i §8.7 („ima li ijednog čovjeka“) računaju se nad
**javljenim** popisom, pa je napuštač i dalje čovjek svog tima: partija iz koje
je izašao jedini čovjek jednog tima ostaje `eligible` za one koji su ostali,
umjesto da im se pretvori u „partiju protiv botova“, a stol koji su svi
napustili i botovi dovršili ipak se javlja (napuštači dobiju poraz). Stol samih
botova/demo lutaka bez napuštača i dalje se ne javlja. Karma je odvojena
(§8.6, `reportConfirmedAbandonment`) i ne mijenja se.

**Dostava (2026-12-02, `resultDelivery.ts`).** Tijelo se gradi **jednom**, na
`GAME_OVER` (soba se poslije mijenja), pa je `playedAt` uvijek trenutak kraja
partije, ne trenutak uspjelog ponovnog slanja. Zatim ide u memorijski red u
procesu koji ga šalje dok ga backend ne primi:
- ponovni pokušaj na mrežnu grešku, timeout (5 s), `408`, `429` i `5xx`;
  eksponencijalni backoff od 2 s, udvostručuje se do najviše 60 s, s
  „equal jitter“ (pola fiksno, pola slučajno); `Retry-After` u sekundama se
  poštuje do iste granice;
- **nikad** ponovno na ostale `4xx` — to je greška ugovora Node↔Java, logira
  se kao ERROR (`stats.report.rejected`, status + `resultId`) i odbacuje;
- odustaje nakon ~30 min od kraja partije ili kad red ima 200 tijela (odbacuje
  se najstarije) — WARN (`stats.report.gaveUp` / `stats.report.dropped`) s
  `resultId`;
- svi timeri su `unref`; na SIGTERM `server.close` pokuša još jednom sve što
  čeka (najviše 3 s) i logira `resultId`-ove koji nisu prošli
  (`stats.report.lostOnShutdown`).

Ponavljanje je sigurno jer je backend idempotentan po `resultId`. Red živi samo
u memoriji: pad samog game servera gubi ono što čeka (kao i partije u tijeku).
I dalje vrijedi: ništa od ovoga ne baca iznimku prema sobi i ne utječe na
partiju.

### 8.5 Korisnički endpoint (čitanje, Firebase auth)
`GET /user/me/game-stats` (postojeći `UserMeController`, `@Authenticated`):
```json
{
  "global": { "games": 42, "wins": 25, "losses": 17, "winRate": 0.595 },
  "byTargetScore": {
    "163":  { "games": 12, "wins": 7,  "losses": 5,  "winRate": 0.583 },
    "501":  { "games": 10, "wins": 6,  "losses": 4,  "winRate": 0.6 },
    "701":  { "games": 5,  "wins": 2,  "losses": 3,  "winRate": 0.4 },
    "1001": { "games": 27, "wins": 17, "losses": 10, "winRate": 0.63 }
  }
}
```
Prikaz: nova kartica na profilu (`frontend/src/pages/profile/`), uz postojeće
`TournamentsCard`/`MyPairsCard` uzorak. hr + sl i18n, obavezno.

**Detaljna statistika (2026-10-28, vlasnik, po uzoru na bela.fun).**
`GET /user/me/game-stats/details` (`GameStatsDetailsDto`), uz — ne umjesto —
gornjeg odgovora, jer `GameStatsDto` game server prosljeđuje i na stol.
Dvije populacije se ne miješaju (vlasnik, 2026-10-28):
- **Normalna partija** = svaki tim ima čovjeka (račun ili gost) ILI **demo
  lutku**. Demo lutka je lažna OSOBA, pa se za igrača koji je igrao protiv
  nje partija računa baš kao normalna, iako je Node javlja s
  `eligible: false` (`GameResultPlayerRepository.NORMAL_GAME`). Normalne
  partije čine omjer pobjeda (`GET /user/me/game-stats` i `vsHumans`),
  nizove, formu zadnjih 10, najveću pobjedu, broj dijeljenja i aktivnost.
- **Protiv botova** (`vsBots`) su partije u kojima jedan tim nema ni čovjeka
  ni demo lutku — vježba; vode se kao zasebna statistika i ne ulaze ni u što
  drugo.
- **Karma se ne mijenja:** i dalje broji samo `eligible` partije (§8.6).
Jedan ograničen upit (najnovijih 10 000 partija), presavijen u memoriji;
pokrivaju ga `GameStatsDetailsTest` (čisti) i `GameStatsNormalGamesTest` (na bazi: ljudi, demo, botovi). Prikaz: `pages/profile/GameStatsDetails.tsx`
unutar `GameStatsCard`.

### 8.6 Karma (pouzdanost) — NORMATIVNO (2026-09-21 redizajn)
Karma je **mali cijeli broj 0..10** i prikazuje se uvijek kao `x/10`. Formula
je namjerno takva da je igrač može ispričati u jednoj rečenici:

```
karma = KARMA_MAX − (partija napuštenih u posljednjih windowDays dana), pod je 0
```

KLIZNI prozor (`windowDays`, 30): svako napuštanje (`ABANDONED`, tek nakon
isteka reconnect gracea) teži na broj točno `windowDays` dana od svog
`occurred_at`, pa samo otpadne — nema kalendarskog reseta i nema "prijave"
koja bi ga uklonila ranije. **Nema više pozitivnih bodova**: dovršavanje
partija (§8.1) više ništa ne vraća — stari "svake tri završene +1" i brojač
`user_profiles.game_completed_since_recovery` koji ga je pratio su ukinuti.
Trag se i dalje PRIKAZUJE, samo se ne briše: karma nosi sa sobom razlog broja,
ne samo sam broj.

Vlasnik pravila je backend `GameReliabilityService`; Node je i ovdje samo
prijavitelj (`statsReporter.reportGameAbandonment` →
`POST /internal/game-reliability-events`, idempotentno po `eventId`).

**Wire:** `GET /internal/profiles/{uid}` (interni endpoint koji ovaj
poslužitelj čita) vraća, uz `karma` (uvijek, 10 za uid bez profila), i
`recentAbandons`, `recentGames` (dovršene, ubrojive partije u istom prozoru),
`totalAbandons` (otkad postoji račun, nikad se ne resetira) i `windowDays`
(30) — kao brojevi, uz `karma`. `profiles.ts` ih parsira obrambeno (konačni,
ne-negativni, zaokruženi brojevi; `windowDays` pada na 30 kad nedostaje) u
`AppProfile.reliability: PlayerReliability | null` — `null` kad backend nije
poslao nijedan od tri broja (stariji backend), tako da klijent ne izmišlja
nulu koju ne može jamčiti. `auth.ts withAppProfile` ga spaja u
`UserInfo.reliability` (`@bela/protocol`, **opcionalno** polje uz
`UserInfo.karma` i `KARMA_MAX = 10`, pa stariji klijent/server ne puca). Vidi
se samo članovima sobe, kao `karma`/`gameStats` — `RoomOccupant` u lobi listi
ga nema.

**Demo lutke** (`demo/identities.ts`, `GAME_DEMO_LOBBY`, DEMO-LOBBY.md) nose vlastiti
`reliability` konzistentan s izvučenom `karma` (`recentAbandons = KARMA_MAX −
karma`) — bez toga bi popup uz njihovu karmu bio prazan, što je samo po sebi
odaja (DEMO-LOBBY.md §3).

**Prikaz:** `RoomPanel` uz svako sjedalo (`SeatKarmaPill`, štit + `9/10`,
narančasto ispod 10, ništa kad server nije poslao karmu — botovi, gosti) i
`profile/GameStatsCard` (`x/10` + popover s razlogom, iz `reliability`). hr +
sl i18n obavezno.

### 8.7 Zapis za analitiku — NORMATIVNO (2026-09-22)
**Javlja se svaka gotova partija u kojoj je sjedio barem jedan pravi čovjek**
(`kind: "PLAYER"` ili `"GUEST"`), bez obzira na §8.1. Preskače se samo stol na
kojem nema nijednog pravog čovjeka — sami botovi i/ili demo lutke.

Zašto: do 2026-09-22 `statsReporter` je partiju koja nije `eligible` bacio
**prije** nego što bi ikamo stigla, pa čovjek koji je igrao s tri bota ili
protiv demo lobija nije postojao nigdje. Vlasnik je zato na admin ploči vidio
„Tko je igrao: 0“ i „Mjesta gostiju: 0“ na stranici na kojoj su ljudi stvarno
igrali. Drugi dio istog kvara: gost se slao kao `uid: null, isGuest: true`, pa
se spremao bez ijednog identifikatora — moglo ga se prebrojati, ali ne i
imenovati.

**Wire (§8.4):** `eligible: boolean` na partiji, `name: string` i
`kind: "PLAYER" | "GUEST" | "BOT" | "DEMO"` po sjedalu. `name` je ime kako je
pisalo iznad sjedala za stolom (ime bota, ime lažne osobe, ime gosta, igračevo
in-game ime) i za gosta je to **jedini** trag po kojem ga se može imenovati.
`resultId` ostaje isti idempotentni ključ.

**Podjela odgovornosti na backendu, bez iznimke:**

| Čitanje | Filtrira `eligible`? |
| --- | --- |
| `GameStatsService.statsFor` → profil, `GET /user/me/game-stats` | **da** |
| `GameResultPlayerRepository.countGamesSince(ByUid)` → karma prozor (§8.6) | **da** |
| `topPlayers` / `topGuests` → admin popis „Tko je igrao“ | ne (uz `rankedGames`/`rankedWins` kao ubrojivi podskup) |
| `countDistinctPlayers`, `anonymousSeatTally`, `companyGameTally` → admin brojači | ne |

Admin popis grupira **račune po `uid`**, a **goste po `player_name`** — gost
nema identifikator, pa se dvoje ljudi s istim imenom stapa u jedan red i UI to
izričito piše. Sjedala gostiju zabilježena prije ovog datuma nemaju ime i
ostaju samo u zbirnom brojaču.

### 8.8 Zapisi partija (replay) — NORMATIVNO (2026-09-23)

**Svaka partija koja se javlja backendu (§8.7) nosi sa sobom i svoj puni
zapis** — sve što se u njoj dogodilo, kao jedan JSON dokument. Zahtjev
vlasnika: „neka se sprema kao json negdje u tablicu“, da se botova igra može
proučavati na partijama koje su ljudi stvarno odigrali.

**Zašto.** Bot se ugađa na ručno napisanim scenarijima i na simulaciji protiv
samoga sebe — oboje pokazuje samo pozicije kojih se netko već sjetio. Arhiva
odigranih partija je jedini izvor pozicija koje nitko nije osmislio.

**Što se bilježi:** ono što §8.7 javlja, dakle svaka gotova partija u kojoj je
sjedio barem jedan pravi čovjek. Stol na kojem nema nikoga pravog (sami botovi
i/ili demo lutke) **se ne bilježi** — takva partija je bot protiv samoga sebe i
ne uči ga ničemu novom. Jedina iznimka je `GAME_REPLAY_BOT_SAMPLE` (udio 0..1,
zadano **0**): namjerno uzorkovanje takvih partija kao *baseline* za usporedbu.
Uzorkovana partija postaje običan `game_results` redak s `eligible: false`, pa
se vidi i u admin brojaču „sami botovi“.

**Gdje se hvataju karte.** Engine ih ne čuva: `GameState.history` je samo
`DealScore[]`, a `startDeal` za sljedeću podjelu radi potpuno novi state — ruke
i štihovi prethodne podjele nigdje ne prežive. Zato ih bilježi
`packages/server/src/replay.ts` (`ReplayRecorder`), kojemu `GameRoom.apply()`
predaje svaku redukciju kao `(before, after, events)`. Ruke se hvataju na
`HAND_COMPLETED` — jedini trenutak u kojem postoje sve 32 karte, a nijedna još
nije odigrana — a talon se čita iz `before.stock` istim hodom kojim ga engine
dijeli (2 karte po sjedalu od sjedala iza djelitelja). Snimač je ograničen:
najviše `MAX_RECORDED_DEALS` (64) podjela, pa `truncated: true`.

**Oblik dokumenta** (`version: 1`):

```jsonc
{
  "version": 1,
  "botVersion": "2026-09-23",          // BOT_VERSION iz @bela/bots
  "settings": { "targetScore": 501, "gameEndRule": "prolaz",
                "noDeclarations": false, "allowBela": true, "trickReview": "off" },
  "seats": [ { "seat": 0, "team": "A", "kind": "PLAYER", "uid": "…", "name": "Ivan" }, … ],
  "deals": [ {
      "dealNo": 1, "dealer": 0,
      "hands":  { "0": [ …8 karata… ], "1": […], "2": […], "3": […] },  // svih 32
      "talon":  { "0": [ …2 karte… ], … },                              // druga runda dijeljenja
      "bidding": [ { "seat": 1, "action": "PASS" },
                   { "seat": 2, "action": "CALL", "trump": "HERC", "forced": false } ],
      "declarations": [ { "seat": 2, "kind": "SEQUENCE", "cards": […], "points": 20 } ],
      "declarationsScoringTeam": "A", "belaDeclared": null, "belaRefused": null,
      "belot": null,
      "tricks": [ { "no": 1, "leader": 1,
                    "plays": [ { "seat": 1, "card": "JHERC" }, … ], "winner": 0 } ],
      "dealScore": { … },                 // null ako je podjelu prekinuo `dosta`
      "runningScore": { "A": 62, "B": 100 }
  } ],
  "winner": "A", "scoreA": 501, "scoreB": 300, "dealsCount": 6,
  "playedAt": "2026-09-23T20:00:00.000Z", "durationMs": 412345
}
```

Ruke se bilježe **u cijelosti, i one koje igrač nikad nije vidio**. Partija je
gotova, dokument nikad ne ide igraču (samo admin izvoz), a zapis s kartama
samo jednog sjedala ne bi odgovorio ni na jedno pitanje zbog kojeg postoji.
U dokumentu nema tokena, e-maila ni koda sobe; `demo:` uid nikad ne izlazi iz
Node procesa.

**Veličina.** Odigrana partija do 501 u 6 podjela ≈ **13 KB** kompaktnog JSON-a
(~2 KB po podjeli), partija do 1001 ≈ 25-30 KB.

**Prijenos (§8.4).** `replay` je **neobavezno polje istog POST-a** — jedan
zahtjev, jedan ključ idempotencije (`resultId`), jedan token. Ako serijalizirani
zapis prijeđe **512 KB**, šalje se bez njega i loguje se `warn`
(`stats.replay.tooLarge`) — rezultat je važniji od arhive. Stariji backend
polje jednostavno ignorira (Quarkusov Jackson ne puca na nepoznata polja), a od
2026-09-23 ga `GameResultReportRequest` i izričito prima.

**Backend.** Tablica `game_replays` (changeset `2026-09-23-game-replays`):
`game_result_id` UNIQUE FK → `game_results` ON DELETE CASCADE, `replay jsonb`,
`bot_version`, `size_bytes`, `created_at`. Sprema se u **istoj transakciji** kao
i rezultat (`GameStatsService.record`); partija bez zapisa je sasvim normalna
partija. Nema GIN indeksa — ništa se ne pretražuje *unutar* dokumenta.
Čuvanje: `GameReplayRetentionJob` svaku noć briše zapise partija starijih od
`game.replays.retention-days` (zadano 180); statistika ostaje zauvijek.

**Izvoz (samo admin):** `GET /api/admin/game-replays?since=&until=&limit=`
vraća JSON Lines (`application/x-ndjson`), jedan zapis po retku, najnovije
prvo (`limit` zadano 500, najviše 5000); `GET /api/admin/game-replays/{resultId}`
vraća jedan dokument. Vidi `DEPLOY.md` za `curl` i `game/BOT.md` za to kako se
zapis pretvara u scenarij-test.

**Brisanje računa.** Zapis se ne briše — partija je zapis četvero ljudi i
jedini materijal za te ruke. `AccountDeletionService` unutar dokumenta postavlja
`uid` i `name` na `null` na svim sjedalima odlazećeg korisnika (jsonb update);
ostaje „sjedalo 2, tim A, igrač“ bez ičijeg identiteta.
