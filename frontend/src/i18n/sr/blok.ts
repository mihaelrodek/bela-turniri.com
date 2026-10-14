import type { BlokDict } from "../hr/blok"

/* Srpski `blok` (latinica, ekavica). Tipiziran kao hrvatski namespace, pa
   izostavljen ili pogrešno napisan ključ pada na `tsc`, a ne tek u radu.

   Domenski pojmovi kako se kaže za stolom u Srbiji: belot (igra), bela
   (kralj + dama aduta, 20), zvanja, štiglja, pad, deljenje, adut, partija.
   Brojevi idu kroz `usePlural()` — `.two` je isti tekst kao `.few`. */

export const blok: BlokDict = {
    /* ─── Naslov, navigacija, SEO ───────────────────────────────────── */
    title: "Belot blok",
    "seo.title": "Blok za upisivanje belota — bela-turniri.com",
    "seo.description":
        "Digitalni blok za upisivanje belota za stolom — upisuj poene, zvanja i štiglje bez prijave i bez interneta.",

    /* ─── Strane ────────────────────────────────────────────────────── */
    "side.us": "MI",
    "side.them": "VI",
    "side.rename": "Preimenuj",
    "side.renameTitle": "Preimenuj strane",

    /* ─── Podešavanja igre ──────────────────────────────────────────── */
    "target.label": "DO",
    "target.title": "Podešavanja",

    /* ─── Spisak deljenja ───────────────────────────────────────────── */
    "round.addFor": "Dodaj deljenje za {side}",
    "round.calledBy": "Zvao {side}",
    "round.runningTotal": "ukupno {points}",
    "round.toGo": "do kraja",
    "round.difference": "razlika",
    "dealer.first": "Prvi deli",
    "dealer.next": "Sledeći deli",
    "dealer.self": "Ja",
    "dealer.rightOpponent": "Desni protivnik",
    "dealer.partner": "Partner",
    "dealer.leftOpponent": "Levi protivnik",
    "round.edit": "Izmeni deljenje",
    "round.delete": "Obriši deljenje",
    "round.undoLast": "Poništi poslednju rundu",

    /* ─── Unos deljenja ─────────────────────────────────────────────── */
    "entry.cards": "Poeni iz karata",
    "entry.caller": "Zvao",
    "entry.declarations": "Zvanja",
    "entry.belaOnly": "Bela",
    "entry.belaChip": "Bela 20",
    "entry.stiglja": "Štiglja",
    "entry.belot": "Belot",
    "entry.belotHint": "Osam istih karata — partija je gotova",
    "entry.belotCongrats": "Čestitamo!",
    "entry.fell": "PAD",
    "entry.sum": "Ukupno",
    "entry.save": "Sačuvaj",
    "entry.cancel": "Otkaži",
    "entry.clearChip": "Ukloni zvanje {value}",
    "entry.added.one": "dodato {n} put",
    "entry.added.two": "dodato {n} puta",
    "entry.added.few": "dodato {n} puta",
    "entry.added.other": "dodato {n} puta",
    "entry.clearAll": "Očisti",
    "entry.trump": "Adut",
    "suit.HERC": "Herc",
    "suit.KARA": "Karo",
    "suit.PIK": "Pik",
    "suit.TREF": "Tref",
    "entry.backspace": "Obriši poslednju cifru",

    /* ─── Kraj igre ─────────────────────────────────────────────────── */
    "winner.us": "Mi smo pobedili",
    "winner.them": "Vi ste pobedili",

    /* ─── Rezime ────────────────────────────────────────────────────── */
    "summary.total": "Ukupno",
    "summary.points": "Poeni",
    "summary.declarations": "Zvanja",
    "summary.stiglje": "Štiglje",

    /* ─── Meni ──────────────────────────────────────────────────────── */
    "menu.title": "Meni",
    "menu.newGame": "Nova igra",
    "menu.target": "Podešavanja",
    "menu.delete": "Obriši igru",

    /* ─── Odigrane partije serije ───────────────────────────────────── */
    "archive.empty": "Još nema odigranih partija u ovoj seriji.",
    "archive.pending.one": "{n} ranija serija još čeka slanje na profil.",
    "archive.pending.two": "{n} ranije serije još čekaju slanje na profil.",
    "archive.pending.few": "{n} ranije serije još čekaju slanje na profil.",
    "archive.pending.other": "{n} ranijih serija još čeka slanje na profil.",
    "archive.rejected.one":
        "{n} serija nije sačuvana na profilu. Partije su ostale na uređaju.",
    "archive.rejected.two":
        "{n} serije nisu sačuvane na profilu. Partije su ostale na uređaju.",
    "archive.rejected.few":
        "{n} serije nisu sačuvane na profilu. Partije su ostale na uređaju.",
    "archive.rejected.other":
        "{n} serija nije sačuvano na profilu. Partije su ostale na uređaju.",

    /* ─── Potvrde ───────────────────────────────────────────────────── */
    "confirm.deleteRound": "Obrisati ovo deljenje? Ova radnja se ne može poništiti.",
    "confirm.deleteGame": "Obrisati ovu igru? Ova radnja se ne može poništiti.",

    /* ─── Povezivanje sa stolom na turniru ──────────────────────────── */
    "link.settingsApplied": "Podešavanja turnira primenjena su na blok.",
    "link.liveButton": "Poveži",
    "link.menu": "Poveži sa stolom",
    "link.title": "Poveži blok sa stolom",
    "link.signIn": "Prijavi se",

    "link.step.tournament": "Izaberi turnir na kojem igraš.",
    "link.step.table": "Izaberi svoj sto u aktivnoj rundi.",
    "link.step.side": "Reci koji ste vi par — bez toga organizatoru stiže broj bez imena.",
    "link.noTournaments": "Nema turnira koji su u toku.",
    "link.noTables": "U aktivnoj rundi nema stola koji može da se poveže.",
    "link.loadFailed": "Učitavanje nije uspelo.",
    "link.retry": "Pokušaj ponovo",
    "link.back": "Nazad",
    "link.send": "Pošalji zahtev",

    "link.round": "Runda {n}",
    "link.table": "Sto {n}",
    "link.tableUnknown": "Bez broja stola",

    "link.sideQuestion": "Koji ste vi par?",
    "link.sideMapping": "{us} = {usPair} · {them} = {themPair}",

    "link.status.pending": "Čeka odobrenje organizatora",
    "link.status.approved": "Povezano sa stolom",
    "link.status.rejected": "Organizator je odbio povezivanje",
    "link.status.revoked": "Veza sa stolom je prekinuta",
    "link.pendingSend": "Poslednji rezultat još nije poslat — pokušaćemo ponovo.",
    "link.unlink": "Prekini vezu",
    "link.dismiss": "Ukloni obaveštenje",
    "link.confirmUnlink": "Prekinuti vezu sa stolom? Rezultat više neće stizati organizatoru.",

    "link.requested": "Zahtev je poslat organizatoru.",
    "link.unlinked": "Veza sa stolom je prekinuta.",

    "link.notLinkable": "Ovaj sto ne može da se poveže.",
    "link.reason.MATCH_HAS_BYE": "Ovaj sto ima slobodan prolaz, nema protivnika.",
    "link.reason.LINK_EXISTS": "Neko je već zatražio ovaj sto.",

    "link.error.generic": "Zahtev nije poslat. Pokušaj ponovo.",
    "link.error.LINK_EXISTS": "Neko je već zatražio ovaj sto.",
    "link.error.MATCH_HAS_BYE": "Ovaj sto ima slobodan prolaz, nema protivnika.",
    "link.error.MATCH_FINISHED": "Za ovim stolom je već odigrano.",
    "link.error.PAIR_NOT_IN_MATCH": "Izabrani par ne igra za ovim stolom.",
    "link.error.ROUND_COMPLETED": "Runda je u međuvremenu završena.",
    "link.error.TOURNAMENT_FINISHED": "Turnir je završen.",

    "link.ended.roundCompleted": "Runda je završena — veza sa stolom je prekinuta.",
    "link.ended.tournamentFinished": "Turnir je završen — veza sa stolom je prekinuta.",
    "link.ended.notApproved": "Veza sa stolom više nije odobrena.",

    /* ─── Serija partija ────────────────────────────────────────────── */
    "target.points": "Poeni",
    "series.open": "Neograničeno",
    "series.games.one": "{n} dobijena igra",
    "series.games.two": "{n} dobijene igre",
    "series.games.few": "{n} dobijene igre",
    "series.games.other": "{n} dobijenih igara",
    "series.badgeTarget": "do {games}",
    "series.running": "Serija {usWins} : {themWins}",
    "series.progress": "Serija {usWins} : {themWins} — igra se do {games}",
    "series.won.us": "Mi smo dobili seriju",
    "series.won.them": "Vi ste dobili seriju",
    "series.finish": "Serija je gotova. „Nova igra” je čuva i čisti blok za sledeću.",

    /* ─── Kraj partije i „igra se do” ───────────────────────────────── */
    "series.playTo": "Igra se do",
    "series.sideAria": "Serija — {side}: {games}",
    "rule.title": "Igra se na",
    "rule.dosta": "Dosta",
    "rule.prolaz": "Prolaz",

    /* ─── Odigrane partije, deljenje poveznice ─────────────────────── */
    "games.show": "Prikaži odigrane partije",
    "games.hide": "Sakrij odigrane partije",
    "games.showDeals": "Prikaži deljenja ove partije",
    "games.hideDeals": "Sakrij deljenja ove partije",

    "share.action": "Podeli zapisnik",
    "share.again": "Podeli zapisnik (link je aktivan)",
    "share.nothing": "Još nema nijedne završene partije za deljenje.",
    "share.failed": "Link nije napravljen. Pokušaj ponovo.",
    "share.stopped": "Deljenje je prekinuto.",
    "share.stopFailed": "Prekid deljenja nije uspeo. Pokušaj ponovo.",

    "rule.prolazInline": "PROLAZ",
    "rule.dostaInline": "DOSTA",

    "link.publicNote":
        "Zapisnik serije biće javan preko linka.",

    "link.tournamentsOnly":
        "Samo za turnire u toku.",
    "link.nameLabel": "Tvoje ime",
    "link.namePlaceholder": "Ime i prezime",
    "link.nameHelp": "Organizator odobrava osobu, pa mora da vidi ko traži sto.",
    "link.nameTooShort": "Upiši ime, bar dva znaka.",
    "link.error.NAME_REQUIRED": "Upiši ime — organizator ne može da odobri zahtev bez potpisa.",
    "link.signedOutGain":
        "Rezultat stiže organizatoru i bez prijave. Sa prijavom uz njega ide i javni zapisnik serije, sa linkom u žrebu.",

    "link.offer.title": "Igraš na turniru {tournament}",
    "link.offer.pairs": "{pair} protiv {opponent}",
    "link.offer.action": "Vodi zapisnik",
    "link.offer.dismiss": "Ne, hvala",

    /* ─── Deljenje karata ───────────────────────────────────────────── */
    "dealer.direction": "Smer deljenja",
    "winner.named": "{name} su pobedili",
    "series.wonNamed": "{name} su dobili seriju",
    "summary.reviewGames": "pogledaj prethodne partije",
    "summary.startNextGame": "započni novu igru",
    "summary.startNewSeries": "započni novu seriju",
    "dealer.newGame": "Novu partiju deli",
    "dealer.newGameNext": "Sledeći",
    "dealer.newGameWinner": "Pobednik",
    "dealer.right": "Desno",
    "dealer.left": "Levo",

    /* ─── „Nova igra” zatvara seriju ────────────────────────────────── */
    "winner.nextGame": "Sledeća partija",
    "newGame.games.one": "{n} završena partija",
    "newGame.games.two": "{n} završene partije",
    "newGame.games.few": "{n} završene partije",
    "newGame.games.other": "{n} završenih partija",
    "newGame.confirmSignedIn":
        "Izaberi da li želiš da sačuvaš {games} u Blok na svom profilu pre nego što započneš novu igru.",
    "newGame.confirmSignedOut":
        "Da bi sačuvao {games}, prijavi se. Možeš da nastaviš i bez čuvanja.",
    "newGame.confirmNothing":
        "Nema završenih partija za čuvanje. Možeš odmah da započneš novu igru.",
    "newGame.confirmUnfinished": "Nezavršena partija neće biti sačuvana.",
    "newGame.saveAndContinue": "Sačuvaj i nastavi",
    "newGame.continueWithoutSaving": "Nastavi bez čuvanja",
    "newGame.signedOutNote": "Istorija blokova čuva se samo prijavljenim igračima.",
    "newGame.saved": "Odigrane partije sačuvane su u Blok na tvom profilu.",
    "link.finish.title": "Završi meč",
    "link.finish.action": "Sačuvaj i pošalji",
    "link.finish.description":
        "Rezultat {us}:{them} biće sačuvan i poslat organizatoru. Posle uspešnog slanja Blok se vraća na 0:0 sa podešavanjima 1001 · prolaz.",
    "link.finish.success": "Rezultat je sačuvan i poslat organizatoru.",
    "link.finish.failed": "Rezultat nije poslat. Proveri vezu i pokušaj ponovo.",
    "summary.submitLinkedResult": "Sačuvaj i pošalji rezultat",
    "share.enable": "Omogući deljenje partije linkom",
    "share.linkedNote":
        "Zapisnik povezanog stola ostaje javan — organizator ga otvara iz žreba.",
}
