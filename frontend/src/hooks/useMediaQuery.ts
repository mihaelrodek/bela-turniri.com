import { useCallback, useSyncExternalStore } from "react"

/* True while `query` matches (2026-10-12, owner). For the few places that
   must render differently — not merely style differently — at a width a
   Chakra breakpoint does not name (e.g. `NAV_TOP_QUERY`, 600 px). Plain
   styling should prefer a `css={{ "@media …": … }}` block, which needs no
   render. `false` where matchMedia does not exist. */
export function useMediaQuery(query: string): boolean {
    const subscribe = useCallback((onChange: () => void) => {
        if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {}
        const list = window.matchMedia(query)
        list.addEventListener("change", onChange)
        return () => list.removeEventListener("change", onChange)
    }, [query])
    const snapshot = useCallback(() => {
        if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false
        return window.matchMedia(query).matches
    }, [query])
    return useSyncExternalStore(subscribe, snapshot, () => false)
}
