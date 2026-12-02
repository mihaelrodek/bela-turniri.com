import type { Release } from "./releases"
import { LATEST_VERSION } from "./latestVersion"

/* Serbian (Latin, ekavian) translation of `releases.hr.ts` — same releases,
   same order. Machine-assisted; should be reviewed by a native speaker. */

export const releasesSr: Release[] = [
    {
        version: LATEST_VERSION,
        date: "2026-12-01",
        title: "Zimski ugođaj i praćenje turnira",
        groups: [
            {
                heading: "Aplikacija",
                area: "general",
                sections: [
                    {
                        title: "Zimski ugođaj",
                        bullets: true,
                        body: [
                            "Sneg, zimska pozadina i karte u zimskom ruhu.",
                            "Uključuje se i isključuje u podešavanjima i u meniju, posebno na svakom uređaju.",
                        ],
                    },
                ],
            },
            {
                heading: "Turniri",
                area: "tournaments",
                sections: [
                    {
                        title: "Praćenje turnira",
                        bullets: true,
                        body: [
                            "Na svakom turniru je oznaka kojom počinješ ili prestaješ da ga pratiš.",
                            "Praćeni turniri su na vrhu spiska, a filter **Pratim** prikazuje samo njih.",
                            "Svi praćeni turniri su i na tvom profilu.",
                        ],
                    },
                    {
                        title: "Lista turnira",
                        bullets: true,
                        body: [
                            "Novi prikaz **Pločice**: više turnira na jednom ekranu.",
                            "Pregledniji prikaz **Lista**.",
                            "Tvoj turnir je prvi na spisku, sa zlatnim okvirom, a filter **Moji turniri** prikazuje samo tvoje.",
                        ],
                    },
                    {
                        title: "Detalji turnira",
                        bullets: true,
                        body: [
                            "Na telefonu plakat više ne zauzima ceo ekran: prikazan je kao traka, a dodir otvara ceo plakat.",
                            "Lokacija je odmah ispod datuma i vremena početka.",
                        ],
                    },
                    {
                        title: "Za organizatore",
                        bullets: true,
                        body: [
                            "Turnir možeš ručno da označiš kao završen, sa pobednikom ili bez njega.",
                            "Turnir se sam označava kao završen 24 sata nakon najavljenog početka ako se u njemu ne igra.",
                            "U **Učitaj iz šablona** sada možeš da pretražuješ.",
                        ],
                    },
                ],
            },
            {
                heading: "Belot Games",
                area: "game",
                sections: [
                    {
                        title: "Igra",
                        body: [
                            "Poslednja karta štiha ostaje duže na stolu, da stigneš da vidiš šta je bačeno.",
                        ],
                    },
                    {
                        title: "Nauči da igraš",
                        bullets: true,
                        body: [
                            "Jednostavnija navigacija: jedno dugme **Dalje**, koje se otključa kad rešiš korak.",
                            "Spisak lekcija otvara se sa strane, bez izlaska iz lekcije.",
                            "U probnoj partiji dugme **Savet** je dole po sredini.",
                        ],
                    },
                ],
            },
        ],
    },
    {
        version: "v5",
        date: "2026-09-28",
        title: "Novi logo i bolje mape",
        groups: [
            {
                heading: "Aplikacija",
                area: "tournaments",
                sections: [
                    {
                        title: "Novi logo",
                        body: [
                            "Bela Turniri ima novi logo — u aplikaciji, na ikoni i pri deljenju linkova."
                        ],
                    },
                ],
            },
            {
                heading: "Turniri",
                area: "tournaments",
                sections: [
                    {
                        title: "Mape",
                        body: [
                            "Mapa turnira se ponovo ispravno prikazuje, u novom preglednijem izgledu."
                        ],
                    },
                    {
                        title: "I još ponešto",
                        body: [
                            "Poboljšano korisničko iskustvo uz još nekoliko manjih izmena."
                        ],
                    },
                ],
            },
        ],
    },
    {
        version: "v4",
        date: "2026-09-21",
        title: "Novi izgled i pametniji botovi",
        groups: [
            {
                heading: "Aplikacija",
                area: "general",
                sections: [
                    {
                        title: "Novi izgled",
                        body: [
                            "Potpuno redizajniran interfejs — nova tema, boje i tipografija, u svetloj i tamnoj varijanti."
                        ],
                    },
                ],
            },
            {
                heading: "Belot Games",
                area: "game",
                sections: [
                    {
                        title: "Zvuk i animacije",
                        bullets: true,
                        body: [
                            "Novi zvuci u igri.",
                            "Nove animacije deljenja karata i otkrivanja talona.",
                            "Poeni se sada uz animaciju prelivaju u ukupni rezultat.",
                            "Nove animacije i u predvorju.",
                        ],
                    },
                    {
                        title: "Pametniji botovi",
                        body: [
                            "Botovi sada zovu i igraju pametnije."
                        ],
                    },
                ],
            },
        ],
    },
    {
        version: "v3",
        date: "2026-09-18",
        title: "Belot Games je uživo",
        groups: [
            {
                heading: "Belot Games",
                area: "game",
                sections: [
                    {
                        title: "Od sada igraj belot uživo!",
                        body: [
                            "Belot Games je uživo.",
                            "Još poboljšanja stiže uskoro.",
                        ],
                    },
                ],
            },
        ],
    },
    {
        version: "v3",
        date: "2026-09-10",
        title: "Novosti ukratko",
        groups: [
            {
                heading: "Onlajn belot — uskoro",
                area: "game",
                accent: true,
                sections: [
                    {
                        title: "Igra u četvoro",
                        body: [
                            "Igraj sa drugim igračima ili botovima, uz statistiku partija i pobeda."
                        ],
                    },
                ],
            },
            {
                heading: "Blok",
                area: "blok",
                sections: [
                    {
                        title: "Poeni bez papira",
                        body: [
                            "Automatski zbir poena i zvanja, praćenje deljenja i pravila po dogovoru. Sačuvaj seriju na profil, podeli rezultat uživo ili poveži blok sa turnirom. Radi i bez interneta."
                        ],
                    },
                ],
            },
            {
                heading: "Turniri",
                area: "tournaments",
                sections: [
                    {
                        title: "Lakše pronađi i prijavi se",
                        body: [
                            "Pretraži i završene turnire po imenu i mestu. Prijavi par bez naloga, uz broj telefona."
                        ],
                    },
                ],
            },
            {
                heading: "Aplikacija",
                area: "general",
                sections: [
                    {
                        title: "Preglednije na mobilnom",
                        body: [
                            "Kompaktnije kartice i meniji, kao i instalacija na telefon. Nativne iOS i Android aplikacije stižu uskoro."
                        ],
                    },
                ],
            },
        ],
    },
]
