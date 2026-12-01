/* ──────────────────────────────────────────────────────────────────────────
   Tablet — an iPad or an Android tablet, either way up (2026-10-28, owner:
   "mogu li se dijelovi app prilagoditi tabletnom prikazu").

   ONE definition for the whole app, like `SHORT_LANDSCAPE`. A tablet is a
   TOUCH screen that is past the phone breakpoint and tall enough to be
   more than a phone on its side:

     (min-width: 48em) and (min-height: 640px) and (hover: none)

   `hover: none` keeps a desktop browser at the same size on the desktop
   layout (`game/DESIGN.md` §7.6 asserts the table's factor 1 on 1440×900);
   an iPad reports `hover: none` even with a Magic Keyboard attached. The
   iPad mini (744 px) stays below `md` and keeps the phone layouts, which
   were tuned for it.

   Two faces, both from the same snapshot:
     • JS: `isTablet()` / `useTablet()` for layout that must RENDER
       differently (another component, another arrangement).
     • CSS: `html[data-tablet]`, set on the root by this module, as the
       css-block key `TABLET`: `css={{ [TABLET]: { px: "8" } }}`. An
       attribute rather than a media query so the DEV OVERRIDE below works
       for styling too, and a `css` block keyed on it wins over `{ base,
       md }` props on the same element (higher specificity).

   Dev override: `localStorage["bela:tablet"]` = "1" forces tablet, "0"
   forces phone/desktop — for checking a layout in a desktop browser
   without a touch screen. Read once at load.
   ────────────────────────────────────────────────────────────────────── */

import { useSyncExternalStore } from "react"

export const TABLET_QUERY = "(min-width: 48em) and (min-height: 640px) and (hover: none)"

/** Chakra `css` block key — `css={{ [TABLET]: { … } }}`. */
export const TABLET = "html[data-tablet] &"

const OVERRIDE_KEY = "bela:tablet"

function override(): boolean | null {
    try {
        const v = window.localStorage.getItem(OVERRIDE_KEY)
        return v === "1" ? true : v === "0" ? false : null
    } catch {
        return null
    }
}

function compute(): boolean {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false
    return override() ?? window.matchMedia(TABLET_QUERY).matches
}

let current = compute()
const listeners = new Set<() => void>()

function apply(next: boolean) {
    current = next
    if (typeof document !== "undefined") {
        if (next) document.documentElement.setAttribute("data-tablet", "")
        else document.documentElement.removeAttribute("data-tablet")
    }
    listeners.forEach((l) => l())
}

if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    apply(current)
    window.matchMedia(TABLET_QUERY).addEventListener("change", () => apply(compute()))
}

/** The current answer, for code outside React (e.g. `useTableScale`). */
export function isTablet(): boolean {
    return current
}

/** Subscribe to changes of `isTablet()` — for a store that combines it
 *  with its own media queries (`useLandscapeTable`). */
export function subscribeTablet(onChange: () => void): () => void {
    listeners.add(onChange)
    return () => listeners.delete(onChange)
}

/** True on a tablet (`TABLET_QUERY`, or the dev override). */
export function useTablet(): boolean {
    return useSyncExternalStore(subscribeTablet, isTablet, () => false)
}
