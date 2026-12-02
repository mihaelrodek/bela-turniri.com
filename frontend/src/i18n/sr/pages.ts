import type { PagesDict } from "../hr/pages"

/* Serbian `pages` (Latin script, ekavian). Typed as the Croatian namespace,
   so a dropped or misspelled key fails `tsc` instead of silently falling
   back at runtime. Register: informal second person, matching the Croatian
   copy.

   Machine-assisted translation — should be reviewed by a native speaker
   before release. Serbian uses the same CLDR categories as Croatian
   (one/few/other); `.two` repeats `.few`, exactly as the hr source does. */

export const pages: PagesDict = {
    // ═══════════════════════ TournamentsPage ═══════════════════════
    "tournaments.badge.finished": "Završen",
    "tournaments.badge.full": "Mesta popunjena",
    "tournaments.badge.upcoming": "Predstojeći",
    "tournaments.noPoster": "Nema plakata",
    "tournaments.winnersLabel": "Pobednik",

    "tournaments.relativeDays.today": "Danas",
    "tournaments.relativeDays.tomorrow": "Sutra",
    "tournaments.relativeDays.inDays.one": "Za {n} dana",
    "tournaments.relativeDays.inDays.two": "Za {n} dana",
    "tournaments.relativeDays.inDays.few": "Za {n} dana",
    "tournaments.relativeDays.inDays.other": "Za {n} dana",

    // --- Document head / SEO -------------------------------------------------
    "tournaments.seo.title": "Belot turniri u Hrvatskoj — bela-turniri.com",
    "tournaments.seo.description":
        "Pregled svih predstojećih i odigranih belot turnira u Hrvatskoj i regionu. Pretraži po lokaciji, datumu i ceni.",
    "tournaments.seo.ogTitle": "Belot turniri u Hrvatskoj",
    "tournaments.seo.ogDescription":
        "Pregled svih predstojećih i odigranih belot turnira u Hrvatskoj i regionu.",

    // --- Distance filter -----------------------------------------------------
    "tournaments.nearMe.label": "U blizini",
    "tournaments.nearMe.deniedTitle": "Lokacija nije dostupna",
    "tournaments.nearMe.deniedDescription":
        "Dozvoli pristup lokaciji u pregledaču da bi filter po udaljenosti radio.",
    "tournaments.nearMe.unsupported": "Pregledač ne podržava geolokaciju.",
    "tournaments.nearMe.enable": "Uključi",
    "tournaments.nearMe.denied": "Lokacija je odbijena u pregledaču.",
    "tournaments.nearMe.deniedNative": "Lokacija je odbijena u podešavanjima uređaja.",
    "tournaments.nearMe.deniedDescriptionNative":
        "Dozvoli pristup lokaciji u podešavanjima uređaja da bi filter po udaljenosti radio.",

    // --- Search + filter toolbar ---------------------------------------------
    "tournaments.search.placeholder": "Pretraži po imenu turnira, gradu ili sali…",
    "tournaments.search.clearAria": "Obriši pretragu",
    "tournaments.filters.toggleShow": "Prikaži filtere",
    "tournaments.filters.toggleHide": "Sakrij filtere",
    "tournaments.filters.button": "Filteri",
    "tournaments.createCta": "Napravi turnir",
    "tournaments.filters.locationLabel": "Lokacija",
    "tournaments.filters.locationPlaceholder": "npr. Beograd",
    "tournaments.filters.priceLabel": "Kotizacija (€)",
    "tournaments.filters.repassageLabel": "Repasaž (€)",
    "tournaments.filters.priceFromPlaceholder": "od",
    "tournaments.filters.priceToPlaceholder": "do",
    "tournaments.filters.radiusLabel": "U krugu od:",
    "tournaments.filters.radiusAll": "Sve",
    "tournaments.filters.targetScoreLabel": "Igra se do",
    "tournaments.filters.declarationsLabel": "Zvanja",
    "tournaments.filters.declarationsAll": "Svejedno",
    "tournaments.filters.declarationsEnabled": "Važe",
    "tournaments.filters.declarationsDisabled": "Ne važe",
    "tournaments.filters.clearAll": "Obriši sve",
    "tournaments.filters.clearAllTitleActive": "Obriši sve filtere",
    "tournaments.filters.clearAllTitleInactive": "Nema aktivnih filtera",

    // --- Sortiranje ----------------------------------------------------------
    "tournaments.sort.label": "Sortiraj:",
    "tournaments.sort.dateAsc": "Najraniji prvo",
    "tournaments.sort.dateDesc": "Najkasniji prvo",
    "tournaments.sort.priceAsc": "Najjeftiniji prvo",
    "tournaments.sort.popular": "Najpopularniji",
    "tournaments.sort.nameAsc": "Po abecedi",
    "tournaments.sort.distanceAsc": "Najbliži prvo",

    // --- Prikaz --------------------------------------------------------------
    "tournaments.view.label": "Prikaz turnira",
    "tournaments.view.grid": "Mreža",
    "tournaments.view.compact": "Pločice",
    "tournaments.view.list": "Lista",
    "tournaments.mine.badge": "Moj turnir",
    "tournaments.mine.filter": "Moji turniri",
    "tournaments.follow.follow": "Prati turnir",
    "tournaments.follow.unfollow": "Prestani da pratiš",
    "tournaments.follow.filter": "Pratim",
    "tournaments.follow.badge": "Pratim",
    "tournaments.follow.heading": "Praćeni turniri",
    "tournaments.follow.empty": "Još ne pratiš nijedan turnir. Otvori turnir i dodirni oznaku za praćenje.",
    "tournaments.follow.followed": "Pratiš turnir",
    "tournaments.follow.followedHint": "Naći ćeš ga na vrhu spiska i na svom profilu.",
    "tournaments.follow.unfollowed": "Više ne pratiš turnir",

    // --- Kartica turnira -----------------------------------------------------
    "tournaments.card.fillLabel": "Popunjenost",
    "tournaments.card.entryFeeLabel": "kotizacija",
    "tournaments.card.repassageLabel": "repasaž",
    "tournaments.card.freeEntry": "Besplatno",
    "tournaments.card.noWinner": "Pobednik nije upisan",

    // --- Empty / error states ------------------------------------------------
    "tournaments.empty.upcomingErrorTitle": "Nije moguće učitati turnire",
    "tournaments.empty.upcomingEmptyTitle": "Nema predstojećih turnira",
    "tournaments.empty.upcomingEmptyDescription": "Napravi turnir i počni da primaš prijave parova.",
    "tournaments.empty.noneNearbyTitle": "Nema turnira u blizini",
    "tournaments.empty.noneNearbyDescription":
        "Nijedan predstojeći turnir nije unutar {radius} km od tebe. Povećaj radijus ili prikaži sve udaljenosti.",
    "tournaments.empty.widenRadius": "Povećaj radijus",
    "tournaments.empty.disableNearMe": "Prikaži sve udaljenosti",
    "tournaments.empty.noResultsTitle": "Nema rezultata",
    "tournaments.empty.noResultsDescription": "Nijedan turnir ne odgovara izabranim filterima.",
    "tournaments.empty.clearFilters": "Obriši filtere",

    "tournaments.missingLocation.one":
        "{n} turnir nema unetu lokaciju pa nije prikazan u filteru udaljenosti.",
    "tournaments.missingLocation.two":
        "{n} turnira nemaju unetu lokaciju pa nisu prikazani u filteru udaljenosti.",
    "tournaments.missingLocation.few":
        "{n} turnira nemaju unetu lokaciju pa nisu prikazani u filteru udaljenosti.",
    "tournaments.missingLocation.other":
        "{n} turnira nema unetu lokaciju pa nisu prikazani u filteru udaljenosti.",

    // Home h1 (2026-10-14, art-director pass): the listing had no title at all.
    "tournaments.homeTitle": "Turniri u beli",
    "tournaments.finishedHeading": "Završeni turniri",
    "tournaments.empty.finishedErrorTitle": "Nije moguće učitati završene turnire",
    "tournaments.empty.finishedEmptyTitle": "Još nema završenih turnira",
    "tournaments.empty.finishedEmptyDescription": "Završeni turniri će se pojaviti ovde.",
    "tournaments.loadMore": "Učitaj još ({count})",

    "tournaments.searchFinished.resultsCount.one": "{n} rezultat",
    "tournaments.searchFinished.resultsCount.two": "{n} rezultata",
    "tournaments.searchFinished.resultsCount.few": "{n} rezultata",
    "tournaments.searchFinished.resultsCount.other": "{n} rezultata",
    "tournaments.searchFinished.showMore": "Prikaži još ({count})",

    // Kept byte-identical to the hr source (English fallback, flagged there).
    "tournaments.loadErrorFallback": "Failed to load tournaments",
    "tournaments.loadFinishedErrorFallback": "Failed to load finished tournaments",

    // ═══════════════════════ CalendarPage ═══════════════════════
    "calendar.prevMonth": "Prethodni mesec",
    "calendar.nextMonth": "Sledeći mesec",
    "calendar.today": "Danas",
    "calendar.moreCount": "+{n} još",

    "calendar.title": "Kalendar turnira",

    "calendar.seo.title": "Kalendar belot turnira — bela-turniri.com",
    "calendar.seo.description":
        "Kalendar svih predstojećih belot turnira u Hrvatskoj i regionu. Pretplati se i turniri stižu direktno u tvoj kalendar.",
    "calendar.seo.ogTitle": "Kalendar belot turnira",
    "calendar.seo.ogDescription": "Svi predstojeći belot turniri na jednom mestu.",

    "calendar.view.label": "Prikaz kalendara",
    "calendar.view.agenda": "Lista",
    "calendar.view.month": "Mesec",

    "calendar.upcomingCount.one": "{n} predstojeći turnir",
    "calendar.upcomingCount.two": "{n} predstojeća turnira",
    "calendar.upcomingCount.few": "{n} predstojeća turnira",
    "calendar.upcomingCount.other": "{n} predstojećih turnira",

    "calendar.monthCount.one": "{n} turnir",
    "calendar.monthCount.two": "{n} turnira",
    "calendar.monthCount.few": "{n} turnira",
    "calendar.monthCount.other": "{n} turnira",

    "calendar.moreMonths.one": "Prikaži još {n} mesec",
    "calendar.moreMonths.two": "Prikaži još {n} meseca",
    "calendar.moreMonths.few": "Prikaži još {n} meseca",
    "calendar.moreMonths.other": "Prikaži još {n} meseci",

    "calendar.emptyAgenda.title": "Nema najavljenih turnira",
    "calendar.emptyAgenda.description":
        "Čim neko objavi novi turnir, pojaviće se ovde. Pretplati se na kalendar i stiže ti automatski.",
    "calendar.emptyAgenda.cta": "Pogledaj sve turnire",
    "calendar.emptyMonth.title": "Nema turnira u ovom mesecu",
    "calendar.emptyMonth.description": "Izaberi drugi mesec ili se vrati na današnji datum.",

    "calendar.day.selectAria": "Prikaži turnire za {date}",
    "calendar.day.none": "Nema turnira ovog dana.",

    "calendar.openOnMap": "Prikaži na mapi",
    "calendar.openOnMapAria": "Prikaži turnir {name} na mapi",

    "calendar.nearMe.nearBadge": "blizu",

    "calendar.loadErrorFallback": "Failed to load tournaments",

    "calendar.month.jan": "Januar",
    "calendar.month.feb": "Februar",
    "calendar.month.mar": "Mart",
    "calendar.month.apr": "April",
    "calendar.month.may": "Maj",
    "calendar.month.jun": "Jun",
    "calendar.month.jul": "Jul",
    "calendar.month.aug": "Avgust",
    "calendar.month.sep": "Septembar",
    "calendar.month.oct": "Oktobar",
    "calendar.month.nov": "Novembar",
    "calendar.month.dec": "Decembar",
    "calendar.weekday.mon": "PON",
    "calendar.weekday.tue": "UTO",
    "calendar.weekday.wed": "SRE",
    "calendar.weekday.thu": "ČET",
    "calendar.weekday.fri": "PET",
    "calendar.weekday.sat": "SUB",
    "calendar.weekday.sun": "NED",

    // ═══════════════════════ MapPage ═══════════════════════
    "map.loadErrorFallback": "Failed to load tournaments",

    "map.seo.title": "Mapa belot turnira — bela-turniri.com",
    "map.seo.description":
        "Mapa svih predstojećih belot turnira u Hrvatskoj i regionu. Pronađi turnire u svojoj blizini i pogledaj koliko su daleko.",
    "map.seo.ogTitle": "Mapa belot turnira",
    "map.seo.ogDescription": "Predstojeći belot turniri na mapi — pronađi one u svojoj blizini.",

    "map.radiusLabel": "U krugu od:",
    "map.radiusAll": "Sve",
    "map.hiddenByRadius": "({n} van kruga)",
    "map.hideLocation": "Sakrij moju lokaciju",
    "map.showLocation": "Prikaži moju lokaciju",
    "map.locationDenied": "Pristup lokaciji je odbijen. Možeš ga uključiti kasnije u podešavanjima pregledača.",
    "map.locationDeniedNative": "Pristup lokaciji je odbijen. Možeš ga uključiti kasnije u podešavanjima uređaja, pod dozvolama aplikacije.",
    "map.locationUnsupported": "Tvoj pregledač ne podržava geolokaciju.",
    "map.bucket.thisWeek": "Ove nedelje",
    "map.bucket.nextWeek": "Do sledeće nedelje",
    "map.bucket.beyond": "Uskoro",
    "map.popup.yourLocation": "Tvoja lokacija",
    "map.popup.entryPriceLabel": "Kotizacija:",
    "map.popup.repassagePriceLabel": "Repasaž:",
    "map.popup.moreDetails": "Više detalja →",

    "map.list.count.one": "{n} turnir na mapi",
    "map.list.count.two": "{n} turnira na mapi",
    "map.list.count.few": "{n} turnira na mapi",
    "map.list.count.other": "{n} turnira na mapi",
    "map.list.clearSelection": "Poništi izbor",
    "map.list.emptyNoResults": "Nijedan turnir nije u ovom krugu. Pokušaj da povećaš radijus.",
    "map.list.emptyNone": "Nema turnira sa unetom lokacijom.",
    "map.list.openDetailsAria": "Detalji turnira {name}",

    // ═══════════════════════ FindPairPage ═══════════════════════
    "findPair.tournamentLabel": "Turnir",
    "findPair.form.toggleShow": "Objavi zahtev",
    "findPair.form.titleEdit": "Izmeni zahtev",
    "findPair.form.titleCreate": "Tražim para",
    "findPair.form.noUpcomingTournaments": "Nema predstojećih turnira",
    "findPair.form.tournamentLockedHelp":
        "Turnir nije moguće promeniti — obriši zahtev i napravi novi za drugi turnir.",
    "findPair.form.nameLabel": "Tvoje ime",
    "findPair.form.namePlaceholder": "npr. Marko",
    "findPair.form.phoneLabel": "Broj telefona",
    "findPair.form.optional": "(opciono)",
    "findPair.form.phonePlaceholder": "91 234 5678",
    "findPair.form.phoneCountryAria": "Pozivni broj države",
    "findPair.form.phoneVisibilityHelp": "Broj vide samo prijavljeni igrači.",
    "findPair.form.noteLabel": "Napomena (opciono)",
    "findPair.form.notePlaceholder": "Iskustvo, način igre, prevoz...",
    "findPair.form.selectTournamentError": "Izaberi turnir.",
    "findPair.form.nameRequiredError": "Ime je obavezno.",
    "findPair.form.saveEditError": "Čuvanje izmena nije uspelo.",
    "findPair.form.createError": "Objavljivanje zahteva nije uspelo.",

    "findPair.toast.matchErrorTitle": "Označavanje nije uspelo",
    "findPair.toast.deleteErrorTitle": "Brisanje nije uspelo",

    "findPair.confirmDelete.title": "Obrisati zahtev?",
    "findPair.confirmDelete.description": "Zahtev za parom biće trajno uklonjen sa table.",

    "findPair.filters.button": "Filteri",
    "findPair.filters.toggleShow": "Prikaži filtere",
    "findPair.filters.toggleHide": "Sakrij filtere",
    "findPair.filters.searchPlaceholder": "Pretraži po imenu, turniru, lokaciji…",
    "findPair.filters.searchClearAria": "Obriši pretragu",
    "findPair.filters.searchShortcutTitle": "Prečica na tastaturi za pretragu",
    "findPair.filters.statusLabel": "Status",
    "findPair.filters.statusOpen": "Aktivni",
    "findPair.filters.statusMatched": "Upareni",
    "findPair.filters.statusAll": "Svi",
    "findPair.filters.allTournaments": "Svi turniri",
    "findPair.filters.onlyMine": "Samo moji",
    "findPair.filters.clearAll": "Obriši sve",
    "findPair.filters.clearAllTitleActive": "Obriši sve filtere",
    "findPair.filters.clearAllTitleInactive": "Nema aktivnih filtera",

    "findPair.stats.count.one": "{n} zahtev",
    "findPair.stats.count.two": "{n} zahteva",
    "findPair.stats.count.few": "{n} zahteva",
    "findPair.stats.count.other": "{n} zahteva",
    "findPair.stats.countOfTotal.one": "{n} od {total} zahteva",
    "findPair.stats.countOfTotal.two": "{n} od {total} zahteva",
    "findPair.stats.countOfTotal.few": "{n} od {total} zahteva",
    "findPair.stats.countOfTotal.other": "{n} od {total} zahteva",
    "findPair.stats.activeTotal.one": "{n} aktivan ukupno",
    "findPair.stats.activeTotal.two": "{n} aktivna ukupno",
    "findPair.stats.activeTotal.few": "{n} aktivna ukupno",
    "findPair.stats.activeTotal.other": "{n} aktivnih ukupno",

    "findPair.empty.noRequestsTitle": "Još niko ne traži para",
    "findPair.empty.noRequestsDescription":
        "Budi prvi — objavi zahtev i igrači koji traže para videće ga ovde.",
    "findPair.empty.noRequestsAnonDescription":
        "Još nema objavljenih zahteva. Prijavi se i objavi prvi.",
    "findPair.empty.noResultsTitle": "Nema rezultata",
    "findPair.empty.noResultsDescription": "Nijedan zahtev ne odgovara izabranim filterima.",
    "findPair.empty.clearFilters": "Obriši filtere",

    "findPair.anonNotice":
        "Kontakti su skriveni neprijavljenim posetiocima. Prijavi se da vidiš brojeve koje su igrači ostavili.",

    "findPair.badge.searching": "Tražim",
    "findPair.badge.matched": "Upareni",
    "findPair.card.matchAction": "Upareno",
    "findPair.card.editAria": "Izmeni zahtev",
    "findPair.card.deleteAria": "Obriši zahtev",
    "findPair.card.openMapAria": "Prikaži turnir na mapi",
    "findPair.card.postedAt": "Objavljeno {date}",
    "findPair.card.noPhone": "Bez broja",
    "findPair.card.phoneHiddenTitle": "Kontakti su vidljivi samo prijavljenim igračima",

    "findPair.loadRequestsError": "Greška pri preuzimanju zahteva.",

    // ═══════════════════════ ContactPage (/kontakt) ═══════════════════════
    "contact.seo.title": "Kontakt — bela-turniri.com",
    "contact.seo.description": "Pošaljite nam poruku — pitanja, predlozi ili prijava problema sa belot turnirima.",
    "contact.seo.ogTitle": "Kontaktiraj nas — bela-turniri.com",
    "contact.seo.ogDescription": "Pošaljite nam poruku — pitanja, predlozi ili prijava problema.",

    "contact.title": "Kontaktiraj nas",
    "contact.intro":
        "Imaš pitanje, predlog ili si naišao/la na problem? Pošalji nam poruku i javićemo ti se na tvoju e-poštu.",

    "contact.nameLabel": "Ime",
    "contact.namePlaceholder": "Tvoje ime",
    "contact.emailLabel": "E-pošta",
    "contact.emailPlaceholder": "ime@primer.com",
    "contact.subjectLabel": "Naslov",
    "contact.subjectOptional": "(neobavezno)",
    "contact.subjectPlaceholder": "Ukratko o čemu se radi",
    "contact.messageLabel": "Poruka",
    "contact.messagePlaceholder": "Opiši svoje pitanje ili problem…",
    "contact.submit": "Pošalji poruku",
    "contact.sending": "Šaljem…",

    "contact.validation.nameRequired": "Unesi svoje ime.",
    "contact.validation.emailInvalid": "Unesi ispravnu e-poštu.",
    "contact.validation.messageRequired": "Unesi poruku.",

    "contact.error.rateLimited": "Previše poruka poslato u kratkom vremenu — pokušaj ponovo za nekoliko minuta.",
    "contact.error.generic": "Slanje poruke nije uspelo. Pokušaj ponovo.",

    "contact.success.title": "Poruka je poslata",
    "contact.success.description": "Hvala na poruci — javićemo se što pre na navedenu e-poštu.",
    "contact.success.backLink": "Nazad na turnire",
    "contact.success.backLinkHome": "Nazad na početnu",

    // ═══════════════════════ SharedBlokPage (/blok/z/{token}) ═══════════════════════
    "blokShare.seo.title": "Zapisnik partije belota — bela-turniri.com",
    "blokShare.seo.description":
        "Podeljeni zapisnik odigranog belota — rezultat serije, sve partije i deljenja.",
    "blokShare.seo.ogTitle": "Zapisnik partije belota",
    "blokShare.seo.ogDescription": "{us} {gamesUs} : {gamesThem} {them} — pogledaj ceo zapisnik.",

    "blokShare.vs": "vs",

    "blokShare.notFoundTitle": "Ovaj link više ne radi",
    "blokShare.notFoundDescription":
        "Zapisnik ne postoji ili je vlasnik prekinuo deljenje. Zamoli ga za novi link.",
    "blokShare.notFoundCta": "Otvori Bela blok",

    "blokShare.fetchFailedTitle": "Zapisnik trenutno nije dostupan",
    "blokShare.fetchFailedDescription":
        "Nešto je pošlo naopako prilikom preuzimanja zapisnika. Proveri internet vezu i pokušaj ponovo.",
    "blokShare.retry": "Pokušaj ponovo",

    "blokShare.meta": "DO {target} · {rule}",
    "blokShare.rule.dosta": "DOSTA",
    "blokShare.rule.prolaz": "PROLAZ",
}
