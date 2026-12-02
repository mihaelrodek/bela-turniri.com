import type { Release } from "./releases"
import { LATEST_VERSION } from "./latestVersion"

export const releasesEn: Release[] = [
    {
        version: LATEST_VERSION,
        date: "2026-12-01",
        title: "Winter mode and followed tournaments",
        groups: [
            {
                heading: "App",
                area: "general",
                sections: [
                    {
                        title: "Winter mode",
                        bullets: true,
                        body: [
                            "Snow, a winter backdrop and cards in winter dress.",
                            "Turn it on or off in settings and in the menu, separately on each device.",
                        ],
                    },
                ],
            },
            {
                heading: "Tournaments",
                area: "tournaments",
                sections: [
                    {
                        title: "Following tournaments",
                        bullets: true,
                        body: [
                            "Every tournament has a bookmark to follow or unfollow it.",
                            "Followed tournaments are at the top of the list, and the **Following** filter shows only those.",
                            "All your followed tournaments are on your profile too.",
                        ],
                    },
                    {
                        title: "Tournament list",
                        bullets: true,
                        body: [
                            "New **Tiles** view: more tournaments on one screen.",
                            "A clearer **List** view.",
                            "Your own tournament comes first, with a gold frame, and the **My tournaments** filter shows only yours.",
                        ],
                    },
                    {
                        title: "Tournament details",
                        bullets: true,
                        body: [
                            "On a phone the poster no longer fills the whole screen: it is shown as a strip, and a tap opens the full poster.",
                            "The location sits right under the date and start time.",
                        ],
                    },
                    {
                        title: "For organisers",
                        bullets: true,
                        body: [
                            "You can mark a tournament as finished by hand, with or without a winner.",
                            "A tournament is marked as finished on its own 24 hours after its announced start if nobody is playing in it.",
                            "**Load from preset** now has a search box.",
                        ],
                    },
                ],
            },
            {
                heading: "Belot Games",
                area: "game",
                sections: [
                    {
                        title: "Game",
                        body: [
                            "The last card of a trick stays on the table longer, so you have time to see what was played.",
                        ],
                    },
                    {
                        title: "Learn to play",
                        bullets: true,
                        body: [
                            "Simpler navigation: one **Next** button, unlocked once you solve the step.",
                            "The lesson list opens at the side, without leaving the lesson.",
                            "In the practice game the **Hint** button is at the bottom centre.",
                        ],
                    },
                ],
            },
        ],
    },
    {
        version: "v5",
        date: "2026-09-28",
        title: "New logo and better maps",
        groups: [
            {
                heading: "App",
                area: "tournaments",
                sections: [
                    {
                        title: "New logo",
                        body: [
                            "Bela Turniri has a new logo — in the app, on the icon and when sharing links."
                        ],
                    },
                ],
            },
            {
                heading: "Tournaments",
                area: "tournaments",
                sections: [
                    {
                        title: "Maps",
                        body: [
                            "The tournament map displays correctly again, with a new, clearer look."
                        ],
                    },
                    {
                        title: "And more",
                        body: [
                            "Improved user experience, plus a few smaller changes."
                        ],
                    },
                ],
            },
        ],
    },
    {
        version: "v4",
        date: "2026-09-21",
        title: "New look and smarter bots",
        groups: [
            {
                heading: "App",
                area: "general",
                sections: [
                    {
                        title: "New look",
                        body: [
                            "Completely redesigned interface — new theme, colors, and typography, in light and dark modes."
                        ],
                    },
                ],
            },
            {
                heading: "Belot Games",
                area: "game",
                sections: [
                    {
                        title: "Sound and animations",
                        bullets: true,
                        body: [
                            "New sounds in the game.",
                            "New animations for dealing cards and revealing the talon.",
                            "Points now flow into the total score with animation.",
                            "New animations in the lobby too.",
                        ],
                    },
                    {
                        title: "Smarter bots",
                        body: [
                            "Bots now call and play more intelligently."
                        ],
                    },
                ],
            },
        ],
    },
    {
        version: "v3",
        date: "2026-09-18",
        title: "Belot Games is live",
        groups: [
            {
                heading: "Belot Games",
                area: "game",
                sections: [
                    {
                        title: "Play Bela live now!",
                        body: [
                            "Belot Games is live.",
                            "More improvements coming soon.",
                        ],
                    },
                ],
            },
        ],
    },
    {
        version: "v3",
        date: "2026-09-10",
        title: "What's new in a nutshell",
        groups: [
            {
                heading: "Bela online — coming soon",
                area: "game",
                accent: true,
                sections: [
                    {
                        title: "Four-player game",
                        body: [
                            "Play with other players or bots, with game and win statistics."
                        ]
                    }
                ]
            },
            {
                heading: "Score pad",
                area: "blok",
                sections: [
                    {
                        title: "Points without paper",
                        body: [
                            "Automatic scoring and declarations, track deals and house rules. Save games to your profile, share results live or link the score pad with a tournament. Works offline too."
                        ]
                    }
                ]
            },
            {
                heading: "Tournaments",
                area: "tournaments",
                sections: [
                    {
                        title: "Find and register more easily",
                        body: [
                            "Search finished tournaments too by name and location. Register a pair without an account, just a phone number."
                        ]
                    }
                ]
            },
            {
                heading: "App",
                area: "general",
                sections: [
                    {
                        title: "Cleaner on mobile",
                        body: [
                            "More compact cards and menus, plus install on your phone. Native iOS and Android apps coming soon."
                        ]
                    }
                ]
            }
        ],
    },
]
