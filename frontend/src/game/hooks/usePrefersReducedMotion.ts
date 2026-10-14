import { useEffect, useState } from "react"
import { useGamePrefs } from "./useGamePrefs"

const QUERY = "(prefers-reduced-motion: reduce)"

/**
 * True when the OS asks for reduced motion. Every animation on the table —
 * the card flying in, the trick sliding to its winner, the countdown ring —
 * checks this and either shortens or drops the transition rather than
 * relying on a CSS media query alone, because several of them are driven from
 * JS timers (see `useEventQueue`) which CSS cannot shorten.
 */
export function usePrefersReducedMotion(): boolean {
    const [reduced, setReduced] = useState(() => {
        try {
            return window.matchMedia(QUERY).matches
        } catch {
            return false
        }
    })

    useEffect(() => {
        let media: MediaQueryList
        try {
            media = window.matchMedia(QUERY)
        } catch {
            return
        }
        const onChange = () => setReduced(media.matches)
        setReduced(media.matches)
        media.addEventListener("change", onChange)
        return () => media.removeEventListener("change", onChange)
    }, [])

    return reduced
}

/**
 * One switch for the parts of the app the game's components cannot reach
 * (2026-10-14, motion review F7): while the table is mounted and motion is
 * reduced — by the OS OR by the in-game "Smanji animacije" — the root
 * element carries `data-reduce-motion`, so global CSS (Chakra's dialog and
 * drawer recipes, owned by the sheets) can swap its slides and scales for a
 * short cross-fade with `[data-reduce-motion] …` selectors.
 */
export function useReduceMotionAttribute(reduced: boolean): void {
    useEffect(() => {
        if (!reduced) return
        const root = document.documentElement
        root.dataset.reduceMotion = ""
        return () => {
            delete root.dataset.reduceMotion
        }
    }, [reduced])
}

/**
 * The OS preference OR the in-game "Smanji animacije" — the same rule
 * `GameRoomPage` applies — for the overlays that mount on their own and are
 * not handed a `reducedMotion` prop (2026-10-14, motion review: BelaFlash,
 * TrumpFlash, the declarations / trick-history overlays, the bela prompt).
 */
export function useTableReducedMotion(): boolean {
    const system = usePrefersReducedMotion()
    const [prefs] = useGamePrefs()
    return system || prefs.reduceMotion
}
