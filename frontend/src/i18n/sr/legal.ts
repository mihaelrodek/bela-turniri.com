import type { LegalDict } from "../hr/legal"

/* Serbian (Latin, ekavian) `legal`. Typed as the Croatian namespace, so a
   dropped or misspelled key fails `tsc` instead of silently falling back at
   runtime. Full translation of the Privacy/Terms/Deletion prose and the
   rulebook — not a stub. The governing-law clause still names Croatian law on
   purpose (the operator is in Croatia). Needs a native-speaker legal review
   before being treated as final. */

export const legal: LegalDict = {
    // ═══════════════════════ PrivacyPage (/privatnost) ═══════════════════════
    "privacy.documentTitle": "Politika privatnosti — bela-turniri.com",
    "privacy.documentDescription":
        "Politika privatnosti sajta bela-turniri.com: koje podatke prikupljamo, zašto ih obrađujemo i koja prava imate.",
    "privacy.title": "Politika privatnosti",
    "privacy.lastUpdated": "Poslednja izmena: 1. 12. 2026.",
    "privacy.intro":
        "Ovaj dokument opisuje koje podatke o ličnosti prikupljamo putem sajta bela-turniri.com i naših mobilnih aplikacija, u koje svrhe ih obrađujemo i koja prava imate u vezi s njima.",

    "privacy.controller.heading": "Rukovalac podacima",
    "privacy.controller.body":
        "Rukovalac podacima o ličnosti prikupljenim putem ovog sajta je vlasnik sajta bela-turniri.com. Za sva pitanja, zahteve ili pritužbe u vezi sa obradom podataka o ličnosti obratite nam se putem kontakt obrasca.",

    "privacy.dataCollected.heading": "Koje podatke prikupljamo",
    "privacy.dataCollected.intro":
        "U okviru rada sajta i mobilnih aplikacija prikupljamo i obrađujemo sledeće kategorije podataka:",
    "privacy.dataCollected.item.account":
        "Podaci o nalogu — putem usluge Firebase Authentication prijavljujete se e-poštom i lozinkom, Google nalogom ili (na iOS uređajima) Apple ID-om; čuvamo vašu e-poštu, ime i jedinstveni identifikator korisnika (UID).",
    "privacy.dataCollected.item.profile":
        "Podaci profila — javno prikazano ime, adresa profila (slug), neobavezan broj telefona i država, neobavezna profilna fotografija, neobavezno izabrani crtani avatar, korisničko ime za online belot, izabrani jezik i tema interfejsa. Adresa profila pravi se automatski iz dela vaše e-pošte ispred znaka @ i javno je vidljiva u linku ka profilu. Broj telefona vidite samo vi, osim ako sami uključite njegov prikaz prijavljenim korisnicima koji otvore vaš profil.",
    "privacy.dataCollected.item.tournament":
        "Podaci o turnirima — naziv turnira, plakat, lokacija i cenovnik koje unosi organizator, kao i nazivi parova. Anonimna prijava para (bez prijave na nalog) prikuplja i kontakt broj telefona koji je vidljiv isključivo organizatoru turnira, i generiše jedinstveni link za preuzimanje (claim link) tog para. Operater sajta može i sam da unese javno najavljen turnir na osnovu javno objavljenog plakata, zajedno sa kontakt podacima navedenim na tom plakatu; organizator može preko kontakt obrasca da zatraži preuzimanje takvog turnira ili njegovo uklanjanje.",
    "privacy.dataCollected.item.follows":
        "Praćeni turniri — ako označite da pratite turnir, taj spisak se čuva uz vaš nalog kako bi vam praćeni turniri bili na vrhu spiska i na profilu. Spisak vidite samo vi; organizator ne vidi ko prati njegov turnir.",
    "privacy.dataCollected.item.media":
        "Fotografije i plakati — plakati turnira i profilne slike čuvaju se u usluzi za skladištenje objekata Cloudflare R2 (Cloudflare, Inc.), u privatnom skladištu, a prikazuju se preko našeg servera.",
    "privacy.dataCollected.item.location":
        "Lokacija uređaja — funkcija \"turniri u blizini\" na vaš zahtev traži približnu (gradsku) lokaciju vašeg uređaja i koristi je isključivo lokalno, na uređaju, za sortiranje i filtriranje liste turnira; ta lokacija se nikada ne šalje na naš server.",
    "privacy.dataCollected.item.addressSearch":
        "Pretraga adrese — kada organizator unosi adresu turnira, uneti tekst adrese šalje se pružaocu usluge pretrage adresa: Google Places (kada ga operater omogući) ili javnoj usluzi OpenStreetMap Nominatim.",
    "privacy.dataCollected.item.mapTiles":
        "Mapa — delovi mape (map tiles) preuzimaju se sa usluga CARTO ili OpenFreeMap; svaki takav zahtev tim uslugama otkriva približno područje mape koje gledate i vašu IP adresu.",
    "privacy.dataCollected.item.push":
        "Push obaveštenja — ako odobrite primanje obaveštenja, čuvamo tehničku pretplatu: adresu (endpoint) Web Push pretplate u pregledaču, odnosno token uređaja usluge Firebase Cloud Messaging (FCM) u mobilnim aplikacijama, a tokom online igre i token za Live Activity (iOS) odnosno Android Live Update. Token brišemo kada isključite obaveštenja, kada server pošiljaoca javi da je token nevažeći, ili prilikom brisanja naloga. Na Huawei uređajima bez Google usluga umesto FCM-a koristi se Huawei Push Kit.",
    "privacy.dataCollected.item.game":
        "Podaci o igri — pristupni kodovi konobara, računi za piće i rezultati mečeva koje organizatori i konobari unose tokom turnira.",
    "privacy.dataCollected.item.onlineGame":
        "Online belot — ako igrate online belot, rezultati partija i statistika čuvaju se uz vaš nalog. Ako igrate kao gost, dodeljuje se anonimni identifikator koji se čuva lokalno u pregledaču, a na iOS uređajima u sistemu Keychain kako bi identifikator ostao sačuvan i posle ponovne instalacije aplikacije. Ime koje koristite u igri možete promeniti najviše jednom u 7 dana. Uz partiju čuvamo i zapis njenog toka (odigrane karte), koji čuvamo 180 dana radi rešavanja prijava i otklanjanja poteškoća, kao i zapise o napuštanju partija iz kojih se računa ocena pouzdanosti (\"karma\") vidljiva igračima za istim stolom. Beležimo i tehničke događaje igre (otvaranje sobe, početak, završetak ili prekid partije) radi praćenja rada usluge.",
    "privacy.dataCollected.item.analytics":
        "Analitika — Google Analytics 4 koristimo isključivo na veb-sajtu bela-turniri.com, i to tek nakon što date pristanak putem trake za pristanak; analitika se ne koristi u mobilnim aplikacijama.",
    "privacy.dataCollected.item.logs":
        "Serverski zapisi — server beleži IP adresu i identifikator zahteva (request ID) radi bezbednosti i otklanjanja problema.",
    "privacy.dataCollected.item.device":
        "Podaci na uređaju — lokalno skladište (localStorage) i keš za rad van mreže čuvaju se isključivo na vašem uređaju.",
    "privacy.dataCollected.item.contactForm":
        "Kontakt obrazac — ime, e-pošta, naslov, poruka i vaša IP adresa. IP adresu brišemo najkasnije 30 dana od prijema poruke, a celu poruku najkasnije 12 meseci od prijema. Poruka se operateru sajta prosleđuje e-poštom preko usluge Resend.",
    "privacy.dataCollected.item.reports":
        "Prijave i blokiranja — kada prijavite turnir, par ili profil, čuvamo razlog prijave, vašu neobaveznu poruku i identifikator vašeg naloga kao podnosioca prijave, dok se prijava ne reši. Blokiranje drugog korisnika čuva se uz vaš nalog radi sprovođenja blokade; prijave pregleda operater sajta.",

    "privacy.purpose.heading": "Svrha i pravni osnov obrade",
    "privacy.purpose.body1":
        "Podatke obrađujemo radi pružanja usluge koju ste zatražili (izvršenje ugovora) — prijava, organizacija i praćenje belot turnira, prijava parova, praćenje rezultata i računa za piće, kao i igranje online belota.",
    "privacy.purpose.body2":
        "Push obaveštenja i analitika obrađuju se na osnovu vašeg pristanka, koji možete opozvati u bilo kom trenutku.",
    "privacy.purpose.body3":
        "Serverski zapisi i bezbednosne mere zasnivaju se na našem legitimnom interesu za bezbednost i stabilan rad sajta.",
    "privacy.purpose.body4":
        "Obradu prijava i blokiranja korisnika zasnivamo na našem legitimnom interesu za bezbednost zajednice i sprečavanje zloupotrebe.",

    "privacy.recipients.heading": "Ko ima pristup podacima",
    "privacy.recipients.body1":
        "Za autentifikaciju koristimo Firebase Authentication (Google Ireland Ltd. / Google LLC), a na iOS uređajima i Apple Sign in (Apple Inc.); ti pružaoci obrađuju podatke o prijavi u skladu sa svojim politikama privatnosti.",
    "privacy.recipients.body2":
        "Za pretragu i geokodiranje adresa koristimo, u zavisnosti od podešavanja, Google Places (Google Ireland Ltd. / Google LLC) ili javnu uslugu OpenStreetMap Nominatim; tim uslugama šaljemo isključivo uneti tekst adrese, bez drugih podataka o ličnosti.",
    "privacy.recipients.body3":
        "Za prikaz mape koristimo pružaoce delova mape CARTO ili OpenFreeMap, kojima se pri svakom prikazu mape otkriva vaša IP adresa i približno prikazano područje.",
    "privacy.recipients.body4":
        "Za slanje push obaveštenja koristimo standardne usluge pregledača (Web Push), Firebase Cloud Messaging (Google), a za iOS Live Activity i Android Live Update odgovarajuće sisteme proizvođača uređaja i operativnog sistema. Na Huawei uređajima obaveštenja se šalju preko usluge Huawei Push Kit (Huawei).",
    "privacy.recipients.body5":
        "Sajt se nalazi na serveru kojim upravlja operater sajta; podaci se ne prodaju niti ustupaju trećim licima u marketinške svrhe.",
    "privacy.recipients.body7":
        "Fotografije i plakate čuvamo u usluzi Cloudflare R2 (Cloudflare, Inc.), a poruke sa kontakt obrasca operateru prosleđujemo e-poštom preko usluge Resend (Resend, Inc.). Ti pružaoci podatke obrađuju kao obrađivači, u naše ime.",
    "privacy.recipients.body6":
        "Javne stranice turnira i profila igrača dostupne su svima na internetu i mogu ih indeksirati pretraživači (npr. Google) — objavljujte samo podatke koje ste spremni da učinite javnim.",

    "privacy.retention.heading": "Koliko dugo čuvamo podatke",
    "privacy.retention.body":
        "Podatke čuvamo dok god je vaš nalog aktivan ili dok postoji legitimna svrha za njihovo čuvanje (npr. istorija turnira). Nakon brisanja naloga ili na vaš zahtev, podatke o ličnosti brišemo ili anonimizujemo u razumnom roku, osim ako je duže čuvanje propisano zakonom.",
    "privacy.retention.body2":
        "Izuzeci sa tačno određenim rokovima: IP adresa iz kontakt obrasca briše se najkasnije 30 dana od prijema poruke, a cela poruka najkasnije 12 meseci od prijema; prijave korisnika čuvamo dok se ne reše. Zapis toka partije online belota čuvamo 180 dana.",

    "privacy.accountDeletion.heading": "Brisanje naloga",
    "privacy.accountDeletion.body1":
        "Brisanje naloga možete sami pokrenuti, u svakom trenutku, na stranici profila putem opcije \"Brisanje naloga\".",
    "privacy.accountDeletion.body2":
        "Brisanje je anonimizacija: uklanjamo podatke profila, fotografiju, broj telefona, podešavanja, sačuvanu istoriju Blok beležnice rezultata i push pretplate, a vaš Firebase nalog se briše. Briše se i spisak praćenih turnira.",
    "privacy.accountDeletion.body3":
        "Turniri koje ste organizovali i rezultati u kojima su učestvovali drugi igrači se zadržavaju, sa oznakom \"Obrisani korisnik\" umesto vašeg imena — jer podaci i istorija turnira drugih igrača moraju ostati netaknuti.",

    "privacy.accountDeletion.pageLink": "Detaljna uputstva i spisak podataka: Brisanje naloga",

    "privacy.rights.heading": "Vaša prava",
    "privacy.rights.body1":
        "Imate pravo na pristup, ispravku i brisanje svojih podataka o ličnosti, kao i na ograničenje obrade, prigovor na obradu i prenosivost podataka.",
    "privacy.rights.body2":
        "Većinu podataka možete sami pregledati i izmeniti u podešavanjima profila, a nalog obrisati putem opcije \"Brisanje naloga\" na stranici profila. Za ostale zahteve obratite nam se putem kontakt obrasca.",
    "privacy.rights.body3":
        "Ako smatrate da se vaši podaci obrađuju suprotno propisima, imate pravo da podnesete pritužbu nadležnom nadzornom organu za zaštitu podataka o ličnosti.",

    "privacy.cookies.heading": "Kolačići i lokalno skladište",
    "privacy.cookies.body1":
        "Sajt koristi lokalno skladište pregledača (localStorage) za pamćenje podešavanja (jezik, tema) i keširanje podataka radi bržeg rada i delimičnog rada bez internet veze.",
    "privacy.cookies.body2":
        "Analitičke kolačiće (Google Analytics 4) postavljamo isključivo na veb-sajtu, tek nakon što date pristanak putem trake za pristanak; svoj izbor možete promeniti u bilo kom trenutku. Mobilne aplikacije ne koriste analitiku niti kolačiće.",

    "privacy.children.heading": "Deca",
    "privacy.children.body":
        "Sadržaj usluge prikladan je za sve uzraste (4+). Nalog smeju samostalno da otvore lica od 16 godina; mlađi nalog otvaraju uz pristanak roditelja ili staratelja. Igranje kao gost, bez naloga, nema starosno ograničenje.",

    "privacy.changes.heading": "Izmene politike privatnosti",
    "privacy.changes.body":
        "Ovu politiku privatnosti možemo povremeno ažurirati. O značajnijim izmenama obavestićemo korisnike na ovoj stranici; datum poslednje izmene naveden je na vrhu stranice.",

    // ═══════════════════════ TermsPage (/uvjeti) ═══════════════════════
    "terms.documentTitle": "Uslovi korišćenja — bela-turniri.com",
    "terms.documentDescription": "Uslovi korišćenja sajta bela-turniri.com.",
    "terms.title": "Uslovi korišćenja",
    "terms.lastUpdated": "Poslednja izmena: 1. 12. 2026.",
    "terms.intro":
        "Korišćenjem sajta bela-turniri.com i naših mobilnih aplikacija prihvatate ove uslove korišćenja. Ako se s njima ne slažete, molimo vas da ne koristite uslugu.",

    "terms.service.heading": "Opis usluge",
    "terms.service.body":
        "bela-turniri.com je besplatna platforma za organizaciju turnira u belotu: prijavu i pregled turnira, prijavu parova, izvlačenje kola, unos rezultata, obračun pića, javne profile igrača i online igru belota. Usluga uključuje i praćenje izabranih turnira i Blok beležnicu za vođenje rezultata.",

    "terms.accounts.heading": "Nalozi",
    "terms.accounts.body1":
        "Za pojedine radnje (npr. kreiranje turnira, prijavu para) potreban je korisnički nalog putem Firebase prijave (e-pošta i lozinka, Google nalog ili, na iOS uređajima, Apple ID).",
    "terms.accounts.body2":
        "Odgovorni ste za tačnost podataka koje unesete i za čuvanje pristupnih podataka svog naloga.",
    "terms.accounts.body3":
        "Svoj nalog možete obrisati u bilo kom trenutku putem opcije \"Brisanje naloga\" na stranici profila; šta se pritom dešava s vašim podacima opisano je u Politici privatnosti.",

    "terms.organiserContent.heading": "Sadržaj koji unose organizatori",
    "terms.organiserContent.body1":
        "Organizatori turnira samostalno unose podatke o turniru, parovima, kontakt osobama i lokaciji i snose punu odgovornost za tačnost, zakonitost i ažurnost tih podataka.",
    "terms.organiserContent.body2":
        "Ako organizator unosi podatke o ličnosti trećih lica (npr. imena i brojeve telefona igrača ili kontakt osoba), dužan je da za to prethodno pribavi njihov pristanak i da ih obavesti o obradi tih podataka u skladu sa propisima o zaštiti podataka o ličnosti.",
    "terms.organiserContent.body3":
        "Kontakt broj telefona unet prilikom anonimne prijave para vidljiv je isključivo organizatoru turnira.",
    "terms.organiserContent.body4":
        "Operater sajta može i sam da objavi javno najavljen turnir na osnovu javno objavljenog plakata. Organizator takvog turnira može da zatraži da mu se turnir prenese na njegov nalog ili da se ukloni.",
    "terms.organiserContent.body5":
        "Turnir koji nije označen kao završen automatski se označava kao završen 24 sata nakon najavljenog početka, ako u njemu u tom periodu nije bilo aktivnosti. Organizator može turnir i sam ručno da označi kao završen.",

    "terms.prohibitedConduct.heading": "Zabranjeno ponašanje",
    "terms.prohibitedConduct.body":
        "Zabranjeno je: unositi netačan, uvredljiv ili nezakonit sadržaj; zloupotrebljavati funkcionalnosti sajta (npr. automatizovano slanje zahteva, zaobilaženje bezbednosnih mera); neovlašćeno pristupati tuđim nalozima ili podacima; podnositi lažne ili zlonamerne prijave protiv drugih korisnika; kao i koristiti sajt u svrhe suprotne njegovoj nameni.",

    "terms.reportsAndBlocking.heading": "Prijave i blokiranje korisnika",
    "terms.reportsAndBlocking.body":
        "Korisnici mogu prijaviti turnir, par ili profil koji krši ove uslove, uz razlog i neobaveznu poruku, i blokirati druge korisnike. Prijave pregleda operater sajta i po potrebi preduzima odgovarajuće mere, uključujući gašenje naloga iz odeljka \"Gašenje naloga\". Isto važi za igrače u online igri belota.",

    "terms.onlineGame.heading": "Online igra belota",
    "terms.onlineGame.body1":
        "bela-turniri.com nudi i online igru belota, u okviru koje se rezultati partija i statistika čuvaju uz vaš nalog ili, ako igrate kao gost, uz anonimni identifikator uređaja.",
    "terms.onlineGame.body2":
        "Igra ne uključuje kupovine unutar aplikacije niti igranje za novac ili drugu imovinsku vrednost — igra se isključivo radi zabave i vođenja statistike.",
    "terms.onlineGame.body3":
        "Napuštanje partije u toku se beleži i smanjuje ocenu pouzdanosti (\"karma\") koju vide igrači za istim stolom. Zapis toka partije čuvamo 180 dana i možemo da ga pregledamo pri rešavanju prijava.",

    "terms.payments.heading": "Plaćanja",
    "terms.payments.body":
        "Aplikacija ne nudi kupovine unutar aplikacije niti igre za novac. Cenovnik pića i računi u okviru turnira služe isključivo za evidenciju potrošnje pića na mestu održavanja turnira i ne predstavljaju platnu transakciju unutar aplikacije.",

    "terms.ip.heading": "Intelektualna svojina",
    "terms.ip.body":
        "Naziv, logo, dizajn i izvorni kod sajta bela-turniri.com svojina su operatera sajta ili se koriste uz odgovarajuću dozvolu, i ne smeju se kopirati ili koristiti bez prethodne saglasnosti. Sadržaj koji korisnici unesu ostaje njihova svojina, uz pravo operatera da ga prikazuje u okviru usluge.",

    "terms.liability.heading": "Ograničenje odgovornosti",
    "terms.liability.body":
        "Usluga se pruža \"takva kakva jeste\" i \"onako kako je dostupna\", bez garancija bilo koje vrste. Operater sajta ne odgovara za štetu nastalu korišćenjem ili nemogućnošću korišćenja usluge, za netačne podatke koje unesu organizatori, niti za prekide rada prouzrokovane spoljnim uslugama (npr. Firebase, OpenStreetMap).",

    "terms.termination.heading": "Gašenje naloga",
    "terms.termination.body":
        "Zadržavamo pravo da obustavimo ili ukinemo pristup nalogu koji krši ove uslove, bez prethodne najave, posebno u slučaju zloupotrebe, unošenja nezakonitog sadržaja ili zlonamernog prijavljivanja drugih korisnika. Korisnik može sam obrisati svoj nalog putem opcije \"Brisanje naloga\" na stranici profila ili zatražiti brisanje putem kontakt obrasca.",

    "terms.governingLaw.heading": "Merodavno pravo",
    "terms.governingLaw.body":
        "Na ove uslove primenjuje se pravo Republike Hrvatske. Svi eventualni sporovi rešavaće se pred stvarno i mesno nadležnim sudom u Republici Hrvatskoj.",

    "terms.changes.heading": "Izmene uslova",
    "terms.changes.body":
        "Ove uslove možemo povremeno izmeniti. Ako nastavite da koristite sajt nakon objave izmena, smatra se da ste s njima saglasni; datum poslednje izmene naveden je na vrhu stranice.",

    "terms.contact.heading": "Kontakt",
    "terms.contact.body": "Za sva pitanja u vezi sa ovim uslovima obratite nam se putem kontakt obrasca.",

    // ═════════════════ AccountDeletionPage (/brisanje-racuna) ═════════════════
    "deletion.documentTitle": "Brisanje naloga — {site}",
    "deletion.documentDescription":
        "Kako obrisati korisnički nalog na {site}: koji se podaci brišu, šta ostaje i kako zatražiti brisanje bez instalirane aplikacije.",
    "deletion.title": "Brisanje naloga",
    "deletion.lastUpdated": "Poslednja izmena: 1. 12. 2026.",
    "deletion.intro":
        "Na ovoj stranici piše kako da obrišeš svoj korisnički nalog na {site}, koji se podaci pritom brišu, šta ostaje i zašto, i kako da zatražiš brisanje ako nemaš instaliranu aplikaciju.",

    "deletion.inApp.heading": "Brisanje u aplikaciji",
    "deletion.inApp.intro":
        "Nalog možeš obrisati sam, u svakom trenutku i bez pisanja nama:",
    "deletion.inApp.step1": "Prijavi se u aplikaciju.",
    "deletion.inApp.step2":
        "Otvori svoj profil i izaberi karticu \"Podešavanja\".",
    "deletion.inApp.step3":
        "Na dnu te kartice nalazi se odeljak \"Brisanje naloga\" — pritisni dugme \"Obriši nalog\".",
    "deletion.inApp.step4":
        "U prozoru za potvrdu upiši reč OBRIŠI i potvrdi. Brisanje se izvršava odmah i ne može se poništiti.",
    "deletion.inApp.apple":
        "Ako se prijavljuješ Apple ID-om, prilikom brisanja te još jednom tražimo Apple prijavu kako bismo kod Apple-a opozvali pristup aplikacije. Nalog tada nestaje i sa liste \"Prijava sa Apple-om\" u podešavanjima tvog uređaja.",

    "deletion.noApp.heading": "Brisanje bez aplikacije",
    "deletion.noApp.body1":
        "Isti postupak radi i u običnom veb-pregledaču, bez ikakve instalacije: otvori {origin}, prijavi se i prati korake iznad.",
    "deletion.noApp.linkLabel": "Prijavi se i otvori profil",
    "deletion.noApp.body2":
        "Ako više ne možeš da se prijaviš (izgubljen pristup e-pošti ili uređaju), pošalji nam zahtev putem kontakt obrasca i navedi e-poštu sa kojom je nalog otvoren. Zahtev rešavamo najkasnije u roku od 30 dana; pre brisanja možemo zatražiti potvrdu da je nalog zaista tvoj.",
    "deletion.noApp.contactLabel": "Zatraži brisanje putem kontakt obrasca",

    "deletion.deleted.heading": "Šta se briše",
    "deletion.deleted.item.profile":
        "Podaci profila — prikazano ime, broj telefona i država, profilna fotografija (uključujući datoteku na serveru), izabrani avatar, jezik i tema interfejsa.",
    "deletion.deleted.item.auth":
        "Prijava — korisnik u usluzi Firebase Authentication, dakle e-pošta i lozinka odnosno povezani Google ili Apple nalog. Kod Apple prijave dodatno opozivamo pristupni token kod Apple-a.",
    "deletion.deleted.item.gameName":
        "Ime za igru — ime koje se prikazuje za stolom u online belotu.",
    "deletion.deleted.item.push":
        "Push obaveštenja — sve pretplate pregledača i tokeni uređaja, pa obaveštenja odmah prestaju.",
    "deletion.deleted.item.blok":
        "Blok beležnica — sačuvana istorija rezultata, i na serveru i lokalno na uređaju sa kog brišeš.",
    "deletion.deleted.item.blocks":
        "Blokirani korisnici — lista se briše u oba smera.",
    "deletion.deleted.item.follows":
        "Praćeni turniri — spisak turnira koje pratiš.",
    "deletion.deleted.item.reliability":
        "Karma i zapisi o napuštanju partija u online belotu.",
    "deletion.deleted.item.pairPhone":
        "Kontakt broj telefona na svim parovima koje si prijavio.",
    "deletion.deleted.item.pairRequests":
        "Oglasi \"tražim para\" koje si objavio, zajedno sa imenom i kontakt brojem u njima.",
    "deletion.deleted.item.presets":
        "Sačuvani parovi i sačuvani šabloni cenovnika. Sačuvani par koji deliš sa suvlasnikom prelazi na njega, jer je i on upisao pola tog imena.",
    "deletion.deleted.item.device":
        "Podaci na uređaju sa kog brišeš — keš podataka, red čekanja za rad bez mreže i sačuvane konobarske sesije.",

    "deletion.kept.heading": "Šta ostaje i zašto",
    "deletion.kept.intro":
        "Brisanje je anonimizacija: osoba nestaje, a zajednička istorija igre ostaje netaknuta. Posle brisanja tvoje se ime nigde više ne prikazuje — umesto njega piše \"Obrisani korisnik\".",
    "deletion.kept.item.uid":
        "Prazan zapis naloga sa nasumičnim identifikatorom i adresom profila (slug). Zadržava se trajno: to je jedini način da stari linkovi na tvoj profil uredno prikažu \"stranica ne postoji\" umesto da tu adresu nasledi neko drugi čije se ime isto piše.",
    "deletion.kept.item.tournaments":
        "Turniri koje si organizovao i parovi koje si prijavio — bez tvog imena i broja telefona. Rezultati drugih igrača ne smeju se promeniti zato što si ti otišao.",
    "deletion.kept.item.gameResults":
        "Rezultati odigranih partija online belota, vezani za onaj prazan identifikator. Za stolom su četiri igrača i njihova statistika ne sme da se promeni.",
    "deletion.kept.item.reports":
        "Prijave sadržaja — čuvaju se dok se ne reše, jer je to upravo onaj zapis koji ne sme da nestane kada prijavljena strana obriše nalog.",
    "deletion.kept.item.contact":
        "Poruke poslate putem kontakt obrasca — IP adresu brišemo najkasnije 30 dana od prijema, a celu poruku najkasnije 12 meseci od prijema.",
    "deletion.kept.item.logs":
        "Serverski zapisi (IP adresa i identifikator zahteva) — kratkoročno, radi bezbednosti i otklanjanja problema.",
    "deletion.kept.item.guest":
        "Gostujući identitet, ako si pored naloga igrao i kao gost. On je zaseban i nije deo naloga koji brišeš, pa ostaje na uređaju; uklanjaš ga brisanjem podataka sajta odnosno deinstalacijom aplikacije.",

    "deletion.timing.heading": "Kada se brisanje izvršava",
    "deletion.timing.body":
        "Brisanje pokrenuto u aplikaciji izvršava se odmah, u okviru istog zahteva — nema perioda čekanja i nema mogućnosti povraćaja. Rezervne kopije baze čuvaju se najviše 14 dana i u tom roku se automatski prepisuju, pa obrisani podaci nestaju i iz njih.",

    "deletion.more.heading": "Više informacija",
    "deletion.more.body":
        "Potpun spisak podataka koje prikupljamo, svrhe i pravni osnov obrade i tvoja prava opisani su u politici privatnosti.",
    "deletion.more.privacyLabel": "Politika privatnosti",

    // ═══════════════════════ RulesPage (/pravila) ═══════════════════════
    "rules.documentTitle": "Pravila belota — bela-turniri.com",
    "rules.documentDescription": "Ujednačena pravila belota za turnire: igra do 1001, deljenje, zvanja, prekršaji i kazne, trajanje kola i ponašanje za stolom.",
    "rules.printNotice": "Uplatom kotizacije svaki igrač potvrđuje ova pravila.",
    "rules.edit": "Uredi",
    "rules.print": "Štampaj",
    "rules.download": "Preuzmi",
    "rules.downloading": "Pripremam PDF…",
    "rules.downloadFailed": "PDF nije moguće napraviti",
    "rules.downloaded": "PDF je preuzet",
    "rules.tournament.title": "Pravila turnira",
    "rules.tournament.intro": "Pravila koja važe na ovom turniru. Organizator je mogao da izmeni opšta pravila belota.",
    "rules.decl.off": "Na ovom turniru zvanja ne važe.",
    "rules.decl.belaOnly": "Na ovom turniru važi samo bela (20 poena).",
    "rules.title": "Pravila belota",
    "rules.intro": "Ujednačena pravila za turnire u belotu, sastavljena iz pravilnika više hrvatskih turnira. Organizator može odrediti drugačije: tada važe pravila tog turnira.",
    "rules.glance.target": "Partija do",
    "rules.glance.targetValue": "1001",
    "rules.glance.match": "Meč",
    "rules.glance.matchValue.one": "{n} dobijena",
    "rules.glance.matchValue.two": "{n} dobijene",
    "rules.glance.matchValue.few": "{n} dobijene",
    "rules.glance.matchValue.other": "{n} dobijenih",
    "rules.glance.end": "Igra se na",
    "rules.glance.endProlaz": "Prolaz",
    "rules.glance.endDosta": "Dosta",
    "rules.glance.declarations": "Zvanja",
    "rules.glance.declarationsYes": "Važe",
    "rules.glance.declarationsNo": "Bez zvanja",
    "rules.glance.bela": "Bela",
    "rules.glance.belaYes": "Da",
    "rules.glance.belaNo": "Ne",
    "rules.glance.round": "Kolo",
    "rules.glance.roundValue": "{minutes} min",
    "rules.glance.direction": "Deljenje",
    "rules.glance.directionValue": "Ulevo",
    "rules.glance.directionValueRight": "Udesno",
    "rules.game.heading": "Igra i bodovanje",
    "rules.game.1": "Partija se igra do {target}, na prolaz: deljenje se uvek odigra do kraja, svih osam štihova, pa se tek onda sabira.",
    "rules.game.1.dosta": "Partija se igra do {target}, na dosta: partija je gotova čim neki par dostigne ili pređe {target}.",
    "rules.game.2.dosta": "Par koji prvi dostigne ili pređe {target} pobeđuje u partiji.",
    "rules.game.2": "Ako oba para pređu {target}, pobeđuje par sa više poena. Ako imaju jednako, igra se još jedno deljenje, po redu.",
    "rules.game.3": "Meč se igra na {games}.",
    "rules.matchGames.one": "{n} dobijenu partiju",
    "rules.matchGames.two": "{n} dobijene partije",
    "rules.matchGames.few": "{n} dobijene partije",
    "rules.matchGames.other": "{n} dobijenih partija",
    "rules.game.4": "Poslednji igrač na redu obavezan je da zove aduta (mus).",
    "rules.game.5": "Kod jednakog broja poena (81:81) par koji je zvao aduta pada: igra se piše protivniku.",
    "rules.game.6": "Štihovi se igraju do kraja i svaki se uzima sa stola. Gledanje odigranih štihova nije dozvoljeno.",
    "rules.deal.heading": "Deljenje karata",
    "rules.deal.1": "Prvog delioca određuje dizanje karata: deli par koji je digao veću kartu.",
    "rules.deal.2": "Karte se dele ulevo, u smeru kazaljke na satu: svakom igraču po tri karte u dva kruga, a po dve karte ostaju u talonu.",
    "rules.deal.2.right": "Karte se dele udesno, suprotno od smera kazaljke na satu: svakom igraču po tri karte u dva kruga, a po dve karte ostaju u talonu.",
    "rules.deal.3": "Novu partiju deli sledeći igrač po redu posle onoga koji je prvi delio u prethodnoj.",
    "rules.deal.3.winner": "Novu partiju deli par koji je pobedio u prethodnoj.",
    "rules.deal.4": "Karte se podižu tek kad su sve podeljene, i to tek kad igrač dođe na red za zvanje aduta.",
    "rules.deal.5": "Igrač koji kaže „dalje” spušta karte na sto. Karte se ne preslažu i talon se ne gleda dok adut nije zvan.",
    "rules.deal.6": "Pogrešno deljenje nije kazna, nego ponovno mešanje. Ako isti igrač pogreši dva puta zaredom, protivniku se piše 162.",
    "rules.trump.heading": "Zvanje aduta",
    "rules.trump.1": "Adut se najavljuje zvaničnim nazivom boje. Ko ga najavi drugačije, dobija opomenu.",
    "rules.trump.suit.herc": "Herc / Srce",
    "rules.trump.suit.karo": "Karo / Bundeva",
    "rules.trump.suit.pik": "Pik / List",
    "rules.trump.suit.tref": "Tref / Žir",
    "rules.decl.heading": "Zvanja",
    "rules.decl.table.what": "Zvanje",
    "rules.decl.table.points": "Poeni",
    "rules.decl.v.seq3": "Tri karte u nizu",
    "rules.decl.v.seq4": "Četiri karte u nizu",
    "rules.decl.v.seq5": "Pet ili više karata u nizu",
    "rules.decl.v.four100": "Četiri desetke, dame, kralja ili keca",
    "rules.decl.v.four9": "Četiri devetke",
    "rules.decl.v.fourJ": "Četiri dečka",
    "rules.decl.v.bela": "Bela (kralj i dama u adutu)",
    "rules.decl.v.belot": "Belot (osam karata u nizu)",
    "rules.decl.v.belotValue": "Partija",
    "rules.decl.1": "Četiri sedmice i četiri osmice nisu zvanje.",
    "rules.decl.2": "Četiri iste karte jače su od niza od pet karata. Četiri desetke jače su od četiri dame ili četiri kralja.",
    "rules.decl.3": "Vezano zvanje važi. Belot važi u svakoj boji i donosi celu partiju.",
    "rules.decl.4": "Igrač koji prvi igra pita da li neko ima zvanje. Igrači se javljaju po redu i govore samo visinu: 20, 50, 100, 150 ili 200.",
    "rules.decl.5": "Ako više igrača ima istu visinu, po redu govore do koje karte im ide zvanje. Igrač sa slabijim zvanjem to ne govori.",
    "rules.decl.6": "Četiri iste karte vredne 100 najavljuju se kao „100”, bez govorenja o kojim kartama je reč.",
    "rules.decl.7": "Važi samo prvo najavljeno zvanje: nema naknadnog prijavljivanja većeg. Zvanje pokazuje igrač sa najjačim zvanjem, po mogućnosti složeno po skali.",
    "rules.decl.8": "Belu je obavezno najaviti rečju „bela”. Reći „od bele” uz drugu kartu nije obavezno.",
    "rules.foul.heading": "Prekršaji i kazne",
    "rules.foul.intro": "„Pisanje partije” znači da se protivniku upisuju svi poeni tog deljenja (162) i sva zvanja. Partija se nastavlja.",
    "rules.foul.table.what": "Prekršaj",
    "rules.foul.table.penalty": "Kazna",
    "rules.foul.penalty.deal": "Pisanje partije",
    "rules.foul.penalty.warningDeal": "Opomena, zatim pisanje partije",
    "rules.foul.penalty.warning": "Opomena",
    "rules.foul.penalty.redeal": "Ponovno mešanje",
    "rules.foul.penalty.162": "162 protivniku",
    "rules.foul.penalty.expel": "Izbacivanje sa turnira",
    "rules.foul.d.1": "Nepoštovanje boje ili ibera",
    "rules.foul.d.2": "Igranje pre reda",
    "rules.foul.d.3": "Pokazana karta ili karta koja ispadne licem nagore",
    "rules.foul.d.4": "Gledanje ili dizanje talona pre reda",
    "rules.foul.d.5": "Dizanje karata pre reda",
    "rules.foul.d.6": "„Dalje” na musu, kad je igrač obavezan da zove",
    "rules.foul.d.7": "Bacanje karata na sto pre kraja deljenja",
    "rules.foul.d.8": "Pokazivanje zvanja koje nije najavljeno",
    "rules.foul.d.9": "Najava zvanja preko reda uz kartu do koje ide",
    "rules.foul.d.10": "Učestalo sumnjivo preslaganje karata",
    "rules.foul.w.1": "Najava zvanja preko reda, bez visine",
    "rules.foul.w.2": "Nezvaničan naziv aduta",
    "rules.foul.r.1": "Pogrešno deljenje",
    "rules.foul.r.2": "Pogrešno deljenje dva puta zaredom",
    "rules.tour.heading": "Tok turnira",
    "rules.tour.1": "Jedno kolo traje najviše {minutes} minuta. Parovi sedaju za sto i počinju tek kad organizator da znak.",
    "rules.tour.2": "Organizator najavljuje poslednje deljenje. Deljenje koje je već podeljeno igra se do kraja, bez obzira na istek vremena.",
    "rules.tour.3": "Po isteku vremena prvo se gledaju dobijene partije. Kod 1:1 pobeđuje par koji ima više poena u trećoj partiji.",
    "rules.tour.4": "Odugovlačenje igre, mešanja ili deljenja prvo se opominje, a zatim kažnjava diskvalifikacijom bez povraćaja kotizacije.",
    "rules.tour.5": "Parovi se za svako kolo izvlače nasumično. Isti par može biti slobodan najviše jedno kolo.",
    "rules.tour.6": "Posle meča oba para zajedno dolaze do zapisničkog stola, a pobednik prijavljuje rezultat.",
    "rules.conduct.heading": "Ponašanje za stolom",
    "rules.conduct.1": "Svađa i galama nisu dozvoljene: prvo opomena, a zatim izbacivanje sa turnira bez povraćaja kotizacije.",
    "rules.conduct.2": "Svako dogovaranje i varanje kažnjava se izbacivanjem sa turnira.",
    "rules.conduct.3": "Kibiceri ne smeju da komentarišu igru niti da razgovaraju sa igračima.",
}
