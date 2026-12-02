import type { Release } from "./releases"
import { LATEST_VERSION } from "./latestVersion"

export const releasesHr: Release[] = [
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
                            "Snijeg, zimska pozadina i karte u zimskom ruhu.",
                            "Uključuje se i isključuje u postavkama i u izborniku, zasebno na svakom uređaju.",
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
                            "Na svakom turniru je oznaka kojom ga počneš ili prestaneš pratiti.",
                            "Praćeni turniri su na vrhu popisa, a filter **Pratim** prikazuje samo njih.",
                            "Svi praćeni turniri su i na tvom profilu.",
                        ],
                    },
                    {
                        title: "Popis turnira",
                        bullets: true,
                        body: [
                            "Novi prikaz **Pločice**: više turnira na jednom ekranu.",
                            "Pregledniji prikaz **Popis**.",
                            "Tvoj turnir je prvi na popisu, sa zlatnim obrubom, a filter **Moji turniri** prikazuje samo tvoje.",
                        ],
                    },
                    {
                        title: "Detalji turnira",
                        bullets: true,
                        body: [
                            "Na mobitelu plakat više ne zauzima cijeli ekran: prikazan je kao traka, a dodir otvara cijeli plakat.",
                            "Lokacija je odmah ispod datuma i vremena početka.",
                        ],
                    },
                    {
                        title: "Za organizatore",
                        bullets: true,
                        body: [
                            "Turnir možeš ručno označiti završenim, s pobjednikom ili bez njega.",
                            "Turnir se sam označava završenim 24 sata nakon najavljenog početka ako se u njemu ne igra.",
                            "U **Učitaj iz predloška** sada možeš pretraživati.",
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
                            "Zadnja karta štiha ostaje dulje na stolu, da stigneš vidjeti što je bačeno.",
                        ],
                    },
                    {
                        title: "Nauči kartati",
                        bullets: true,
                        body: [
                            "Jednostavnija navigacija: jedan gumb **Dalje**, koji se otključa kad riješiš korak.",
                            "Popis lekcija otvara se sa strane, bez izlaska iz lekcije.",
                            "U probnoj partiji gumb **Savjet** je dolje po sredini.",
                        ],
                    },
                ],
            },
        ],
    },
    {
        version: "v5",
        date: "2026-09-28",
        title: "Novi logo i bolje karte",
        groups: [
            {
                heading: "Aplikacija",
                area: "tournaments",
                sections: [
                    {
                        title: "Novi logo",
                        body: [
                            "Bela Turniri ima novi logo — u aplikaciji, na ikoni i kod dijeljenja linkova."
                        ],
                    },
                ],
            },
            {
                heading: "Turniri",
                area: "tournaments",
                sections: [
                    {
                        title: "Karte",
                        body: [
                            "Karta turnira ponovno se ispravno prikazuje, u novom preglednijem izgledu."
                        ],
                    },
                    {
                        title: "I još ponešto",
                        body: [
                            "Poboljšano korisničko iskustvo uz još nekoliko manjih promjena."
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
                            "Potpuno redizajnirano sučelje — nova tema, boje i tipografija, u svijetloj i tamnoj varijanti."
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
                            "Novi zvukovi u igri.",
                            "Nove animacije dijeljenja karata i otkrivanja talona.",
                            "Bodovi se sada prelijevaju u ukupni rezultat uz animaciju.",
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
                        title: "Od sad igraj belu uživo!",
                        body: [
                            "Belot Games je uživo.",
                            "Još poboljšanja stižu uskoro.",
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
                "heading": "Online bela — uskoro",
                "area": "game",
                "accent": true,
                "sections": [
                    {
                        "title": "Igra u četvero",
                        "body": [
                            "Igraj s drugim igračima ili botovima, uz statistiku partija i pobjeda."
                        ]
                    }
                ]
            },
            {
                "heading": "Blok",
                "area": "blok",
                "sections": [
                    {
                        "title": "Bodovi bez papira",
                        "body": [
                            "Automatski zbroj bodova i zvanja, praćenje dijeljenja i pravila po dogovoru. Spremi seriju na profil, podijeli rezultat uživo ili poveži blok s turnirom. Radi i bez interneta."
                        ]
                    }
                ]
            },
            {
                "heading": "Turniri",
                "area": "tournaments",
                "sections": [
                    {
                        "title": "Lakše pronađi i prijavi se",
                        "body": [
                            "Pretraži i završene turnire po imenu i mjestu. Par prijavi bez računa, uz broj telefona."
                        ]
                    }
                ]
            },
            {
                "heading": "Aplikacija",
                "area": "general",
                "sections": [
                    {
                        "title": "Preglednije na mobitelu",
                        "body": [
                            "Kompaktnije kartice i izbornici te instalacija na telefon. Nativne iOS i Android aplikacije stižu uskoro."
                        ]
                    }
                ]
            }
        ],
    },
]
