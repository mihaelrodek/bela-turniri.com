import { useEffect, useState } from "react"
import { fetchTournaments } from "../../api/tournaments"
import type { TournamentCard } from "../../types/tournaments"

/** A tournament may be started this long before its announced time... */
const EARLY_START_MS = 3 * 60 * 60 * 1000
/** ...and is not "being played" any more this long after it. */
const MAX_DURATION_MS = 16 * 60 * 60 * 1000

/**
 * Is this tournament being played RIGHT NOW (2026-10-30, owner: "Poveži"
 * only while a tournament is live and in play)? STARTED alone is not enough:
 * an organiser who never presses "Završi" leaves a tournament STARTED for
 * weeks, and the link button then showed on every blok. So the announced
 * start must also be near now — up to 3 h ahead (an early start) and at most
 * 16 h behind (a long evening into the night). No start time: trust STARTED.
 * The real start instant (`startedAt`, recorded when the organiser pressed
 * "Započni") wins when present: a tournament postponed and started without
 * editing its date is otherwise hidden. Then only STARTED and "not more than
 * 16 h since it actually started" count. Old rows have no `startedAt` and keep
 * the announced-time window above.
 */
export function isPlayingNow(item: Pick<TournamentCard, "status" | "startAt" | "startedAt">, now = Date.now()): boolean {
    if (item.status !== "STARTED") return false
    if (item.startedAt) {
        const startedAt = new Date(item.startedAt).getTime()
        if (!Number.isNaN(startedAt)) return now <= startedAt + MAX_DURATION_MS
    }
    if (!item.startAt) return true
    const start = new Date(item.startAt).getTime()
    if (Number.isNaN(start)) return true
    return now >= start - EARLY_START_MS && now <= start + MAX_DURATION_MS
}

/**
 * Is any tournament being played right now (`isPlayingNow`)? Drives the "uživo"
 * link button on the blok's score card (2026-10-03, owner): the button is the
 * sign that a tournament is live AND that the blok can be tied to a table, so
 * it only shows while one is. Quiet by design — a silent request, no toast,
 * nothing shown on failure — because the blok is an offline scorepad first;
 * re-checked every two minutes while the page is open.
 */
export function useLiveTournament(enabled: boolean): boolean {
    const [live, setLive] = useState(false)
    useEffect(() => {
        if (!enabled) {
            setLive(false)
            return
        }
        let cancelled = false
        const check = () => {
            if (typeof navigator !== "undefined" && navigator.onLine === false) return
            fetchTournaments("upcoming", { silent: true })
                .then((items) => {
                    if (!cancelled) setLive(items.some((item) => isPlayingNow(item)))
                })
                .catch(() => {
                    /* keep the last answer; nothing to tell the player */
                })
        }
        check()
        const id = window.setInterval(check, 120_000)
        return () => {
            cancelled = true
            window.clearInterval(id)
        }
    }, [enabled])
    return live
}
