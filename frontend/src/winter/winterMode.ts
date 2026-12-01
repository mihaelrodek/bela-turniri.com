import { useCallback, useSyncExternalStore } from "react"

/* ──────────────────────────────────────────────────────────────────────────
   Winter mode ("Zimski ugođaj", 2026-11-26) — snow, a wintry backdrop and
   winter-dressed mađarice for the cold months.

   ONE switch for the whole app, on both sites. Everything seasonal reads it
   from here and nowhere else:

     • render logic   `useWinterMode().on` / `isWinterOn()`
     • styling        the `WINTER` css key (`html[data-winter] &`), which this
                      module keeps in sync on the root element — same pattern
                      as `TABLET` in `utils/tablet.ts`

   Rules:
     • SEASONAL. Outside the season (`isWinterSeason`) the mode is off and the
       toggle is not offered (`available === false`), whatever is stored.
     • ON by default in season; the player can turn it off in the settings
       (game settings sheet, profile settings). Per device, like the game
       prefs: plain localStorage, never synced to the profile.
     • `WINTER_MODE_ENABLED = false` removes the whole feature in one edit.
     • Dev override: `localStorage["bela:winter:force"] = "1"` makes the
       season check pass on any date, for checking it in July.

   Every storage access is wrapped: storage can be unavailable (private mode)
   and the default must still work.
   ────────────────────────────────────────────────────────────────────── */

/** Kill switch for the whole feature. */
export const WINTER_MODE_ENABLED = true

/** Style key: `css={{ [WINTER]: { … } }}` applies only while winter mode is on. */
export const WINTER = "html[data-winter] &"

const STORAGE_KEY = "bela:winter:v1"
const FORCE_KEY = "bela:winter:force"

/** 20 November – 28/29 February, in the device's local time. */
export function isWinterSeason(date: Date = new Date()): boolean {
    const month = date.getMonth() // 0 = January
    if (month === 11 || month === 0 || month === 1) return true
    return month === 10 && date.getDate() >= 20
}

function forced(): boolean {
    try {
        return localStorage.getItem(FORCE_KEY) === "1"
    } catch {
        return false
    }
}

/** Stored choice: absent reads as ON, only a stored "off" turns it off. */
function loadEnabled(): boolean {
    try {
        return localStorage.getItem(STORAGE_KEY) !== "off"
    } catch {
        return true
    }
}

export interface WinterModeState {
    /** In season (or forced) and not killed — the toggle is offered. */
    available: boolean
    /** Winter visuals should be shown right now (`available` and not switched off). */
    on: boolean
}

function compute(enabled: boolean): WinterModeState {
    const available = WINTER_MODE_ENABLED && (isWinterSeason() || forced())
    return { available, on: available && enabled }
}

let enabled = loadEnabled()
let current: WinterModeState = compute(enabled)
const listeners = new Set<() => void>()
const OFF: WinterModeState = { available: false, on: false }

function syncRoot() {
    if (typeof document === "undefined") return
    const root = document.documentElement
    if (current.on) root.setAttribute("data-winter", "")
    else root.removeAttribute("data-winter")
}
syncRoot()

export function getWinterMode(): WinterModeState {
    return current
}

/** For non-React code (canvas loops, card helpers). */
export function isWinterOn(): boolean {
    return current.on
}

export function setWinterEnabled(next: boolean) {
    enabled = next
    try {
        localStorage.setItem(STORAGE_KEY, next ? "on" : "off")
    } catch {
        // Storage unavailable — keep the in-memory value for this session.
    }
    current = compute(enabled)
    syncRoot()
    listeners.forEach((l) => l())
}

export function subscribeWinterMode(l: () => void) {
    listeners.add(l)
    return () => {
        listeners.delete(l)
    }
}

export function useWinterMode(): WinterModeState & { setOn: (next: boolean) => void } {
    const state = useSyncExternalStore(subscribeWinterMode, getWinterMode, () => OFF)
    const setOn = useCallback((next: boolean) => setWinterEnabled(next), [])
    return { ...state, setOn }
}
