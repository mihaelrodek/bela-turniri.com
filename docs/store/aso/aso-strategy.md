# ASO strategija — Belot Games

Zašto su nazivi, podnaslovi i ključne riječi u [`app-store.md`](app-store.md) i
[`google-play.md`](google-play.md) baš takvi, kojim redom lokalizirati, kada
tražiti ocjenu i što u aplikaciji promijeniti da trgovine i preporuke rade za
nas. Pisano 2026-10-12, prije prve objave.

> **Ograda o podacima.** Bez plaćenog ASO alata nemamo stvarne volumene
> pretrage za ovu regiju; procjene ispod su kvalitativne (kako ljudi u regiji
> govore i što konkurencija koristi u nazivima). Prvih 4–6 tjedana nakon
> objave provjeri ih na stvarnim podacima: **App Store Connect → App Analytics
> → Sources → App Store Search** i **Apple Search Ads** (besplatan račun
> prikazuje *popularity* za ključnu riječ po zemlji), te **Play Console →
> Statistics / Store performance → Search terms**. Ključne riječi na iOS-u
> mijenjaju se samo s novom verzijom, pa planiraj iteraciju uz 1.0.1/1.1.

---

## 1. Tržišta

| Prioritet | Tržište | Što ljudi kažu / tipkaju | Jezik listinga koji vide |
|---|---|---|---|
| 1 | Hrvatska | **bela**, bela online, bela blok, mađarice, kartanje, "igre s kartama" | hrvatski |
| 1 | BiH | bela **i** belot (ovisno o kraju), karte, kartanje, mađarice/madjarice | iOS: hr ako je uređaj na hr, inače en-GB; Play: **bosanski custom store listing** za BiH (`google-play.md` §5a) |
| 2 | Srbija, Crna Gora | **belot**, belot online, karte, "igre sa kartama", ćirilica **белот** | en-GB (iOS), **sr** (Play) |
| 2 | Slovenija | bela, belot, karte, "igre s kartami" | slovenski |
| 2 | Dijaspora DE/AT/CH | isto kao doma (bela/belot/blok) — tipkaju na našem jeziku čak i kad je telefon na njemačkom | njemački |
| 3 | Dijaspora IE, US, CA, AU | bela, belot, "bela card game", "belote" | engleski (sve 4 varijante) |
| 3 | S. Makedonija | белот (ćirilica), belot | en-GB (iOS); Play bez mk listinga → zadani |

### Dvije zamke koje utječu na ključne riječi
1. **"bela" znači "bijela" na srpskom i slovenskom.** U Srbiji i Sloveniji je
   upit *bela* bučan (bijele pozadine, "bela" pjesme, imena). Zato srpski Play
   naslov vodi s **belot**, a slovenski listing uz *bela* nosi i *karte,
   kartanje, madžarske*.
2. **"белот" / "belot" je i bugarska igra** — Bugarska ima velik vlastiti
   belot s drukčijim pravilima i jakom konkurencijom, a ćirilica je ista.
   Bugarin koji nađe aplikaciju preko "белот" očekuje bugarska pravila i može
   ostaviti 1 zvjezdicu "pogrešna pravila". **Odluka vlasnika 2026-10-12
   (revidirana isti dan): Bugarska se NE isključuje** — aplikacija je dostupna
   u svim zemljama. Rizik se pokriva rečenicom u opisu da se igra po
   hrvatskim/regionalnim pravilima. Isto, u manjoj mjeri, vrijedi za francuski "belote"
   (Francuska nema naš listing, pa je rizik mali).

   **Ostaje li "белот" u Keywords?** Da. Dovodi i bugarske korisnike (uz
   gornji rizik), a jedini je način da nas nađe
   **srpska i makedonska ćirilična** pretraga (Srbija, Republika Srpska,
   S. Makedonija — tipkovnica na ćirilici je tamo česta), a ćirilica se ne
   preslovljava automatski u "belot". Košta 10 bajtova po polju. Bugarske
   korisnike opis upozorava rečenicom o hrvatskim pravilima.

---

## 2. Ključne riječi — obrazloženje

| Pojam | Namjera korisnika | Konkurencija | Gdje stoji kod nas |
|---|---|---|---|
| bela | igra (hr) | visoka — 6+ aplikacija s "Bela" u nazivu | **naziv** (hr/sl/en/de) |
| belot | igra (rs/ba/mk) | srednja u regiji, visoka u BG | **brend** "Belot Games" — u nazivu svugdje |
| bela online / belot online | online igra | visoka (Fran Grgić, Tomislav Perić) | naziv "Bela online" + sl/hr; "online" u en/de podnaslovu |
| bela blok / blok | bodovanje za pravim stolom | srednja (Bela Blok, Bela Blok Pro) | hr **podnaslov** ("…i blok"), en/de/sl Keywords |
| mađarice / madjarice | karte s mađarskim uzorkom | **niska** — nitko ih nema u nazivu | Keywords svih jezika (obje varijante; *đ* se ne rastavlja na *d*, pa su to za tražilicu dvije različite riječi) |
| karte, kartanje, kartaška | opća kartaška igra | vrlo visoka (pasijans, poker, remi) | podnaslov (hr), Keywords — sekundarno, vrijedi za kombinacije ("bela karte") |
| igre s kartama | opće | vrlo visoka | "igre" u hr Keywords; *s kartama* nije vrijedno mjesta |
| belote, belotte | stranci / francuski naziv | srednja (globalno) | Keywords; "Belote" u opisu |
| botovi / bots | igra sam | srednja | sl/en/de podnaslov, hr Keywords |
| zapisnik, bodovi, adut | blok i pravila | niska | hr/sl Keywords (dugi rep) |
| белот, бела, карте | srpska/makedonska ćirilica | niska kod nas (Bugarska uključena — vidi §1) | en-GB Keywords (iOS), "белот" i u hr/en-US/de/sl Keywords, red na dnu sr opisa (Play) |

Pravila koja su primijenjena:
- **Apple kombinira riječi** iz naziva, podnaslova i Keywords *iste*
  lokalizacije — "Bela" (naziv) + "blok" (podnaslov) pokriva "bela blok", pa
  nijedna riječ iz naziva/podnaslova nije ponovljena u Keywords. Riječi iz
  *različitih* lokalizacija se ne kombiniraju.
- **Bez imena konkurenata** u Keywords (Apple 2.3.7 to odbija): nema "bela
  pro", "bela blok pro", "fran", "belote online" kao tuđeg brenda.
- **Jednina/množina**: Apple dijelom radi stemming za engleski, za hrvatski
  ne treba računati na to — zato su odabrani najčešći oblici (*karte*,
  *botovi*, *mađarice*), ne svi padeži.
- **Svako Keywords polje ≤ 100 i znakova i UTF-8 bajtova**, pa prolazi i ako
  ASC broji bajtove (ć, đ, ćirilica = 2 bajta).
- **Play nema Keywords**: pojmovi su upleteni u naslov, kratki opis i
  podnaslove odlomaka (IGRAJ BELU ONLINE…, BELA BLOK…). Ponavljanje glavnog
  pojma 3–5 puta u dugom opisu je u redu; popis riječi na dnu nije.

---

## 3. Naziv i podnaslov uz brend "Belot Games"

| Opcija (App Store naziv) | Znakova | Za | Protiv |
|---|---|---|---|
| **Belot Games: Bela online** ← preporuka hr/sl | 24 | brend + dva najjača hr pojma u polju s najvećom težinom; čita se prirodno | "online" je generičan |
| Belot Games: Bela & blok | 24 | gađa i blok publiku | "online" tada mora u podnaslov, a hr podnaslov već nosi kartanje |
| Belot Games | 11 | čisto | gubi "bela" — najvažniju hr riječ — u polju s najvećom težinom |
| **Belot Games: Bela Card Game** ← en | 27 | stranac odmah zna što je; "card game" je engleski upit | — |
| **Belot Games: Bela Kartenspiel** ← de | 29 | isto za njemački | — |
| **Belot Games: Belot i bela** ← Play sr | 25 | u Srbiji se igra zove belot | ponavlja "belot" (na Playu bezopasno) |

Podnaslov (App Store) — hr **"Kartanje s prijateljima i blok"** (30/30): naziv
već kaže *što* (bela online), podnaslov kaže *s kim* i dodaje drugu publiku
(blok). en/de/sl podnaslov naglašava prijatelje i botove, jer je to razlika
prema "Bela Blok" aplikacijama i odgovor na "nemamo četvrtog".

Ostalo o nazivu:
- **Ime ispod ikone** (`CFBundleDisplayName` / `app_name`) neka bude samo
  **Belot Games** (11 znakova — ne reže se). To radi agent koji preimenuje kod;
  provjeri i `GAMES_BRAND_NAME` u `site.ts` i `GAMES_NAME` u `vite.config.ts`.
- **Rezerviraj naziv odmah** u App Store Connectu (nova aplikacija s nazivom
  drži ga) i na Playu (draft) — naziv mora biti jedinstven u App Storeu.
- Brend "Belot Games" pokriva domenu **belot.games** i srpsko/bosansko tržište;
  "bela" ostaje u opisnom dijelu naziva za Hrvatsku. Ne mijenjaj naziv često —
  promjena naziva resetira dio prepoznatljivosti i Apple je provjerava.

### Zašto je primarni jezik hrvatski
- Lokalizacija koja ne postoji pada na primarni jezik. Korisnik čiji je
  telefon na srpskom ili bosanskom (za te jezike nema lokalizacije) tada vidi
  **hrvatski**, koji razumije — s engleskim kao primarnim vidio bi engleski.
- Hrvatska je prvo tržište, a recenzija i podrška su na hrvatskom.

### Redoslijed lokalizacija
1. **hr** — primarni, App Store + Play.
2. **en** — App Store: U.K., U.S., Australia, Canada (isti tekst; različiti
   Keywords U.K./U.S.); Play: en-US + en-GB. Bez AU/CA na App Storeu bi
   Australac/Kanađanin vidio hrvatski.
3. **de** — dijaspora DE/AT/CH (App Store + Play).
4. **sl** — App Store (ako ga ASC nudi) + Play.
5. **sr** — samo Play (latinica); na iOS-u pokriven en-GB Keywordsima. Kad
   aplikacija dobije srpski UI, ažuriraj red "Jezici" u svim opisima.
6. **bs** — ni App Store ni Play nemaju bosanski jezik listinga. Play:
   **custom store listing ciljan na Bosnu i Hercegovinu** s bosanskim tekstom
   (`google-play.md` §5a) — jedini način da korisnik u BiH vidi bosanski.
   App Store: pokriveno hr listingom (uređaj na hrvatskom) i en-GB Keywords;
   bosanski pojmovi za pretragu (bela, belot, karte, kartanje, mađarice)
   isti su kao hrvatski/srpski i već su u poljima (`app-store.md` §5).
7. Kasnije, ovisno o podacima: **mk** (Play), francuski **ne** (druga pravila),
   bugarski tek ako bugarski korisnici stvarno dođu (tada razmisliti i o bugarskim pravilima).

---

## 4. Kada tražiti ocjenu u aplikaciji

Koristiti **isključivo** sistemski prompt: iOS `SKStoreReviewController` /
`AppStore.requestReview`, Android **Play In-App Review API** (u Capacitoru npr.
`@capacitor-community/in-app-review`). Vlastiti dijalog "Sviđa li ti se
aplikacija? → da ide u trgovinu, ne ide u kontakt" Apple zabranjuje
(5.6.1 — filtriranje ocjena), a oba sustava ionako sama ograničavaju koliko
puta se prompt stvarno prikaže (Apple najviše 3× u 365 dana).

**Kadenca u kodu** (`frontend/src/game/util/appReview.ts`, odluka vlasnika
2026-10-12):

| Konstanta | Vrijednost | Značenje |
|---|---|---|
| `MIN_FINISHED_GAMES` | 5 | prvi put se pita tek nakon **pobjede**, kad je na uređaju završeno **≥ 5 partija** |
| `GAMES_BETWEEN_ASKS` | 20 | sljedeći put tek nakon **≥ 20 novih** završenih partija… |
| `MIN_DAYS_BETWEEN` | 60 | …**i** ≥ 60 dana od prethodnog pitanja (oba uvjeta) |
| `MAX_ASKS` | 3 | najviše **3 pitanja ukupno**, nikad više |

Uvijek samo **sistemski sheet** (nema vlastitog dijaloga ni "predpitanja").
Prompt se pokazuje na ekranu kraja partije, **nakon** proslave pobjede,
nikad usred podjele. Sustav (Apple/Google) ionako može prešutjeti poziv, pa
"pitano" ne znači "prikazano" — to je u redu.

**Nikad:** nakon poraza, nakon napuštanja/izbacivanja, na prvom pokretanju,
iz push notifikacije, ni dok je otvoren drugi dijalog.

Preporuka za kasnije (nije u kodu): blok-korisnici koji ne igraju online
nikad ne dođu do okidača; ako podaci pokažu puno takvih korisnika, isti
obrazac (5 / +20 i 60 dana / max 3) može se primijeniti na kraj serije u
bloku.

Na sve recenzije u prvim tjednima **odgovaraj** (ASC i Play to dopuštaju) —
na jeziku recenzije, konkretno ("dodano u 1.0.2").

---

## 5. Kontrolna lista za lansiranje (ASO dio)

Tehnički dio (potpisi, Firebase, deep linkovi) je u
`BELA-GAMES-NATIVE.md` §8/§10 i `STORE-SUBMISSION.md`.

**Prije predaje**
- [ ] Naziv "Belot Games: Bela online" rezerviran u ASC i na Playu.
- [ ] Ime ispod ikone = "Belot Games" na oba OS-a; ikona ista u trgovini i na uređaju.
- [ ] Sve lokalizacije iz `app-store.md` i `google-play.md` upisane (hr, en ×4 / ×2, de, sl; na Playu i sr + bs custom listing).
- [ ] Screenshotovi: iPhone 6.9", iPad 13", Android telefon (+ tablet ako Play traži), natpisi po jeziku; set različit od aplikacije Bela Turniri.
- [ ] Feature graphic 1024×500 po jeziku (barem hr + en).
- [ ] `https://bela.games/kontakt`, `/privatnost`, `/uvjeti`, `/brisanje-racuna` otvaraju se na bela.games; po mogućnosti engleska verzija politike privatnosti (`../open-questions.md` §6).
- [ ] App Privacy (iOS) i Data safety (Play) popunjeni prema `app-store.md` §7 i `google-play.md` §9 — uključivo *Gameplay Content / Other actions*.
- [ ] Dobna oznaka: `app-store.md` §6, `google-play.md` §8.
- [ ] Dostupnost po zemljama: **sve zemlje** (odluka 2026-10-12, §1 — Bugarska se ne isključuje); provjeriti na oba portala.
- [ ] Play: custom store listing za **Bosnu i Hercegovinu** s bosanskim tekstom (`google-play.md` §5a).
- [ ] Play: novi osobni račun → zatvoreno testiranje 12+ testera kroz 14 dana; testere uzmi iz stvarne publike (igrači s turnira) — to su i prvi korisnici koji će ostaviti javnu recenziju na dan objave.
- [ ] Play: razmisli o **pre-registraciji** dok traje zatvoreno testiranje.

**Dan objave**
- [ ] Na bela.games: **Smart App Banner** za iOS (`<meta name="apple-itunes-app" content="app-id=…, app-argument=…">` u games ljusci) i vidljiv gumb "Preuzmi na Google Playu" za Android posjetitelje.
- [ ] Objava na bela-turniri.com (web, ne u aplikaciji Bela Turniri — unakrsno reklamiranje među dvjema aplikacijama povećava 4.3 rizik).
- [ ] Organizatori turnira i Facebook grupe za belu: link s porukom "igraj s ekipom online, besplatno, bez oglasa".

**Prvih 4–8 tjedana**
- [ ] Svaka 2 tjedna: search terms u ASC/Play → zamijeni Keywords koje ne donose prikaze (uz sljedeću iOS verziju).
- [ ] Promotivni tekst (iOS) mijenjaj slobodno — ne traži novu verziju (npr. najava srpskog jezika, novih karata).
- [ ] **Product Page Optimization** (iOS) i **Store listing experiments** (Play): prvo testiraj prvu sliku (stol s mađaricama vs. soba s prijateljima), zatim ikonu.
- [ ] **Custom Product Pages** (iOS) / **Custom store listings** (Play): zasebna stranica za blok-publiku (prva slika = blok) za link s bela-turniri.com i turnirskih objava.
- [ ] App Store **In-App Events** kad bude nešto vremenski određeno (npr. online turnir, novi špil).

---

## 6. Preporuke za aplikaciju (ASO i zadržavanje)

Samo preporuke — implementaciju poboljšanja dijeljenja u lobiju radi drugi agent.

1. **Ocjena u aplikaciji** prema §4 (sistemski API, okidač nakon pobjede).
2. **Pozivnica preko sistemskog share sheeta, ne samo kopiranje.** U regiji
   dominiraju **Viber i WhatsApp**; `@capacitor/share` je već ovisnost.
   Gumb "Pozovi" u sobi otvara share sheet s gotovom porukom, npr.
   *"Fali nam četvrti za belu! Uđi: https://bela.games/igra/soba/<id> (šifra
   1234)"* — link **i** šifra, jer neki otvore link, a neki tipkaju šifru u
   aplikaciji. Na webu `navigator.share`, uz kopiranje kao rezervu.
3. **Bogat pregled linka u Viberu/WhatsAppu.** Link sobe neka za crawlere
   (Caddy već prepisuje bot User-Agente na `/api/preview/*` za turnire)
   vraća OG naslov/opis/sliku: *"Ivan te zove na belu — Soba veseli-tigar ·
   do 1001"*. Viber i WhatsApp prikazuju taj pregled; goli URL bez slike se
   puno rjeđe otvara.
4. **Link radi i bez aplikacije.** Pozvani bez instalirane aplikacije
   otvara sobu u pregledniku (web igra postoji) — tamo Smart App Banner /
   Play gumb nudi instalaciju *nakon* partije, ne prije. Bez SDK-a za
   "deferred deep link" (atribucijski SDK pokvario bi priču "bez praćenja").
5. **Revanš jednim dodirom** na kraju partije (ista soba, isti ljudi) — najjači
   pokretač druge sesije za grupe prijatelja.
6. **Brze akcije ikone** (iOS Quick Actions / Android app shortcuts): "Nova
   igra", "Blok". To su prečaci na ikoni aplikacije, ne red prečaca u lobiju
   (taj se uklanja — odluka vlasnika 2026-10-12, pa ga nema ni u planu
   screenshotova).
7. **Prva sesija bez trenja**: igra kao gost je već tu; prijava tek kad
   korisnik želi spremiti statistiku. Recenzent mora doći do partije u jednom
   potezu (`BELA-GAMES-NATIVE.md` §7.1) — preko "Postavi svoj stol" i botova
   na praznim sjedalima; u napomenama za recenziju to opiši tim koracima.
   Statistika se ne mijenja nakon partije sa samim botovima (broje se samo
   partije u kojima su ljudi u obje ekipe) — i to piše u napomenama, da
   recenzent ne zaključi da statistika ne radi.
8. **Push s razlogom**: pozivnica u sobu i "partija kreće" — bez marketinških
   pushova (loše ocjene, a i Apple 4.5.4 traži privolu za promotivne).
9. **Srpski UI** (u izradi) — odmah nakon izlaska dodati u red "Jezici" i u
   promotivni tekst; to otvara Srbiju kao tržište prvog reda.
10. **Mjerenje bez analitičkog SDK-a**: oslanjaj se na App Analytics (ASC) i
    Play Console statistiku (instalacije po izvoru, search terms, konverzija
    listinga) — dovoljno za ASO i u skladu s izjavama o privatnosti.
