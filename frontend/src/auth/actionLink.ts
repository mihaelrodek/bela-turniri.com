import { isGamesHost } from "../site"

/*
 * Firebase's "custom action URL" lands here (`/racun/akcija`).
 *
 * Firebase sends every account e-mail action to ONE address:
 *   /racun/akcija?mode=resetPassword&oobCode=…&apiKey=…&lang=…&continueUrl=…
 * Only `resetPassword` is handled by our own page. Every other mode (verify
 * e-mail, recover e-mail, verify-and-change e-mail, or a mode we have never
 * heard of) goes on to Firebase's own hosted handler with the query
 * unchanged, so nothing that worked before the custom URL was set breaks.
 *
 * A reset started on a games site (bela.games, belot.games) should finish
 * there: the code is valid on any domain of the project, so the page is
 * re-opened on the host `continueUrl` names. `continueUrl` comes from the
 * link and is therefore attacker-controllable, which is why only a host the
 * games allowlist (`isGamesHost` in `site.ts`) accepts is ever followed.
 *
 * Pure: no React, no Firebase. `site.ts` is dependency-free and guards its
 * own `window` reads, so importing it here is safe in a test.
 */

export type ActionLink = {
    mode: string | null
    oobCode: string | null
    continueUrl: string | null
}

export type ActionHere = {
    origin: string
    hostname: string
    authDomain: string | undefined
    search: string
}

/** Path of this page; used for the cross-domain hop. */
export const ACTION_PATH = "/racun/akcija"

function nonEmpty(v: string | null): string | null {
    return v && v.length > 0 ? v : null
}

export function parseActionLink(search: string): ActionLink {
    const params = new URLSearchParams(search)
    return {
        mode: nonEmpty(params.get("mode")),
        oobCode: nonEmpty(params.get("oobCode")),
        continueUrl: nonEmpty(params.get("continueUrl")),
    }
}

/** `search` with a leading "?" (or empty), as `location.search` gives it. */
function querySuffix(search: string): string {
    if (!search) return ""
    return search.startsWith("?") ? search : `?${search}`
}

/**
 * Where the browser must go instead of staying on this page, or `null` to
 * stay. See the module comment for the rules.
 */
export function actionRedirectFor(link: ActionLink, here: ActionHere): string | null {
    const query = querySuffix(here.search)

    if (link.mode !== "resetPassword") {
        // Nothing actionable at all: no mode, no code → the page shows its
        // "invalid link" state rather than bouncing to Firebase.
        if (link.mode === null && link.oobCode === null) return null
        const authDomain = here.authDomain?.trim()
        if (!authDomain) return null
        return `https://${authDomain}/__/auth/action${query}`
    }

    if (!link.continueUrl) return null
    let target: URL
    try {
        target = new URL(link.continueUrl)
    } catch {
        return null
    }
    if (target.protocol !== "https:") return null
    const host = target.hostname.toLowerCase()
    if (!isGamesHost(host)) return null
    if (host === here.hostname.toLowerCase()) return null
    return `https://${host}${ACTION_PATH}${query}`
}
