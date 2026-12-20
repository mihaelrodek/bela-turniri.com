/* `tournament` — tournament list/detail/organiser console copy — cards, statuses,
   rounds, matches, pairs, drink bills, repassage.

   Croatian is the source of truth: this file's shape defines what
   `src/i18n/sl/tournament.ts` must provide, and a missing Slovenian key is a
   compile error. Keys are flat within the namespace (leaf names may contain
   dots; `t()` splits at the first dot only), and are addressed as
   `t("tournament.someKey")`.

   Owned by ONE agent of the extraction pass — nobody else edits this file.

   This pass covers TournamentDetailsPage, MatchBillButton and SyncIndicator.

   Two conventions worth knowing before editing:

   1. Plural families follow `i18n/index.ts`: every family defines
      `.one` / `.two` / `.few` / `.other` even though Croatian's own
      `pluralCategory()` never selects `.two` — Slovenian needs that slot to
      exist in the shared shape so it can carry its real dual form. Where the
      pre-extraction code rendered ONE hardcoded string regardless of count
      (`parova / 12`, `platilo kotizaciju`, `aktivnih`), every Croatian
      category below is that same string: this is a move, not a grammar fix.
      Same precedent as `pages.ts` / `profile.ts`.

   2. Sentences that wrap a bold run of text are split into
      `.before` / `.bold` / `.after` leaves rather than smuggling markup into
      a value. Concatenation of DATA, by contrast, is always one key with
      `{placeholders}`. */

export const tournament = {
    // ═══════════════════════ Page chrome ═══════════════════════
    backToList: "Natrag na popis",
    notFound: "Turnir nije pronađen.",
    loadFailed: "Turnir se nije mogao učitati.",
    loadingAria: "Učitavanje turnira",
    ok: "U redu",
    no: "Ne",
    expand: "Proširi",
    collapse: "Sažmi",
    /* Ždrijeb tab, organiser: where a life is bought (2026-12-12). */
    "lifeHint.title": "Ispali parovi mogu kupiti život",
    "lifeHint.description": "Želi li neki od ovih parova nastaviti turnir, otvori Parove i uz njegovo ime pritisni „Kupi život”. Život se može kupiti samo dok ne generiraš sljedeću rundu.",
    "lifeHint.open": "Otvori parove",
    fullscreen: "Puni zaslon",
    winnersHeading: "Pobjednici",

    /* --- Status pill --------------------------------------------------------
       Shown under the tournament name in the detail screen's sidebar (lg+)
       and in its compact mobile header. The enum VALUES (DRAFT / STARTED /
       FINISHED) cross the wire and never change; only these labels do. */
    "status.draft": "Nadolazeći",
    "status.started": "U tijeku",
    "status.finished": "Završeno",

    // --- Tabs ---------------------------------------------------------------
    "tab.details": "Detalji",
    "tab.pairs": "Parovi",
    "tab.bracket": "Ždrijeb",
    "tab.cjenik": "Cjenik",
    "tab.rules": "Pravila",
    "tab.demo": "Demo",
    /* One-time offer of the organiser demo (2026-12-12). */
    "demoOffer.title": "Želiš li prvo proći demo?",
    "demoOffer.description": "Demo u nekoliko minuta pokazuje cijeli tijek turnira: upis parova, start, ždrijeb rundi, upis rezultata i kupnju života. Uvijek ga možeš otvoriti kasnije na tabu Demo.",
    "demoOffer.yes": "Pogledaj demo",
    "demoOffer.no": "Ne, hvala",
    "demoOffer.noStart": "Ne, startaj turnir",

    /* Accessible name of the horizontally scrollable section switcher that
       replaces the sidebar nav on phones. */
    "nav.sectionsAria": "Odjeljci turnira",

    /* Heading of the podium card that appears once a tournament is finished —
       in the sidebar on lg+, in the content column on phones. */
    "results.heading": "Rezultati",

    // --- Toolbar actions ----------------------------------------------------
    "actions.edit": "Uredi",
    /* Label of the "⋯" overflow menu holding the secondary actions on phones,
       where there is no room for the sidebar's action rows. */
    "actions.more": "Više radnji",
    "share.button": "Podijeli",
    "share.copied": "Kopirano!",
    /* window.prompt fallback when the clipboard API is unavailable. */
    "share.copyPrompt": "Kopiraj link:",
    addToCalendar: "Dodaj u kalendar",

    /* --- Document head / SEO -------------------------------------------------
       `headTitle` has two shapes depending on whether the tournament carries a
       location, and `headDesc` four depending on which of location / start
       date the organiser filled in — one key per shape rather than gluing
       fragments together, so a translator can reorder them freely.
       NOT translated (and deliberately so): the Event / BreadcrumbList JSON-LD
       further down the page. That block must stay byte-for-byte what the
       backend SSR preview controller emits for crawlers, or Search Console
       sees two conflicting structured-data variants of the same URL. */
    "seo.title": "{name} — bela-turniri.com",
    "seo.titleWithLocation": "{name}, {location} — bela-turniri.com",
    "seo.titleFallback": "Turnir — bela-turniri.com",
    "seo.desc": "Bela turnir {name}",
    "seo.descWithLocation": "Bela turnir {name} u {location}",
    "seo.descWithDate": "Bela turnir {name} — {date}",
    "seo.descWithLocationAndDate": "Bela turnir {name} u {location} — {date}",

    // ═══════════════════════ Detalji tab — read mode ═══════════════════════
    "tile.createdBy": "Kreirao",
    "tile.date": "Datum",
    "tile.startTime": "Vrijeme početka",
    "tile.maxPairs": "Max parova",
    "tile.unlimited": "Neodređeno",
    "tile.location": "Lokacija",
    "tile.details": "Detalji",
    "tile.entryPrice": "Kotizacija",
    "tile.repassage": "Repasaž",
    "tile.repassageSecond": "Drugi repasaž",
    "tile.repassageUntil": "Repasaž do",
    "tile.gameRules": "Pravila igre",
    "tile.targetScore": "Igra se do",
    "tile.gameEndRule": "Igra se na",
    "tile.dealDirection": "Smjer",
    "tile.declarations": "Zvanja",
    "tile.allowBela": "Bela",
    /* Merged tile (2026-09-22): "Zvanja" and "Bela" used to be two separate
       tiles (the second shown only when declarations were off); now they
       share one tile, value composed from rule.declarations.* + rule.bela.*
       — see DetailsSection.tsx. */
    "tile.declarationsAndBela": "Zvanja i bela",
    // Detail page "Pravila" card (2026-09-29): one labelled item per rule.
    "tile.rules": "Pravila",
    "tile.bela": "Bela",
    "tile.rewards": "Nagrade",
    "tile.additionalOptions": "Dodatne opcije",

    "tile.pairs": "Parovi",
    "tile.contact": "Kontakt",
    "contact.call": "Nazovi",
    "contact.whatsapp": "WhatsApp",
    /* Placeholder in a tile whose field the organiser left empty — the
       organiser tile and the contact tile are always rendered so the identity
       row keeps its four-across rhythm, so both need something to say. */
    "tile.notSpecified": "Nije navedeno",

    /* --- QR card (components/TournamentQrCard.tsx) --------------------------
       The QR code as a card on the Detalji view. Its alt text and the
       "Preuzmi QR" button label are shared with the dialog and live in
       `common.qr.*`; only the card's own heading and hint are here. */
    "qr.cardTitle": "QR kod",
    "qr.cardHint": "Skeniranjem se otvara popis parova ovog turnira. Preuzmi kod i objesi ga na mjestu održavanja.",

    openInGoogleMaps: "Otvori u Google Maps",
    openInMaps: "Otvori u kartama",

    /* Labels for the RepassageUntil enum. The enum VALUE (FINALS /
       SEMIFINALS / FIRST_ROUND) is what crosses the wire and never changes;
       only these display strings do. */
    "repassageUntil.FINALS": "Finala",
    "repassageUntil.SEMIFINALS": "Polufinala",
    "repassageUntil.FIRST_ROUND": "Prvog kruga",

    "place.first": "1. mjesto",
    "place.second": "2. mjesto",
    "place.third": "3. mjesto",

    /* Organiser cash box (components/TournamentCashCard.tsx). */
    "cash.title": "Blagajna",
    "cash.open": "Pokaži blagajnu",
    "cash.private": "Vidi samo organizator",
    "cash.hide": "Zamuti iznose",
    "cash.show": "Prikaži iznose",
    "cash.unpaid": "Još nije plaćeno",
    "cash.total": "Ukupno u fondu",
    "cash.expected": "Kad svi plate: {amount}",
    "cash.payouts": "Isplata nagrada",
    "cash.remainder": "Ostaje nakon isplate",
    "cash.short": "Nagrade premašuju fond za",
    "cash.noRewards": "Nagrade nisu upisane.",

    /* Same idea for RewardType (FIXED / PERCENTAGE). */
    "reward.fixed": "Fiksne",
    "reward.percentage": "Postotak fonda",

    "rule.end.prolaz": "Prolaz",
    "rule.end.dosta": "Dosta",
    "rule.direction.right": "Desno",
    "rule.direction.left": "Lijevo",
    "rule.declarations.enabled": "Vrijede",
    "rule.declarations.disabled": "Bez zvanja",
    "rule.declarations.off": "Bez zvanja",
    "rule.declarations.offShort": "Bez", // compact, web only (5-tile row); mobile keeps "Bez zvanja"
    "rule.yes": "Da",
    "rule.no": "Ne",
    "rule.belaCounts": "Vrijedi",
    "rule.belaOff": "Ne vrijedi",
    /* Bela chip/tile fragment (2026-09-22). Used standalone (capitalised) on
       the listing card/row's rules chip, and lower-cased into the merged
       "Zvanja i bela" detail tile's value — see DetailsSection.tsx and
       listingShared.ts's `useRulesLine`. Only `.disabled` is ever shown as
       its own chip: allowing bela is the default, so only the exception is
       worth a glance. */
    "rule.bela.enabled": "Bela da",
    "rule.bela.disabled": "Bez bele",

    // ═══════════════════════ Detalji tab — edit mode ═══════════════════════
    "edit.sectionBasic": "Osnovno",
    "edit.sectionRules": "Pravila turnira",
    "edit.sectionFees": "Kotizacija i repasaž",
    "edit.gameRules": "Pravila igre",
    "edit.targetScore": "Igra se do",
    "edit.gameEndRule": "Igra se na",
    "edit.dealDirection": "Smjer kartanja",
    "edit.declarations": "Zvanja",
    "edit.allowBela": "Bela je dopuštena",
    "edit.sectionContact": "Kontakt organizatora",
    "edit.name": "Ime turnira",
    "edit.dateTime": "Datum i vrijeme",
    "edit.timeCaption": "Vrijeme",
    "edit.dateTimePlaceholder": "DD/MM/GGGG HH:MM",
    "edit.maxPairsHelp": "Ostavi prazno za neograničen broj parova.",
    "edit.locationPlaceholder": "npr. Caffe bar Belot, Zagreb",
    "edit.poster": "Plakat",
    "edit.optional": "(opcionalno)",
    "edit.optionalShort": "(opc.)",
    "edit.removePoster": "Ukloni plakat",
    "edit.changeImage": "Promijeni sliku",
    "edit.replacePoster": "Zamijeni plakat",
    "edit.chooseImage": "Odaberi sliku",
    "edit.posterWillBeRemoved": "Plakat će biti uklonjen pri spremanju.",
    "edit.posterHint": "PNG, JPG ili WEBP, do {mb} MB.",
    /* The "12,00€/par • 6,00€/igrač" helper under each price input. The
       amounts and the € / • punctuation stay in the JSX; only the two unit
       suffixes are copy. */
    "edit.perPair": "/par",
    "edit.perPlayer": "/igrač",
    "edit.repassageUntilLabel": "Repasaž moguć do",
    "edit.repassageUntilHelp": "Zadnja runda prije koje je moguće kupiti dodatni život.",
    "edit.rewardFixed": "Fiksne (€)",
    "edit.rewardPercentage": "Postotak fonda (%)",
    "edit.contactName": "Ime",
    "edit.contactNamePlaceholder": "Ime organizatora",
    "edit.contactPhone": "Broj telefona",
    /* An example local number, not prose. Left as-is in every locale: the
       country prefix beside it is picked from PHONE_COUNTRIES, so a
       locale-swapped example would only ever agree with one of them. */
    "edit.contactPhonePlaceholder": "91 234 5678",
    "edit.saveChanges": "Spremi izmjene",
    "edit.readyToSave": "Spremno za spremanje.",
    "edit.pastInline": "Datum i vrijeme ne mogu biti u prošlosti.",
    "edit.missingInline": "Nedostaje: {fields}",

    /* Required-field names, joined into the two messages above. */
    "edit.required.name": "Ime",
    "edit.required.location": "Lokacija",
    "edit.required.date": "Datum",
    "edit.required.time": "Vrijeme",
    "edit.required.rewards": "Nagrade",

    "edit.missingTitle": "Nedostaju obavezna polja",
    "edit.missingDescription": "Nedostaje: {fields}.",
    "edit.pastTitle": "Neispravan termin",
    "edit.pastDescription": "Datum i vrijeme turnira ne mogu biti u prošlosti.",
    "edit.leaveTitle": "Napustiti uređivanje?",
    "edit.leaveDescription": "Imaš nespremljene izmjene turnira. Ako odeš, izgubit ćeš ih.",
    "edit.leaveConfirm": "Odbaci i napusti",
    "edit.leaveCancel": "Nastavi uređivati",

    "poster.allowedTypes": "Dozvoljeno: JPG, PNG ili WEBP.",
    "poster.maxSize": "Maksimalna veličina je {mb} MB.",
    "poster.open": "Prikaži cijeli plakat",

    // ═══════════════════════ Parovi tab ═══════════════════════
    "pairs.nameLabel": "Ime para",
    "pairs.matchHistory": "Povijest mečeva",
    "pairs.submittedBy": "Prijavio:",
    "pairs.contactPhone": "Kontakt:",
    "pairs.pendingApproval": "Čeka odobrenje",
    "pairs.winLoss": "{wins}W – {losses}L",
    "pairs.hasLife": "Ima život",
    "pairs.noLife": "Nema život",
    "pairs.eliminated": "Eliminiran",
    "pairs.eliminatedFinal": "Ispao",
    "pairs.paid": "Plaćeno",
    "pairs.unpaid": "Nije plaćeno",
    "pairs.approve": "Odobri",
    // aria-label / tooltip for the inline decision buttons on a pending
    // row — the bare "Odobri" / "Ukloni" say too little out of context.
    "pairs.approveTitle": "Odobri par",
    "pairs.rejectTitle": "Odbij par",
    "pairs.pay": "Plati",
    "pairs.markUnpaid": "Označi neplaćeno",
    "pairs.markPaid": "Označi plaćeno",
    "pairs.editName": "Uredi ime",
    "pairs.markPaidTitle": "Označi kao plaćeno",
    "pairs.markUnpaidTitle": "Označi kao neplaćeno",
    "pairs.removePair": "Ukloni",
    "pairs.addPair": "Dodaj par",
    "pairs.addPairTitle": "Dodaj novi par",
    "pairs.atCapacityTitle": "Maksimalan broj parova ({max})",
    /* Quick-add field + roster search (2026-10-03). */
    "pairs.quickPlaceholder": "Upiši ime para i pritisni Enter",
    "pairs.quickAdd": "Dodaj",
    "pairs.quickPaid": "Označi plaćeno",
    "pairs.quickDuplicate": "Par s tim imenom već postoji",
    "pairs.quickDuplicateAnyway": "Ipak dodaj",
    "pairs.quickCancel": "Odustani",
    "pairs.quickAdded": "Par dodan: {name}",
    "pairs.quickError": "Par nije dodan. Pokušaj ponovno.",
    "pairs.quickBusy": "Spremanje je u tijeku, pokušaj za trenutak.",
    "pairs.quickOffline": "Nema veze — par nije dodan.",
    "pairs.quickFull": "Dosegnut je maksimalan broj parova.",
    "pairs.quickLabel": "Ime novog para",
    "pairs.searchPlaceholder": "Traži par",
    "pairs.searchClear": "Očisti pretragu",
    "pairs.deleted.title": "Obrisani parovi",
    "pairs.deleted.deletedAt": "Obrisan {when}",
    "pairs.deleted.restore": "Vrati",
    "pairs.deleted.restoreAria": "Vrati par {name}",
    "pairs.deleted.restored": "Par vraćen",
    "pairs.deleted.toastTitle": "Par obrisan",
    "pairs.deleted.toastHint": "Možeš ga vratiti iz popisa „Obrisani parovi”.",
    "pairs.deleted.undo": "Opozovi",
    "pairs.deleted.full": "Popis parova je pun — vraćanje nije moguće dok ne ukloniš drugi par.",
    "pairs.deleted.started": "Turnir je već započeo — parove više nije moguće vratiti.",
    "pairs.deleted.error": "Par nije vraćen. Pokušaj ponovno.",
    /* "Izbaci par" / "Vrati u turnir" (2026-12-12): a pair that left a running tournament. */
    "pairs.withdraw.button": "Izbaci par",
    "pairs.withdraw.title": "Izbaci par iz turnira",
    "pairs.withdraw.description": "Samo za iznimne slučajeve — par je napustio turnir ili je diskvalificiran. Poraz se upisuje rezultatom, ne ovdje. Par možeš vratiti dok ne počne sljedeća runda.",
    "pairs.withdraw.select": "Odaberi par",
    "pairs.withdraw.confirm": "Izbaci",
    "pairs.withdraw.confirmTitle": "Izbaciti par {name}?",
    "pairs.withdraw.confirmDescription": "Par će biti označen kao izbačen i neće ući u sljedeći ždrijeb. Možeš ga vratiti dok ne počne sljedeća runda.",
    "pairs.withdraw.confirmYes": "Da, izbaci",
    "pairs.withdraw.done": "Par izbačen iz turnira",
    "pairs.withdraw.failed": "Par nije izbačen. Pokušaj ponovno.",
    "pairs.withdraw.badge": "Izbačen",
    "pairs.withdraw.reinstate": "Vrati u turnir",
    "pairs.withdraw.reinstated": "Par vraćen u turnir",
    "pairs.withdraw.reinstateFailed": "Par nije vraćen. Pokušaj ponovno.",
    "pairs.withdraw.nextRound": "Sljedeća runda je već počela — par se više ne može vratiti.",
    "pairs.searchNoResults": "Nema rezultata",
    "pairs.searchNoResultsDescription": "Nijedan par ne odgovara pretrazi.",
    "pairs.searchClearFilter": "Očisti filter",
    "pairs.visibilityPublic": "Popis parova je javno vidljiv",
    "pairs.visibilityHidden": "Javno je vidljiv samo ukupan broj parova",
    "pairs.hidePublic": "Sakrij popis javno",
    "pairs.showPublic": "Prikaži popis javno",
    "pairs.hidePublicShort": "Sakrij javno",
    "pairs.showPublicShort": "Prikaži javno",
    "pairs.hiddenTitle": "Popis parova nije javno dostupan",
    "pairs.totalCount": "Ukupan broj parova: {count}",
    "pairs.visibilityFailed": "Vidljivost parova nije promijenjena. Pokušaj ponovno.",
    "pairs.registerPair": "Prijavi par za turnir",
    "pairs.registerAnother": "Prijavi još jedan par",
    "pairs.overCapacity": "+{n} preko kapaciteta",
    "pairs.eliminatedHeading": "Eliminirani",
    "pairs.inPlayHeading": "U igri",
    "pairs.winnerHeading": "Pobjednik",
    "pairs.noEliminated": "Ovdje će se pojaviti eliminirani parovi.",
    "pairs.registeredHeading": "Prijavljeni parovi",
    "pairs.noEliminatedBeforeStart": "Kad turnir počne, ovdje će se pojaviti eliminirani parovi.",
    "pairs.pendingHeading": "Čekaju odobrenje",
    "pairs.emptyTitle": "Još nema parova",
    "pairs.emptyDescription": "Dodaj prvi par klikom na \"Dodaj par\" iznad.",
    "pairs.emptyDescriptionReadonly": "Organizator još nije prijavio nijedan par.",
    "pairs.finishedEmptyTitle": "Turnir nije odigran",
    "pairs.finishedEmptyDescription": "Turnir je završen bez odigranih mečeva.",
    /* Master/detail: the list column, and the panel beside it. */
    "pairs.noName": "Bez imena",
    "pairs.backToList": "Natrag na popis parova",
    "pairs.detailEmptyTitle": "Odaberi par",
    "pairs.detailEmptyDescription": "Klikni par s popisa da vidiš njegov status i sve radnje.",

    /* The extra-life ("Život") button: one label, four tooltips. */
    "pairs.life.label": "Život",
    "pairs.life.buy": "Kupi život",
    "pairs.life.buySecond": "Kupi 2. život",
    "pairs.life.alreadyBought": "Već kupljeno",
    "pairs.life.saveFirst": "Spremi prvo",
    "pairs.life.unavailable": "Nije dostupno",

    /* Counters in the Parovi header card. The number itself is rendered in a
       separate element; these are the units that follow it, so they go
       through `usePlural` with that same count — Croatian keeps one form
       (exactly what the page rendered before), Slovenian gets its four. */
    "pairs.capacityOf.one": "parova / {max}",
    "pairs.capacityOf.two": "parova / {max}",
    "pairs.capacityOf.few": "parova / {max}",
    "pairs.capacityOf.other": "parova / {max}",
    "pairs.capacityUnlimited.one": "parova / ∞",
    "pairs.capacityUnlimited.two": "parova / ∞",
    "pairs.capacityUnlimited.few": "parova / ∞",
    "pairs.capacityUnlimited.other": "parova / ∞",
    "pairs.paidEntry.one": "platilo kotizaciju",
    "pairs.paidEntry.two": "platilo kotizaciju",
    "pairs.paidEntry.few": "platilo kotizaciju",
    "pairs.paidEntry.other": "platilo kotizaciju",
    "pairs.activeCount.one": "aktivnih",
    "pairs.activeCount.two": "aktivnih",
    "pairs.activeCount.few": "aktivnih",
    "pairs.activeCount.other": "aktivnih",

    /* Count next to a group heading in the pair list ("ELIMINIRANI · 4 para").
       Unlike the header-card counters above, the number is INSIDE the string
       here, so `{n}` carries it. */
    "pairs.groupCount.one": "{n} par",
    "pairs.groupCount.two": "{n} para",
    "pairs.groupCount.few": "{n} para",
    "pairs.groupCount.other": "{n} parova",

    /* Failures raised by the bulk pair editor. */
    "pairs.notSavedTitle": "Parovi nisu spremljeni",
    "pairs.nameEmpty": "Ime para ne može biti prazno.",
    "pairs.nameBeforePay": "Unesi ime para prije plaćanja.",

    // --- Open pair-finding requests -----------------------------------------
    "pairRequests.title": "Zahtjevi za partnera",

    // --- Self-registration dialog -------------------------------------------
    "selfReg.savedPairs": "Tvoji spremljeni parovi",
    "selfReg.namePlaceholder": "npr. Marko & Pero",
    "selfReg.submit": "Prijavi se",
    "selfReg.pendingNote.before": "Par će biti označen",
    "selfReg.pendingNote.bold": "žuto",
    "selfReg.pendingNote.after": "dok ga organizator ne potvrdi.",
    "selfReg.nameRequired": "Unesi ime para.",
    "selfReg.alreadyStarted": "Turnir je već započeo.",
    "selfReg.alreadyRegistered": "Već si prijavio par s tim imenom.",
    "selfReg.error": "Greška pri prijavi.",
    "selfReg.rateLimited": "Previše prijava s ovog uređaja. Pokušaj ponovno za sat vremena.",

    // Prijava bez računa — nudge, broj telefona i poveznica za preuzimanje.
    "selfReg.nudge.title": "Prijavi se ili nastavi bez računa",
    "selfReg.nudge.intro": "Par možeš prijaviti i bez računa, ali s računom je lakše:",
    "selfReg.nudge.benefitList": "Vidiš sve svoje prijave na jednom mjestu.",
    "selfReg.nudge.benefitEdit": "Možeš urediti ili povući prijavu.",
    "selfReg.nudge.benefitNotify": "Dobivaš obavijest kad te organizator potvrdi.",
    "selfReg.nudge.signIn": "Prijavi se",
    "selfReg.nudge.continueAnonymously": "Nastavi bez prijave",
    "selfReg.phoneLabel": "Broj telefona",
    "selfReg.phoneCountryLabel": "Pozivni broj",
    "selfReg.phonePlaceholder": "91 234 5678",
    "selfReg.phoneHint": "Organizator te kontaktira na ovaj broj.",
    "selfReg.phoneRequired": "Unesi broj telefona.",
    "selfReg.claim.title": "Prijava je poslana",
    "selfReg.claim.pending": "Par „{name}\" čeka odobrenje organizatora.",
    "selfReg.claim.saveLink": "Sačuvaj ovu poveznicu — s njom kasnije možeš preuzeti prijavu na svoj račun.",
    "selfReg.claim.copy": "Kopiraj poveznicu",
    "selfReg.claim.copied": "Kopirano!",

    // ═══════════════════════ Ždrijeb tab ═══════════════════════
    /* Short on purpose. It is a PILL that sits in the 76px table column of a
       match row — the same column that carries "Stol 7" on every other row —
       so it has to read at a glance and fit next to the table numbers above
       it. The long form ("Slobodan prolaz") did neither. */
    "bracket.bye": "Slobodni",
    "bracket.filterAll": "Svi",
    "bracket.filterPlaying": "U igri",
    "bracket.filterDone": "Završeni",
    "bracket.filterAria": "Prikaz stolova",
    "bracket.kind.FINAL": "Finale",
    "bracket.kind.THIRD_PLACE": "Za 3. mjesto",
    "bracket.kind.PLAYOFF": "Za finale",
    "bracket.kind.ROUND_ROBIN": "Svaki sa svakim",
    "bracket.finalRoundTitle": "Finale",
    "threePairs.title": "Ostala su tri para",
    "threePairs.body": "Kako želiš nastaviti turnir?",
    "threePairs.roundRobin": "Svaki sa svakim",
    "threePairs.roundRobinHint": "Svaki par igra protiv druga dva — tri meča, jedan za drugim. Pobjednik je par s najviše pobjeda; kod istog broja pobjeda odlučuje razlika u bodovima (ako su upisani točni rezultati). Ako ni to ne odluči, generiraj još jednu rundu.",
    "threePairs.byeToFinal": "Jedan direktno u finale",
    "threePairs.byeToFinalHint": "Jedan par čeka u finalu, druga dva igraju za drugo mjesto u finalu. Poraženi u tom meču je treći, poraženi u finalu drugi.",
    "threePairs.byePairLabel": "Tko ide direktno u finale?",
    "threePairs.byePairFair": "Ždrijeb (par s najmanje slobodnih rundi)",
    "threePairs.confirm": "Generiraj rundu",
    "bracket.notStartedTitle": "Turnir još nije započeo",
    "bracket.notStartedOwner": "Kad su svi parovi spremni, startaj turnir (odabereš način unosa rezultata) pa generiraj prvu rundu.",
    "bracket.notStartedViewer": "Organizator još nije pokrenuo turnir. Provjeri kasnije.",
    "bracket.finishedWithoutPlayTitle": "Turnir nije odigran",
    "bracket.finishedWithoutPlayDescription": "Turnir je završen bez odigranih mečeva.",
    "bracket.noRoundsTitle": "Još nema rundi",
    "bracket.noRoundsOwnerStarted": "Klikni \"Generiraj prvu rundu\" da započneš ždrijeb.",
    "bracket.noRoundsOwnerDraft": "Prvo startaj turnir kad su svi parovi spremni.",
    "bracket.noRoundsViewer": "Organizator još nije generirao parove. Provjeri kasnije.",
    /* Overflow menu in the ždrijeb toolbar. Holds the rare and the
       destructive — ručno generiranje i reset turnira — so neither sits next
       to "Generiraj rundu". */

    /* "Stol 7" is a table NUMBER, not a count of tables — no plural family. */
    table: "Stol {n}",
    tableLabel: "Stol",

    "settings.allowRepeatsLabel": "Ponavljanje istih parova",
    "settings.avoidRepeatsLabel": "Izbjegavaj iste protivnike",
    "settings.avoidRepeatsOn": "Dva para neće igrati jedan protiv drugoga dvaput, osim ako drugačije nije moguće.",
    "settings.avoidRepeatsOff": "Isključeno: ždrijeb je potpuno nasumičan, pa dva para mogu opet igrati jedan protiv drugoga.",
    /* The hint is no longer printed under the switch — it costs the toolbar a
       whole strip — it lives behind the "?" next to it. */
    "settings.allowRepeatsHint": "Uključeno: dva para koja su već igrala jedan protiv drugoga mogu u ždrijebu opet dobiti isti stol. Isključeno: ždrijeb ih spaja ponovno samo ako drugačije nije moguće.",
    "scoreEntry.title": "Kako želiš upisivati rezultate?",
    "scoreEntry.changeTitle": "Način unosa rezultata",
    "scoreEntry.winner.title": "Samo pobjednik",
    "scoreEntry.winner.hint": "Dovoljno je kliknuti par koji je pobijedio.",
    "scoreEntry.score.title": "Točan rezultat",
    "scoreEntry.score.hint": "Upisuješ rezultat svakog meča, npr. 2 : 1.",
    "scoreEntry.menuItem": "Način unosa rezultata",
    "scoreEntry.changeNote": "Već upisani rezultati ostaju kakvi jesu.",
    "match.versus": "vs",
    "drawReveal.title": "Ždrijeb — Runda {n}",
    "drawReveal.skip": "Preskoči",
    "drawReveal.done": "Gotovo",
    "drawReveal.waiting": "Čekaju stol: {n}",
    "match.pickWinnerAria": "Označi pobjednika: {pair}",
    "match.clearWinnerAria": "Pobjednik: {pair}. Klikni za poništavanje.",
    "match.winnerRequiredDescription": "Klikni par koji je pobijedio pa spremi.",
    "settings.allowRepeatsHelp": "Što ovo znači?",

    // --- Round card ---------------------------------------------------------
    "round.heading": "Runda {n}",
    "round.completed": "Završeno",
    "round.inProgress": "Igra se",
    "round.expand": "Proširi rundu",
    "round.collapse": "Sažmi rundu",
    "round.noMatches": "Nema mečeva u ovoj rundi.",
    "round.generate": "Generiraj rundu",
    "round.generateFirst": "Generiraj prvu rundu",
    "round.generateNextTitle": "Generiraj sljedeću rundu",
    "round.generateBlockedTitle": "Završi trenutnu rundu ili dodaj parove",
    "round.manualButton": "Ručno generiraj",
    /* Reads as a full action, not a bare verb: it is a menu item now, not a
       button sitting next to "Završi rundu" whose noun it could borrow. */
    "round.resetButton": "Resetiraj rundu",
    "round.resetTitle": "Obriši mečeve u rundi i vrati statistiku",
    "round.finishButton": "Završi rundu",
    "round.finishTitle": "Završi rundu",
    "round.finishBlockedTitle": "Unesi sve rezultate prvo",
    "round.resetConfirmTitle": "Resetirati rundu?",
    "round.resetConfirmBody":
        "Svi mečevi u ovoj rundi bit će obrisani, a statistika parova vraćena na stanje prije runde.",

    /* Round-level failures. The titles double as the `requireOnlineFor`
       heading, which is why they read as outcomes ("Runda nije završena")
       rather than as actions. */
    "round.notGeneratedTitle": "Kolo nije generirano",
    "round.notFinishedTitle": "Runda nije završena",
    "round.pendingOps":
        "Neke promjene još čekaju spremanje. Pričekaj da nestane oznaka o promjenama koje čekaju.",
    "round.someScoresFailedTitle": "Neki rezultati nisu spremljeni",
    "round.someScoresFailedDescription": "Stolovi: {tables}. Runda nije završena — pokušaj ponovno.",
    "round.cannotResetTitle": "Runda se ne može resetirati",
    "round.notLoaded": "Turnir nije učitan.",
    "round.completedCannotReset": "Može se resetirati samo zadnja runda.",

    // --- Match row ----------------------------------------------------------
    pendingSave: "Čeka spremanje",
    "match.editTitle": "Uredi rezultat meča",
    /* The per-row save control is a floppy icon, so this is its only name —
       it is both the aria-label and the tooltip. */
    "match.saveAria": "Spremi rezultat",
    "match.saving": "Spremanje",
    "match.scoreAria": "Rezultat — {pair}",
    /* Row state. Colour carries it visually; these carry it to a screen
       reader and to anyone hovering the row. */
    "match.stateOpen": "Bez rezultata",
    "match.stateLive": "Rezultat u tijeku",
    "match.stateUnsaved": "Nespremljeno",
    "match.stateEditing": "Uređivanje rezultata",
    "match.stateFinished": "Meč završen",
    "match.invalidScoreTitle": "Neispravan rezultat",
    "match.invalidScoreDescription": "Rezultat ne može biti izjednačen. Prazno polje računa se kao 0; ostavi oba prazna za neodigran meč.",

    // --- Fullscreen round dialog -------------------------------------------
    fullscreenRoundTitle: "Runda {n} — Puni zaslon",
    fullscreenFinalTitle: "Finale — Puni zaslon",
    /* The board is meant for a laptop or TV at the venue, so it has exactly
       two sizes: fewer + bigger cards, or more + smaller ones. Deliberately
       not a slider or a zoom percentage — the organiser picks one of two
       once and walks away from the machine. */
    "fullscreen.sizeLabel": "Veličina kartica",
    "fullscreen.smaller": "Manje",
    "fullscreen.larger": "Veće",
    /* The browser's OWN fullscreen (F11), on top of the overlay — it drops
       the address bar and the tab strip, which is the difference between a
       usable wall display and a wall display with Chrome's chrome on it.
       Named so it can't be confused with "Puni zaslon", which opens the
       overlay in the first place. */
    "fullscreen.enterNative": "Sakrij preglednik (cijeli zaslon)",
    "fullscreen.exitNative": "Vrati preglednik",

    // ═══════════════════════ Lifecycle actions ═══════════════════════
    "start.button": "Startaj turnir",
    "start.startTitle": "Pokreni turnir",
    "start.needTwoPaid": "Treba najmanje 2 plaćena para za start",
    "start.unpaidPairs": "Neplaćene kotizacije: {count}. Označi ih prije pokretanja turnira.",
    // The warning above "Startaj turnir" names who has not paid (2026-12-19, owner).
    "start.unpaidNames": "Kotizaciju nisu platili: {names}.",
    "start.unpaidNamesMore": "Kotizaciju nisu platili: {names} i još {n}.",
    "start.unpaidHow": "Označi kotizaciju na kartici Parovi. Turnir možeš startati i bez toga, uz dvije potvrde.",
    "start.pendingPairs": "Neki parovi još čekaju odobrenje. Odobri ih ili odbij na kartici Parovi.",
    // Two confirmations before a start with unpaid entry fees (2026-12-19, owner).
    "start.unpaidConfirm1.title": "Startati bez svih kotizacija?",
    "start.unpaidConfirm1.body": "Kotizaciju nisu platili: {names}. Ti parovi igraju kao i ostali, a kotizaciju im možeš označiti i kasnije.",
    "start.unpaidConfirm1.bodyMore": "Kotizaciju nisu platili: {names} i još {n}. Ti parovi igraju kao i ostali, a kotizaciju im možeš označiti i kasnije.",
    "start.unpaidConfirm1.confirm": "Nastavi",
    "start.unpaidConfirm2.title": "Jesi li siguran?",
    "start.unpaidConfirm2.body": "Turnir kreće s neplaćenim kotizacijama. Start se ne može poništiti bez resetiranja turnira.",
    "start.unpaidConfirm2.confirm": "Da, startaj turnir",
    "start.goToPairs": "Idi na parove",
    "start.notStartedTitle": "Turnir nije pokrenut",
    "start.cannotStartTitle": "Turnir se ne može pokrenuti",
    "start.insufficientPairs": "Treba najmanje 2 plaćena para da bi se turnir mogao pokrenuti.",
    // --- Format: po kolima / po grupama (2026-12-12) --------------------------
    "start.dialogTitle": "Pokretanje turnira",
    "start.groupsTooFewPairs": "Za toliko grupa nema dovoljno parova — svaka grupa treba najmanje dva para.",
    "start.groupsAdvanceTooMany": "Iz grupe ne može proći više parova nego što ih grupa ima.",
    "format.title": "Kako se igra turnir?",
    "format.rounds.title": "Po kolima",
    "format.rounds.hint": "Runde se izvlače jedna po jedna. Tko izgubi, ispada, osim ako kupi život.",
    "format.groups.title": "Po grupama",
    "format.groups.hint": "Parovi se ždrijebom dijele u grupe i igraju svaki sa svakim. Najbolji iz svake grupe idu u eliminaciju.",
    "format.groups.tooFew": "Za grupe trebaju najmanje 4 plaćena para.",
    "format.groupCount": "Broj grupa",
    "format.advance": "Prolazi iz svake grupe",
    "format.decrease": "Smanji",
    "format.increase": "Povećaj",
    "format.summary": "Parova u grupi: {size} · u eliminaciju ukupno ide: {n}",
    "format.noLives": "U ovom formatu nema kupnje života.",
    "bracket.kind.GROUP": "Grupa",
    "groups.title": "Grupe",
    "groups.groupName": "Grupa {name}",
    "groups.stage": "Grupna faza",
    "groups.knockout": "Eliminacija",
    "groups.col.wins": "Pob.",
    "groups.col.losses": "Por.",
    "groups.col.diff": "Razl.",
    "groups.advanceNote.one": "dalje ide prvi par iz svake grupe",
    "groups.advanceNote.two": "dalje idu prva {n} para iz svake grupe",
    "groups.advanceNote.few": "dalje idu prva {n} para iz svake grupe",
    "groups.advanceNote.other": "dalje ide prvih {n} parova iz svake grupe",
    "groups.startKnockout": "Započni eliminaciju",
    "groups.draw.title": "Ždrijeb grupa",
    "groups.draw.hint": "Povuci par u drugu grupu, ili ga dodirni pa odaberi grupu.",
    "groups.draw.shuffle": "Izvuci nasumično",
    "groups.draw.confirm": "Potvrdi grupe",
    "groups.draw.moveHere": "Premjesti ovdje",
    "groups.draw.selected": "Odabran par: {pair}. Odaberi grupu u koju ide.",
    "groups.draw.tooSmall": "Svaka grupa mora imati barem ovoliko parova: {n}.",
    "groups.draw.autoNote": "Nakon potvrde prvo kolo se izvlači samo, a svako sljedeće čim su upisani svi rezultati.",
    "groups.draw.drawing": "Izvlačenje…",
    "knockout.title": "Raspored eliminacije",
    "knockout.hint": "Dodirni jedno mjesto pa drugo da ih zamijeniš, ili povuci par na drugo mjesto.",
    "knockout.nextNote": "Pobjednici stolova 1 i 2 igraju međusobno u sljedećoj rundi, 3 i 4 isto, i tako redom.",
    "knockout.selected": "Odabran par: {pair}. Odaberi mjesto s kojim se mijenja.",
    "knockout.proposed": "Prijedlog sustava",
    "knockout.loading": "Učitavanje rasporeda…",
    "knockout.loadFailed": "Raspored se ne može učitati. Provjeri jesu li sva kola grupa odigrana.",
    "knockout.invalid": "Tablice grupa su se u međuvremenu promijenile. Otvori raspored ponovno.",
    "knockout.stageOpen": "Grupna faza još nije gotova: netko još duguje kolo.",
    "journey.aria": "Tijek turnira",
    "journey.step.draw": "Ždrijeb",
    "journey.step.groups": "Grupe",
    "journey.step.knockout": "Eliminacija",
    "journey.step.final": "Finale",
    "journey.draw.owner": "Rasporedi parove po grupama i potvrdi.",
    "journey.draw.viewer": "Organizator slaže grupe.",
    "journey.groups.matchday": "Kolo {n} od {total}",
    "journey.groups.auto": "Sljedeće kolo izvlači se samo, čim su upisani svi rezultati.",
    "journey.groups.stalled": "Nedostaje kolo: izvuci ga gumbom „Generiraj rundu“.",
    "journey.due.lead": "Grupe su odigrane",
    "journey.due.owner": "Složi tko igra protiv koga u eliminaciji.",
    "journey.due.viewer": "Slijedi eliminacija.",
    "journey.knockout.note": "Pobjednik stola ide dalje, poraženi ispada.",
    "journey.final.note": "Igra se za pobjednika turnira.",
    "journey.done": "Turnir je završen",
    "knockout.stage.r32": "Šesnaestina finala",
    "knockout.stage.r16": "Osmina finala",
    "knockout.stage.qf": "Četvrtfinale",
    "knockout.stage.sf": "Polufinale",
    "groups.playedOf": "Odigrano stolova: {played} od {total}",
    "groups.matchdayBadge": "Grupe, kolo {n}",
    "groups.draw.drawnInto": "{pair} ide u: {group}",

    "finish.button": "Završi turnir",
    "finish.notFinishedTitle": "Turnir nije završen",
    "finish.cannotFinishTitle": "Turnir se ne može završiti",
    "finish.alreadyFinished": "Turnir je već završen.",
    "finish.roundInProgress": "Zadnja runda još nije završena.",
    "finish.confirm.title": "Završiti turnir?",
    "finish.confirm.intro": "Provjeri poredak prije nego što završiš turnir.",
    "finish.confirm.thirdOpen": "Za 3. mjesto se još igra",
    "finish.confirm.empty": "Nije određeno",
    "finish.confirm.hint": "Drugo i treće mjesto možeš promijeniti i nakon završetka, na kartici Parovi.",
    "finish.confirm.loading": "Učitavam poredak…",
    "finish.confirm.error": "Poredak nije učitan. Turnir svejedno možeš završiti.",
    "finish.confirm.cancel": "Ne još",

    "reset.button": "Resetiraj turnir",
    "reset.title": "Obriši sve runde i vrati turnir u nacrt",
    "reset.notResetTitle": "Turnir nije resetiran",
    "reset.confirmTitle": "Resetirati turnir?",
    "reset.confirmBody":
        "Sve runde i mečevi bit će obrisani, a turnir vraćen u nacrt. Ova radnja se ne može poništiti.",
    "reset.confirmYes": "Da, resetiraj",
    "reset.ack": "Razumijem da se ovo ne može poništiti",

    /* The UNPAID_REQUIRED 409 modal. The bare code is what the SPA switches
       on; this is the sentence it shows because of it. */
    "unpaid.title": "Turnir ne može početi",
    "unpaid.body.before": "Turnir se ne može startati dok sve ekipe nemaju označenu",
    "unpaid.body.bold": "kotizaciju",
    "unpaid.body.after": ". Molim označite “Kotizacija” za sve parove koji su platili.",

    // --- Manual round confirmation -----------------------------------------
    "manualRound.confirmTitle": "Ručna generacija kola?",
    "manualRound.confirmBody":
        "Sigurno želiš ručno odabrati parove za sljedeće kolo? Ovaj korak zaobilazi automatski ždrijeb i postavlja točno onaj raspored koji odabereš.",
    "manualRound.confirmYes": "Da, ručno",

    // --- Destructive confirmations -----------------------------------------
    "deleteTournament.title": "Obriši turnir?",
    "deleteTournament.before": "Obrisati turnir",
    "deleteTournament.after":
        "? Turnir više neće biti vidljiv u pretrazi, na karti, kalendaru ni u profilima igrača. Ova radnja se ne poništava kroz aplikaciju.",
    "deleteTournament.confirm": "Da, obriši",

    "deletePair.title": "Ukloni par?",
    "deletePair.before": "Stvarno ukloniti par",
    "deletePair.after": "iz turnira? Par možeš vratiti iz popisa „Obrisani parovi” dok turnir ne započne.",
    "deletePair.confirm": "Da, ukloni",

    // ═══════════════════════ Pair match-history dialog ═══════════════════════
    "history.played": "Odigrano",
    "history.wins": "Pobjede",
    "history.losses": "Porazi",
    "history.status": "Status",
    "history.empty": "Par još nije odigrao niti jedan meč.",
    "history.roundShort": "R{n}",
    "history.vs": "vs {name}",
    "history.advanced": "Prošao",
    "history.inProgress": "U tijeku",
    "history.win": "Pobjeda",
    "history.loss": "Poraz",

    // ═══════════════════════ Drink bill (MatchBillButton) ═══════════════════════
    "bill.button": "Računi",
    "bill.paid": "Plaćeno",
    "bill.dialogTitle": "Računi za stol",
    "bill.payer": "Plaća:",
    "bill.noDrinks": "Nema dodanih pića.",
    "bill.quantity": "× {n}",
    "bill.remove": "Ukloni",
    "bill.total": "Ukupno",
    "bill.addDrink": "Dodaj piće:",
    "bill.noCjenik": "Cjenik nije postavljen. Otvori tab “Cjenik” da dodaš cijene pića.",
    "bill.priceChip": "{name} · {price}",
    /* Name shown on an optimistic drink row whose price row could not be
       resolved locally — the server's answer replaces it moments later. */
    "bill.genericDrink": "Piće",
    "bill.unpay": "Poništi plaćeno",
    "bill.markPaid": "Označi plaćeno",
    "bill.paidByAt": "Naplatio/la {name}, {at}",
    "bill.paidAt": "Naplaćeno {at}",

    /* ═══════════════════ Konobarski pristup (Računi) ═══════════════════
       The waiter surface: a four-letter code an organiser hands to the bar
       staff, and the bill list it unlocks. `waiter.tab` is the section's
       LABEL — its URL token ("racuni") is a route, not copy, and lives in
       TournamentDetailsPage's SECTION_SLUG map alongside detalji/parovi/
       zdrijeb/cjenik, deliberately outside these dictionaries. */
    "waiter.tab": "Računi",
    /* Toast title for any failed waiter write. The server's own sentence
       becomes the description when it sent one. */
    "waiter.actionFailed": "Radnja nije uspjela.",
    "waiter.exit": "Odjavi se",

    // --- The code gate ------------------------------------------------------
    "waiter.gate.title": "Pristup za konobare",
    "waiter.gate.description":
        "Upiši četveroslovni kod koji ti je dao organizator i vidjet ćeš račune svih stolova ovog turnira.",
    "waiter.gate.codeLabel": "Kod",
    "waiter.gate.placeholder": "ABCD",
    "waiter.gate.submit": "Otvori račune",
    /* Fallback only — the backend answers a wrong code with its own message
       in the reader's jeziku, and that one is shown as-is. */
    "waiter.gate.invalid": "Kod nije ispravan.",

    // --- Organiser: managing waiters ----------------------------------------
    /* Several named waiters per tournament now, not one shared code — see
       `WaiterAccessService`. This panel lists them; the invite flow lives in
       its own `waiter.invite.*` block below. */
    "waiter.manage.heading": "Konobari",
    "waiter.manage.description":
        "Pozovi osobu i pošalji joj kod ili poveznicu. Svatko dobiva svoj kod — pristup mu možeš oduzeti u bilo kojem trenutku, zasebno ili svima odjednom.",
    "waiter.manage.invite": "Pozovi osobu",
    "waiter.manage.revokeAll": "Opozovi sve",
    "waiter.manage.revokeAllTitle": "Opozvati pristup svima?",
    "waiter.manage.revokeAllBody":
        "Svaki konobar odmah gubi pristup računima, a njihovi kodovi prestaju vrijediti.",
    "waiter.manage.revokeAllConfirm": "Opozovi sve",
    "waiter.manage.revokeAllFailed": "Pristup se nije mogao opozvati svima.",
    "waiter.manage.revokeOne": "Opozovi pristup",
    "waiter.manage.revokeOneTitle": "Opozvati pristup ({name})?",
    "waiter.manage.revokeOneBody":
        "Kod odmah prestaje vrijediti, a uređaji na kojima je unesen gube pristup računima.",
    "waiter.manage.revokeOneConfirm": "Opozovi",
    "waiter.manage.revokeFailed": "Pristup se nije mogao opozvati.",
    "waiter.manage.copyLink": "Kopiraj poveznicu",
    "waiter.manage.linkCopied": "Poveznica je kopirana",
    "waiter.manage.copyCode": "Kopiraj kod",
    "waiter.manage.codeCopied": "Kod je kopiran",
    "waiter.manage.loadFailed": "Popis konobara se nije mogao učitati.",
    "waiter.manage.emptyTitle": "Još nema konobara",
    "waiter.manage.emptyDescription": "Pozovi prvu osobu i pošalji joj kod ili poveznicu.",
    "waiter.manage.headWaiterBadge": "Gazda",

    // --- Invite dialog -------------------------------------------------------
    "waiter.invite.title": "Pozovi konobara",
    "waiter.invite.nameLabel": "Ime",
    "waiter.invite.namePlaceholder": "npr. Ivan",
    "waiter.invite.submit": "Pozovi",
    "waiter.invite.roleLabel": "Uloga",
    "waiter.invite.waiterLabel": "Konobar",
    "waiter.invite.waiterHint": "Upisuje pića na račune i naplaćuje ih.",
    "waiter.invite.headWaiterLabel": "Gazda konobara",
    "waiter.invite.headWaiterHint": "Uz račune, ova osoba može uređivati i cjenik.",
    "waiter.invite.doneTitle": "Kod za {name} je spreman",
    "waiter.invite.doneDescription": "Podijeli kod ili poveznicu s tom osobom. Vrijede samo za nju.",
    "waiter.invite.done": "Gotovo",
    "waiter.invite.failed": "Poziv nije uspio.",

    // --- The bill list ------------------------------------------------------
    "waiter.list.unpaid": "Neplaćeno",
    "waiter.list.openBill": "Otvori račun",
    /* Two pair names on one row. One key, not a `join`, so the separator is
       a translator's choice. */
    "waiter.list.versus": "{a} — {b}",
    "waiter.list.loadFailed": "Računi se nisu mogli učitati.",
    "waiter.list.emptyTitle": "Još nema računa",
    "waiter.list.emptyDescription": "Računi se pojavljuju čim se izvuče prva runda.",
    /* A settled bill collapses to one line by default — see
       `RacuniSection`'s per-row expand state. */
    "waiter.list.collapsePaid": "Sažmi plaćeni račun",
    "waiter.list.expandPaid": "Prikaži plaćeni račun",
    /* Counter chips above the list. Read at a glance on a phone, so both
       are real plural families — see the `.two` note at the top of the file. */
    "waiter.chip.bills.one": "račun",
    "waiter.chip.bills.two": "računa",
    "waiter.chip.bills.few": "računa",
    "waiter.chip.bills.other": "računa",
    "waiter.chip.unpaid.one": "neplaćen",
    "waiter.chip.unpaid.two": "neplaćena",
    "waiter.chip.unpaid.few": "neplaćena",
    "waiter.chip.unpaid.other": "neplaćenih",

    /* 2026-10-03: collapsible waiters card + "Dodaj račun" / "Ostalo" bills (RacuniSection, AddBillDialog). */
    "waiter.manage.collapse": "Sažmi konobare",
    "waiter.manage.expand": "Proširi konobare",
    "waiter.manage.summary.one": "{n} aktivan konobar",
    "waiter.manage.summary.two": "{n} aktivna konobara",
    "waiter.manage.summary.few": "{n} aktivna konobara",
    "waiter.manage.summary.other": "{n} aktivnih konobara",
    "waiter.manage.summaryNone": "Nema aktivnih konobara",
    "waiter.extra.default": "Ostalo",
    "waiter.extra.add": "Dodaj račun",
    "waiter.extra.dialogTitle": "Dodaj račun",
    "waiter.extra.modeTable": "Za stol",
    "waiter.extra.modeOther": "Ostalo",
    "waiter.extra.round": "Runda",
    "waiter.extra.table": "Stol",
    "waiter.extra.tablePaid": "{table} · plaćeno",
    "waiter.extra.noTables": "Stolovi se pojavljuju nakon izvlačenja runde. Do tada možeš dodati račun u „Ostalo”.",
    "waiter.extra.openTable": "Otvori račun",
    "waiter.extra.label": "Naziv (neobavezno)",
    "waiter.extra.labelPlaceholder": "npr. Gledatelji",
    "waiter.extra.create": "Dodaj račun",
    "waiter.extra.createFailed": "Račun nije dodan.",
    "waiter.extra.delete": "Obriši račun",
    "waiter.extra.deleteTitle": "Obrisati račun?",
    "waiter.extra.deleteBody": "Račun ima stavke. Brisanjem se trajno uklanjaju zajedno s njima.",
    "waiter.extra.deleteConfirm": "Obriši",

    // ═══════════════════════ Offline queue (SyncIndicator) ═══════════════════════
    "offline.description": "Nema veze s internetom. Spoji se na mrežu pa pokušaj ponovno.",
    "sync.allSaved": "Sve je spremljeno",
    "sync.stuck": "Sinkronizacija je zapela",
    "sync.saving": "Spremam…",
    "sync.offline": "Nema veze s internetom",
    "sync.offlineWithPending": "Nema veze — {pending}",
    "sync.retry": "Pokušaj ponovno",
    /* ConnectionBanner: the red bar above every section (2026-12-12). */
    "sync.banner.title": "Nema veze s poslužiteljem — provjeri internetsku vezu",
    "sync.banner.pending": "{pending}. Dok se ne spremi, porazi i životi parova na tabu Parovi nisu ažurni.",
    "sync.banner.idle": "Promjene će se spremiti čim se veza vrati.",
    "sync.banner.op.score": "Rezultat",
    "sync.banner.op.bill": "Račun",
    "sync.banner.op.pairPaid": "Kotizacija",
    "sync.banner.more": "i još {n}",
    "sync.banner.count.one": "{n} promjena još nije spremljena",
    "sync.banner.count.two": "{n} promjene još nisu spremljene",
    "sync.banner.count.few": "{n} promjene još nisu spremljene",
    "sync.banner.count.other": "{n} promjena još nije spremljeno",
    "sync.dropped.title": "Promjena nije spremljena",
    "sync.dropped.description": "Poslužitelj je odbio: {what}. Provjeri stanje i unesi ponovno.",
    "sync.op.matchScore": "unos rezultata",
    "sync.op.billAddDrink": "dodavanje pića na račun",
    "sync.op.billRemoveDrink": "uklanjanje pića s računa",
    "sync.op.billPay": "označavanje računa plaćenim",
    "sync.op.billUnpay": "poništavanje plaćanja računa",
    "sync.op.pairPaid": "promjena kotizacije para",
    /* Read at a glance on a phone, so it really is pluralised: 1/21/31 take
       the singular, 2-4/22-24 the paucal, everything else (11-14 included)
       the plural. This replaces a hand-rolled helper in SyncIndicator.tsx. */
    "sync.pending.one": "{n} promjena čeka",
    "sync.pending.two": "{n} promjene čekaju",
    "sync.pending.few": "{n} promjene čekaju",
    "sync.pending.other": "{n} promjena čeka",

    // ═══════════════════════ "Poveži blok sa stolom" (BLOK-LINK.md §4) ═══════════════════════
    // Organiser's side, in Ždrijeb: pending link requests and the approved
    // link shown on a match row. Appended at the end of the file on purpose —
    // see the task note that added this block.
    "blokLinks.pendingHeading": "Zahtjevi za povezivanje",
    "blokLinks.pendingCount.one": "{n} zahtjev",
    "blokLinks.pendingCount.two": "{n} zahtjeva",
    "blokLinks.pendingCount.few": "{n} zahtjeva",
    "blokLinks.pendingCount.other": "{n} zahtjeva",
    "blokLinks.requestLine": "Runda {round} · Stol {table} · Par: {pair}",
    "blokLinks.approve": "Odobri",
    "blokLinks.reject": "Odbij",
    /* Shown on the match row itself once a link is APPROVED. */
    "blokLinks.linkedBadge": "Blok povezan: {name}",
    "blokLinks.endLink": "Prekini vezu s blokom",
    "blokLinks.rejectConfirmTitle": "Odbiti zahtjev za povezivanje?",
    "blokLinks.rejectConfirmBody": "{name} će biti obaviješten/a da je zahtjev odbijen.",
    "blokLinks.rejectConfirmYes": "Da, odbij",
    "blokLinks.revokeConfirmTitle": "Prekinuti vezu s blokom?",
    "blokLinks.revokeConfirmBody":
        "{name} više neće moći slati rezultat s bloka na ovaj stol dok ne zatraži novu vezu.",
    "blokLinks.revokeConfirmYes": "Da, prekini",
    "blokLinks.toast.approved": "Veza s blokom odobrena",
    "blokLinks.toast.rejected": "Zahtjev za povezivanje odbijen",
    "blokLinks.toast.revoked": "Veza s blokom prekinuta",

    /* ═══════════════════════════════════════════════════════════════════
       REVIZIJA 2026-09-08 — JAVNI ZAPISNIK POVEZANOG STOLA
       BLOK-LINK.md §6.2
       ═══════════════════════════════════════════════════════════════════
       Redak mečа s povezanim blokom nosi poveznicu na `/blok/z/{token}`:
       sve podjele iza rezultata 2:1, onako kako ih je igrač upisao.

       Natpis je imenica („Zapisnik”), ne naredba: to je poveznica na stvar,
       a ne gumb koji nešto radi. Cijela rečenica o tome što se otvara i da
       je javno ide u `title`, gdje ne troši širinu retka u kojem se upisuju
       rezultati. */
    "blokLinks.logbook": "Zapisnik",
    "blokLinks.logbookTitle":
        "Otvori zapisnik povezanog bloka — javna poveznica, otvara se u novoj kartici",

    /* ═══════════════════════════════════════════════════════════════════
       PRIJAVA SADRŽAJA — ulazi sa stranice turnira
       ═══════════════════════════════════════════════════════════════════
       Samo dva natpisa: stavka izbornika u zaglavlju turnira i gumb u panelu
       para. Sam dijalog (razlozi, poruka, poruke o greškama) je u `profile`
       rječniku — ista se komponenta otvara i s profila igrača, pa njezin
       tekst ne smije biti razdvojen na dva mjesta. */
    "report.pairItem": "Prijavi",
}

/** Contract every other locale's `tournament` namespace must satisfy. */
export type TournamentDict = typeof tournament
