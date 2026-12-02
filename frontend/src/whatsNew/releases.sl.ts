import type { Release } from "./releases"
import { LATEST_VERSION } from "./latestVersion"

export const releasesSl: Release[] = [
    {
        version: LATEST_VERSION,
        date: "2026-12-01",
        title: "Zimsko vzdušje in spremljanje turnirjev",
        groups: [
            {
                heading: "Aplikacija",
                area: "general",
                sections: [
                    {
                        title: "Zimsko vzdušje",
                        bullets: true,
                        body: [
                            "Sneg, zimsko ozadje in karte v zimski preobleki.",
                            "Vklopiš in izklopiš ga v nastavitvah in v meniju, posebej na vsaki napravi.",
                        ],
                    },
                ],
            },
            {
                heading: "Turnirji",
                area: "tournaments",
                sections: [
                    {
                        title: "Spremljanje turnirjev",
                        bullets: true,
                        body: [
                            "Na vsakem turnirju je oznaka, s katero ga začneš ali nehaš spremljati.",
                            "Spremljani turnirji so na vrhu seznama, filter **Spremljam** pa prikaže samo te.",
                            "Vsi spremljani turnirji so tudi na tvojem profilu.",
                        ],
                    },
                    {
                        title: "Seznam turnirjev",
                        bullets: true,
                        body: [
                            "Nov prikaz **Ploščice**: več turnirjev na enem zaslonu.",
                            "Preglednejši prikaz **Seznam**.",
                            "Tvoj turnir je prvi na seznamu, z zlato obrobo, filter **Moji turnirji** pa prikaže samo tvoje.",
                        ],
                    },
                    {
                        title: "Podrobnosti turnirja",
                        bullets: true,
                        body: [
                            "Na telefonu plakat ne zavzame več celega zaslona: prikazan je kot trak, dotik pa odpre cel plakat.",
                            "Lokacija je takoj pod datumom in uro začetka.",
                        ],
                    },
                    {
                        title: "Za organizatorje",
                        bullets: true,
                        body: [
                            "Turnir lahko ročno označiš kot končan, z zmagovalcem ali brez njega.",
                            "Turnir se sam označi kot končan 24 ur po napovedanem začetku, če se v njem ne igra.",
                            "V **Naloži iz predloge** lahko zdaj iščeš.",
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
                            "Zadnja karta vzetka ostane dlje na mizi, da utegneš videti, kaj je bilo vrženo.",
                        ],
                    },
                    {
                        title: "Nauči se igrati",
                        bullets: true,
                        body: [
                            "Preprostejša navigacija: en gumb **Naprej**, ki se odklene, ko rešiš korak.",
                            "Seznam lekcij se odpre ob strani, brez izhoda iz lekcije.",
                            "V poskusni partiji je gumb **Nasvet** spodaj na sredini.",
                        ],
                    },
                ],
            },
        ],
    },
    {
        version: "v5",
        date: "2026-09-28",
        title: "Nov logotip in boljši zemljevidi",
        groups: [
            {
                heading: "Aplikacija",
                area: "tournaments",
                sections: [
                    {
                        title: "Nov logotip",
                        body: [
                            "Bela Turniri ima nov logotip — v aplikaciji, na ikoni in pri deljenju povezav."
                        ],
                    },
                ],
            },
            {
                heading: "Turnirji",
                area: "tournaments",
                sections: [
                    {
                        title: "Zemljevidi",
                        body: [
                            "Zemljevid turnirjev se znova pravilno prikazuje, v novi preglednejši podobi."
                        ],
                    },
                    {
                        title: "In še kaj",
                        body: [
                            "Izboljšana uporabniška izkušnja in še nekaj manjših sprememb."
                        ],
                    },
                ],
            },
        ],
    },
    {
        version: "v4",
        date: "2026-09-21",
        title: "Nova podoba in pametnejši boti",
        groups: [
            {
                heading: "Aplikacija",
                area: "general",
                sections: [
                    {
                        title: "Nova podoba",
                        body: [
                            "Popolnoma prenovljen vmesnik — nova tema, barve in tipografija, v svetli in temni različici."
                        ],
                    },
                ],
            },
            {
                heading: "Belot Games",
                area: "game",
                sections: [
                    {
                        title: "Zvok in animacije",
                        bullets: true,
                        body: [
                            "Novi zvoki v igri.",
                            "Nove animacije delitve kart in odkrivanja talona.",
                            "Točke se zdaj prelivajo v skupni rezultat z animacijo.",
                            "Nove animacije tudi v predverju.",
                        ],
                    },
                    {
                        title: "Pametnejši boti",
                        body: [
                            "Boti zdaj bolj pametno napovedujejo in igrajo."
                        ],
                    },
                ],
            },
        ],
    },
    {
        version: "v3",
        date: "2026-09-18",
        title: "Belot Games je v živo",
        groups: [
            {
                heading: "Belot Games",
                area: "game",
                sections: [
                    {
                        title: "Igra je na voljo",
                        body: [
                            "Belot Games je v živo.",
                            "Kmalu prihaja še več izboljšav.",
                        ],
                    },
                ],
            },
        ],
    },
    {
        version: "v3",
        date: "2026-09-10",
        title: "Novosti na kratko",
        groups: [
            {
                "heading": "Spletna bela — kmalu",
                "area": "game",
                "accent": true,
                "sections": [
                    {
                        "title": "Igra v štiri",
                        "body": [
                            "Igraj z drugimi igralci ali boti, s statistiko partij in zmag."
                        ]
                    }
                ]
            },
            {
                "heading": "Blok",
                "area": "blok",
                "sections": [
                    {
                        "title": "Točke brez papirja",
                        "body": [
                            "Samodejni seštevek točk in napovedi, spremljanje delitve in pravila po dogovoru. Shrani serijo na profil, deli rezultat v živo ali poveži blok s turnirjem. Deluje tudi brez interneta."
                        ]
                    }
                ]
            },
            {
                "heading": "Turnirji",
                "area": "tournaments",
                "sections": [
                    {
                        "title": "Lažje iskanje in prijava",
                        "body": [
                            "Poišči tudi končane turnirje po imenu in kraju. Par prijavi brez računa, s telefonsko številko."
                        ]
                    }
                ]
            },
            {
                "heading": "Aplikacija",
                "area": "general",
                "sections": [
                    {
                        "title": "Pregledneje na telefonu",
                        "body": [
                            "Bolj strnjene kartice in meniji ter namestitev na telefon. Nativni aplikaciji za iOS in Android prihajata kmalu."
                        ]
                    }
                ]
            }
        ],
    },
]
