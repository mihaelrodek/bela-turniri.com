/* ──────────────────────────────────────────────────────────────────────────
   Holiday greetings (2026-12-02) — a one-time full-screen greeting on two
   days of the year, on both sites and in the native shells:

     • "christmas"  25 December, every year
     • "newYear"     1 January, every year

   Dates are the DEVICE's local calendar date, like winter mode's season.

   ONE switch for the whole feature, and pure on purpose (no React, no DOM
   beyond `localStorage`), so the date and seen-state rules are unit-tested
   in `holidayGreeting.test.ts`. The mount (`HolidayGreetingMount.tsx`) reads it
   once per page load; the visual part is one lazy chunk (`HolidayOverlay`).

   Rules:
     • ONCE per device, per occasion, per year. Dismissing it (button,
       backdrop, Escape) or letting it auto-close marks it seen in
       `localStorage["bela:holiday:v1"]` = `{"christmas":2026,"newYear":2027}`
       (the last year each occasion was seen).
     • Storage unavailable (private mode, blocked site data): every access is
       wrapped, the greeting still shows, and an in-memory set keeps it to at
       most once per page load.
     • Dev override: `localStorage["bela:holiday:force"] = "christmas"` or
       `"newYear"` shows it on every load, whatever the date and seen-state
       (still once per page load).
     • `HOLIDAY_GREETINGS_ENABLED = false` removes the whole feature — the
       force flag included — in one edit.
   ────────────────────────────────────────────────────────────────────── */

/** Kill switch for the whole feature (force flag included). */
export const HOLIDAY_GREETINGS_ENABLED = true

export type Holiday = "christmas" | "newYear"

const STORAGE_KEY = "bela:holiday:v1"
const FORCE_KEY = "bela:holiday:force"

/** The slice of `Storage` this module uses — injectable for the tests. */
export interface KeyValueStore {
    getItem(key: string): string | null
    setItem(key: string, value: string): void
}

/** `window.localStorage`, or null where even reading the property throws. */
function defaultStore(): KeyValueStore | null {
    try {
        return typeof window === "undefined" ? null : window.localStorage
    } catch {
        return null
    }
}

/** Which occasion `now` falls on (device local date), or null. */
export function activeHoliday(now: Date): Holiday | null {
    const month = now.getMonth() // 0 = January
    const day = now.getDate()
    if (month === 11 && day === 25) return "christmas"
    if (month === 0 && day === 1) return "newYear"
    return null
}

/**
 * The year an occasion belongs to: the seen-state key and the `{year}` in
 * the New Year title. On its own day that is simply the current year; when
 * the New Year greeting is forced in December it names the year about to
 * start, so a check on 2 December 2026 reads "2027", like the real thing.
 */
export function occasionYear(holiday: Holiday, now: Date): number {
    const year = now.getFullYear()
    return holiday === "newYear" && now.getMonth() === 11 ? year + 1 : year
}

/** The dev force flag, if set to a known occasion. */
export function forcedHoliday(store: KeyValueStore | null = defaultStore()): Holiday | null {
    if (!store) return null
    try {
        const v = store.getItem(FORCE_KEY)
        return v === "christmas" || v === "newYear" ? v : null
    } catch {
        return null
    }
}

/** Occasions shown during THIS page load — the fallback when storage fails,
 *  and what keeps a forced greeting from coming back before a reload. */
const shownThisLoad = new Set<string>()

const memoKey = (holiday: Holiday, year: number) => `${holiday}:${year}`

function readSeen(store: KeyValueStore | null): Partial<Record<Holiday, number>> {
    if (!store) return {}
    try {
        const raw = store.getItem(STORAGE_KEY)
        if (!raw) return {}
        const parsed: unknown = JSON.parse(raw)
        return parsed && typeof parsed === "object" ? (parsed as Partial<Record<Holiday, number>>) : {}
    } catch {
        return {}
    }
}

/** Seen on this device this year (stored) or already during this page load. */
export function isHolidaySeen(holiday: Holiday, year: number, store: KeyValueStore | null = defaultStore()): boolean {
    if (shownThisLoad.has(memoKey(holiday, year))) return true
    return readSeen(store)[holiday] === year
}

/** Marks an occasion seen for `year`: in memory always, in storage when it works. */
export function markHolidaySeen(holiday: Holiday, year: number, store: KeyValueStore | null = defaultStore()): void {
    shownThisLoad.add(memoKey(holiday, year))
    if (!store) return
    try {
        store.setItem(STORAGE_KEY, JSON.stringify({ ...readSeen(store), [holiday]: year }))
    } catch {
        // Storage unavailable — the in-memory mark above covers this load.
    }
}

export interface PendingHoliday {
    holiday: Holiday
    year: number
}

/**
 * The greeting this page load should show, or null. The force flag wins over
 * the date and the stored seen-state, but not over the kill switch nor over
 * having been shown already during this page load.
 */
export function pendingHoliday(now: Date, store: KeyValueStore | null = defaultStore()): PendingHoliday | null {
    if (!HOLIDAY_GREETINGS_ENABLED) return null
    const forced = forcedHoliday(store)
    if (forced) {
        const year = occasionYear(forced, now)
        return shownThisLoad.has(memoKey(forced, year)) ? null : { holiday: forced, year }
    }
    const holiday = activeHoliday(now)
    if (!holiday) return null
    const year = occasionYear(holiday, now)
    return isHolidaySeen(holiday, year, store) ? null : { holiday, year }
}

/** Routes the greeting may appear on: never on a game table (it would land
 *  on someone's turn) and never over the sign-in / sign-up form. */
export function isGreetingRoute(pathname: string): boolean {
    return !pathname.startsWith("/igra/soba/")
        && !pathname.startsWith("/prijava")
        && !pathname.startsWith("/registracija")
        && !pathname.startsWith("/zaboravljena-lozinka")
        && !pathname.startsWith("/racun/akcija")
}

/** Any open Chakra dialog, drawer or sheet (they all run the dialog machine):
 *  the greeting does not open over one, and its Escape leaves one alone. */
export function isChakraDialogOpen(): boolean {
    if (typeof document === "undefined") return false
    return document.querySelector("[data-scope=\"dialog\"][data-part=\"content\"][data-state=\"open\"]") !== null
}

/** Test-only: forget what this page load has shown. */
export function resetHolidayMemoryForTests(): void {
    shownThisLoad.clear()
}
