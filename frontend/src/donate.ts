import { isNative } from "./platform"

/* ──────────────────────────────────────────────────────────────────────────
   "Doniraj" (2026-12-12, owner) — a voluntary tip through Ko-fi. ONE switch:
   this file. A row in the game settings, and now and then a small prompt
   after a finished game.

   · `KOFI_URL` empty = the feature does not exist: no row, no prompt.
   · WEB ONLY. Never in the native shells (`isNative`): the App Store and
     Google Play restrict collecting money in an app outside their own
     purchase flow, and an external "donate" link there risks a rejection.
   · The prompt's cadence counts finished games, like the store-review ask
     (`game/util/appReview.ts`): first once `MIN_FINISHED_GAMES` games were
     played on this device, later only when BOTH `GAMES_BETWEEN_ASKS` more
     games AND `MIN_DAYS_BETWEEN` days have passed; "Ne prikazuj više" ends
     it for good, and so does opening the page (someone who went to donate
     is not asked again). State is per device in `localStorage`, wrapped —
     losing it only means asking a little later.
   ────────────────────────────────────────────────────────────────────── */

/** The owner's Ko-fi page, e.g. "https://ko-fi.com/<name>". Empty = off. */
export const KOFI_URL: string = ""

export const DONATE_MIN_FINISHED_GAMES = 10
export const DONATE_GAMES_BETWEEN_ASKS = 25
export const DONATE_MIN_DAYS_BETWEEN = 30
const DAY_MS = 24 * 60 * 60 * 1000
const KEY = "bela:donate:v1"

interface DonateState {
    /** When the prompt was last shown (ms), 0 = never. */
    askedAt: number
    /** Finished games on the device at that moment. */
    gamesAtAsk: number
    /** "Ne prikazuj više", or the page was opened. */
    never: boolean
}

const EMPTY: DonateState = { askedAt: 0, gamesAtAsk: 0, never: false }

function read(): DonateState {
    try {
        const raw = window.localStorage.getItem(KEY)
        if (raw === null) return EMPTY
        const parsed = JSON.parse(raw) as Partial<DonateState>
        return {
            askedAt: Number.isFinite(parsed.askedAt) ? Number(parsed.askedAt) : 0,
            gamesAtAsk: Number.isFinite(parsed.gamesAtAsk) ? Number(parsed.gamesAtAsk) : 0,
            never: parsed.never === true,
        }
    } catch {
        return EMPTY
    }
}

function write(state: DonateState): void {
    try {
        window.localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
        /* storage blocked — nothing to remember, nothing breaks */
    }
}

/** The row and the prompt exist at all. */
export function donateAvailable(): boolean {
    return KOFI_URL !== "" && !isNative
}

/** Pure cadence rule, for the test: may the prompt be shown now? */
export function donatePromptDue(state: DonateState, finishedGames: number, now: number): boolean {
    if (state.never) return false
    if (finishedGames < DONATE_MIN_FINISHED_GAMES) return false
    if (state.askedAt === 0) return true
    // Both conditions, not either — same reasoning as the review ask.
    if (finishedGames - state.gamesAtAsk < DONATE_GAMES_BETWEEN_ASKS) return false
    return now - state.askedAt >= DONATE_MIN_DAYS_BETWEEN * DAY_MS
}

/** After a finished game: should the prompt come up? Records the ask when it
 *  says yes, so a second finished game does not ask again. */
export function takeDonatePrompt(finishedGames: number, now: number = Date.now()): boolean {
    if (!donateAvailable()) return false
    if (typeof navigator !== "undefined" && navigator.onLine === false) return false
    const state = read()
    if (!donatePromptDue(state, finishedGames, now)) return false
    write({ ...state, askedAt: now, gamesAtAsk: finishedGames })
    return true
}

/** "Ne prikazuj više". */
export function silenceDonatePrompt(): void {
    write({ ...read(), never: true })
}

/** Open the Ko-fi page in a new tab; whoever goes there is not asked again. */
export function openDonatePage(): void {
    if (KOFI_URL === "") return
    silenceDonatePrompt()
    window.open(KOFI_URL, "_blank", "noopener,noreferrer")
}
