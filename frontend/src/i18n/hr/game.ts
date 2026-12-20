/* `game` — online bela: predvorje, soba, stol, karte, bodovanje.

   Hrvatski je izvor istine: oblik ove datoteke definira što
   `src/i18n/sl/game.ts` mora imati, a nedostajući slovenski ključ je
   compile error. Ključevi su plosnati unutar namespacea (leaf smije
   sadržavati točke; `t()` dijeli samo na PRVOJ točki) i adresiraju se kao
   `t("game.nesto")`.

   Brojevi idu kroz `usePlural()` / `tPlural()` — obitelji `.one/.few/.other`
   ovdje, `.two` dodatno u slovenskom (dvojina). */

export const game = {
    "room.privateGame": "Privatna igra",
    "room.allowSpectators": "Omogući gledatelje",
    "room.spectatorsAllowed": "Gledatelji omogućeni",
    "room.spectatorsDisabled": "Bez gledatelja",
    "guest.name": "Ime igrača",
    "guest.avatar": "Lik",
    "guest.youBadge": "Ti",
    "guest.loginInline": "Prijavi se",
    "guest.statsHintSuffix": "za spremanje statistike na svim uređajima.",
    "guest.nameOffensive": "To ime nije dopušteno. Odaberi drugo.",
    "onboarding.back": "Natrag",
    "onboarding.progress": "Korak {n} od {total}",
    "onboarding.welcomeTitle": "Bela, kad god poželiš",
    "onboarding.welcomeText": "Sjedni za stol s prijateljima ili protiv botova. Partija počinje za nekoliko sekundi.",
    "onboarding.feature.play.title": "Igraj online",
    "onboarding.feature.play.text": "S prijateljima, nasumičnim igračima ili botovima.",
    "onboarding.feature.blok.title": "Zapisnik za stol",
    "onboarding.feature.blok.text": "Igraš uživo? Vodi rezultat partije na mobitelu.",
    "onboarding.feature.guest.title": "Bez registracije",
    "onboarding.feature.guest.text": "Račun ti treba samo ako želiš statistiku na svim uređajima.",
    "onboarding.start": "Novi igrač — započni",
    "onboarding.haveAccount": "Već imam račun — prijavi se",
    "onboarding.nameTitle": "Kako da te zovemo?",
    "onboarding.nameHint": "Ovo ime vide ostali igrači za stolom.",
    "onboarding.namePlaceholder": "Tvoje ime",
    "onboarding.next": "Dalje",
    "onboarding.avatarTitle": "Odaberi svoj lik",
    "onboarding.avatarHint": "Lik sjedi uz tvoje ime za stolom.",
    "onboarding.guestNote": "Igraš kao gost. Kad se prijaviš, statistika te prati na svim uređajima.",
    "onboarding.accountTitle": "Spremi svoj napredak",
    "onboarding.accountText": "S računom ti se statistika i karma spremaju i prate te na svakom uređaju.",
    "onboarding.emailSignUp": "Registriraj se e-mailom",
    "onboarding.haveAccountPrompt": "Već imaš račun?",
    "onboarding.signIn": "Prijavi se",
    "onboarding.signInTitle": "Prijavi se u svoj račun",
    "onboarding.guest": "Igraj kao gost",
    "onboarding.guestConfirmTitle": "Igrati kao gost?",
    "onboarding.guestConfirmText": "Kao gost tvoja statistika ostaje samo na ovom uređaju. Ako ga promijeniš ili obrišeš aplikaciju, gubiš je. Prijavom se sve sprema na tvoj račun.",
    "onboarding.guestConfirm": "Ipak igraj kao gost",
    "onboarding.guestCancel": "Natrag na prijavu",
    "onboarding.emailTitle": "Registracija e-mailom",
    "onboarding.emailText": "Ime {name} već imamo. Treba još samo e-mail i lozinka.",
    "onboarding.passwordHint": "Barem 6 znakova.",
    "declarations.calculating": "Igra računa zvanja…",
    "declarations.starting": "Igra počinje…",
    // Prozor za zvanja (game/README.md §1.4, 2026-10-08): 3 s nakon aduta u
    // kojima igrač može ISKLJUČITI prijavu svojih zvanja. Zadano = prijavljuje.
    "declaring.ask": "Želiš li prijaviti zvanja?",
    "declaring.switch": "Prijava zvanja",
    "declaring.status": "Provjera zvanja…",
    "declaring.timeLeft": "Još {seconds} s",

    "lobby.heroLabel": "Belot Games",
    "lobby.heroTitle": "Tvoj stol. Tvoja ekipa.",
    "lobby.heroDescription": "Pronađi slobodan stol ili okupi svoju ekipu za novu partiju bele.",
    "room.visibility": "Vidljivost igre",
    "room.private": "Privatna",
    "room.public": "Javna",
    "room.waitingReady": "Nije spreman",
    "room.statsOverall": "Sve {wins}–{losses} · {percent}%",
    /* Naslov ukupne pločice u redu statistike (lobby header, 2026-09-20).
       Stari ključ `statsOverallLabel` ("Sve") ostao je bez čitača kad je
       RoomPanel prešao na `SeatStatPill` — `GameStatsPills.tsx` je posegnuo
       za istim imenom prije nego što je ikad postojao u ovom obliku, pa se
       u nastalom razmaku prikazivao sirovi ključ. Preimenovan i s novim
       tekstom po korisnikovu zahtjevu. */
    "room.statsTitle": "Ukupno",
    /* Karma = pouzdanost igrača, 0..10. Kratica uz sjedalo u lobiju. */
    "room.karma": "Karma {value}/{max}",
    /* Karma redizajn (2026-09-21): nema više bodova unatrag za odigrane
       partije — `KARMA_RECOVERY_GAMES` i njegov `{recovery}` parametar su
       povučeni. Umjesto toga svako napuštanje vrijedi točno `{window}`
       (prozor od 30 dana, `PlayerReliability.windowDays`) i onda samo
       otpadne. `{window}` je već gotova fraza ("30 dana"/"30 dni"), sastavljena
       preko `usePlural()`/`game.karma.daysDuration` u pozivnoj komponenti —
       ne prosljeđuje se goli broj u fiksnu imenicu (v. KARMA-CONTRACT.md). */
    "karma.explain": "Svi kreću s {max}. Napuštena partija skida 1 bod na {window}, zatim se bod sam vrati.",
    "karma.recentLabel": "Napušteno, {window}",
    "karma.recentValue": "{abandoned} od {total}",
    "karma.totalLabel": "Napušteno ukupno",
    "karma.tier.good": "Pouzdan",
    "karma.tier.fair": "Ponekad napušta",
    "karma.tier.poor": "Često napušta",
    /* Tablica iza karme (2026-12-10): natpis + brojka. `{window}` je već
       sklonjena fraza (`karma.lastDays`, ispod); "{abandoned} od {total}" su
       gole brojke bez imenice, pa nema sklanjanja. */
    /* "(u) zadnjih {n} dana" — pridjev ostaje "zadnjih" u svim kategorijama
       (isti pristup kao `pages.tournaments.relativeDays.inDays`), imenica
       "dan" sklonjena ispravno. */
    "karma.lastDays.one": "zadnji {n} dan",
    "karma.lastDays.two": "zadnjih {n} dana",
    "karma.lastDays.few": "zadnjih {n} dana",
    "karma.lastDays.other": "zadnjih {n} dana",
    /* Gola trajanja ("vrijedi X dana") za objašnjenje karme. */
    "karma.daysDuration.one": "{n} dan",
    "karma.daysDuration.two": "{n} dana",
    "karma.daysDuration.few": "{n} dana",
    "karma.daysDuration.other": "{n} dana",
    "room.statsTarget": "{target} {wins}–{losses} · {percent}%",
    "bot.label": "Bot",
    "rules.title": "Pravila podjele",
    "rules.noDeclarations": "Bez zvanja",
    "rules.withDeclarations": "Sa zvanjima",
    "rules.allowBela": "Bela je dopuštena",
    "rules.noBela": "Bez bele",
    "settings.gameName": "Ime za igru",
    "settings.gameNameHint": "Ime koje ostali igrači vide za stolom. Možeš ga promijeniti jednom u sedam dana.",
    "settings.gameNameSaved": "Ime je spremljeno.",
    "settings.gameNameNext": "Ime možeš ponovno promijeniti {date}.",
    "settings.gameNameOffensive": "To ime nije dopušteno. Odaberi drugo.",
    "settings.avatar": "Lik",
    "settings.avatarHint": "Lik koji ostali igrači vide za stolom.",
    "settings.alwaysReady": "Uvijek spreman",
    "settings.alwaysReadyHint": "Automatski budi spreman.",
    /* ─── Zajedničko ────────────────────────────────────────── */
    "common.cancel": "Odustani",
    "common.save": "Spremi",

    /* ─── Stanje veze ───────────────────────────────────────── */
    "connection.connecting": "Spajanje…",
    "connection.open": "Povezano",
    "connection.closed": "Veza je prekinuta — pokušavam ponovno",
    "connection.slow": "Veza je spora — pokušavam se spojiti",

    /* ─── Boje i vrijednosti karata ─────────────────────────── */
    // Hrvatski nazivi boja; simboli (♥♦♠♣) su francuski i ne prevode se.
    "suit.HERC": "herc",
    "suit.KARA": "kara",
    "suit.PIK": "pik",
    "suit.TREF": "žir",

    "rank.7": "sedmica",
    "rank.8": "osmica",
    "rank.9": "devetka",
    "rank.10": "desetka",
    "rank.J": "dečko",
    "rank.Q": "dama",
    "rank.K": "kralj",
    "rank.A": "as",

    // Kratice na samoj karti. Iste u svim jezicima — to su oznake na
    // francuskom špilu, ne riječi.
    "rankShort.7": "7",
    "rankShort.8": "8",
    "rankShort.9": "9",
    "rankShort.10": "10",
    "rankShort.J": "J",
    "rankShort.Q": "Q",
    "rankShort.K": "K",
    "rankShort.A": "A",

    // Ono što čitač ekrana pročita na karti: "dečko herc".
    "card.aria": "{rank} {suit}",

    /* ─── Mađarice (Tell uzorak) ────────────────────────────── */
    // Isti engine `Suit`/`Rank`, druga imena — bela se igra mađaricama, pa
    // su ovo zadana imena na stolu (francuska `suit.*` / `rank.*` ostaju za
    // francuski špil iz postavki). Vidi game/DESIGN.md §2.1.
    "suitHu.HERC": "srce",
    "suitHu.KARA": "bundeva",
    "suitHu.PIK": "list",
    "suitHu.TREF": "žir",

    "rankHu.7": "sedmica",
    "rankHu.8": "osmica",
    "rankHu.9": "devetka",
    "rankHu.10": "desetka",
    "rankHu.J": "dolnji",
    "rankHu.Q": "gornji",
    "rankHu.K": "kralj",
    "rankHu.A": "as",

    // Godišnje doba na Tell asu — samo za aria-label asa.
    "season.HERC": "proljeće",
    "season.KARA": "ljeto",
    "season.PIK": "jesen",
    "season.TREF": "zima",

    "card.ariaAce": "as {suit} ({season})",

    /* ─── Predvorje (/igra) ─────────────────────────────────── */
    "lobby.metaTitle": "Igraj belu online — bela-turniri.com",
    "lobby.metaDescription": "Otvori sobu, pozovi ekipu ili dodaj botove i igraj belu u pregledniku.",
    "lobby.title": "Igraj belu",
    "lobby.subtitle": "Otvori sobu i pozovi ekipu — prazna sjedala popune botovi.",
    "lobby.createRoom": "Nova soba",
    "lobby.create": "Otvori sobu",
    "lobby.join": "Uđi",
    "lobby.target": "{target}",
    "lobby.playing": "Igra se",
    "lobby.finishMode.prolaz": "Prolaz",
    "lobby.finishMode.dosta": "Dosta",
    "lobby.private": "Privatna",
    "lobby.seats": "{taken}/{total} sjedala",
    "lobby.status.LOBBY": "Čeka igrače",
    "lobby.status.PLAYING": "U tijeku",
    "lobby.status.FINISHED": "Gotovo",
    "lobby.empty.title": "Nema otvorenih soba",
    "lobby.empty.description": "Budi prvi — otvori sobu i počni odmah.",
    "lobby.form.name": "Naziv sobe",
    "lobby.form.namePlaceholder": "npr. Petak navečer",
    "lobby.form.target": "Igra se do",
    "lobby.form.endRule": "Igra se na",
    "lobby.form.endRule.prolaz": "Prolaz",
    "lobby.form.endRule.dosta": "Dosta",
    "lobby.form.private": "Privatna soba",
    "lobby.form.minWinRate": "Postotak pobjeda",
    "lobby.form.minWinRateNone": "Bez uvjeta",
    "lobby.form.moreOptions": "Dodatne opcije",
    "room.minWinRate": "Najmanje {percent}% pobjeda",
    "room.minWinRateShort": "≥ {percent}% pobjeda",

    /* ─── Soba (/igra/soba/:id) ─────────────────────────────── */
    "room.metaTitle": "Soba {name} — bela",
    "room.joining": "Ulazim u sobu…",
    "room.backToLobby": "Natrag u predvorje",
    "room.invite": "Kopiraj poveznicu",
    "room.inviteCopied": "Poveznica je kopirana",
    "room.inviteCopyFailed": "Kopiranje nije uspjelo — evo poveznice",
    "room.sit": "Sjedni",
    "room.stand": "Ustani",
    "room.addBot": "Bot",
    "room.removeBot": "Ukloni bota",
    "room.ready": "Spreman",
    "room.readyOn": "Spreman",
    "room.readyOff": "Spreman",
    "room.seatsTaken": "{taken}/{total} sjedala zauzeto",
    "room.start": "Počni igru",
    "room.waitingForHost": "Čeka se da domaćin pokrene igru.",
    "room.emptySeatsFilled": "Prazna sjedala popunit će botovi.",
    "room.spectators": "Gledatelji",

    /* ─── Predvorje/soba v2 (bela.fun redizajn, game/DESIGN.md §1/§2.9) ──
       Novi predvorje (traka pretrage, šifra sobe, dijalozi) i soba
       (redovi sjedala, šifra za ulaz). Stari ključevi gore ostaju —
       koriste ih Seat.tsx i GameRoomPage.tsx koje ne diramo. */
    "lobby.heading": "Igre",
    "lobby.searchPlaceholder": "Pretraži sobe…",
    "lobby.searchAria": "Pretraži sobe",
    "lobby.newGame": "Nova igra",
    "lobby.joinByCode": "Pridruži se šifrom",
    "lobby.privateAria": "Privatna soba",
    "lobby.enterAria": "Uđi u sobu {name}",
    "lobby.seatsAria": "{taken} od {total} mjesta zauzeto",
    "lobby.create.title": "Postavi svoj stol",
    "lobby.create.targetAria": "Igraj do {target} bodova",
    "lobby.create.private": "Privatna igra",
    "create.quick.name": "Brza 163",
    "create.quick.title": "Brza igra",
    "create.quick.description": "Prvi do 163\nNajviše 3 dijeljenja, nakon trećeg pobjeđuje par s više bodova, nasumičan prvi djelitelj\nNema zvanja, vrijedi samo bela",
    "create.standard.title": "Klasična igra",
    "create.standard.description": "Prvi do {target}\nDijeli se dok jedan par ne prijeđe cilj\nZvanja i bela vrijede\nPravila mijenjaš pod „Dodatne opcije”",
    // Short label for the quick-play (163) discipline in tight stat pills —
    // the bare number "163" alone would not read as a discipline name the
    // way "501"/"701"/"1001" do, so it gets a word instead.
    "stats.quickLabel": "Brza",
    "lobby.joinByCode.title": "Pridruži se šifrom",
    "lobby.joinByCode.description": "Upiši 4-znamenkastu šifru sobe.",
    "lobby.joinByCode.privateTitle": "Uđi u igru {name}",
    "lobby.joinByCode.privateDescription": "Ova igra je privatna. Unesi šifru koju ti je prijatelj poslao.",
    "lobby.joinByCode.codeLabel": "Šifra sobe",
    "lobby.joinByCode.codeAria": "Šifra sobe, 4 znamenke",
    "lobby.joinByCode.clearAria": "Obriši sve znamenke",
    "lobby.joinByCode.backspaceAria": "Obriši zadnju znamenku",
    "lobby.joinByCode.enteredAria": "Uneseno {count} od {total} znamenki",

    "room.label": "Ime igre",
    "room.codeLabel": "🔒 Šifra za ulaz: {code}",
    "room.copyCode": "Kopiraj šifru",
    "room.codeCopied": "Šifra je kopirana",
    "room.codeCopyFailed": "Kopiranje nije uspjelo — evo šifre",
    "room.leaveAria": "Izađi iz sobe",
    // Kao i francuski simboli na kartama, "vs" ostaje isto u oba jezika —
    // to je oznaka u UI-u, ne riječ.
    "room.vs": "vs",
    "room.waitingSeat": "Slobodno mjesto",
    // Naslovi "MI"/"ONI" nad parovima su maknuti (strane su vezane uz
    // domaćina, iste su na svakom ekranu), pa grupiranje ostaje samo vizualno
    // — ovo ga vraća čitaču ekrana. Par 1 je uvijek domaćinov.
    "room.pairAria": "Par {n}",
    "room.versus": "VS",
    "room.addBotCta": "Dodaj bota",
    "room.launch": "Pokreni igru",

    /* ─── Sjedalo ───────────────────────────────────────────── */
    "seat.empty": "Prazno",
    "seat.dealer": "Djelitelj",
    "seat.dealerShort": "D",
    "seat.youSuffix": "{name} (ti)",
    "seat.disconnected": "Nije spojen",
    "seat.cardsInHand.one": "{n} karta u ruci",
    // `.two` je slovenska dvojina; hrvatski je nikad ne traži (vidi
    // `pluralCategory`), ali mora postojati jer `sl` tipizira ovu datoteku.
    "seat.cardsInHand.two": "{n} karte u ruci",
    "seat.cardsInHand.few": "{n} karte u ruci",
    "seat.cardsInHand.other": "{n} karata u ruci",

    /* ─── NOVO (redizajn sjedala, 2026-09-08) ───────────────────────────
       Sjedalo ima jednu anatomiju na sve četiri strane: avatar s oznakama u
       kutovima, pilula s imenom, pa jedan status-čip. Ovo su tri stringa
       koje taj čip odnosno oznaka trebaju. "{n} s" je kratica za sekunde
       (mjerna jedinica, ne brojiva imenica) pa namjerno nema množinu. */
    "seat.onTurn": "Na potezu",
    "seat.secondsShort": "{n} s",
    "seat.calledTrump": "Zove aduta: {suit}",

    /* ─── Zvanje aduta ──────────────────────────────────────── */
    "bidding.yourTurn": "Zovi aduta",
    "bidding.waitingFor": "{name} bira aduta",
    "bidding.passedSoFar": "Dalje: {names}",
    "bidding.callSuit": "Zovi {suit}",
    "bidding.pass": "Dalje",
    // Djelitelj govori zadnji i ne smije reći dalje ("mus").
    "bidding.mustCall": "Moraš zvati",

    /* ─── Stol ──────────────────────────────────────────────── */
    "table.caller": "zove",
    "table.holdsTrick": "Drži štih",
    "table.trumpSet": "Adut je {suit}",
    "table.settings": "Postavke igre",
    "table.layoutLandscape": "Prikaz preko cijelog ekrana",
    "table.layoutNormal": "Uobičajeni prikaz",
    "table.rotatePortrait": "Okreni mobitel uspravno",
    "table.rotatePortraitHint": "Igra je u uobičajenom prikazu. Za prikaz preko cijelog ekrana dodirni gumb ispod.",
    "table.secondsLeft.one": "{n} sekunda",
    "table.secondsLeft.two": "{n} sekunde",
    "table.secondsLeft.few": "{n} sekunde",
    "table.secondsLeft.other": "{n} sekundi",
    "table.turnTimeLeft": "Preostalo vrijeme za potez: {seconds} s",

    // Statusna pilula iznad ruke — tko je na potezu i što radi.
    "table.turnYou": "Tvoj potez",
    "table.turnOther": "{name} je na potezu",
    "table.turnCalling": "{name} zove",
    "table.turnYourCall": "Zovi aduta",
    "table.phaseBidding": "Zvanje aduta",
    "table.waiting": "Čekaj…",
    "table.spectatingIntro": "Gledaš igru",
    "table.spectatorCount": "Gledatelji: {count}",
    "table.declarationsPill": "Pregled zvanja",
    // Promo umjesto prazne ruke gledatelja (2026-09-29, korisnički zahtjev).
    "table.spectatorPromoTitle": "Igraj svoju partiju bele",
    "table.spectatorPromoSubtitle": "Besplatno, online, s prijateljima ili s botovima.",
    "table.spectatorPromoCta": "Igraj belu",

    // Brze reakcije za stolom (protokol `chat.react`).
    "table.reactions": "Reakcije",
    "table.reactionsToggle": "Prikaži reakcije",
    "table.sendReaction": "Pošalji reakciju: {reaction}",
    "table.reaction.nicePlay": "Bravo, majstore!",
    "table.reaction.lucky": "Sreća prati hrabre!",
    "table.reaction.mistake": "Ajoooooj!",
    "table.reaction.angry": "Grrrrr!",
    "table.reaction.hurry": "Može li to sporije? 🙄",
    "table.reaction.goodGame": "Dobra igra, svaka čast!",

    "table.trickCount.one": "{n} štih",
    "table.trickCount.two": "{n} štiha",
    "table.trickCount.few": "{n} štiha",
    "table.trickCount.other": "{n} štihova",

    /* ─── Ruka ──────────────────────────────────────────────── */
    "hand.ariaLabel": "Tvoje karte",
    "hand.empty": "Nemaš više karata",
    "hand.illegalPlay": "Tu kartu trenutno ne možeš odigrati.",

    /* ─── Rezultat ──────────────────────────────────────────── */
    "score.us": "Mi",
    "score.them": "Oni",
    // iOS Live Activity labels, handed to the widget at start (2026-10-14, HIG review).
    "liveActivity.yourTurn": "Tvoj red",
    "liveActivity.bidding": "Licitacija",
    "liveActivity.dealDone": "Kraj podjele",
    "liveActivity.victory": "Pobjeda 🎉",
    "liveActivity.defeat": "Poraz",
    "liveActivity.gameOver": "Kraj igre",
    "liveActivity.waiting": "Čeka ažuriranje",
    "liveActivity.turnOf": "Na potezu: igrač {seat}",
    "liveActivity.target": "do {target}",
    "score.target": "do {target}",
    "score.currentDeal": "+{points} bodova · {tricks}",
    "score.calledBy": "zove {name}",
    "score.history": "Povijest",
    "score.historyTitle": "Povijest podjela",
    // Gledatelj nema "svoj" tim, pa mu se timovi imenuju kako ih zove protokol.
    "score.teamA": "Tim A",
    "score.teamB": "Tim B",
    "score.col.deal": "#",
    "score.col.trump": "Adut",
    "score.col.caller": "Zvao",
    "score.col.result": "Ishod",
    // Naslov malog "+150" uz veliki broj podjele — samo tooltip/aria, sam
    // broj nosi značenje. Uključuje i belu (README §2).
    "score.declarationBonus": "Zvanja",

    /* ─── Zvanja ────────────────────────────────────────────── */
    "declarations.title": "Zvanja",
    "declarations.none": "Nitko nema zvanja.",
    // Prazan tab kad se klikne MI/ONI za par koji ništa nije zvao (2026-09-20,
    // user request: odvojeni tabovi po paru umjesto pomiješanih redaka).
    "declarations.noneForTeam": "Nema zvanja",
    "declarations.bela": "Bela +20",

    "bela.title": "Bela!",
    "bela.by": "zove {name}",
    "trump.calledBy": "{name} zove {suit}",
    // Zvanje bele je IZBOR (game/README.md §1.4): pitamo jednom, kad se baca
    // prva od K/Q aduta. Odbijanje vrijedi za cijelu podjelu.
    "bela.ask": "Zovi belu?",
    "bela.askYes": "Da",
    "bela.askNo": "Ne",

    "belot.title": "BELOT!",

    "belot.congrats": "Čestitamo!",
    "belot.by": "Svih osam karata — {suit}",
    "belot.wins": "Partija je osvojena odmah",

    /* ─── Kraj podjele ──────────────────────────────────────── */
    "deal.summaryTitle": "{n}. podjela",
    "deal.autoCloseHint": "Zatvara se samo za nekoliko sekundi. Dodirni za zatvaranje.",
    "deal.cardPoints": "Bodovi iz karata",
    "deal.declarationPoints": "Zvanja",
    "deal.awarded": "Upisano",
    "deal.passed": "Prošli",
    "deal.fell": "Pali",
    "deal.wePassed": "Prošli smo",
    "deal.weFell": "Pali smo",
    "deal.theyPassed": "Oni su prošli",
    "deal.theyFell": "Oni su pali",
    "deal.stigljaUs": "Štiglja za nas (+90)",
    "deal.stigljaThem": "Štiglja za njih (+90)",
    "deal.fallExplained": "Tim koji je zvao nije prošao, pa svi bodovi podjele idu protivnicima.",
    "deal.next": "Sljedeća podjela",
    "deal.waitingForNext": "Čeka se sljedeća podjela…",

    /* ─── Kraj igre ─────────────────────────────────────────── */
    "over.youWon": "Pobjeda!",
    "over.youLost": "Poraz",
    "over.wonDescription": "Bravo, izgleda da si pravi bela majstor!",
    "over.lostDescription": "Više sreće drugi put!",
    "over.finished": "Partija je završena.",
    "over.belotDescription": "{name} je dobio svih osam karata iste boje i odmah osvojio partiju.",
    "over.backToLobby": "Natrag u predvorje",
    "over.newGame": "Nova igra",
    "over.finalScore": "Konačni rezultat",

    /* ─── Chat ──────────────────────────────────────────────── */

    /* ─── Greške (kodovi iz @bela/protocol) ─────────────────── */
    "error.UNAUTHENTICATED": "Prijavi se da bi igrao.",
    "error.ROOM_NOT_FOUND": "Soba više ne postoji.",
    "error.ROOM_FULL": "Soba je puna.",
    "error.WIN_RATE_TOO_LOW": "Za ulaz je potrebno najmanje {percent}% pobjeda.",
    "error.ROOM_CODE_REQUIRED": "Za ulaz u privatnu sobu potrebna je šifra.",
    "error.SPECTATORS_DISABLED": "Ova igra ne dopušta gledatelje.",
    "error.SEAT_TAKEN": "To je sjedalo zauzeto.",
    "error.NOT_HOST": "Samo domaćin može to napraviti.",
    "error.NOT_IN_ROOM": "Nisi u toj sobi.",
    "error.NOT_YOUR_TURN": "Nisi na potezu.",
    "error.ILLEGAL_MOVE": "Taj potez nije dopušten.",
    "error.RATE_LIMITED": "Presporo malo — previše poruka.",
    "error.BAD_REQUEST": "Nešto nije u redu sa zahtjevom.",
    "error.ALREADY_STARTED": "Igra je već počela.",
    "error.NOT_ENOUGH_PLAYERS": "Nema dovoljno igrača.",

    /* ─── Mock server (samo dev, /igra?mock=1) ──────────────── */
    "mock.youName": "Ti",
    "mock.otherName": "Domaćin",
    "mock.botName": "Bot {n}",
    "mock.roomName": "Demo soba",

    /* ─── Postavke igre (game/DESIGN.md §2.10) ──────────────── */
    /* Naslov bloka na vrhu „Postavke igre”: postavke SOBE, uređive dok se
       partija nije počela i samo domaćinu (game/README.md §3). */
    "settings.thisGame": "Postavke ove igre",
    "settings.title": "Postavke igre",
    "settings.tabProfile": "Profil",
    "settings.sound": "Zvuk",
    "settings.reduceMotion": "Smanji animacije",
    "settings.reduceMotionHint": "Također slijedi sistemsku postavku za smanjene animacije.",
    "settings.keepAwake": "Drži zaslon uključenim",
    "settings.deckType": "Vrsta karata",
    /* Četiri špila (2026-09-20): tri su mađarice i razlikuju se samo po
       crtežu — registar je u game/util/cards.ts, id-evi su ono što se pamti
       u localStorageu. */
    "settings.deck.klasicne": "Klasične",
    "settings.deck.moderne": "Moderne",
    "settings.deck.vektorske": "Vektorske",
    "settings.deck.francuske": "Francuske",
    "settings.recommended": "Preporučeno",
    "common.close": "Zatvori",

    /* ─── Pravila sobe — unmissable badges + potvrda (RoomPanel/CreateGameDialog) ──
       "Bez zvanja" / "Bez bele" moraju biti jasne svima za stolom, ne samo
       domaćinu, i host mora vidjeti sažetak izbora prije nego stvori sobu. */
    "room.spectatingFull": "Sva su mjesta zauzeta — gledaš igru dok se neko mjesto ne oslobodi.",

    /* ─── Čuvanje sjedala, aktivna soba, povratak (game/README.md §3) ─────
       DODANO NA KRAJ — ne premještaj i ne briši ključeve iznad. */
    "active.holdLeft": "Sjedalo ti se čuva još {time}",
    "active.holdNone": "Sjedalo je i dalje tvoje.",
    "active.resume": "Vrati se u igru",
    "active.leave": "Napusti igru",
    "active.leaveNow": "Napusti",
    "active.leaveConfirm.title": "Napustiti partiju?",
    "active.leaveConfirm.body": "Odmah gubiš mjesto za stolom, preuzima ga bot i više se ne možeš vratiti u ovu partiju. Gubiš i 1 bod karme (osim ako su za stolom ostali samo botovi).",
    "active.leaveConfirm.confirm": "Napusti partiju",
    "active.leaveConfirm.cancel": "Ostani",
    "active.seatBadge": "Tvoje sjedalo",
    "active.status.LOBBY": "Čeka početak",
    "active.status.PLAYING": "Igra u tijeku",
    "active.status.FINISHED": "Završeno",

    "reconnect.title": "Veza je prekinuta",
    "reconnect.hold": "Sjedalo ti se čuva još {time}",
    "reconnect.retrying": "Pokušavam se ponovno spojiti…",
    "reconnect.restored": "Ponovno si spojen i vraćen za stol",
    "phase.dealt": "Podijeljeno je prvih šest karata",
    "phase.dealtHint": "Pogledaj karte prije zvanja aduta",
    "phase.declarations": "Provjeravaju se zvanja",

    "exit.title": "Napustiti stol?",
    "exit.description": "Ako izađeš, odmah gubiš mjesto za stolom, preuzima ga bot i više se ne možeš vratiti u ovu partiju. Gubiš i 1 bod karme (osim ako su za stolom ostali samo botovi).",
    "exit.descriptionLobby": "Ako izađeš, odmah napuštaš sobu i tvoje mjesto za stolom se oslobađa.",
    "exit.stay": "Ostani u sobi",
    "exit.leave": "Izađi iz sobe",

    "missedTurn.title": "Propustio si potez",
    "missedTurn.body": "Vrijeme je isteklo pa je potez odigran umjesto tebe.",
    "missedTurn.back": "Vrati se u igru",

    "widget.title": "Aktivna soba",
    "widget.return": "Vrati se",
    "widget.leave": "Izađi",
    "widget.collapse": "Sažmi",
    "widget.expand": "Proširi",
    "widget.dismiss": "Sakrij",

    /* ─── Kompaktan red "Privatna igra" + "Spreman" (RoomPanel, mobilni layout) ──
       DODANO NA KRAJ — ne premještaj i ne briši ključeve iznad. */
    "room.privateGameShort": "Privatna",

    /* ─── Semafor okrenut kako treba + jedan dijalog na kraju partije ────
       (game/README.md §1.7, §2 — veliki broj su bodovi tekuće podjele,
       ukupni rezultat partije ide malo ispod)
       DODANO NA KRAJ — ne premještaj i ne briši ključeve iznad. */
    "score.matchTotal": "ukupno {total}",
    "over.dismiss": "U redu",

    /* ─── Gledanje štihova (game/README.md §1.8) ─────────────────────────
       Postavka sobe s TRI stanja, bira se pri otvaranju sobe i vrijedi za
       cijelu sobu. Srednje stanje je par igrača koji ZAPOČINJE štih — nikad
       "tko je na potezu".
       DODANO NA KRAJ — ne premještaj i ne briši ključeve iznad. */
    "rules.trickReview": "Gledanje štihova",
    "rules.trickReview.off": "Isključeno",
    "rules.trickReview.leaderPair": "Par koji je na redu",
    "rules.trickReview.all": "Svi",
    /* Lica trostrukog prekidača u „Nova igra” — puna rečenica iznad ostaje
       pristupačno ime svakog gumba, ovo je samo ono što stane u redak. */
    "rules.trickReviewShort.off": "Ne",
    "rules.trickReviewShort.leaderPair": "Na redu",
    "rules.trickReviewShort.all": "Svi",
    "rules.trickReviewBadge.off": "Bez gledanja štihova",
    "rules.trickReviewBadge.leaderPair": "Štihove gleda par koji je na redu",
    "rules.trickReviewBadge.all": "Štihove gledaju svi",

    "tricks.title": "Štihovi",
    "tricks.open": "Pogledaj odigrane štihove",
    "tricks.trickNo": "{n}. štih",
    "tricks.ledBy": "Otvorio:",
    "tricks.wonBy": "Štih uzeo:",
    "tricks.empty": "Još nema odigranih štihova.",
    "tricks.hiddenOff": "Gledanje štihova je isključeno u ovoj sobi.",
    "tricks.hiddenLeaderPair": "Štihove pregledava samo par koji je započeo trenutni štih.",

    /* ─── Jedna igra odjednom (game/README.md §3.2) ─────────────────────── */
    "error.ALREADY_IN_GAME": "Već imaš sjedalo u drugoj igri. Vrati se za stol ili je napusti.",
    "error.BLOCKED": "Ne možeš ući u ovu sobu.",
    "error.ALREADY_REPORTED": "Već si prijavio ovog igrača.",
    "moderation.menuAria": "Mogućnosti za igrača {name}",
    "moderation.report": "Prijavi igrača",
    "moderation.block": "Blokiraj",
    "moderation.unblock": "Odblokiraj",
    "moderation.blockTitle": "Blokirati igrača {name}?",
    "moderation.blockBody": "Nećeš vidjeti njegove reakcije ni profilnu fotografiju, njegove sobe bit će ti skrivene i nećete moći sjediti za istim stolom. Ova partija se nastavlja normalno. Blokadu možeš ukloniti u postavkama igre.",
    "moderation.blocked": "{name} je blokiran",
    "moderation.unblocked": "Blokada je uklonjena",
    "moderation.failed": "Radnja nije uspjela",
    "moderation.rateLimited": "Previše pokušaja. Pokušaj ponovno kasnije.",
    "moderation.guest": "Gost",
    "moderation.blockedHeading": "Blokirani igrači",
    "moderation.blockedEmpty": "Nemaš blokiranih igrača.",
    "moderation.blockedHint": "Njihove reakcije i fotografije su ti skrivene i ne sjedite za istim stolom.",
    "lobby.blockedByActive": "Već imaš igru u tijeku. Vrati se za stol ili pričekaj istek odbrojavanja.",
    "lobby.blockedRoom": "Ne možeš ući — već imaš aktivnu igru.",

    /* ─── "Dolazi uskoro" (src/game/GameComingSoonPage.tsx) ───────────────
       Ono što /igra prikazuje dok je produkcijski prekidač isključen
       (ops/toggle-game.sh). "Igraj" je od sada uvijek u izborniku, pa ova
       stranica mora sama objasniti zašto igre još nema. Bez odbrojavanja i
       bez datuma — ne znamo kada se prekidač pali.
       DODANO NA KRAJ — ne premještaj i ne briši ključeve iznad. */
    "comingSoon.metaTitle": "Igranje bele — uskoro — bela-turniri.com",
    "comingSoon.metaDescription": "Bela online je u pripremi. Turniri, kalendar, karta i bela blok rade kao i dosad.",
    "comingSoon.label": "Belot Games",
    "comingSoon.title": "Igranje bele — dolazi uskoro",
    "comingSoon.description": "Još radimo na online beli. Dok ne bude spremna, sve ostalo radi kao i dosad — turniri, kalendar, karta i bela blok.",
    "comingSoon.backToTournaments": "Idi na turnire",
    "comingSoon.openBlok": "Otvori bela blok",

    /* ─── Tko je u sobi + puna soba (game/README.md §3 "Lobby", §3.2) ─────
       Redak u predvorju sada pokazuje stvarne suigrače (`RoomSummary.occupants`),
       a soba bez slobodnog sjedala i bez gledatelja odbija ulaz unaprijed
       (`RoomSummary.joinable`) umjesto da te tiho pretvori u gledatelja.
       DODANO NA KRAJ — ne premještaj i ne briši ključeve iznad. */
    "lobby.full": "Puna",
    "lobby.fullBlocked": "Soba je puna — nema slobodnog sjedala.",
    "lobby.emptySeat": "Slobodno sjedalo",
    "lobby.occupantsAria": "Za stolom: {names}",
    "lobby.freeSeats.one": "još {n} slobodno sjedalo",
    // `.two` je slovenska dvojina; hrvatski je nikad ne traži, ali mora
    // postojati jer `sl` tipizira ovu datoteku.
    "lobby.freeSeats.two": "još {n} slobodna sjedala",
    "lobby.freeSeats.few": "još {n} slobodna sjedala",
    "lobby.freeSeats.other": "još {n} slobodnih sjedala",
    "lobby.spectateHint": "Sva sjedala su zauzeta — možeš gledati.",
    "room.sitHere": "Sjedni ovdje",

    /* ─── HUD v3 za stolom (game/DESIGN.md §6) ───────────────────────────
       Semafor je dobio traku napretka prema cilju partije; ona nosi i „do
       1001”, pa je stari podnožni redak nestao. Traka je samo 2 px visoka,
       zato joj treba izgovoriva verzija — ovaj ključ je `aria-label` trake,
       nikad vidljivi tekst.
       DODANO NA KRAJ — ne premještaj i ne briši ključeve iznad. */
    "score.progress": "Ukupno {total} od {target}",

    /* ─── Filtri u predvorju (2026-09-21, korisnikov zahtjev) ─────────────
       Traka pretrage dijeli redak s čipovima: "Ima mjesta" (samo sobe koje
       čekaju igrače i imaju slobodno sjedalo) i ciljni broj bodova. Sam broj
       (501/701/1001) nije riječ pa se ne prevodi — prevodi se samo ono što
       pročita čitač ekrana.
       DODANO NA KRAJ — ne premještaj i ne briši ključeve iznad. */
    "lobby.filter.hasSeats": "Ima mjesta",
    "lobby.filter.targetAria": "Prikaži samo igre do {target} bodova",
    "lobby.filter.public": "Javne",

    /* ─── Banner prema bela.games (2026-09-23, korisnikov zahtjev) ────────
       /igra na bela-turniri.com prikazuje ISTO predvorje kao bela.games, pa
       ništa nije govorilo da postoji posebna stranica za igranje. Vidi
       game/components/GamesSiteBanner.tsx — prikazuje se samo kad
       `!isGamesSite`. `stripText`/`stripLink` su skupljena jedna linija
       nakon odbacivanja hero kartice.
       DODANO NA KRAJ — ne premještaj i ne briši ključeve iznad. */
    "gamesSite.title": "Belot Games ima svoju stranicu",
    "gamesSite.titleShort": "Igraj online na bela.games",
    "gamesSite.subtitle":
        "Igraj belu online s prijateljima ili botovima na bela.games — bez računa, u pregledniku i na mobitelu.",
    "gamesSite.cta": "Prebaci se na bela.games",
    "gamesSite.ctaShort": "bela.games",

    /* ─── "Nauči kartati belu" (2026-09-29, zahtjev vlasnika) ─────────────
       Lekcije i probna partija na /igra/ucenje (game/learn). Tekst je
       namjerno kratak. Boje imaju OBA imena (`learn.suitBoth.*`: "Herc ili
       srce" …), a gdje stane samo jedna riječ prvo (`learn.suitShort.*`).
       Karte su uvijek dečko, dama, kralj, as — nikad "dolnji"/"gornji",
       neovisno o špilu. Parametri ({jack}, {suit} …) stoje u nominativu.
       `learn.play.*`, `learn.bidWhy.*` i `learn.illegal.*` su kategorije
       koje izvodi `@bela/bots` (tutor.ts) — ne dodavati tvrdnje koje taj
       modul ne provjerava.
       DODANO NA KRAJ — ne premještaj i ne briši ključeve iznad. */
    "learn.title": "Nauči kartati belu",
    "learn.metaTitle": "Nauči kartati belu — lekcije i probna partija",
    "learn.metaDescription": "Nauči belu korak po korak: boje, jačina karata, adut, zvanja i bodovanje, pa odigraj probnu partiju s botovima.",
    "learn.settingsRow": "Nauči kartati",
    "learn.settingsRowHint": "Kratke lekcije i probna partija s botovima.",
    "learn.prompt.title": "Znaš li kartati belu?",
    "learn.prompt.body": "Ako ne znaš, naučit ćemo te u nekoliko minuta, a onda te čeka probna partija s botovima.",
    "learn.prompt.learn": "Želim naučiti",
    "learn.prompt.knows": "Znam, idemo igrati",
    "learn.prompt.later": "Lekcije te uvijek čekaju u postavkama igre.",
    // Šalabahter (2026-12-12): jačina karata, zvanja i ključna pravila na
    // jednom listu, otvara se iz postavki igre (components/CheatSheet.tsx).
    "cheat.title": "Podsjetnik",
    "cheat.strength.title": "Jačina i vrijednost karata",
    "cheat.strength.plain": "Obična boja",
    "cheat.strength.trump": "Adut",
    "cheat.strength.weak": "slabija",
    "cheat.strength.strong": "jača",
    "cheat.strength.note": "Broj ispod karte su njezini bodovi. U adutu dečko i devetka skaču na vrh i vrijede najviše.",
    "cheat.decl.title": "Zvanja",
    "cheat.decl.seq3": "Tri u nizu",
    "cheat.decl.seq4": "Četiri u nizu",
    "cheat.decl.seq5": "Pet ili više u nizu",
    "cheat.decl.four": "Četiri dame, kralja, desetke ili asa",
    "cheat.decl.nines": "Četiri devetke",
    "cheat.decl.jacks": "Četiri dečka",
    "cheat.decl.bela": "Bela — kralj i dama aduta",
    "cheat.decl.belaExample": "Primjer kad je adut {suit}",
    "cheat.decl.example": "Primjer ruke",
    "cheat.decl.note": "Niz ide po redu 7, 8, 9, 10, dečko, dama, kralj, as u istoj boji. Boduje samo par s najjačim zvanjem; belu dobiva uvijek onaj tko je prijavi.",
    "cheat.decl.offBelaOnly": "U ovoj sobi zvanja se ne broje. Vrijedi samo bela.",
    "cheat.decl.offNoBela": "U ovoj sobi ne broje se ni zvanja ni bela.",
    "cheat.rules.title": "Ključna pravila",
    "cheat.rules.follow": "Poštuj boju kojom je štih otvoren i idi preko ako imaš jaču kartu.",
    "cheat.rules.trump": "Nemaš tu boju? Moraš sjeći adutom, i to jačim ako je adut već na stolu.",
    "cheat.rules.bonus": "Zadnji štih donosi +{last}, a svih osam štihova (štiglja) +{stiglja}.",
    "cheat.rules.fall": "Par koji je zvao adut mora skupiti više od pola bodova dijeljenja. Inače pada i protivnici dobivaju sve.",
    "cheat.rules.targetAny": "Pobjeđuje par koji prvi dođe do cilja partije.",
    "cheat.rules.target": "Cilj ove partije: {target}.",
    "cheat.rules.targetQuick": "Brza igra do {target}: bez zvanja, najviše tri dijeljenja, pobjeđuje veći zbroj.",
    "cheat.rules.endProlaz": "Igra se na prolaz: pobjeda se broji tek na kraju dijeljenja.",
    "cheat.rules.endDosta": "Igra se na dosta: partija završava čim par dođe do cilja, i usred dijeljenja.",
    "rulesPage.settingsRow": "Pravila igre",
    "rulesPage.settingsRowHint": "Sva pravila bele na jednom mjestu.",
    "rulesPage.title": "Pravila igre",
    "rulesPage.metaTitle": "Pravila bele — kako se igra",
    "rulesPage.metaDescription": "Pravila bele ukratko: zvanje aduta, što smiješ odigrati, vrijednost karata, zvanja, bodovanje i kraj partije.",
    "rulesPage.basics.title": "Osnove",
    "rulesPage.basics.opponent": "Protivnik",
    "rulesPage.basics.first": "igra prvi",
    "rulesPage.basics.dealer": "Djelitelj",
    "rulesPage.basics.caption": "D je djelitelj. Igra ide suprotno od kazaljke na satu, pa prvi igra igrač desno od djelitelja.",
    "rulesPage.basics.players": "Četiri igrača u dva para; partneri sjede jedan nasuprot drugome. Igra se s 32 karte, svatko ih ima 8.",
    "rulesPage.basics.goal": "Pobjeđuje par koji prvi dođe do cilja: 501, 701 ili 1001 bod, ili 163 u brzoj igri.",
    "rulesPage.bid.title": "Zvanje aduta",
    "rulesPage.bid.deal": "Svatko prvo dobije 6 karata. Počevši od igrača desno od djelitelja, svatko zove adut ili kaže „dalje”. Prvi koji zove određuje adut.",
    "rulesPage.bid.mus": "Ako svi kažu dalje, djelitelj mora zvati. To je mus.",
    "rulesPage.bid.rest": "Nakon zvanja svatko dobije još 2 karte.",
    "rulesPage.play.title": "Igranje",
    "rulesPage.play.lead": "Prvi štih otvara igrač desno od djelitelja, a svaki sljedeći onaj tko je uzeo prethodni.",
    "rulesPage.play.win": "Štih nosi najjači adut. Ako aduta u štihu nema, nosi ga najjača karta boje kojom je štih otvoren.",
    "rulesPage.play.partner": "Pravila vrijede i kad štih drži tvoj partner: i preko njega moraš ići jačom kartom ili sjeći.",
    "rulesPage.play.cutFollow": "Štih je presječen adutom: i dalje poštuješ boju, ali bilo kojom kartom.",
    "rulesPage.play.examples": "Primjeri",
    "rulesPage.play.cta": "Igraj",
    "rulesPage.values.title": "Vrijednost karata",
    "rulesPage.values.trump": "Adut",
    "rulesPage.values.plain": "Obična",
    "rulesPage.values.orderTrump": "Jačina u adutu: {order}",
    "rulesPage.values.orderPlain": "Jačina u običnoj boji: {order}",
    "rulesPage.scoring.title": "Bodovanje",
    "rulesPage.scoring.total": "{cards} u kartama + {last} za zadnji štih",
    "rulesPage.scoring.pass": "za prolaz kad nema zvanja",
    "rulesPage.scoring.stiglja": "svih 8 štihova (štiglja)",
    "rulesPage.scoring.fall": "Par koji je zvao adut mora skupiti više bodova od protivnika, zajedno sa zvanjima. Inače pada i protivnici dobivaju sve bodove dijeljenja.",
    "rulesPage.scoring.noRound": "Bodovi se ne zaokružuju.",
    "rulesPage.decl.belotRow": "Osam karata iste boje (belot)",
    "rulesPage.decl.belotValue": "Pobjeda",
    "rulesPage.decl.only": "Boduje samo par s najjačim zvanjem, zajedno sa svim zvanjima partnera. Drugi par za zvanja ne dobiva ništa.",
    "rulesPage.decl.bela": "Belu prijavljuješ kad baciš prvu od te dvije karte i tada je možeš i prešutjeti. Vrijedi bez obzira na to tko ima najjače zvanje.",
    "rulesPage.decl.trick": "Zvanja i bela vrijede samo ako par uzme barem jedan štih. Par bez štiha predaje ih protivnicima.",
    "rulesPage.decl.auto": "Zvanja se pronalaze sama nakon zvanja aduta. U prvih nekoliko sekundi možeš ih odbiti.",
    "rulesPage.ties.title": "Jednaka zvanja",
    "rulesPage.ties.fourBeatsSeq": "Četiri iste jače su od niza iste vrijednosti.",
    "rulesPage.ties.higher": "Od dva zvanja iste vrijednosti jače je ono s višom kartom.",
    "rulesPage.ties.order": "Ako su i dalje jednaka, jači je igrač koji je ranije na redu, počevši desno od djelitelja.",
    "rulesPage.end.title": "Kraj partije",
    "rulesPage.end.prolaz": "Na prolaz: partiju dobiva par koji nakon odigranog dijeljenja ima cilj ili više i vodi.",
    "rulesPage.end.dosta": "Na dosta: partija završava čim jedan par dođe do cilja, i usred dijeljenja.",
    "rulesPage.end.tie": "Ako su oba para izjednačena na cilju ili iznad njega, igra se još jedno dijeljenje.",
    "rulesPage.end.belot": "Osam karata iste boje (belot) odmah donosi pobjedu u partiji.",
    "rulesPage.end.quick": "Brza igra (163) igra se bez zvanja, uz belu, i najviše tri dijeljenja. Pobjeđuje veći zbroj.",
    "learn.progress": "Korak {n} od {total}",
    "learn.back": "Natrag",
    "learn.next": "Dalje",
    "learn.toPractice": "Probna partija",
    "learn.skipToPractice": "Preskoči na partiju",
    "learn.skipShort": "Preskoči",
    "learn.exit": "Izađi iz učenja",
    "learn.practice.leave.title": "Prekinuti probnu partiju?",
    "learn.practice.leave.body": "Partija se ne sprema — sljedeći put krećeš ispočetka.",
    "learn.practice.leave.confirm": "Prekini",
    "learn.practice.leave.cancel": "Nastavi igrati",
    "learn.check": "Provjeri",
    "learn.trumpIs": "Adut",
    "learn.strongestFirst": "Od najjače prema najslabijoj",
    "learn.seat.you": "Ti",
    "learn.seat.partner": "Partner",
    "learn.seat.right": "Desni protivnik",
    "learn.seat.left": "Lijevi protivnik",
    "learn.points.one": "{n} bod",
    "learn.points.two": "{n} boda",
    "learn.points.few": "{n} boda",
    "learn.points.other": "{n} bodova",
    "learn.suits.title": "Četiri boje",
    "learn.suits.intro": "Bela se igra s 32 karte: četiri boje, u svakoj osam karata. Svaka boja ima dva imena.",
    "learn.suits.start": "Isprobaj",
    "learn.suits.task": "Dodirni: {suit}",
    "learn.suits.right": "Točno, to je {suit}.",
    "learn.suits.wrong": "To je {tapped}. Tražimo: {target}.",
    "learn.suits.done": "Znaš sve četiri boje.",
    "learn.plain.title": "Jačina karata u običnoj boji",
    "learn.plain.ordered": "Obična boja: najjača karta je {ace} ({acePoints}), odmah iza {ten} ({tenPoints}). U adutu je redoslijed drukčiji — to je sljedeća kartica.",
    "learn.trick.task": "Koja karta nosi štih?",
    "learn.trick.wrongOffSuit": "Ta karta nije u boji kojom je štih otvoren, pa ga ne može uzeti.",
    "learn.trick.wrongTrumpWins": "Adut je jači od svake karte druge boje.",
    "learn.trick.wrongWeaker": "Na stolu je jača karta iste boje.",
    "learn.trump.title": "Jačina karata u adutu",
    "learn.trump.ordered": "U adutu na vrh skaču {jack} ({jackPoints}) i {nine} ({ninePoints}). Ostale karte ostaju istim redom.",
    "learn.follow.title": "Što smiješ odigrati",
    "learn.legal.task": "Koje karte smiješ odigrati?",
    "learn.legal.more": "Točno. Ima još karata koje smiješ odigrati.",
    "learn.follow.rule.suit": "Imaš boju kojom je štih otvoren — moraš je poštovati.",
    "learn.follow.rule.over": "Imaš jaču kartu te boje — moraš ići preko (iber).",
    "learn.follow.rule.trump": "Nemaš tu boju, a imaš aduta — moraš sjeći.",
    "learn.follow.rule.overtrump": "Na stolu je već adut — moraš dati jačeg ako ga imaš.",
    "learn.follow.rule.free": "Nemaš ni boju ni aduta — smiješ baciti bilo što.",
    "learn.illegal.followSuit": "Moraš poštovati boju.",
    "learn.illegal.mustOvertake": "Imaš jaču kartu te boje — moraš ići preko (iber).",
    "learn.illegal.mustTrump": "Nemaš boju — moraš sjeći adutom.",
    "learn.illegal.mustOvertrump": "Moraš dati jačeg aduta.",
    "learn.bid.title": "Zvanje aduta",
    "learn.bid.step.first": "Imaš šest karata i prvi si na redu.",
    "learn.bid.step.weak": "Prije tebe je rečeno dalje. Sad si ti na redu.",
    "learn.bid.step.forced": "Svi su rekli dalje, a ti dijeliš. To je mus: moraš zvati.",
    "learn.bid.task": "Što ćeš reći?",
    "learn.bid.other": "Može i tako. Savjet: {advice}",
    "learn.bid.forcedAny": "Mus je riješen. Savjet: {advice}",
    "learn.bidWhy.pass": "Dalje: bot s ovim kartama ne bi zvao.",
    "learn.bidWhy.forced": "Mus — moraš zvati.",
    "learn.bidWhy.jackAndNine": "Zovi {suit}: imaš dečka i devetku, dva najjača aduta.",
    "learn.bidWhy.jack": "Zovi {suit}: imaš dečka, najjačeg aduta.",
    "learn.bidWhy.nine": "Zovi {suit}: imaš devetku, drugog najjačeg aduta.",
    "learn.bidWhy.length": "Zovi {suit}: te boje imaš barem tri karte.",
    "learn.bidWhy.plain": "Zovi {suit} — tu bi boju zvao bot.",
    "learn.play.onlyCard": "Jedina karta koju smiješ odigrati.",
    "learn.play.leadTrump": "Izađi adutom — vadi adute.",
    "learn.play.leadAce": "Izađi asom.",
    "learn.play.leadLow": "Izađi malom kartom koja ne nosi bodove.",
    "learn.play.lead": "Izađi ovom kartom.",
    "learn.play.ruff": "Sijeci adutom i uzmi štih.",
    "learn.play.takeCheap": "Uzmi štih najslabijom kartom koja ga nosi.",
    "learn.play.take": "Uzmi štih.",
    "learn.play.feedPartner": "Partner nosi štih: napuni mu bodove.",
    "learn.play.partnerHolds": "Partner drži štih — ne moraš ga preuzimati.",
    "learn.play.cantWinLow": "Ne možeš uzeti štih — baci kartu s najmanje bodova.",
    "learn.play.cantWin": "Ovaj štih ne možeš uzeti.",
    "learn.play.saveStrong": "Ovaj štih pusti — karta koja ga nosi ostaje ti u ruci.",
    "learn.note.bid": "Zovi aduta ili reci dalje.",
    "learn.note.forced": "Mus: svi su rekli dalje, moraš zvati.",
    "learn.note.lead": "Ti otvaraš štih — smiješ odigrati bilo koju kartu.",
    "learn.note.limited": "Zatamnjene karte ne smiješ odigrati. Dodirni jednu da vidiš zašto.",
    "learn.note.free": "Smiješ odigrati bilo koju kartu.",
    "learn.note.weCalled": "Vaš par je zvao: morate skupiti više bodova od protivnika.",
    "learn.note.theyCalled": "Protivnici su zvali: padaju ako skupite barem koliko i oni.",
    "learn.note.belaUs": "Bela (kralj i dama aduta): 20 bodova za vas.",
    "learn.note.belaThem": "Bela (kralj i dama aduta): 20 bodova za protivnike.",
    "learn.note.ownLost": "Tvoje zvanje ne vrijedi — protivnici imaju jače.",
    "learn.decl.title": "Zvanja",
    "learn.decl.intro": "Niz ide redom 7, 8, 9, 10, {jack}, {queen}, {king}, {ace}. Boduje samo par s najjačim zvanjem.",
    "learn.decl.value.seq3": "Tri u nizu",
    "learn.decl.value.seq4": "Četiri u nizu",
    "learn.decl.value.seq5": "Pet ili više u nizu",
    "learn.decl.value.four": "Četiri iste: {ace}, {ten}, {king} ili {queen}",
    "learn.decl.value.fourNines": "Četiri iste: {nine}",
    "learn.decl.value.fourJacks": "Četiri iste: {jack}",
    "learn.decl.value.bela": "Bela: {king} i {queen} aduta",
    "learn.decl.task.find": "Pronađi zvanje u ruci",
    "learn.decl.task.compare": "Koje je zvanje jače?",
    "learn.decl.task.bela": "Pronađi belu",
    "learn.decl.found": "{name} — {points}.",
    "learn.decl.name.seq3": "Tri u nizu",
    "learn.decl.name.seq4": "Četiri u nizu",
    "learn.decl.name.seq5": "Niz od pet ili više",
    "learn.decl.name.four": "Četiri iste",
    "learn.decl.hintSeq.one": "Traži {n} kartu iste boje u nizu.",
    "learn.decl.hintSeq.two": "Traži {n} karte iste boje u nizu.",
    "learn.decl.hintSeq.few": "Traži {n} karte iste boje u nizu.",
    "learn.decl.hintSeq.other": "Traži {n} karata iste boje u nizu.",
    "learn.decl.hintFour": "Traži četiri iste karte, po jednu iz svake boje.",
    "learn.decl.why.points": "Jače je zvanje koje nosi više bodova.",
    "learn.decl.why.four": "Kod jednakih bodova četiri iste su jače od niza.",
    "learn.decl.why.higher": "Kod jednakih zvanja jači je niz s višom kartom.",
    "learn.decl.belaFound": "Bela: kralj i dama aduta — 20 bodova, neovisno o tome čija su zvanja jača.",
    "learn.decl.belaHint": "Bela su {king} i {queen} u boji aduta.",
    "learn.score.title": "Bodovanje",
    "learn.score.intro": "Bodovi se broje iz karata u osvojenim štihovima. Par koji je zvao aduta mora skupiti VIŠE od protivnika.",
    "learn.score.q.fall": "Vaš par je zvao aduta. Ovo ste skupili u štihovima.",
    "learn.score.q.declaration": "Vaš par je zvao. U štihovima imate manje, ali imate i zvanje.",
    "learn.score.q.stiglja": "Vaš par uzeo je svih osam štihova — štiglja.",
    "learn.score.withDeclaration": "karte {cards} + zvanje {points}",
    "learn.score.task.verdict": "Jeste li prošli ili pali?",
    "learn.score.compare": "Usporedi zbrojeve: par koji zove mora imati više od protivnika.",
    "learn.score.fell": "Pali ste: {us} nije više od {them}, pa svih {total} ide protivnicima.",
    "learn.score.passed": "Prošli ste: zvanje se zbraja s kartama. Upisuje se {us} : {them}.",
    "learn.score.stigljaHint": "Karte nose {deal}. Štiglja na to dodaje svoj dodatak.",
    "learn.practice.title": "Probna partija",
    "learn.practice.deal": "Dijeljenje {n} od {max}",
    "learn.practice.hint": "Savjet",
    "learn.practice.over": "Cijela partija bele je iza tebe. Pravi stol te čeka.",
    "learn.practice.again": "Ponovi",
    "learn.practice.lessons": "Lekcije ispočetka",
    "learn.practice.playOnline": "Igraj online",

    /* Rework 2026-09-29 (owner tried the first version): every lesson shows
       worked examples before it asks; suits carry both names; ranks are the
       plain words (dečko, dama, kralj, as), never the deck's. */
    "learn.suitShort.HERC": "herc",
    "learn.suitShort.KARA": "kara",
    "learn.suitShort.PIK": "pik",
    "learn.suitShort.TREF": "tref",
    "learn.suitBoth.HERC": "Herc ili srce",
    "learn.suitBoth.KARA": "Kara ili bundeva",
    "learn.suitBoth.PIK": "Pik ili zelje",
    "learn.suitBoth.TREF": "Tref ili žir",
    "learn.pair.task": "Koja je karta jača?",
    "learn.pair.answer": "Jača je karta: {card}.",
    "learn.worth.task": "Koliko bodova nosi ova karta?",
    "learn.worth.right": "{card}: {points}.",
    "learn.worth.less": "Manje od toga. Pokušaj ponovno.",
    "learn.worth.more": "Više od toga. Pokušaj ponovno.",
    "learn.trick.title": "Štih",
    "learn.trick.intro": "Štih: svatko baci po jednu kartu. Prva karta određuje boju. Štih nosi najjača karta te boje — ili adut.",
    "learn.trickWhy.highestOfLed": "Štih nosi {card}: najjača karta otvorene boje ({suit}).",
    "learn.trickWhy.trumpBeats": "Štih nosi {card}: adut je jači od svake druge boje.",
    "learn.trickWhy.highestTrump": "Štih nosi {card}: otvoren je adut, a ovo je najjači adut na stolu.",
    "learn.trickWhy.stray": "Karta druge boje ne može uzeti štih, koliko god bila jaka.",
    "learn.table.led": "Otvorena boja",
    "learn.table.first": "Prva",
    "learn.table.firstCard": "Prva karta štiha.",
    "learn.table.aria": "Karte na stolu",
    "learn.follow.intro": "Kad je štih otvoren, ne smiješ baciti bilo što. Osvijetljene karte smiješ odigrati.",
    "learn.legal.yourHand": "Tvoje karte",
    "learn.bid.intro": "Tko prvi zove boju, određuje aduta — i njegov par mora skupiti više bodova od protivnika.",
    "learn.bid.whatToCall": "Zove se boja u kojoj imaš dečka i devetku ili više karata. Asovi u drugim bojama pomažu.",
    "learn.bid.call": "Zovi",
    "learn.bidWhy.passNoTop": "Dalje: nemaš ni dečka ni devetku.",
    "learn.bidWhy.passShort": "Dalje: uz dečka ili devetku nemaš dovoljno karata te boje.",
    "learn.bidWhy.count.one": "Te boje imaš {n} kartu.",
    "learn.bidWhy.count.two": "Te boje imaš {n} karte.",
    "learn.bidWhy.count.few": "Te boje imaš {n} karte.",
    "learn.bidWhy.count.other": "Te boje imaš {n} karata.",
    "learn.play.signalDiscard": "Baci boju u kojoj nemaš ništa, asove čuvaj za svoje štihove.",
    "learn.score.weCalled": "Vaš par je zvao aduta.",
    "learn.score.row.allCards": "Bodovi u svim kartama",
    "learn.score.row.lastTrick": "Zadnji štih",
    "learn.score.row.deal": "Ukupno u dijeljenju",
    "learn.score.row.cards": "Karte (mi : oni)",
    "learn.score.row.declaration": "Zvanja",
    "learn.score.row.collected": "Skupljeno",
    "learn.score.row.stiglja": "Štiglja",
    "learn.score.row.written": "Upisuje se",
    "learn.score.ex.total": "Svako dijeljenje nosi {total} bodova. Zvanja se pribrajaju povrh toga.",
    "learn.score.ex.passed": "{us} je više od {them}: prošli ste. Svaki par upisuje što je skupio.",
    "learn.score.ex.equal": "{us} : {them} nije dovoljno, treba VIŠE od protivnika. Pad: svih {total} ide protivnicima.",
    "learn.score.ex.declaration": "Zvanje se pribraja kartama: {us} je više od {them}, prošli ste.",
    "learn.score.ex.stiglja": "Štiglja je svih osam štihova: karte nose {deal}, štiglja dodaje {bonus}. Upisuje se {total}.",
    "learn.score.task.written": "Koliko se upisuje za štiglju?",
    "learn.contents.title": "Sadržaj",
    "learn.contents.subtitle": "Četiri kratka poglavlja, pa probna partija s botovima. Svako možeš otvoriti ili preskočiti.",
    "learn.contents.steps.one": "{n} korak",
    "learn.contents.steps.two": "{n} koraka",
    "learn.contents.steps.few": "{n} koraka",
    "learn.contents.steps.other": "{n} koraka",
    "learn.contents.practiceBlurb": "Jedna partija protiv botova, uz savjet kad zapneš.",
    "learn.contents.start": "Počni",
    "learn.contents.continue": "Nastavi",
    "learn.nextChapter": "Sljedeće poglavlje",
    "learn.quickCheck": "Brza provjera",
    "learn.ready": "To je cijela bela. Sad je probaj za stolom.",
    "learn.chapter.osnove": "Osnove",
    "learn.chapter.osnove.blurb": "Stol, karte, adut, štih i što smiješ odigrati.",
    "learn.chapter.zvanja.blurb": "Nizovi, četiri iste, bela i tko ih boduje.",
    "learn.chapter.adut.blurb": "Kako ide zvanje, kad zvati, a kad reći dalje.",
    "learn.chapter.bodovanje.blurb": "Prolaz i pad, štiglja i kraj partije.",
    "learn.basics.table": "Stol i cilj",
    "learn.basics.dealFlow": "Jedno dijeljenje ide ovako: zvanje aduta, zvanja, osam štihova, zbroj bodova.",
    "learn.basics.trickTrump": "Adut tuče sve",
    "learn.basics.trumpBeats": "Kad netko nema boju koja je otvorena, može baciti adut. Adut je jači od svake druge boje, pa i najmanji adut nosi štih.",
    "learn.basics.followTrump": "Kad nemaš boju",
    "learn.decl.what": "Zvanja su kombinacije karata u ruci koje nose dodatne bodove: niz u istoj boji, četiri iste karte ili bela.",
    "learn.decl.whatTitle": "Što je zvanje",
    "learn.decl.seqTitle": "Niz",
    "learn.decl.belaTitle": "Bela",
    "learn.decl.whoTitle": "Tko boduje",
    "learn.bid.howTitle": "Kako ide zvanje",
    "learn.bid.whatTitle": "Kad zvati",
    "learn.bid.lengthTitle": "Dečko i duljina",
    "learn.bid.passTitle": "Kad reći dalje",
    "learn.bid.musTitle": "Mus",
    "learn.score.totalTitle": "Koliko vrijedi dijeljenje",
    "learn.score.passTitle": "Prolaz",
    "learn.score.fallTitle": "Pad",
    "learn.score.declTitle": "Zvanja se zbrajaju",
    "learn.score.stigljaTitle": "Štiglja",
    "learn.score.endTitle": "Kraj partije",

    /* Pozivnice, prazna stanja predvorja (2026-10-12). */
    "invite.button": "Pozovi prijatelje",
    "invite.title": "Pozovi prijatelje",
    "invite.description": "Pošalji poveznicu — prijatelj ulazi ravno u ovu sobu.",
    "invite.descriptionPrivate": "Pošalji poveznicu — šifra je već u njoj, pa prijatelj ulazi ravno u sobu.",
    "invite.message": "Dođi na partiju bele! Sjedni za stol „{room}“ na {brand}:",
    "invite.messageWithCode": "Dođi na partiju bele! Sjedni za stol „{room}“ na {brand} (šifra {code}):",
    "invite.share": "Podijeli…",
    "invite.copyLink": "Kopiraj poveznicu",
    "invite.copied": "Poveznica je kopirana",
    "invite.copyFailed": "Kopiranje nije uspjelo — evo poveznice",
    "lobby.learn": "Nauči igrati",
    "lobby.serverDown.title": "Poslužitelj igre se ne javlja",
    "lobby.offline.title": "Nema veze — igraš protiv botova",
    "lobby.offline.description": "Rezultat se ne upisuje u statistiku. Online sobe se vrate same.",
    "lobby.offline.emptyTitle": "Zaigraj protiv botova",
    "lobby.offline.emptyDescription": "Tri bota, na ovom uređaju. Odaberi do koliko se igra i kreni.",
    "offline.roomName": "Igra bez interneta",
    "lobby.serverDown.description": "Provjeri internetsku vezu — spajamo se ponovno sami. Dok čekaš, možeš igrati protiv botova: radi i bez interneta.",
    "lobby.empty.filteredTitle": "Nijedna soba ne odgovara filtrima",
    "lobby.empty.filteredDescription": "Makni filtre ili pretragu da vidiš sve otvorene sobe.",
    "lobby.empty.clearFilters": "Poništi filtre",
    "report.title": "Prijavi problem",
    "report.note": "Uz opis šaljemo i tehničke podatke o stolu i uređaju (bez e-pošte i lozinki), da lakše nađemo uzrok.",
    "report.descLabel": "Što je pošlo po zlu?",
    "report.descPlaceholder": "Opiši što si radio i što se dogodilo.",
    "report.emailLabel": "E-mail za odgovor",
    "report.emailPlaceholder": "tvoj@email.com",
    "report.emailInvalid": "Upiši ispravnu e-mail adresu.",
    "report.descRequired": "Opiši problem.",
    "report.send": "Pošalji",
    "report.cancel": "Odustani",
    "report.sent": "Hvala, prijava je poslana.",
    "report.error.generic": "Slanje nije uspjelo. Pokušaj ponovno.",
    "report.error.rateLimited": "Previše prijava u kratko vrijeme. Pokušaj malo kasnije.",
    "report.subject": "Prijava problema u igri",
    "report.subjectRoom": "Prijava problema u igri — soba {room}",
    "report.nameFallback": "Igrač",
}

/** Ugovor koji svaki drugi jezik mora zadovoljiti za `game`. */
export type GameDict = typeof game
