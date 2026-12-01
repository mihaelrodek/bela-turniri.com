import { useEffect, useState } from "react"
import { isGamesSite } from "../../site"

/* ──────────────────────────────────────────────────────────────────────────
   useGameEnabled — production kill switch for the online bela feature.

   Caddy serves `/game-status.json` from a host bind-mount (`ops/game-flag/`,
   see the Caddyfile and docker-compose.prod.yaml) the same way the
   maintenance page's flag works: `touch`/`rm ops/game-flag/ENABLED` on the
   server flips it instantly — no rebuild, no redeploy, no Caddy reload.

   A fresh box has no flag file, so `/game-status.json` answers
   `{"enabled":false}` — the feature stays hidden until deliberately turned
   on. Local dev has no Caddy in front of Vite, so there is nothing to fetch;
   `import.meta.env.DEV` short-circuits to enabled there. A network failure
   in production (Caddy down, JSON malformed) fails CLOSED — hide the
   feature rather than risk sending someone into a half-working game.
   ────────────────────────────────────────────────────────────────────── */

let cached: boolean | null = null
let inflight: Promise<boolean> | null = null

/* In the Capacitor shell the page origin is `capacitor://localhost`, which
   has no Caddy behind it, so a relative fetch always fails and the game would
   stay hidden forever. Read the flag from the host the API lives on instead
   (Caddy answers it with `Access-Control-Allow-Origin: *`). On the web the
   API is same-origin, so this resolves to the same relative file. */
function gameStatusUrl(): string {
    const api = import.meta.env.VITE_API_URL as string | undefined
    if (api && /^https?:\/\//.test(api)) return `${new URL(api).origin}/game-status.json`
    return "/game-status.json"
}

async function fetchEnabled(): Promise<boolean> {
    if (import.meta.env.DEV) return true
    /* Belot Games (bela.games, belot.games and the games.bela.app native
       shell) IS the game: a "coming soon" screen there leaves the app with
       nothing to do, and App Review rejects that. The kill switch only
       governs the "Igraj" entry on bela-turniri.com. */
    if (isGamesSite) return true
    try {
        const res = await fetch(gameStatusUrl(), { cache: "no-store" })
        if (!res.ok) return false
        const data: unknown = await res.json()
        return typeof data === "object" && data !== null && (data as { enabled?: unknown }).enabled === true
    } catch {
        return false
    }
}

/** The same flag for non-React callers (the service-worker precache request in
 *  `pwa/precacheTiers.ts`), sharing the hook's one fetch per page load. */
export function gameEnabledOnce(): Promise<boolean> {
    if (cached !== null) return Promise.resolve(cached)
    inflight ??= fetchEnabled().then((v) => {
        cached = v
        return v
    })
    return inflight
}

/** `null` while the flag is still loading, then the resolved boolean. */
export function useGameEnabled(): boolean | null {
    const [enabled, setEnabled] = useState(cached)

    useEffect(() => {
        if (cached !== null) return
        let cancelled = false
        gameEnabledOnce().then((v) => {
            if (!cancelled) setEnabled(v)
        })
        return () => {
            cancelled = true
        }
    }, [])

    return enabled
}
