# Dizajn pregled 2026-10-14 — sažetak i plan

Tri neovisna pregleda, bez promjena u kodu:

| Izvještaj | Metoda | Opseg |
|---|---|---|
| `look-review.md` | Apple HIG (`.claude/skills/apple-look`) | igra kao nativna aplikacija: stol, soba, lobby, dijalozi, blok, chrome |
| `motion-review.md` | Apple WWDC "Fluid Interfaces" (`.claude/skills/apple-motion`) | sve animacije i geste u igri i bloku |
| `art-director-critique.md` + `design-principles-DRAFT.md` | "Designing websites with AI" (kritika + anti-AI-slop) | bela-turniri.com, admin, lobby igre, blok |

Sve brojke su iz koda i tokena (`system.ts`); ništa nije pokretano na uređaju.

## Ocjena

- **HIG:** *Critical issues* — veličine teksta i kontrola ispod Appleova minimuma, bez Dynamic Typea, kontrast u svijetloj temi, prijava/blokada nedostupna tijekom igre.
- **Pokret:** osjećaj "web", ne "nativno": bez odziva na dodir, bez haptike (mrtvi kod), sheetovi se ne mogu povući, štih se ne može prekinuti.
- **Art-direktor:** bela-turniri.com ima paletu, ali ne tezu (89 % teksta ≤ 14 px); blok jedini ima tezu (ogroman mono rezultat); 294 sirova radijusa naspram 62 tokena.

## Plan po fazama

### Faza 0 — prije predaje u App Store (S, 1–2 dana)
1. Tekst ≥ 11 px: status chipovi 9 → 11, MI/ONI, pills, portrait total 10 → 11–12.
2. Kontrole ≥ 28 px (cilj 44): pills 24 → 32, Da/Ne u DeclarePrompt 26 → 32, ⓘ i X 24 → 32, karma pill, chipovi sobe u short-landscape 22 → 28, blok chevron 20 → 28.
3. Kontrast svijetle teme: zlatna `#B88A24` (2.91:1) i `fg.subtle #8D7F6E` (3.49:1) → tamnije, ≥ 4.5:1 (brojevi u `look-review.md`).
4. Prijavi/Blokiraj dostupno i tijekom igre (App Review 1.2): u meni sjedala na stolu ili u postavkama igre.
5. A11y modala: TrickHistory/DeclarationsReveal kao `role="dialog"` + Esc + fokus; DealSummary i MissedTurnDialog dobiju naslov; dodati ključ `game.guest.avatar` (sva 4 jezika).
6. Sign in with Apple: gumb 44 px, Appleov logo, "Nastavi s Appleom". Live Activity: lokalizirati, "VI" → "ONI".
7. Dynamic Type barem ne smije rezati tekst: fiksne visine u HUD-u → `minH`, rem umjesto px gdje je jeftino. Puno praćenje sistemske veličine ostaje za kasnije.

### Faza 1 — osjećaj, jeftino (S, 1–2 dana)
1. Haptike koje već postoje (`yourTurn`, `trickWon`, `bela`) pozvati; dodati za odigranu i nelegalnu kartu.
2. Odziv na dodir karte: `_active` stanje + optimistički `pendingPlay` (blokira drugi dodir).
3. Moja karta leti iz svog slota u ruci (FLIP iz `CardFlight`), ne iz fiksne točke.
4. Smanjene animacije = kratki cross-fade, i u Chakra dijalozima; zamijeniti 4 ugniježđena `@keyframes`.
5. Timer poteza izvan Reacta (jedna `scaleX` animacija po roku); crveni blink ostaje.
6. Adut: backdrop fade umjesto nestanka u jednom frameu; let po luku (X/Y odvojeno), 650 ms ostaje.

### Faza 2 — struktura (M, tjedan)
1. Pravi sheetovi (Ark `drawer`, već u Chakri): grabber, swipe-to-dismiss s brzinom, snap točke — CreateGame, Settings, JoinByCode, blok RoundEntry.
2. Štih koji se može preskočiti (`queue.skip()` kad ja vodim).
3. Sakriti web NavBar u uspravnoj sobi dok traje igra (landscape to već radi).
4. Tema: opcija "Sustav" uz postojeći prekidač.
5. Jedna boja = jedno značenje: "igra se" jedna boja; MI/ONI u bloku tan kao na stolu (`SIDE_PALETTE.them = "purple"`, jedan redak — **odluka vlasnika**, crvena je bila izbor 2026-09-21).
6. Tipografska ljestvica na bela-turniri.com: `title` za naslove ekrana (naslov turnira 14 → 20+ px), `numeric` za novac i vrijeme, bez `FiDollarSign` uz eure.
7. Spring helper (~1 KB, WAAPI) umjesto cubic-bezier za let karata i skupljanje štiha. **Bez `motion` biblioteke** (iOS 15/16 bez `linear()`, +15–30 KB u offline chunku, sukob s Emotionom oko `transform`).

### Faza 3 — identitet (L, odluke vlasnika)
1. **Zeleni filc i u uspravnom stolu** — potpis igre (mađarice na filcu) danas postoji samo u landscapeu. Token plan u `look-review.md` (npr. muted tekst na filcu `#D2DDD5` 5.04:1, ONI bundeva-zlatna `#F2C14E` 4.20:1 bold).
2. **Donja tab traka Igraj | Blok | Profil u nativnoj ljusci** umjesto hamburgera; brisanje računa postaje 2 dodira umjesto 4 + skrol + "OBRIŠI".
3. "Upis": DealSummary koji se sam zatvara → krem kartica na filcu (jedan orkestrirani trenutak).
4. Drag-to-throw karte s prijenosom brzine, uz dodir, iza postavke.
5. bela-turniri.com: detalji turnira kao popis činjenica umjesto 10–14 pločica; `ListingCard` sa 8 slojeva i 3 zamućenja → 3 sloja; radijusi na tokene l1/l2/l3; tapeta s kartama samo na naslovnici.
6. Tri motiva umjesto dekoracije: blok-stupac MI | ONI, četiri znaka mađarica, "pločica" (datum → broj stola/runde/šifra sobe).

## Odluke za vlasnika
- Zeleni filc u uspravnom prikazu stola? (najveća vizualna promjena)
- Tab traka u nativnoj aplikaciji umjesto web navigacije?
- ONI u bloku: crvena (sadašnje) ili tan kao na stolu?
- Skratiti belot slavlje (desetak beskonačnih animacija)?
- Prihvatiti `design-principles-DRAFT.md` kao `DESIGN-PRINCIPLES.md` nakon pregleda?

## Nije moguće provjeriti bez uređaja
- Dynamic Type i Android skaliranje teksta.
- Kontrast teksta na landscape gradijentu (ovisi o položaju).
- `ios-games/` i `android-games/` ne postoje u repou.
