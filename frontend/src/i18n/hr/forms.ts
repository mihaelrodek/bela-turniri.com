/* `forms` — form labels, placeholders, helper text and client-side
   validation messages.

   Croatian is the source of truth: this file's shape defines what
   `src/i18n/sl/forms.ts` must provide, and a missing Slovenian key is a
   compile error. Keys are flat within the namespace (leaf names may contain
   dots; `t()` splits at the first dot only), and are addressed as
   `t("forms.someKey")`.

   Owned by ONE agent of the extraction pass — nobody else edits this file. */

export const forms = {
    // --- Shared across pages.tsx-adjacent standalone pages ------------------
    "shared.backToTournaments": "Natrag na turnire",
    // bela.games has no tournaments — used wherever `isGamesSite` swaps the
    // destination to `homePath` instead of `/turniri` (NotFoundPage, …).
    "shared.backHome": "Natrag na početnu",

    // --- Auth (LoginPage.tsx + RegisterPage.tsx) ----------------------------
    "auth.email": "Email",
    "auth.password": "Lozinka",
    "auth.orDivider": "ili",
    "auth.invalidEmail": "Neispravan format email adrese.",
    // Password show/hide toggle — the icon button's accessible name AND its
    // `aria-pressed` state read the same pair (src/auth/validation.ts owns
    // no copy; this lives here like every other auth string).
    "auth.password.show": "Prikaži lozinku",
    "auth.password.hide": "Sakrij lozinku",
    // Client-side field validation (src/auth/validation.ts) — shown inline
    // under the field, distinct from the Firebase-error banner below.
    "auth.validation.emailRequired": "Upiši email adresu.",
    "auth.validation.passwordRequired": "Upiši lozinku.",
    "auth.validation.nameInvalid": "Ime smije sadržavati samo slova, razmak, crticu, apostrof i točku (do 50 znakova).",
    "auth.validation.passwordTooLong": "Lozinka je predugačka (najviše 128 znakova).",
    // Social sign-in failures a user can actually hit — shared by both pages
    // (src/auth/authErrors.ts). A cancelled sign-in shows nothing at all.
    "auth.error.popupBlocked": "Preglednik je blokirao skočni prozor. Dopusti skočne prozore i pokušaj ponovno.",
    "auth.error.accountExistsDifferentCredential": "Već postoji račun s tom email adresom, ali s drugim načinom prijave. Prijavi se na način koji si koristio prvi put.",
    "auth.error.providerNotEnabled": "Ovaj način prijave trenutačno nije dostupan.",
    "auth.error.network": "Nema veze s internetom. Provjeri mrežu i pokušaj ponovno.",
    // 16+ / terms gate — the sentence is split because two parts are links.
    "auth.consent.checkboxPrefix": "Imam najmanje 16 godina i prihvaćam",
    "auth.consent.noticePrefix": "Nastavkom potvrđuješ da imaš 16+ godina i prihvaćaš",
    "auth.consent.terms": "Uvjete korištenja",
    "auth.consent.and": "i",
    "auth.consent.privacy": "Politiku privatnosti",
    "auth.consent.required": "Moraš potvrditi da imaš najmanje 16 godina i prihvaćaš uvjete.",

    // --- LoginPage.tsx -------------------------------------------------------
    "login.heading": "Prijava",
    "login.subtitle": "Prijavi se i nastavi gdje si stao.",
    "login.googleButton": "Nastavi s Googleom",
    "login.appleButton": "Nastavi s Appleom", // was "Prijavi se s Appleom" — 2026-10-14, HIG review
    "login.submit": "Prijavi se",
    "login.forgotPassword": "Zaboravljena lozinka?",
    "login.noAccount": "Nemaš račun?",
    "login.registerLink": "Registriraj se",
    "login.error.invalidCredential": "Pogrešan email ili lozinka.",
    "login.error.userDisabled": "Korisnički račun je deaktiviran.",
    "login.error.tooManyRequests": "Previše pokušaja. Pokušaj ponovno kasnije.",
    "login.error.generic": "Prijava nije uspjela.",

    // Password reset (2026-12-19): /zaboravljena-lozinka asks for the link,
    // /racun/akcija is where the link in the email lands.
    "forgot.heading": "Zaboravljena lozinka",
    "forgot.subtitle": "Upiši email računa i poslat ćemo ti link za novu lozinku.",
    "forgot.submit": "Pošalji link",
    "forgot.sent.heading": "Provjeri email",
    "forgot.sent.body": "Ako postoji račun za {email}, na tu adresu stiže link za novu lozinku.",
    "forgot.sent.hint": "Nema ga nakon par minuta? Pogledaj neželjenu poštu ili pošalji ponovno.",
    "forgot.sent.again": "Pošalji ponovno",
    "forgot.socialHint": "Prijavljuješ se Googleom ili Appleom? Tada nemaš lozinku, samo se prijavi tim putem.",
    "forgot.backToLogin": "Natrag na prijavu",
    "forgot.error.generic": "Slanje nije uspjelo. Pokušaj ponovno.",
    "newPassword.heading": "Nova lozinka",
    "newPassword.subtitle": "Za račun {email}",
    "newPassword.label": "Nova lozinka",
    "newPassword.submit": "Spremi lozinku",
    "newPassword.checking": "Provjeravam link…",
    "newPassword.done.heading": "Lozinka je promijenjena",
    "newPassword.done.body": "Prijavi se novom lozinkom.",
    "newPassword.done.login": "Prijavi se",
    "newPassword.invalid.heading": "Link više ne vrijedi",
    "newPassword.invalid.body": "Istekao je ili je već iskorišten. Zatraži novi.",
    "newPassword.invalid.again": "Pošalji novi link",
    "newPassword.error.generic": "Lozinka nije spremljena. Pokušaj ponovno.",
    "newPassword.error.check": "Link nije provjeren. Pokušaj ponovno.",
    "newPassword.forwarding": "Otvaram…",

    // --- RegisterPage.tsx ------------------------------------------------------
    "register.heading": "Registracija",
    "register.subtitle": "Kreiraj račun za par minuta.",
    "register.googleButton": "Registriraj se s Googleom",
    "register.appleButton": "Registriraj se s Appleom",
    "register.emailChoice": "Nemam račun, registriraj me e-mailom",
    "register.backToOptions": "Drugi načini registracije",
    "register.nameLabel": "Ime",
    "register.nameOptional": "(opcionalno)",
    "register.namePlaceholder": "npr. Marko",
    "register.passwordHelper": "Najmanje 6 znakova. Preporučamo 8+ radi sigurnosti.",
    "register.confirmPasswordLabel": "Potvrdi lozinku",
    "register.submit": "Kreiraj račun",
    "register.hasAccount": "Već imaš račun?",
    "register.loginLink": "Prijavi se",
    "register.validation.weakPassword": "Lozinka mora imati barem 6 znakova.",
    "register.validation.passwordMismatch": "Lozinke se ne podudaraju.",
    "register.error.emailInUse": "Već postoji račun s tom email adresom. Probaj se prijaviti.",
    "register.error.weakPassword": "Lozinka je preslaba. Mora imati barem 6 znakova.",
    "register.error.generic": "Registracija nije uspjela.",

    // --- Claim flow shared strings (ClaimNamePage.tsx + ClaimPairPage.tsx) --
    // Both pages are the same "preuzmi par" UX against two different share
    // tokens (a preset name vs. a specific pair); text that reads identically
    // on both screens lives here so the two agents-of-one don't drift.
    "claim.label": "PREUZMI PAR",
    "claim.notFoundHeading": "Veza nije pronađena",
    "claim.alreadyClaimedBadge": "Već preuzet",
    "claim.alreadyClaimedMessage": "Par je već preuzeo netko drugi i ne može se ponovno preuzeti.",
    "claim.success": "Par je dodan na tvoj profil.",
    "claim.error.ownerSame": "Već si vlasnik ovog para — ne možeš preuzeti vlastiti par.",
    "claim.error.alreadyClaimed": "Ovaj par je već preuzeo netko drugi.",
    "claim.error.loginRequired": "Prijavi se da preuzmeš par.",
    "claim.error.generic": "Preuzimanje nije uspjelo.",
    "claim.loginCta": "Prijavi se da preuzmeš",
    "claim.submit": "Preuzmi par",

    // --- ClaimNamePage.tsx (specific) ---------------------------------------
    "claimName.notFoundMessage": "Poveznica za preuzimanje para nije valjana. Pitaj suigrača da ti pošalje novu vezu.",
    "claimName.sharedByLabel": "Dijeli:",

    // --- ClaimPairPage.tsx (specific) ---------------------------------------
    "claimPair.notFoundMessage": "Poveznica za preuzimanje para nije valjana ili je par obrisan. Pitaj svojeg suigrača da ti pošalje novu vezu.",
    "claimPair.tournamentLabel": "Turnir:",
    "claimPair.submittedByLabel": "Prijavio:",

    // --- NotFoundPage.tsx ------------------------------------------------------
    "notFound.heading": "Ova karta nije u špilu",
    "notFound.message": "Stranica koju tražiš ne postoji ili je premještena. Ali stol je spreman.",
    "notFound.play": "Zaigraj partiju",

    // --- ProfileRedirect.tsx ----------------------------------------------------
    "profileRedirect.opening": "Otvaram tvoj profil…",

    // --- CreateTournamentPage.tsx --------------------------------------------
    // Group headings INSIDE a wizard card. „Osnovno“ has none — the step
    // strip above the card already names it — so there is no basicInfo key.
    "createTournament.section.pricing": "Kotizacija i repasaž",
    "createTournament.section.gameRules": "Pravila igre",
    "createTournament.section.rewards": "Nagrade",
    "createTournament.section.contact": "Kontakt organizatora",

    "createTournament.name.label": "Ime turnira",
    "createTournament.name.placeholder": "npr. Bela open",

    "createTournament.dateTime.label": "Datum i vrijeme",
    "createTournament.dateTime.timeCaption": "Vrijeme",
    "createTournament.dateTime.placeholder": "DD/MM/GGGG HH:MM",

    "createTournament.maxPairs.label": "Max. parova",
    // The placeholder carries the "optional, blank = no cap" meaning on its
    // own; a helper line under a 90px-wide field cost a whole extra row.
    "createTournament.maxPairs.placeholder": "Neodređeno",

    "createTournament.location.label": "Lokacija",
    "createTournament.location.placeholder": "Unesi lokaciju ili izaberi na karti",

    "createTournament.details.label": "Detalji",
    "createTournament.details.placeholder": "Dodatne informacije - pravila, parking, hrana, piće...",

    "createTournament.poster.label": "Plakat",
    "createTournament.poster.optional": "(opcionalno)",
    "createTournament.poster.alt": "Pregled plakata",
    "createTournament.poster.remove": "Ukloni plakat",
    "createTournament.poster.change": "Promijeni sliku",
    "createTournament.poster.choose": "Odaberi sliku",
    "createTournament.poster.hint": "PNG, JPG ili WEBP, do {maxMb} MB.",
    "createTournament.poster.errorType": "Dozvoljeno: JPG, PNG ili WEBP.",
    "createTournament.poster.errorSize": "Maksimalna veličina je {maxMb} MB.",

    "createTournament.perPairSuffix": "/par",
    "createTournament.perPlayerSuffix": "/igrač",

    "createTournament.entryPrice.label": "Kotizacija",
    "createTournament.repassagePrice.label": "Repasaž",
    "createTournament.repassageSecondPrice.label": "Drugi repasaž",
    "createTournament.repassageSecondPrice.optional": "(opc.)",
    "createTournament.repassageUntil.label": "Repasaž moguć do",
    "createTournament.repassageUntil.finals": "Finala",
    "createTournament.repassageUntil.semifinals": "Polufinala",
    "createTournament.repassageUntil.firstRound": "Prvog kruga",
    "createTournament.repassageUntil.helper": "Zadnja runda prije koje je moguće kupiti dodatni život.",

    "createTournament.targetScore.label": "Igra se do",
    "createTournament.gameEndRule.label": "Igra se na",
    "createTournament.gameEndRule.prolaz": "Prolaz",
    "createTournament.gameEndRule.dosta": "Dosta",
    "createTournament.dealDirection.label": "Smjer kartanja",
    "createTournament.dealDirection.right": "Desno",
    "createTournament.dealDirection.left": "Lijevo",
    "createTournament.declarations.label": "Zvanja",
    "createTournament.declarations.enabled": "Vrijede",
    "createTournament.declarations.disabled": "Bez zvanja",
    "createTournament.allowBela.label": "Bela je dopuštena",
    "createTournament.allowBela.yes": "Da",
    "createTournament.allowBela.no": "Ne",

    "createTournament.rewardsMode.fixed": "Fixne nagrade (€)",
    "createTournament.rewardsMode.percentage": "Postotak fonda (%)",
    "createTournament.reward.first": "1. mjesto",
    "createTournament.reward.second": "2. mjesto",
    "createTournament.reward.third": "3. mjesto",
    "createTournament.reward.fixedPlaceholder.first": "npr. 200",
    "createTournament.reward.fixedPlaceholder.second": "npr. 120",
    "createTournament.reward.fixedPlaceholder.third": "npr. 60",
    "createTournament.reward.percentPlaceholder.first": "npr. 50",
    "createTournament.reward.percentPlaceholder.second": "npr. 30",
    "createTournament.reward.percentPlaceholder.third": "npr. 20",

    "createTournament.contactName.label": "Ime",
    "createTournament.contactName.placeholder": "Ime organizatora",
    "createTournament.contactPhone.label": "Broj telefona",
    "createTournament.contactPhone.placeholder": "91 234 5678",

    "createTournament.submit": "Kreiraj turnir",

    "createTournament.pastDateError": "Datum i vrijeme turnira ne mogu biti u prošlosti.",
    "createTournament.submitFailed.title": "Kreiranje turnira nije uspjelo.",
    "createTournament.submitFailed.message": "Provjeri internetsku vezu i pokušaj ponovno.",

    // Field names for the required-fields summary (`missingByStep` in the
    // page). Each entry is tagged with the wizard step that owns the field,
    // so the same list gates "Dalje" per step AND the publish button — these
    // labels are what the "still missing" banner and toast list by name.
    "createTournament.missingRequired.name": "Ime",
    "createTournament.missingRequired.location": "Lokacija",
    "createTournament.missingRequired.date": "Datum",
    "createTournament.missingRequired.time": "Vrijeme",
    "createTournament.missingRequired.rewards": "Nagrade",

    // --- CreateTournamentPage.tsx: wizard chrome ------------------------------
    // The form is a three-step wizard: osnovno → kotizacija i nagrade →
    // pregled. Keep the step names SHORT — on a phone the strip shows the
    // current one next to a "2 / 3" counter, and on desktop all three sit in
    // one row and truncate rather than wrap.
    "createTournament.wizard.ariaLabel": "Koraci kreiranja turnira",
    "createTournament.wizard.step.basics": "Osnovno",
    "createTournament.wizard.step.rules": "Pravila turnira",
    "createTournament.wizard.step.money": "Kotizacija i nagrade",
    "createTournament.wizard.step.review": "Pregled",
    "createTournament.rules.introTitle": "Pravila turnira",
    "createTournament.rules.introOk": "U redu",
    "createTournament.rules.restore": "Vrati",
    "createTournament.rules.fromSettings": "Iz postavki",
    "createTournament.rules.nextDealer.label": "Tko dijeli sljedeću",
    "createTournament.rules.nextDealer.next": "Sljedeći",
    "createTournament.rules.nextDealer.winner": "Pobjednik",
    "createTournament.rules.intro": "Opća pravila bele primjenjuju se automatski. Svako pravilo možete izmijeniti ili obrisati, dodati vlastito, a za prekršaje odabrati drukčiju kaznu.",
    "createTournament.rules.gameParams": "Postavke igre",
    "createTournament.rules.edit": "Uredi pravilo",
    "createTournament.rules.delete": "Obriši pravilo",
    "createTournament.rules.edited": "izmijenjeno",
    "createTournament.rules.added": "dodano",
    "createTournament.rules.empty": "Nema pravila u ovom odjeljku.",
    "createTournament.rules.add": "Dodaj pravilo",
    "createTournament.rules.addPlaceholder": "Tekst novog pravila",
    "createTournament.rules.addConfirm": "Dodaj",
    "createTournament.rules.limit": "Dosegnut je najveći broj vlastitih pravila u ovom odjeljku.",
    "createTournament.rules.penaltyLabel": "Kazna za prekršaj",
    "createTournament.rules.fixedNote": "Tablica bodova i nazivi boja su fiksni i ne mijenjaju se.",
    "createTournament.rules.roundMinutes.label": "Trajanje kola",
    "createTournament.rules.roundMinutes.hint": "Prikazuje se u pravilu o trajanju kola i na vrhu pravila turnira.",
    "createTournament.rules.matchGames.label": "Meč do",
    "createTournament.rules.changedCount": "Izmijenjeno: {count}",
    "createTournament.rules.reset": "Vrati zadana pravila",
    "createTournament.rules.reset.title": "Vratiti zadana pravila?",
    "createTournament.rules.reset.description": "Sve vaše izmjene pravila (izmijenjeni, obrisani i dodani tekstovi, kazne i trajanje kola) bit će odbačene. Postavke igre ostaju kakve jesu.",
    "createTournament.rules.reset.confirm": "Vrati zadana",
    "createTournament.rules.review.label": "Pravila turnira",
    "createTournament.rules.review.default": "Zadana pravila",
    "createTournament.rules.review.customised": "Izmijenjeno: {count}",
    "createTournament.rules.loading": "Učitavanje pravila…",
    "createTournament.wizard.progress": "{n} / {total}",
    "createTournament.wizard.stepAriaLabel": "Korak {n} od {total}: {label}",
    "createTournament.wizard.back": "Natrag",
    "createTournament.wizard.next": "Dalje",
    "createTournament.wizard.missingFields": "Popuni prije nastavka: {fields}",
    // Plural family — the count of still-empty required fields on the step
    // the user tried to leave. Croatian uses one/few/other; `.two` repeats
    // `.few` so the Slovenian dual has a slot of the same shape to override.
    "createTournament.wizard.missingCount.one": "Nedostaje {n} obavezno polje",
    "createTournament.wizard.missingCount.two": "Nedostaju {n} obavezna polja",
    "createTournament.wizard.missingCount.few": "Nedostaju {n} obavezna polja",
    "createTournament.wizard.missingCount.other": "Nedostaje {n} obaveznih polja",

    // --- CreateTournamentPage.tsx: "Učitaj iz predloška" -----------------------
    // Lets an organiser seed a new tournament from one they already ran —
    // everything except the date/time (and the map pin, which the backend
    // re-geocodes from the location text) is copied over and stays editable.
    "createTournament.template.button": "Učitaj iz predloška",
    "createTournament.template.dialogTitle": "Učitaj iz predloška",
    "createTournament.template.dialogHint": "Postavke odabranog turnira primjenjuju se na ovaj. Upiši novi datum i vrijeme, ostalo po želji izmijeni.",
    "createTournament.template.empty": "Još nemaš organiziranih turnira za predložak.",
    "createTournament.template.loadListError": "Popis turnira nije moguće učitati.",
    "createTournament.template.loadDetailsError": "Podatke turnira nije moguće učitati.",
    "createTournament.template.pick": "Učitaj",
    "createTournament.template.searchPlaceholder": "Traži po nazivu ili mjestu",
    "createTournament.template.noMatch": "Nijedan turnir ne odgovara pretrazi.",
    "createTournament.template.applied.title": "Predložak učitan",
    "createTournament.template.applied.message": "Postavke iz \"{name}\" su primijenjene. Provjeri datum, vrijeme i ostale detalje.",

    // --- CreateTournamentPage.tsx: step 3 (Pregled) ---------------------------
    "createTournament.review.subheading": "Provjeri podatke prije objave turnira.",
    "createTournament.review.unnamed": "Turnir bez imena",
    "createTournament.review.notEntered": "Nije uneseno",
    "createTournament.review.unlimited": "Neograničeno",
    "createTournament.review.free": "Besplatno",
    "createTournament.review.noPoster": "Bez plakata",
}

/** Contract every other locale's `forms` namespace must satisfy. */
export type FormsDict = typeof forms
