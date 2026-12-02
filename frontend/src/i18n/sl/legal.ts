import type { LegalDict } from "../hr/legal"

/* Slovenian `legal`. Typed as the Croatian namespace, so a dropped or
   misspelled key fails `tsc` instead of silently falling back at runtime.
   Full translation of the Privacy/Terms prose — not a stub — reviewed for
   sense against the Croatian source paragraph by paragraph. Should still
   get a native-speaker legal review before being treated as final. */

export const legal: LegalDict = {
    // ═══════════════════════ PrivacyPage (/privatnost) ═══════════════════════
    "privacy.documentTitle": "Pravilnik o zasebnosti — bela-turniri.com",
    "privacy.documentDescription":
        "Pravilnik o zasebnosti strani bela-turniri.com: katere podatke zbiramo, zakaj jih obdelujemo in katere pravice imate.",
    "privacy.title": "Pravilnik o zasebnosti",
    "privacy.lastUpdated": "Zadnja sprememba: 1. 12. 2026.",
    "privacy.intro":
        "Ta dokument opisuje, katere osebne podatke zbiramo prek strani bela-turniri.com in naših mobilnih aplikacij, za katere namene jih obdelujemo in katere pravice imate v zvezi z njimi.",

    "privacy.controller.heading": "Upravljavec podatkov",
    "privacy.controller.body":
        "Upravljavec osebnih podatkov, zbranih prek te strani, je lastnik strani bela-turniri.com. Za vsa vprašanja, zahteve ali pritožbe v zvezi z obdelavo osebnih podatkov nas kontaktirajte prek kontaktnega obrazca.",

    "privacy.dataCollected.heading": "Katere podatke zbiramo",
    "privacy.dataCollected.intro":
        "V okviru delovanja strani in mobilnih aplikacij zbiramo in obdelujemo naslednje kategorije podatkov:",
    "privacy.dataCollected.item.account":
        "Podatki o računu — prek storitve Firebase Authentication se prijavite z e-pošto in geslom, z računom Google ali (na napravah iOS) z Apple ID-jem; shranjujemo vaš e-naslov, ime in enolični identifikator uporabnika (UID).",
    "privacy.dataCollected.item.profile":
        "Podatki profila — javno prikazano ime, spletni naslov profila (slug), neobvezna telefonska številka in država, neobvezna profilna fotografija, neobvezen izbran risan avatar, uporabniško ime za online belo, izbrani jezik in tema vmesnika. Spletni naslov profila se ustvari samodejno iz dela vaše e-pošte pred znakom @ in je javno viden v povezavi do profila. Telefonsko številko vidite samo vi, razen če sami vklopite njen prikaz prijavljenim uporabnikom, ki odprejo vaš profil.",
    "privacy.dataCollected.item.tournament":
        "Podatki o turnirjih — naziv turnirja, plakat, lokacija in cenik, ki jih vnese organizator, ter imena parov. Anonimna prijava para (brez prijave v račun) zbere tudi kontaktno telefonsko številko, ki je vidna izključno organizatorju turnirja, ter ustvari enolično povezavo za prevzem (claim link) tega para. Upravljavec strani lahko tudi sam vnese javno napovedan turnir na podlagi javno objavljenega plakata, skupaj s kontaktnimi podatki, navedenimi na tem plakatu; organizator lahko prek kontaktnega obrazca zahteva prevzem takega turnirja ali njegovo odstranitev.",
    "privacy.dataCollected.item.follows":
        "Spremljani turnirji — če označite, da spremljate turnir, se ta seznam shrani ob vašem računu, da so spremljani turnirji na vrhu seznama in na profilu. Seznam vidite samo vi; organizator ne vidi, kdo spremlja njegov turnir.",
    "privacy.dataCollected.item.media":
        "Fotografije in plakati — plakati turnirjev in profilne slike so shranjeni v storitvi za shranjevanje datotek Cloudflare R2 (Cloudflare, Inc.), v zasebnem vsebniku, prikazujejo pa se prek našega strežnika.",
    "privacy.dataCollected.item.location":
        "Lokacija naprave — funkcija \"turnirji v bližini\" na vašo zahtevo pridobi okvirno (mestno) lokacijo vaše naprave in jo uporabi izključno lokalno, na napravi, za razvrščanje in filtriranje seznama turnirjev; ta lokacija se nikoli ne pošlje na naš strežnik.",
    "privacy.dataCollected.item.addressSearch":
        "Iskanje naslova — ko organizator vnese naslov turnirja, se vneseno besedilo naslova pošlje ponudniku storitve iskanja naslovov: Google Places (kadar ga upravljavec omogoči) ali javni storitvi OpenStreetMap Nominatim.",
    "privacy.dataCollected.item.mapTiles":
        "Zemljevid — sličice zemljevida (map tiles) se pridobivajo od storitev CARTO ali OpenFreeMap; vsaka taka zahteva tema storitvama razkrije približno prikazano območje zemljevida in vaš naslov IP.",
    "privacy.dataCollected.item.push":
        "Potisna obvestila — če dovolite prejemanje obvestil, shranimo tehnično naročnino: naslov (endpoint) naročnine Web Push v brskalniku oziroma žeton naprave storitve Firebase Cloud Messaging (FCM) v mobilnih aplikacijah, med online igro pa tudi žeton za Live Activity (iOS) oziroma Android Live Update. Žeton izbrišemo, ko izklopite obvestila, ko strežnik pošiljatelja sporoči, da žeton ni več veljaven, ali ob izbrisu računa. Na napravah Huawei brez Googlovih storitev se namesto FCM uporablja Huawei Push Kit.",
    "privacy.dataCollected.item.game":
        "Podatki o igri — dostopne kode natakarjev, računi za pijačo in rezultati srečanj, ki jih med turnirjem vnašajo organizatorji in natakarji.",
    "privacy.dataCollected.item.onlineGame":
        "Online bela — če igrate online belo, se rezultati partij in statistika shranjujejo skupaj z vašim računom. Če igrate kot gost, se dodeli anonimni identifikator, ki se shrani lokalno v brskalniku, na napravah iOS pa v sistemu Keychain, da identifikator preživi ponovno namestitev aplikacije. Ime, ki ga uporabljate v igri, lahko spremenite največ enkrat na 7 dni. Ob partiji shranimo tudi zapis njenega poteka (odigrane karte), ki ga hranimo 180 dni zaradi reševanja prijav in odpravljanja težav, ter zapise o zapuščanju partij, iz katerih se izračuna ocena zanesljivosti (\"karma\"), vidna igralcem za isto mizo. Beležimo tudi tehnične dogodke igre (odprtje sobe, začetek, konec ali prekinitev partije) zaradi spremljanja delovanja storitve.",
    "privacy.dataCollected.item.analytics":
        "Analitika — orodje Google Analytics 4 uporabljamo izključno na spletni strani bela-turniri.com, in sicer šele po vaši privolitvi prek pasice za soglasje; analitike ne uporabljamo v mobilnih aplikacijah.",
    "privacy.dataCollected.item.logs":
        "Dnevniki strežnika — strežnik beleži naslov IP in identifikator zahteve (request ID) zaradi varnosti in odpravljanja težav.",
    "privacy.dataCollected.item.device":
        "Podatki na napravi — lokalna shramba (localStorage) in predpomnilnik za delovanje brez povezave se hranita izključno na vaši napravi.",
    "privacy.dataCollected.item.contactForm":
        "Kontaktni obrazec — ime, e-pošta, zadeva, sporočilo in vaš naslov IP. Naslov IP izbrišemo najpozneje 30 dni od prejema sporočila, celotno sporočilo pa najpozneje 12 mesecev od prejema. Sporočilo se upravljavcu strani posreduje po e-pošti prek storitve Resend.",
    "privacy.dataCollected.item.reports":
        "Prijave in blokade — ko prijavite turnir, par ali profil, shranimo razlog prijave, vaše neobvezno sporočilo ter identifikator vašega računa kot vložnika prijave, dokler prijava ni rešena. Blokada drugega uporabnika se shrani skupaj z vašim računom zaradi uveljavljanja blokade; prijave pregleduje upravljavec strani.",

    "privacy.purpose.heading": "Namen in pravna podlaga obdelave",
    "privacy.purpose.body1":
        "Podatke obdelujemo za izvajanje storitve, ki ste jo zahtevali (izvajanje pogodbe) — prijavo, organizacijo in spremljanje turnirjev v beli, prijavo parov, spremljanje rezultatov in računov za pijačo ter igranje online bele.",
    "privacy.purpose.body2":
        "Potisna obvestila in analitika se obdelujejo na podlagi vaše privolitve, ki jo lahko kadar koli prekličete.",
    "privacy.purpose.body3":
        "Dnevniki strežnika in varnostni ukrepi temeljijo na našem zakonitem interesu za varnost in stabilno delovanje strani.",
    "privacy.purpose.body4":
        "Obdelavo prijav in blokad uporabnikov utemeljujemo na našem zakonitem interesu za varnost skupnosti in preprečevanje zlorab.",

    "privacy.recipients.heading": "Kdo ima dostop do podatkov",
    "privacy.recipients.body1":
        "Za avtentikacijo uporabljamo Firebase Authentication (Google Ireland Ltd. / Google LLC) ter, na napravah iOS, Apple Sign in (Apple Inc.); ta ponudnika podatke o prijavi obdelujeta v skladu s svojima pravilnikoma o zasebnosti.",
    "privacy.recipients.body2":
        "Za iskanje in geokodiranje naslovov glede na nastavitve uporabljamo Google Places (Google Ireland Ltd. / Google LLC) ali javno storitev OpenStreetMap Nominatim; tema storitvama pošljemo izključno vneseno besedilo naslova, brez drugih osebnih podatkov.",
    "privacy.recipients.body3":
        "Za prikaz zemljevida uporabljamo ponudnika sličic zemljevida CARTO ali OpenFreeMap, ki jima ob vsakem prikazu zemljevida razkrijemo vaš naslov IP in približno prikazano območje.",
    "privacy.recipients.body4":
        "Za pošiljanje potisnih obvestil uporabljamo standardne storitve brskalnika (Web Push), Firebase Cloud Messaging (Google) ter, za iOS Live Activity in Android Live Update, ustrezne sisteme proizvajalca naprave oziroma operacijskega sistema. Na napravah Huawei se obvestila pošiljajo prek storitve Huawei Push Kit (Huawei).",
    "privacy.recipients.body5":
        "Stran gostuje na strežniku, ki ga upravlja upravljavec strani; podatkov ne prodajamo niti jih ne posredujemo tretjim osebam v trženjske namene.",
    "privacy.recipients.body7":
        "Fotografije in plakate shranjujemo v storitvi Cloudflare R2 (Cloudflare, Inc.), sporočila iz kontaktnega obrazca pa upravljavcu posredujemo po e-pošti prek storitve Resend (Resend, Inc.). Ti ponudniki podatke obdelujejo kot obdelovalci, v našem imenu.",
    "privacy.recipients.body6":
        "Javne strani turnirjev in profilov igralcev so dostopne vsem na internetu in jih lahko indeksirajo iskalniki (npr. Google) — objavite le podatke, ki jih želite narediti javne.",

    "privacy.retention.heading": "Kako dolgo hranimo podatke",
    "privacy.retention.body":
        "Podatke hranimo, dokler je vaš račun aktiven oziroma dokler obstaja upravičen namen za njihovo hrambo (npr. zgodovina turnirjev). Po izbrisu računa ali na vašo zahtevo osebne podatke izbrišemo ali anonimiziramo v razumnem roku, razen če daljšo hrambo zahteva zakon.",
    "privacy.retention.body2":
        "Izjeme z natančno določenimi roki: naslov IP s kontaktnega obrazca izbrišemo najpozneje 30 dni od prejema sporočila, celotno sporočilo pa najpozneje 12 mesecev od prejema; prijave uporabnikov hranimo, dokler niso rešene. Zapis poteka partije online bele hranimo 180 dni.",

    "privacy.accountDeletion.heading": "Brisanje računa",
    "privacy.accountDeletion.body1":
        "Brisanje računa lahko kadar koli sprožite sami, na strani profila prek možnosti \"Brisanje računa\".",
    "privacy.accountDeletion.body2":
        "Brisanje je anonimizacija: odstranimo podatke profila, fotografijo, telefonsko številko, nastavitve, shranjeno zgodovino Blok beležke rezultatov in potisne naročnine, vaš račun Firebase pa se izbriše. Izbriše se tudi seznam spremljanih turnirjev.",
    "privacy.accountDeletion.body3":
        "Turnirji, ki ste jih organizirali, in rezultati, pri katerih so sodelovali drugi igralci, se ohranijo, z oznako \"Izbrisani uporabnik\" namesto vašega imena — ker morajo podatki in zgodovina turnirjev drugih igralcev ostati nedotaknjeni.",

    "privacy.accountDeletion.pageLink": "Podrobna navodila in seznam podatkov: Izbris računa",

    "privacy.rights.heading": "Vaše pravice",
    "privacy.rights.body1":
        "Imate pravico do dostopa, popravka in izbrisa svojih osebnih podatkov, kot tudi do omejitve obdelave, ugovora nanjo in prenosljivosti podatkov.",
    "privacy.rights.body2":
        "Večino podatkov lahko sami pregledate in spremenite v nastavitvah profila, račun pa izbrišete prek možnosti \"Brisanje računa\" na strani profila. Za druge zahteve nas kontaktirajte prek kontaktnega obrazca.",
    "privacy.rights.body3":
        "Če menite, da obdelava vaših podatkov ni skladna s predpisi, imate pravico vložiti pritožbo pri pristojnem nadzornem organu za varstvo osebnih podatkov.",

    "privacy.cookies.heading": "Piškotki in lokalna shramba",
    "privacy.cookies.body1":
        "Stran uporablja lokalno shrambo brskalnika (localStorage) za pomnjenje nastavitev (jezik, tema) in predpomnjenje podatkov zaradi hitrejšega delovanja ter delnega delovanja brez internetne povezave.",
    "privacy.cookies.body2":
        "Analitične piškotke (Google Analytics 4) namestimo izključno na spletni strani, šele po vaši privolitvi prek pasice za soglasje; svojo izbiro lahko kadar koli spremenite. Mobilne aplikacije ne uporabljajo analitike niti piškotkov.",

    "privacy.children.heading": "Otroci",
    "privacy.children.body":
        "Vsebina storitve je primerna za vse starosti (4+). Račun lahko samostojno odprejo osebe, stare 16 let ali več; mlajši račun odprejo s privolitvijo staršev ali skrbnika. Igranje kot gost, brez računa, nima starostne omejitve.",

    "privacy.changes.heading": "Spremembe pravilnika o zasebnosti",
    "privacy.changes.body":
        "Ta pravilnik o zasebnosti lahko občasno posodobimo. O pomembnejših spremembah bomo uporabnike obvestili na tej strani; datum zadnje spremembe je naveden na vrhu strani.",

    // ═══════════════════════ TermsPage (/uvjeti) ═══════════════════════
    "terms.documentTitle": "Pogoji uporabe — bela-turniri.com",
    "terms.documentDescription": "Pogoji uporabe strani bela-turniri.com.",
    "terms.title": "Pogoji uporabe",
    "terms.lastUpdated": "Zadnja sprememba: 1. 12. 2026.",
    "terms.intro":
        "Z uporabo strani bela-turniri.com in naših mobilnih aplikacij sprejemate te pogoje uporabe. Če se z njimi ne strinjate, storitve prosimo ne uporabljajte.",

    "terms.service.heading": "Opis storitve",
    "terms.service.body":
        "bela-turniri.com je brezplačna platforma za organizacijo turnirjev v beli: prijavo in pregled turnirjev, prijavo parov, žrebanje krogov, vnos rezultatov, obračun pijače, javne profile igralcev in online igro bele. Storitev vključuje tudi spremljanje izbranih turnirjev in Blok beležnico za vodenje rezultatov.",

    "terms.accounts.heading": "Računi",
    "terms.accounts.body1":
        "Za posamezna dejanja (npr. ustvarjanje turnirja, prijavo para) je potreben uporabniški račun prek prijave Firebase (e-pošta in geslo, račun Google ali, na napravah iOS, Apple ID).",
    "terms.accounts.body2":
        "Odgovorni ste za točnost podatkov, ki jih vnesete, in za varovanje dostopnih podatkov svojega računa.",
    "terms.accounts.body3":
        "Svoj račun lahko kadar koli izbrišete prek možnosti \"Brisanje računa\" na strani profila; kaj se pri tem zgodi z vašimi podatki, je opisano v Pravilniku o zasebnosti.",

    "terms.organiserContent.heading": "Vsebina, ki jo vnašajo organizatorji",
    "terms.organiserContent.body1":
        "Organizatorji turnirjev samostojno vnašajo podatke o turnirju, parih, kontaktnih osebah in lokaciji ter v celoti odgovarjajo za točnost, zakonitost in ažurnost teh podatkov.",
    "terms.organiserContent.body2":
        "Če organizator vnaša osebne podatke tretjih oseb (npr. imena in telefonske številke igralcev ali kontaktnih oseb), mora zanje predhodno pridobiti njihovo privolitev in jih obvestiti o obdelavi teh podatkov v skladu s predpisi o varstvu osebnih podatkov.",
    "terms.organiserContent.body3":
        "Kontaktna telefonska številka, vnesena ob anonimni prijavi para, je vidna izključno organizatorju turnirja.",
    "terms.organiserContent.body4":
        "Upravljavec strani lahko tudi sam objavi javno napovedan turnir na podlagi javno objavljenega plakata. Organizator takega turnirja lahko zahteva, da se turnir prenese na njegov račun ali da se odstrani.",
    "terms.organiserContent.body5":
        "Turnir, ki ni označen kot končan, se samodejno označi kot končan 24 ur po napovedanem začetku, če v njem v tem času ni bilo dejavnosti. Organizator lahko turnir tudi sam ročno označi kot končan.",

    "terms.prohibitedConduct.heading": "Prepovedano ravnanje",
    "terms.prohibitedConduct.body":
        "Prepovedano je: vnašati netočne, žaljive ali nezakonite vsebine; zlorabljati funkcionalnosti strani (npr. avtomatizirano pošiljanje zahtev, izogibanje varnostnim ukrepom); nepooblaščeno dostopati do tujih računov ali podatkov; vlagati lažne ali zlonamerne prijave zoper druge uporabnike; ter uporabljati stran v namene, ki nasprotujejo njenemu namenu.",

    "terms.reportsAndBlocking.heading": "Prijave in blokiranje uporabnikov",
    "terms.reportsAndBlocking.body":
        "Uporabniki lahko prijavijo turnir, par ali profil, ki krši te pogoje, z navedbo razloga in neobveznim sporočilom, ter blokirajo druge uporabnike. Prijave pregleduje upravljavec strani in po potrebi sprejme ustrezne ukrepe, vključno z ukinitvijo računa iz razdelka \"Ukinitev računa\". Enako velja za igralce v online igri bele.",

    "terms.onlineGame.heading": "Online igra bele",
    "terms.onlineGame.body1":
        "bela-turniri.com ponuja tudi online igro bele, v okviru katere se rezultati partij in statistika shranjujejo skupaj z vašim računom ali, če igrate kot gost, z anonimnim identifikatorjem naprave.",
    "terms.onlineGame.body2":
        "Igra ne vključuje nakupov znotraj aplikacije niti igranja za denar ali drugo premoženjsko vrednost — igra se izključno za zabavo in vodenje statistike.",
    "terms.onlineGame.body3":
        "Zapustitev partije v teku se zabeleži in zniža oceno zanesljivosti (\"karma\"), ki jo vidijo igralci za isto mizo. Zapis poteka partije hranimo 180 dni in ga lahko pregledamo pri reševanju prijav.",

    "terms.payments.heading": "Plačila",
    "terms.payments.body":
        "Aplikacija ne ponuja nakupov znotraj aplikacije niti iger za denar. Cenik pijače in računi v okviru turnirja služijo izključno evidenci porabe pijače na kraju izvedbe turnirja in ne predstavljajo plačilne transakcije znotraj aplikacije.",

    "terms.ip.heading": "Intelektualna lastnina",
    "terms.ip.body":
        "Ime, logotip, oblikovanje in izvorna koda strani bela-turniri.com so last upravljavca strani ali so uporabljeni z ustreznim dovoljenjem ter jih ni dovoljeno kopirati ali uporabljati brez predhodne privolitve. Vsebina, ki jo vnesejo uporabniki, ostaja v njihovi lasti, upravljavec pa ima pravico, da jo prikazuje v okviru storitve.",

    "terms.liability.heading": "Omejitev odgovornosti",
    "terms.liability.body":
        "Storitev je na voljo \"takšna, kot je\" in \"kot je dosegljiva\", brez kakršnihkoli jamstev. Upravljavec strani ne odgovarja za škodo, nastalo zaradi uporabe ali nezmožnosti uporabe storitve, netočnih podatkov, ki jih vnesejo organizatorji, niti za prekinitve delovanja, ki jih povzročijo zunanje storitve (npr. Firebase, OpenStreetMap).",

    "terms.termination.heading": "Ukinitev računa",
    "terms.termination.body":
        "Pridržujemo si pravico, da začasno ali trajno onemogočimo dostop do računa, ki krši te pogoje, brez predhodnega obvestila, zlasti v primeru zlorabe, vnosa nezakonite vsebine ali zlonamernega prijavljanja drugih uporabnikov. Uporabnik lahko sam izbriše svoj račun prek možnosti \"Brisanje računa\" na strani profila ali zahteva izbris prek kontaktnega obrazca.",

    "terms.governingLaw.heading": "Pravo, ki se uporablja",
    "terms.governingLaw.body":
        "Za te pogoje se uporablja pravo Republike Hrvaške. Vsak morebiten spor bo reševalo stvarno in krajevno pristojno sodišče v Republiki Hrvaški.",

    "terms.changes.heading": "Spremembe pogojev",
    "terms.changes.body":
        "Te pogoje lahko občasno spremenimo. Če stran uporabljate tudi po objavi sprememb, se šteje, da se z njimi strinjate; datum zadnje spremembe je naveden na vrhu strani.",

    "terms.contact.heading": "Kontakt",
    "terms.contact.body": "Za vsa vprašanja v zvezi s temi pogoji nas kontaktirajte prek kontaktnega obrazca.",

    // ═════════════════ AccountDeletionPage (/brisanje-racuna) ═════════════════
    "deletion.documentTitle": "Izbris računa — {site}",
    "deletion.documentDescription":
        "Kako izbrisati uporabniški račun na {site}: kateri podatki se izbrišejo, kaj ostane in kako zahtevati izbris brez nameščene aplikacije.",
    "deletion.title": "Izbris računa",
    "deletion.lastUpdated": "Zadnja sprememba: 1. 12. 2026.",
    "deletion.intro":
        "Na tej strani piše, kako izbrisati svoj uporabniški račun na {site}, kateri podatki se pri tem izbrišejo, kaj ostane in zakaj ter kako zahtevati izbris, če aplikacije nimate nameščene.",

    "deletion.inApp.heading": "Izbris v aplikaciji",
    "deletion.inApp.intro":
        "Račun lahko izbrišeš sam, kadar koli in ne da bi nam pisal:",
    "deletion.inApp.step1": "Prijavi se v aplikacijo.",
    "deletion.inApp.step2":
        "Odpri svoj profil in izberi zavihek \"Nastavitve\".",
    "deletion.inApp.step3":
        "Na dnu tega zavihka je razdelek \"Izbris računa\" — pritisni gumb \"Izbriši račun\".",
    "deletion.inApp.step4":
        "V oknu za potrditev vpiši besedo IZBRIŠI in potrdi. Izbris se izvede takoj in ga ni mogoče razveljaviti.",
    "deletion.inApp.apple":
        "Če se prijavljaš z Apple ID-jem, te pri izbrisu še enkrat vprašamo za prijavo z Applom, da Applu prekličemo dostop aplikacije. Račun takrat izgine tudi s seznama \"Prijava z Applom\" v nastavitvah tvoje naprave.",

    "deletion.noApp.heading": "Izbris brez aplikacije",
    "deletion.noApp.body1":
        "Isti postopek deluje tudi v običajnem spletnem brskalniku, brez kakršne koli namestitve: odpri {origin}, prijavi se in sledi korakom zgoraj.",
    "deletion.noApp.linkLabel": "Prijavi se in odpri profil",
    "deletion.noApp.body2":
        "Če se ne moreš več prijaviti (izgubljen dostop do e-pošte ali naprave), nam pošlji zahtevo prek kontaktnega obrazca in navedi e-pošto, s katero je bil račun odprt. Zahtevo rešimo najpozneje v 30 dneh; pred izbrisom lahko zahtevamo potrditev, da je račun res tvoj.",
    "deletion.noApp.contactLabel": "Zahtevaj izbris prek kontaktnega obrazca",

    "deletion.deleted.heading": "Kaj se izbriše",
    "deletion.deleted.item.profile":
        "Podatki profila — prikazano ime, telefonska številka in država, profilna fotografija (vključno z datoteko na strežniku), izbrani avatar, jezik in tema vmesnika.",
    "deletion.deleted.item.auth":
        "Prijava — uporabnik v storitvi Firebase Authentication, torej e-pošta in geslo oziroma povezani Google ali Apple račun. Pri prijavi z Applom dodatno prekličemo dostopni žeton pri Applu.",
    "deletion.deleted.item.gameName":
        "Ime za igro — ime, ki je prikazano za mizo v spletni beli.",
    "deletion.deleted.item.push":
        "Potisna obvestila — vse naročnine brskalnika in žetoni naprav, zato obvestila takoj prenehajo.",
    "deletion.deleted.item.blok":
        "Blok beležka — shranjena zgodovina rezultatov, tako na strežniku kot lokalno na napravi, s katere brišeš.",
    "deletion.deleted.item.blocks":
        "Blokirani uporabniki — seznam se izbriše v obe smeri.",
    "deletion.deleted.item.follows":
        "Spremljani turnirji — seznam turnirjev, ki jih spremljaš.",
    "deletion.deleted.item.reliability":
        "Karma in zapisi o zapuščanju partij v spletni beli.",
    "deletion.deleted.item.pairPhone":
        "Kontaktna telefonska številka na vseh parih, ki si jih prijavil.",
    "deletion.deleted.item.pairRequests":
        "Oglasi \"iščem para\", ki si jih objavil, skupaj z imenom in kontaktno številko v njih.",
    "deletion.deleted.item.presets":
        "Shranjeni pari in shranjene predloge cenikov. Shranjen par, ki ga deliš s solastnikom, preide nanj, saj je tudi on vpisal polovico tega imena.",
    "deletion.deleted.item.device":
        "Podatki na napravi, s katere brišeš — predpomnilnik podatkov, čakalna vrsta za delo brez povezave in shranjene natakarske seje.",

    "deletion.kept.heading": "Kaj ostane in zakaj",
    "deletion.kept.intro":
        "Izbris je anonimizacija: oseba izgine, skupna zgodovina igre pa ostane nedotaknjena. Po izbrisu tvoje ime ni nikjer več prikazano — namesto njega piše \"Izbrisan uporabnik\".",
    "deletion.kept.item.uid":
        "Prazen zapis računa z naključnim identifikatorjem in naslovom profila (slug). Ohrani se trajno: le tako stare povezave do tvojega profila vrnejo urejeno \"strani ni\", namesto da bi ta naslov podedoval nekdo drug z enako zapisanim imenom.",
    "deletion.kept.item.tournaments":
        "Turnirji, ki si jih organiziral, in pari, ki si jih prijavil — brez tvojega imena in telefonske številke. Rezultati drugih igralcev se ne smejo spremeniti zato, ker si ti odšel.",
    "deletion.kept.item.gameResults":
        "Rezultati odigranih partij spletne bele, vezani na tisti prazni identifikator. Za mizo so štirje igralci in njihova statistika se ne sme spremeniti.",
    "deletion.kept.item.reports":
        "Prijave vsebine — hranijo se, dokler niso rešene, saj je prav to zapis, ki ne sme izginiti, ko prijavljena stran izbriše račun.",
    "deletion.kept.item.contact":
        "Sporočila, poslana prek kontaktnega obrazca — IP-naslov izbrišemo najpozneje 30 dni po prejemu, celotno sporočilo pa najpozneje 12 mesecev po prejemu.",
    "deletion.kept.item.logs":
        "Strežniški dnevniki (IP-naslov in identifikator zahteve) — kratkoročno, zaradi varnosti in odpravljanja težav.",
    "deletion.kept.item.guest":
        "Gostujoča identiteta, če si poleg računa igral tudi kot gost. Ta je samostojna in ni del računa, ki ga brišeš, zato ostane na napravi; odstraniš jo z brisanjem podatkov strani oziroma z odstranitvijo aplikacije.",

    "deletion.timing.heading": "Kdaj se izbris izvede",
    "deletion.timing.body":
        "Izbris, sprožen v aplikaciji, se izvede takoj, znotraj iste zahteve — ni čakalne dobe in ni možnosti obnovitve. Varnostne kopije baze hranimo največ 14 dni in se v tem roku samodejno prepišejo, zato izbrisani podatki izginejo tudi iz njih.",

    "deletion.more.heading": "Več informacij",
    "deletion.more.body":
        "Celoten seznam podatkov, ki jih zbiramo, nameni in pravne podlage obdelave ter tvoje pravice so opisani v pravilniku o zasebnosti.",
    "deletion.more.privacyLabel": "Pravilnik o zasebnosti",

    // ═══════════════════════ RulesPage (/pravila) ═══════════════════════
    "rules.documentTitle": "Pravila bele — bela-turniri.com",
    "rules.documentDescription": "Poenotena pravila bele za turnirje: igra do 1001, deljenje, napovedi, prekrški in kazni, trajanje kroga in vedenje za mizo.",
    "rules.printNotice": "Z vplačilom kotizacije vsak igralec potrjuje ta pravila.",
    "rules.edit": "Uredi",
    "rules.print": "Natisni",
    "rules.download": "Prenesi",
    "rules.downloading": "Pripravljam PDF …",
    "rules.downloadFailed": "PDF-ja ni mogoče ustvariti",
    "rules.downloaded": "PDF je prenesen",
    "rules.tournament.title": "Pravila turnirja",
    "rules.tournament.intro": "Pravila, ki veljajo na tem turnirju. Organizator je lahko spremenil splošna pravila bele.",
    "rules.decl.off": "Na tem turnirju napovedi ne veljajo.",
    "rules.decl.belaOnly": "Na tem turnirju velja samo bela (20 točk).",
    "rules.title": "Pravila bele",
    "rules.intro": "Poenotena pravila za turnirje v beli, sestavljena iz pravilnikov več hrvaških turnirjev. Organizator lahko določi drugače: takrat veljajo pravila tistega turnirja.",
    "rules.glance.target": "Partija do",
    "rules.glance.targetValue": "1001",
    "rules.glance.match": "Dvoboj",
    "rules.glance.matchValue.one": "{n} dobljena",
    "rules.glance.matchValue.two": "{n} dobljeni",
    "rules.glance.matchValue.few": "{n} dobljene",
    "rules.glance.matchValue.other": "{n} dobljenih",
    "rules.glance.end": "Igra se na",
    "rules.glance.endProlaz": "Prehod",
    "rules.glance.endDosta": "Dosti",
    "rules.glance.declarations": "Napovedi",
    "rules.glance.declarationsYes": "Veljajo",
    "rules.glance.declarationsNo": "Brez napovedi",
    "rules.glance.bela": "Bela",
    "rules.glance.belaYes": "Da",
    "rules.glance.belaNo": "Ne",
    "rules.glance.round": "Krog",
    "rules.glance.roundValue": "{minutes} min",
    "rules.glance.direction": "Deljenje",
    "rules.glance.directionValue": "V levo",
    "rules.glance.directionValueRight": "V desno",
    "rules.game.heading": "Igra in točkovanje",
    "rules.game.1": "Partija se igra do {target}, na prehod: deljenje se vedno odigra do konca, vseh osem štihov, in šele nato se sešteva.",
    "rules.game.1.dosta": "Partija se igra do {target}, na dosti: partija je končana, takoj ko kateri par doseže ali preseže {target}.",
    "rules.game.2.dosta": "Par, ki prvi doseže ali preseže {target}, zmaga v partiji.",
    "rules.game.2": "Če oba para presežeta {target}, zmaga par z več točkami. Če imata enako, se odigra še eno deljenje, po vrsti.",
    "rules.game.3": "Dvoboj se igra na {games}.",
    "rules.matchGames.one": "{n} dobljeno partijo",
    "rules.matchGames.two": "{n} dobljeni partiji",
    "rules.matchGames.few": "{n} dobljene partije",
    "rules.matchGames.other": "{n} dobljenih partij",
    "rules.game.4": "Zadnji igralec na vrsti mora klicati adut (mus).",
    "rules.game.5": "Pri enakem številu točk (81:81) par, ki je klical adut, pade: igra se piše nasprotniku.",
    "rules.game.6": "Štihi se igrajo do konca in vsak se pobere z mize. Gledanje odigranih štihov ni dovoljeno.",
    "rules.deal.heading": "Deljenje kart",
    "rules.deal.1": "Prvega delilca določi dvigovanje kart: deli par, ki je dvignil višjo karto.",
    "rules.deal.2": "Karte se delijo v levo, v smeri urinega kazalca: vsakemu igralcu po tri karte v dveh krogih, po dve karti ostaneta v talonu.",
    "rules.deal.2.right": "Karte se delijo v desno, v nasprotni smeri urinega kazalca: vsakemu igralcu po tri karte v dveh krogih, po dve karti ostaneta v talonu.",
    "rules.deal.3": "Novo partijo deli naslednji igralec po vrsti za tistim, ki je prvi delil v prejšnji.",
    "rules.deal.3.winner": "Novo partijo deli par, ki je zmagal v prejšnji.",
    "rules.deal.4": "Karte se dvignejo šele, ko so vse razdeljene, in to šele, ko igralec pride na vrsto za klicanje aduta.",
    "rules.deal.5": "Igralec, ki reče „naprej”, odloži karte na mizo. Kart se ne prelaga in talona se ne gleda, dokler adut ni poklican.",
    "rules.deal.6": "Napačno deljenje ni kazen, temveč ponovno mešanje. Če isti igralec pogreši dvakrat zapored, se nasprotniku piše 162.",
    "rules.trump.heading": "Klicanje aduta",
    "rules.trump.1": "Adut se napove z uradnim imenom barve. Kdor ga napove drugače, dobi opozorilo.",
    "rules.trump.suit.herc": "Herc / Srce",
    "rules.trump.suit.karo": "Kara / Buča",
    "rules.trump.suit.pik": "Pik / Zelje",
    "rules.trump.suit.tref": "Tref / Želod",
    "rules.decl.heading": "Napovedi",
    "rules.decl.table.what": "Napoved",
    "rules.decl.table.points": "Točke",
    "rules.decl.v.seq3": "Tri karte v nizu",
    "rules.decl.v.seq4": "Štiri karte v nizu",
    "rules.decl.v.seq5": "Pet ali več kart v nizu",
    "rules.decl.v.four100": "Štiri desetke, dame, kralji ali asi",
    "rules.decl.v.four9": "Štiri devetke",
    "rules.decl.v.fourJ": "Štirje fanti",
    "rules.decl.v.bela": "Bela (kralj in dama aduta)",
    "rules.decl.v.belot": "Belot (osem kart v nizu)",
    "rules.decl.v.belotValue": "Partija",
    "rules.decl.1": "Štiri sedmice in štiri osmice niso napoved.",
    "rules.decl.2": "Štiri enake karte so močnejše od niza petih kart. Štiri desetke so močnejše od štirih dam ali štirih kraljev.",
    "rules.decl.3": "Vezana napoved velja. Belot velja v vsaki barvi in prinese celo partijo.",
    "rules.decl.4": "Igralec, ki igra prvi, vpraša, ali ima kdo napoved. Igralci se javijo po vrsti in povedo samo višino: 20, 50, 100, 150 ali 200.",
    "rules.decl.5": "Če ima več igralcev enako višino, po vrsti povedo, do katere karte sega njihova napoved. Igralec s šibkejšo napovedjo tega ne pove.",
    "rules.decl.6": "Štiri enake karte, vredne 100, se napovejo kot „100”, brez navajanja, katere karte so.",
    "rules.decl.7": "Velja samo prva napovedana napoved: naknadne prijave večje ni. Napoved pokaže igralec z najmočnejšo napovedjo, po možnosti zloženo po lestvici.",
    "rules.decl.8": "Belo je treba obvezno napovedati z besedo „bela”. Reči „od bele” ob drugi karti ni obvezno.",
    "rules.foul.heading": "Prekrški in kazni",
    "rules.foul.intro": "„Pisanje partije” pomeni, da se nasprotniku vpišejo vse točke tistega deljenja (162) in vse napovedi. Partija se nadaljuje.",
    "rules.foul.table.what": "Prekršek",
    "rules.foul.table.penalty": "Kazen",
    "rules.foul.penalty.deal": "Pisanje partije",
    "rules.foul.penalty.warningDeal": "Opozorilo, nato pisanje partije",
    "rules.foul.penalty.warning": "Opozorilo",
    "rules.foul.penalty.redeal": "Ponovno mešanje",
    "rules.foul.penalty.162": "162 nasprotniku",
    "rules.foul.penalty.expel": "Izključitev s turnirja",
    "rules.foul.d.1": "Neupoštevanje barve ali ibra",
    "rules.foul.d.2": "Igranje pred vrsto",
    "rules.foul.d.3": "Pokazana karta ali karta, ki pade z licem navzgor",
    "rules.foul.d.4": "Gledanje ali dvigovanje talona pred vrsto",
    "rules.foul.d.5": "Dvigovanje kart pred vrsto",
    "rules.foul.d.6": "„Naprej” na musu, ko mora igralec klicati",
    "rules.foul.d.7": "Metanje kart na mizo pred koncem deljenja",
    "rules.foul.d.8": "Kazanje napovedi, ki ni bila napovedana",
    "rules.foul.d.9": "Napoved zunaj vrste z navedbo karte, do katere sega",
    "rules.foul.d.10": "Pogosto sumljivo prelaganje kart",
    "rules.foul.w.1": "Napoved zunaj vrste, brez višine",
    "rules.foul.w.2": "Neuradno ime aduta",
    "rules.foul.r.1": "Napačno deljenje",
    "rules.foul.r.2": "Napačno deljenje dvakrat zapored",
    "rules.tour.heading": "Potek turnirja",
    "rules.tour.1": "En krog traja največ {minutes} minut. Pari sedejo za mizo in začnejo šele, ko organizator da znak.",
    "rules.tour.2": "Organizator napove zadnje deljenje. Deljenje, ki je že razdeljeno, se odigra do konca, ne glede na iztek časa.",
    "rules.tour.3": "Po izteku časa se najprej gledajo dobljene partije. Pri 1:1 zmaga par, ki ima več točk v tretji partiji.",
    "rules.tour.4": "Zavlačevanje igre, mešanja ali deljenja se najprej opozori, nato pa kaznuje z diskvalifikacijo brez vračila vložka.",
    "rules.tour.5": "Pari se za vsak krog žrebajo naključno. Isti par je lahko prost največ en krog.",
    "rules.tour.6": "Po dvoboju oba para skupaj prideta do zapisnikarske mize, zmagovalec pa prijavi rezultat.",
    "rules.conduct.heading": "Vedenje za mizo",
    "rules.conduct.1": "Prepir in vpitje nista dovoljena: najprej opomin, nato izključitev s turnirja brez vračila vložka.",
    "rules.conduct.2": "Vsako dogovarjanje in goljufanje se kaznuje z izključitvijo s turnirja.",
    "rules.conduct.3": "Kibici ne smejo komentirati igre niti se pogovarjati z igralci.",
}
