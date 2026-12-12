/* Which PRODUCT this bundle is serving (2026-09-20).

   One codebase, one backend, one game server, one Firebase project — two
   front doors:

     full   bela-turniri.com   tournaments, calendar, map, profiles + igra + blok
     games  bela.games         ONLY igra + blok (plus sign-in, profile, legal)
            belot.games        — an EQUAL twin of bela.games, not a redirect:
                               same shell, same rules, its own address bar

   The lobby, the rooms, the accounts and every rule are shared; `games` is a
   narrower window onto the same house, not a fork. So this module decides
   only what is SHOWN and where links POINT — never what the server does.

   Resolution order:
     1. `VITE_SITE` ("games" | "full") — build-time. The games-only native app
        is built with it, because a Capacitor shell runs on
        `capacitor://localhost` and has no hostname to read.
     2. the hostname — so ONE web build serves both domains from one container.

   Dependency-free on purpose: it is imported by the router, the nav and the
   share helpers, and must never pull a chunk in. */

export type SiteMode = "full" | "games"

export const MAIN_ORIGIN = "https://bela-turniri.com"
export const GAMES_ORIGIN = "https://bela.games"

/** Apex hostnames that ARE the games site — equal twins, each served in its
 *  own right (Caddyfile). `www.` of each is accepted too. A domain that merely
 *  301s to one of these never reaches the SPA and does not belong here. */
export const GAMES_DOMAINS: readonly string[] = ["bela.games", "belot.games"]

/** `hostname` without a leading `www.`, lower-cased. */
function apexOf(hostname: string): string {
    return hostname.toLowerCase().replace(/^www\./, "")
}

/** True for any hostname the games site is served on. */
export function isGamesHost(hostname: string): boolean {
    return GAMES_DOMAINS.includes(apexOf(hostname))
}

function resolveSiteMode(): SiteMode {
    const forced: unknown = import.meta.env.VITE_SITE
    if (forced === "games" || forced === "full") return forced
    if (typeof window === "undefined") return "full"
    return isGamesHost(window.location.hostname) ? "games" : "full"
}

export const siteMode: SiteMode = resolveSiteMode()
export const isGamesSite: boolean = siteMode === "games"

/**
 * The canonical public origin of THIS product, for links that leave the app
 * (share, copy-link, QR). Never `window.location.origin`: in the native shell
 * that is `capacitor://localhost`, which nobody can open.
 */
export const publicOrigin: string = isGamesSite ? gamesOrigin() : MAIN_ORIGIN

/** The twin the visitor is actually on, so a link shared from belot.games
 *  says belot.games. The native app has no hostname and uses the primary. */
function gamesOrigin(): string {
    if (typeof window === "undefined") return GAMES_ORIGIN
    const host = window.location.hostname
    return isGamesHost(host) ? `https://${apexOf(host)}` : GAMES_ORIGIN
}

/** ONE brand for both games domains (bela.games and belot.games are twins,
 *  not two products). Keep in step with GAMES_NAME in vite.config.ts, which
 *  writes the same name into the games HTML shell. */
export const GAMES_BRAND_NAME = "Belot Games"

/** Brand name for titles, share text, notifications. */
export const siteName: string = isGamesSite ? GAMES_BRAND_NAME : "Bela Turniri"

/**
 * The logo/icon files of THIS product. The games site has its own set in
 * `public/games/` — replace those files to rebrand it, nothing else changes.
 * (`vite.config.ts` points the games HTML shell and `manifest.games.webmanifest`
 * at the same files, and Caddy serves them as /favicon.ico and
 * /apple-touch-icon.png on the games hosts.)
 */
export const brand = isGamesSite
    ? {
        symbolLightSvg: "/games/symbol.svg",
        symbolDarkSvg: "/games/symbol.svg",
        symbolPng: "/games/symbol.png",
    }
    : {
        symbolLightSvg: "/bela-turniri-symbol-light.svg",
        symbolDarkSvg: "/bela-turniri-symbol-dark.svg",
        symbolPng: "/bela-turniri-symbol.png",
    }

/** The home page is the bare domain on every site (2026-09-29): the
 *  tournament listing on bela-turniri.com, the game lobby on the games
 *  domains. The old addresses (/turniri, and /igra on the games domains)
 *  301 here in Caddy and <Navigate> here in App.tsx. */
export const homePath = "/"

/** Where the game lobby lives: "/" on the games domains, "/igra" on the
 *  full site (where "/" is the tournament listing). Rooms stay /igra/soba/:id
 *  everywhere. */
export const gameLobbyPath: string = isGamesSite ? "/" : "/igra"

/** "Nauči kartati belu" — the tutorial and its practice game (2026-09-29).
 *  Under /igra on every site, like the rooms, so `isGameRoute` covers it. */
export const gameLearnPath = "/igra/ucenje"
/** The lobby and a table played with NO network: one person against three
 *  bots, served by `game/offline/offlineGameServer.ts` (2026-12-12). */
export const OFFLINE_QUERY = "?offline=1"
/** "Pravila igre" — the one-page reference (2026-10-28). */
export const gameRulesPath = "/igra/pravila"
/** True on any online-game page (lobby or room), on either kind of site. */
export function isGameRoute(pathname: string): boolean {
    return pathname === "/igra"
        || pathname.startsWith("/igra/")
        || (isGamesSite && pathname === "/")
}

/** Route prefixes that exist only on the full site. Kept here, next to the
 *  mode, so the router, the nav and Caddy's redirect list have ONE list to
 *  stay in sync with (Caddyfile: `@full_only` in the bela.games block). */
const FULL_SITE_ONLY_PREFIXES: readonly string[] = [
    "/turniri",
    "/kalendar",
    "/karta",
    "/pronadi-para",
    "/preuzmi-par",
    "/preuzmi-ime",
    // English legacy aliases of the above
    "/tournaments",
    "/calendar",
    "/map",
    "/find-pair",
    "/claim-pair",
    "/claim-name",
]

/** True when `pathname` is a page the games site does not have. */
export function isFullSiteOnlyPath(pathname: string): boolean {
    return FULL_SITE_ONLY_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
}

/** Absolute URL of `path` on the full site. */
export function mainSiteUrl(path: string): string {
    return `${MAIN_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`
}

/**
 * Point the document's icon links at this product's files.
 *
 * In a BUILD the games shell (`dist/index.games.html`, the `gamesShell` plugin
 * in vite.config.ts) already names `/games/*`, and this is a no-op. It exists
 * for every case where the games site is served from the MAIN `index.html`:
 * `npm run dev:games` (the plugin is build-only, so the tab showed the
 * bela-turniri icon — reported 2026-09-21), the native games app, and a games
 * host that somehow got the main shell. Called once from main.tsx.
 */
export function applyBrandIcons(): void {
    if (!isGamesSite || typeof document === "undefined") return
    const set = (selector: string, href: string) => {
        const el = document.head.querySelector<HTMLLinkElement>(selector)
        if (el && el.getAttribute("href") !== href) el.setAttribute("href", href)
    }
    set('link[rel="icon"][sizes="any"]', "/games/favicon.ico")
    set('link[rel="icon"][type="image/svg+xml"]', "/games/favicon.svg")
    set('link[rel="apple-touch-icon"]', "/games/apple-touch-icon.png")
}
