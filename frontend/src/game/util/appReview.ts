import { isNative } from "../../platform"
import { nativeInAppReview } from "../../platform/native"

/* ──────────────────────────────────────────────────────────────────────────
   Store review prompt (2026-10-12; cadence reworked 2026-10-12, owner:
   "don't ask all the time, only now and then after every X games").

   Asked at the one moment a player is most likely to say something nice:
   while the result of a game they WON is on screen (since 2026-10-30;
   it used to be after dismissing it, which landed on the next deal). The OS sheet never
   tells us whether the player rated or closed it, so the cadence counts
   games instead of guessing:

   - first ask: once at least `MIN_FINISHED_GAMES` games have been finished
     on this device;
   - every later ask: only when BOTH at least `GAMES_BETWEEN_ASKS` more games
     have been finished since the previous ask AND at least
     `MIN_DAYS_BETWEEN` days have passed since it;
   - never more than `MAX_ASKS` times in total on this device.

   Every finished game counts toward the cadence, bot games included — it
   only measures how much someone plays here, not their statistics.

   Native only, and only through the OS's own review sheet
   (@capacitor-community/in-app-review → SKStoreReviewController on iOS,
   the Play In-App Review API on Android). A home-made "Rate us" dialog is
   not an option on iOS — App Store Review Guideline 5.6.1 disallows custom
   review prompts — and both OSes already rate-limit their sheet (iOS shows
   it at most three times a year, Play applies its own quota), so asking
   does not guarantee anything appears. That is fine: this module only
   decides when it is reasonable to ask.

   The plugin is a dynamic `import()` behind `isNative`, like every other
   Capacitor plugin (`nativeInAppReview` in platform/native.ts), so the web bundle never carries it.

   Counts live in localStorage — a per-device convenience, wrapped in
   try/catch, losing them only means asking a little later.
   ────────────────────────────────────────────────────────────────────── */

const FINISHED_KEY = "bela:game:finishedCount:v1"
const ASKED_KEY = "bela:game:reviewAskedAt:v1"
const ASK_COUNT_KEY = "bela:game:reviewAskCount:v1"
const GAMES_AT_ASK_KEY = "bela:game:reviewAskedAtGames:v1"

export const MIN_FINISHED_GAMES = 5
export const GAMES_BETWEEN_ASKS = 20
export const MIN_DAYS_BETWEEN = 60
export const MAX_ASKS = 3
const DAY_MS = 24 * 60 * 60 * 1000

function readNumber(key: string): number {
    try {
        const raw = window.localStorage.getItem(key)
        const n = raw === null ? 0 : Number(raw)
        return Number.isFinite(n) ? n : 0
    } catch {
        return 0
    }
}

function writeNumber(key: string, value: number): void {
    try {
        window.localStorage.setItem(key, String(value))
    } catch {
        /* storage blocked — nothing to remember, nothing breaks */
    }
}

/** Games this device has seen to the end from a seat. */
export function finishedGamesOnDevice(): number {
    return readNumber(FINISHED_KEY)
}

/** Call once per game that ended with this player seated (win or loss). */
export function recordFinishedGame(): void {
    writeNumber(FINISHED_KEY, readNumber(FINISHED_KEY) + 1)
}

/** One step of the table's "count this finished game" effect (GameRoomPage).
 *  `reset` — the room is not at GAME_OVER: re-arm for the next game.
 *  `count` — the result dialog is open for a game whose GAME_OVER was seen
 *            LIVE in this mount, from a seat, and it is not counted yet.
 *  `skip`  — anything else, notably a reload or rejoin into an already
 *            finished room (no live event), which must never count or ask. */
export type GameOverCountStep = "reset" | "count" | "skip"

export function gameOverCountStep(s: {
    phase: string | null
    dialogOpen: boolean
    alreadyCounted: boolean
    seated: boolean
    hasView: boolean
    seenLive: boolean
}): GameOverCountStep {
    if (s.phase !== "GAME_OVER") return "reset"
    if (!s.dialogOpen || s.alreadyCounted || !s.seated || !s.hasView) return "skip"
    if (!s.seenLive) return "skip"
    return "count"
}

/** After a WON game: ask the store for its review sheet if the cadence above
 *  allows it. Fire-and-forget; every failure is silent. */
export function maybeRequestReview(now: number = Date.now()): void {
    if (!isNative) return
    const finished = readNumber(FINISHED_KEY)
    if (finished < MIN_FINISHED_GAMES) return
    const asks = readNumber(ASK_COUNT_KEY)
    if (asks >= MAX_ASKS) return
    const askedAt = readNumber(ASKED_KEY)
    if (askedAt > 0) {
        // Both conditions, not either: a binge weekend alone, or a long
        // break alone, is not a reason to ask again.
        if (finished - readNumber(GAMES_AT_ASK_KEY) < GAMES_BETWEEN_ASKS) return
        if (now - askedAt < MIN_DAYS_BETWEEN * DAY_MS) return
    }
    writeNumber(ASKED_KEY, now)
    writeNumber(GAMES_AT_ASK_KEY, finished)
    writeNumber(ASK_COUNT_KEY, asks + 1)
    // Called as the result dialog opens: a beat after, so the sheet lands
    // on the settled "you won" screen rather than on its entrance.
    window.setTimeout(() => {
        nativeInAppReview()
            .then((InAppReview) => InAppReview.requestReview())
            .catch(() => {
                /* plugin not synced into this build, or the OS declined */
            })
    }, 1500)
}
