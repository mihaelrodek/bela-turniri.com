import type { CommonDict } from "../hr/common"

/* Serbian (Latin script, ekavian) `common`. Typed as the Croatian namespace,
   so dropping or misspelling a key fails `tsc` rather than silently falling
   back at runtime.

   Register: informal second person, matching the Croatian copy; the HTTP
   fallbacks keep the formal "Vi" exactly like hr does. Machine-assisted
   translation — should be reviewed by a native speaker before release. */

export const common: CommonDict = {
    // --- Actions -----------------------------------------------------------
    save: "Sačuvaj",
    no: "Ne",
    yes: "Da",
    cancel: "Otkaži",
    confirm: "Potvrdi",
    delete: "Obriši",
    close: "Zatvori",
    loading: "Učitavanje…",

    // --- Generic feedback --------------------------------------------------
    saved: "Sačuvano.",
    sessionExpired: "Sesija je istekla, prijavi se ponovo.",
    appUpdating: "Aplikacija se ažurira, pokušaj za minut.",

    // --- SEO defaults ------------------------------------------------------
    "meta.defaultDescription":
        "Bela turniri — organizuj i prati belot turnire. Pretraži predstojeće turnire, pridruži se paru i prati rezultate.",

    // --- HTTP error fallbacks ------------------------------------------------
    "error.network": "Greška u mreži.",
    "error.http.unknown": "Greška (HTTP {status}).",
    "error.http.400": "Neispravan zahtev.",
    "error.http.401": "Niste prijavljeni.",
    "error.http.403": "Nemate ovlašćenja za ovu radnju.",
    "error.http.404": "Resurs nije pronađen.",
    "error.http.409": "Konflikt — pokušajte da osvežite stranicu.",
    "error.http.413": "Datoteka je prevelika.",
    "error.http.422": "Neispravni podaci.",
    "error.http.429": "Previše zahteva — pokušajte za nekoliko sekundi.",
    "error.http.500": "Greška na serveru.",
    "error.http.502": "Server nedostupan.",
    "error.http.503": "Servis privremeno nedostupan.",

    // --- Language switcher -------------------------------------------------
    "language.label": "Jezik",

    // --- Navigation ----------------------------------------------------------
    "nav.brandAriaLabel": "{site} — početna",
    "nav.brandName": "Bela Turniri",
    "nav.turniri": "Turniri",
    "nav.kalendar": "Kalendar",
    "nav.kreirajTurnir": "Napravi turnir",
    "nav.karta": "Mapa",
    "nav.pronadjiPara": "Pronađi para",
    "nav.login": "Prijava",
    "nav.profil": "Profil",
    "nav.pravila": "Pravila",
    "nav.novosti": "Novosti",
    "nav.igraj": "Igraj",
    "nav.new": "Novo",
    "nav.liveRooms.one": "{n} soba",
    "nav.liveRooms.two": "{n} sobe",
    "nav.liveRooms.few": "{n} sobe",
    "nav.liveRooms.other": "{n} soba",
    "nav.liveRoomsAria.one": "{n} aktivna soba",
    "nav.liveRoomsAria.two": "{n} aktivne sobe",
    "nav.liveRoomsAria.few": "{n} aktivne sobe",
    "nav.liveRoomsAria.other": "{n} aktivnih soba",
    "nav.blok": "Blok",
    "nav.logout": "Odjavi se",
    "nav.profileMenuAriaLabel": "Meni profila",
    "nav.avatarAlt": "Profilna slika",
    "nav.themeLabel": "Tema",
    // 2026-10-14, design review: the theme choice gains "system" (follow the OS).
    "nav.themeSystem": "Sistem",
    "nav.themeLight": "Svetla",
    "nav.themeDark": "Tamna",
    "nav.themeSystemHint": "Sistem prati svetlu ili tamnu temu uređaja.",
    "nav.menuAriaLabel": "Meni",
    "mobileNav.ariaLabel": "Mobilna navigacija",
    "mobileNav.kreiraj": "Napravi",

    // --- Auth loading state --------------------------------------------------
    "checkingAuth": "Proveravam prijavu…",

    // --- Guided tour chrome ----------------------------------------------------
    "tour.nav.back": "Nazad",
    "tour.nav.last": "Završi",
    "tour.nav.next": "Dalje",
    "tour.nav.skip": "Preskoči",
    "tour.nav.open": "Otvori",
    "tour.nav.nextWithProgress": "Dalje ({current}/{total})",

    // --- Guided tour copy — list tour ------------------------------------------
    "tour.list.welcome.title": "Dobro došli na Bela Turniri!",
    "tour.list.welcome.content":
        "Hajde da se upoznamo sa stranicom — gde su turniri, kako da ih pretražuješ i šta sve postoji na stranici jednog turnira. Klikni \"Dalje\" da krenemo, ili \"Preskoči\" ako želiš sam da pogledaš.",
    "tour.list.navItems.title": "Glavni meni",
    "tour.list.navItems.content":
        "Ovo je glavni meni. Odavde stižeš do spiska turnira, kalendara, mape turnira i alata za pronalaženje para za turnir.",
    "tour.list.navAuth.title": "Prijava",
    "tour.list.navAuth.content":
        "Prijavi se za pristup dodatnim mogućnostima — sopstvenom profilu, statistici, istoriji turnira i organizaciji sopstvenih turnira.",
    "tour.list.upcoming.title": "Predstojeći turniri",
    "tour.list.upcoming.content":
        "Ovde su svi turniri koji još nisu počeli ili su u toku. Turniri su poređani po datumu — najbliži je na vrhu.",
    "tour.list.finished.title": "Završeni turniri",
    "tour.list.finished.content":
        "Ispod predstojećih turnira nalaze se završeni turniri koje možeš da otvoriš i pogledaš žreb i pobednike.",
    "tour.list.filters.title": "Filteri pretrage",
    "tour.list.filters.content":
        "Ovde možeš da pretražuješ turnire po imenu. Klikom na 'Filteri' otvaraš dodatne opcije — filtriraj po lokaciji, ceni i udaljenosti od tebe.",
    "tour.list.demoCard.title": "Pogledajmo jedan turnir",
    "tour.list.demoCard.content":
        "Klikni \"Dalje\" — otvoriće se upravo ovaj završeni turnir pa možeš da vidiš njegove detalje.",

    // --- Guided tour copy — detail tour ------------------------------------------
    "tour.detail.details.title": "Kartica \"Detalji\"",
    "tour.detail.details.content":
        "Počinjemo sa karticom \"Detalji\". Ovde su svi osnovni podaci o turniru — lokacija, datum, kotizacija, nagrade i kontakt organizatora.",
    "tour.detail.pairs.title": "Kartica \"Parovi\"",
    "tour.detail.pairs.content":
        "U kartici \"Parovi\" vidiš sve prijavljene parove i njihov status na turniru.",
    "tour.detail.firstPair.title": "Kartica para",
    "tour.detail.firstPair.content":
        "Svaka kartica prikazuje ime para, broj pobeda i poraza, i ko ga je prijavio. Klikom na karticu otvaraš istoriju svih njegovih mečeva na turniru.",
    "tour.detail.cjenik.title": "Kartica \"Cenovnik\"",
    "tour.detail.cjenik.content":
        "Kartica \"Cenovnik\" je za organizatore. Ovde organizator može da odredi cene pića i kasnije ih doda na račun određenog stola.",
    "tour.detail.bracket.title": "Kartica \"Žreb\"",
    "tour.detail.bracket.content":
        "Kartica \"Žreb\" prikazuje sva kola turnira, svaki meč i rezultat. Svako kolo je posebna kartica koju možeš da proširiš za prikaz svih mečeva i rezultata.",
    "tour.detail.firstRound.title": "Proširivanje i ceo ekran",
    "tour.detail.firstRound.content":
        "Prošireno kolo prikazuje svaki meč pojedinačno. Klikom na ikonu celog ekrana pored žreba otvaraš veliki prikaz — koristi ga kad pokazuješ rezultate publici ili na velikom ekranu u kafani.",
    "tour.detail.endState.title": "Kraj turnira",
    "tour.detail.endState.content":
        "Kad se turnir završi, ovde će biti prikazan ceo žreb, sva kola sa rezultatima i konačni pobednik. Završeni turniri ostaju vidljivi i kasnije.",
    "tour.detail.helpInstall.title": "Pomoć i instalacija",
    "tour.detail.helpInstall.content":
        "Uvek možeš ponovo da pokreneš ovaj obilazak klikom na upitnik (?) ili da instaliraš aplikaciju na svoj uređaj klikom na strelicu (↓). Ova dva dugmeta su ti uvek dostupna u meniju.",
    "tour.detail.farewell.title": "To je to!",
    "tour.detail.farewell.content":
        "Hvala što si pogledao ovaj kratki uvod. Sada slobodno razgledaj stranicu — napravi svoj turnir, pridruži se postojećem ili samo prati rezultate. Srećno!",

    // --- Organiser demo (components/OrganiserDemo.tsx, the "Demo" section) --
    "organiserSteps.title": "Kako voditi turnir",
    "organiserSteps.progress": "{done}/{total}",
    "organiserSteps.open": "Otvori „{tab}”",
    "organiserSteps.pairs.title": "Dodaj parove",
    "organiserSteps.pairs.hint": "Upiši ime para i pritisni Enter. Parovi koji se sami prijave čekaju tvoje odobrenje.",
    "organiserSteps.fees.title": "Označi kotizacije",
    "organiserSteps.fees.hint": "Klikni „Označi plaćeno” kada par plati. Plaćeno: {paid}/{total}. Turnir ne može da počne dok nisu sve označene.",
    "organiserSteps.start.title": "Pokreni turnir",
    "organiserSteps.start.hint": "Kada su svi parovi tu, klikni „Pokreni turnir”. Posle početka se parovi više ne dodaju.",
    "organiserSteps.draw.title": "Generiši prvu rundu",
    "organiserSteps.draw.hint": "„Generiši prvu rundu” nasumično spaja parove u mečeve i dodeljuje stolove.",
    "organiserSteps.results.title": "Upisuj rezultate",
    "organiserSteps.results.hint": "Za svaki meč upiši pobednika, zatim klikni „Završi rundu” i generiši sledeću. Par koji izgubi može da kupi život u „Parovi”.",
    "organiserSteps.repassage.title": "Označi repasaž",
    "organiserSteps.repassage.hint": "Par koji je izgubio može da kupi život i vrati se u igru. Kod para koji je platio repasaž klikni „Kupi život”.",
    "organiserSteps.round2.title": "Generiši 2. rundu",
    "organiserSteps.round2.hint": "Kada su repasaži označeni, generiši sledeću rundu: igraju pobednici i parovi sa kupljenim životom.",
    "organiserSteps.sandbox": "Ovo je vežba: ništa se ne čuva u tvom turniru.",
    "organiserSteps.pickWinner": "Klikni par koji je pobedio u svakom meču.",
    "organiserSteps.startBlocked": "Prvo dodaj par i označi sve kotizacije.",
    "organiserSteps.done.title": "To je sve!",
    "organiserSteps.done.body": "Pravi turnir vodiš istim redom: parovi i kotizacije u „Parovi”, početak i runde u „Žreb”.",
    "organiserSteps.restart": "Ponovi demo",
    "organiserSteps.winner": "Pobednik",
    "organiserSteps.section": "Prikazana sekcija: {tab}",
    "organiserSteps.navAria": "Meni turnira (primer)",
    "organiserSteps.goToSection": "Ovaj korak je u sekciji „{tab}”. Klikni je u meniju levo.",

    // --- Install prompts --------------------------------------------------------
    "install.title": "Instaliraj {site}",
    "install.iosSubtitle": "Dodaj aplikaciju na svoj iPhone u 3 koraka:",
    "install.genericSubtitle":
        "Sačuvaj {site} kao aplikaciju i otvori je jednim klikom sa početnog ekrana.",
    "install.dismissIos": "Razumem",
    "install.dismissLater": "Možda kasnije",
    "install.installButton": "Instaliraj",
    "install.installAppLabel": "Instaliraj aplikaciju",

    // --- iOS "Add to Home Screen" walkthrough ----------------------------------
    "install.ios.intro": "Otvori stranicu u Safari pregledaču, a zatim:",
    "install.ios.step1.action": "Klikni na ikonu",
    "install.ios.step1.share": "Deli",
    "install.ios.step1.location": "u donjem delu Safarija.",
    "install.ios.step2.action": "Skroluj i izaberi",
    "install.ios.step2.addToHome": "Dodaj na početni ekran",
    "install.ios.step3.action": "Potvrdi",
    "install.ios.step3.confirm": "Dodaj",
    "install.ios.step3.location": "u gornjem desnom uglu.",
    "install.ios.footer":
        "Posle dodavanja, ikona aplikacije će se pojaviti na tvom početnom ekranu i otvaraće se kao samostalna aplikacija.",

    // --- Crash fallback ----------------------------------------------------------
    "errorBoundary.title": "Nešto je pošlo naopako",
    "errorBoundary.description": "Došlo je do neočekivane greške. Osveži stranicu i pokušaj ponovo.",
    "errorBoundary.home": "Nazad na početnu",
    "errorBoundary.refresh": "Osveži stranicu",

    // --- Offline ----------------------------------------------------------------
    "offline.title": "Nema internet veze",
    "offline.description":
        "Ova stranica traži internet. Blok radi i bez veze — sve što upišeš ostaje na uređaju.",
    "offline.descriptionBlok":
        "Ova stranica traži internet, a nije sačuvana na uređaju. Pokušaj ponovo kad se veza vrati.",
    "offline.retry": "Pokušaj ponovo",
    "offline.blok": "Otvori blok",

    // --- Podium editor -----------------------------------------------------------
    "podium.title": "Postolje",
    "podium.edit": "Uredi postolje",
    "podium.description":
        "Izaberi parove koji su završili na drugom i trećem mestu. Pojaviće se na vrhu liste sa srebrnim i bronzanim oznakama.",
    "podium.second": "2. mesto (srebro)",
    "podium.third": "3. mesto (bronza)",
    "podium.notSet": "— nije podešeno —",

    // --- Manual round dialog -----------------------------------------------------
    "manualRound.title": "Ručno generisanje kola",
    "manualRound.titleNumbered": "Ručno generisanje kola {round}",
    "manualRound.description":
        "Izaberi par protiv para za svaki sto. Možeš da dodaješ ili uklanjaš redove po potrebi. Ako je broj aktivnih parova neparan, postavi jedan par na \"Slobodan sto (bye)\".",
    "manualRound.noMatches": "Nema mečeva. Dodaj prvi meč ispod.",
    "manualRound.table": "Sto",
    "manualRound.removeMatch": "Ukloni meč",
    "manualRound.selectPair": "— izaberi par —",
    "manualRound.byeOption": "Slobodan sto (bye)",
    "manualRound.vs": "vs",
    "manualRound.addMatch": "Dodaj meč",
    "manualRound.generate": "Generiši",

    // --- Location autocomplete / map picker -------------------------------------
    "location.fetchError": "Greška pri preuzimanju predloga.",
    "location.searching": "Tražim…",
    "location.noResults": "Nema rezultata.",
    "location.clickHint": "Klikni na mapu da izabereš lokaciju",
    "location.searchingAddress": "Tražim adresu…",
    "location.reverseGeocodeError": "Greška pri preuzimanju adrese.",
    "location.searchPlaceholder": "Pretraži adresu ili naziv lokala",
    "location.poweredByGoogle": "Pokreće Google",

    // --- Clipboard feedback -------------------------------------------------------
    "clipboard.copyLink": "Kopiraj link",
    "clipboard.copied": "Link je kopiran",
    "clipboard.copyFailed": "Kopiranje nije uspelo",

    // --- Calendar subscribe dialog -----------------------------------------------
    "calendar.subscribeButton": "Pretplati se",
    "calendar.dialogTitle": "Pretplata na kalendar turnira",
    "calendar.description":
        "Pretplati se jednom i kalendar će se sam osvežavati — novi i predstojeći turniri pojaviće se automatski, bez ponovnog preuzimanja.",
    "calendar.subscribeWebcal": "Pretplati se (webcal)",
    "calendar.manualHint":
        "Ako se kalendar ne otvori sam, dodaj ovaj link ručno („Pretplati se na kalendar preko URL-a“):",
    "calendar.downloadIcs": "Preuzmi .ics",
    "calendar.copyFailedDescription": "Link možeš ručno da kopiraš iz polja ispod.",

    // --- Tournament QR dialog -----------------------------------------------------
    "qr.dialogTitle": "QR kod turnira",
    "qr.scanHint":
        "Skeniranjem se otvara spisak parova turnira „{name}“. Prikaži ovaj kod na ekranu ili ga odštampaj i okači na mestu održavanja.",
    "qr.altText": "QR kod za turnir {name}",
    "qr.downloadButton": "Preuzmi QR",
    "qr.downloadSuccess": "QR kod je preuzet",
    "results.downloadSuccess": "Slika rezultata je preuzeta",
    "results.download": "Preuzmi",
    "qr.downloadFailedTitle": "Preuzimanje nije uspelo",
    "qr.downloadFailedDescription": "Pokušaj ponovo za nekoliko trenutaka.",
    "qr.copyFailedDescription": "Link možeš ručno da kopiraš iz adresne trake.",

    // --- API toast messages -------------------------------------------------------
    "toast.tournamentCreated": "Turnir je napravljen.",
    "toast.tournamentUpdated": "Turnir je ažuriran.",
    "toast.tournamentStarted": "Turnir je pokrenut.",
    "toast.tournamentFinished": "Turnir je završen.",
    "toast.tournamentReset": "Turnir je resetovan.",
    "toast.tournamentDeleted": "Turnir je obrisan.",
    "toast.podiumSaved": "Postolje sačuvano.",
    "toast.registrationSent": "Prijava poslata.",
    "toast.pairApproved": "Par je odobren.",
    "toast.pairDeleted": "Par je obrisan.",
    "toast.extraLifeBought": "Dodatni život je kupljen.",
    "toast.cjenikSaved": "Cenovnik sačuvan",
    "toast.templateSavedAs": "Sačuvano u šablon \"{name}\"",
    "toast.templateImported": "Šablon \"{name}\" učitan",
    "toast.templateSaved": "Šablon \"{name}\" sačuvan",
    "toast.templateRenamed": "Šablon preimenovan",
    "toast.templateDeletedNamed": "Šablon \"{name}\" obrisan",
    "toast.matchPaid": "Plaćeno",
    "toast.matchUnpaid": "Označeno kao neplaćeno",
    "toast.pairHidden": "Par sakriven od drugih",
    "toast.pairVisible": "Par vidljiv svima",
    "toast.archiveRequestSent": "Zahtev poslat — čeka se odgovor partnera.",
    "toast.presetArchived": "Par obrisan.",
    "toast.archiveCancelled": "Zahtev otkazan.",
    "toast.profileSaved": "Profil je sačuvan.",
    "toast.avatarSaved": "Profilna slika je sačuvana.",
    "toast.avatarRemoved": "Profilna slika je uklonjena.",
    "toast.pairAttached": "Par pridružen korisniku.",
    "toast.tournamentTransferred": "Turnir prenet novom vlasniku.",
    "toast.tournamentStatusUpdated": "Status turnira ažuriran.",
    "toast.roundGenerated": "Kolo generisano.",
    "toast.roundFinished": "Runda je završena.",
    "toast.pairClaimed": "Par preuzet — pojaviće se na tvom profilu.",

    // --- Drink preset categories (headings only; persisted chip names stay
    //     Croatian — see utils/drinkPresets.ts) ----------------------------
    "drinkCategory.beer": "Pivo",
    "drinkCategory.spritzer": "Špricer",
    "drinkCategory.juice": "Sok",
    "drinkCategory.wine": "Vino",
    "drinkCategory.water": "Voda",
    "drinkCategory.spirits": "Žestoko piće",

    // --- Service-worker update toast -------------------------------------------
    "swUpdate.title": "Dostupna je nova verzija",
    "swUpdate.description": "Osveži stranicu da vidiš najnovije izmene.",
    "swUpdate.reload": "Osveži",

    // --- Cookie/analytics consent -----------------------------------------------
    "cookieConsent.title": "Kolačići",
    "cookieConsent.description":
        "Koristimo kolačiće za analitiku poseta i poboljšanje stranice.",
    "cookieConsent.privacyLink": "Politika privatnosti",
    "cookieConsent.accept": "Prihvatam",
    "cookieConsent.decline": "Odbijam",

    // --- SiteFooter -------------------------------------------------------------
    "footer.contactLink": "Kontakt",
    "footer.privacyLink": "Privatnost",
    "footer.rulesLink": "Pravila",
    "footer.termsLink": "Uslovi",
    "footer.copyright": "© {year} {domain}",

    // --- Deleted-account guard ----------------------------------------------------
    "account.deleted": "Ovaj nalog je obrisan.",

    // --- Native push ------------------------------------------------------------
    "push.fallbackTitle": "{site}",
    "push.channelName": "Obaveštenja",
    // --- Flip-phone cover screen (components/CoverGlance.tsx, 2026-10-29) ---
    "cover.unfold": "Rasklopi telefon za igru",
    "cover.yourTurn": "Tvoj potez",
    "cover.turnOf": "Na potezu: {name}",
    "cover.cards": "Karata u ruci: {n}",
    "cover.waiting": "Čeka se početak",
    "cover.us": "MI",
    "cover.them": "ONI",
    "winter.toggle": "Zimski ugođaj",
    "winter.toggleHint": "Sneg i zimske karte. Važi na ovom uređaju.",
    "donate.title": "Sviđa ti se igra?",
    "donate.body": "{site} je besplatan i bez reklama. Ako želiš, možeš da nas častiš kafom i pomogneš da tako ostane.",
    "donate.action": "Doniraj",
    "donate.later": "Možda kasnije",
    "donate.never": "Ne prikazuj više",
    "donate.settingsRow": "Podrži nas donacijom",
    "donate.settingsRowHint": "Časti nas kafom. Otvara se Ko-fi stranica.",
    "holiday.christmas.title": "Srećan Božić!",
    "holiday.christmas.body": "{site} želi svim pripadnicima katoličke veroispovesti srećan i blagosloven Božić.",
    "holiday.newYear.title": "Srećna nova {year}. godina!",
    "holiday.newYear.body": "{site} ti želi mnogo dobrih karata u novoj godini.",
}
