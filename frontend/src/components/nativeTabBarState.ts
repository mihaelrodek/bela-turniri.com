import { useEffect, useState } from "react"
import { useLocation } from "react-router-dom"
import { DESIGN } from "../designFlags"
import { isNative } from "../platform"
import { gameLearnPath, isGamesSite } from "../site"

/* ──────────────────────────────────────────────────────────────────────────
   The native tab bar's facts, apart from its JSX (2026-10-14, design review,
   Faza 3 item 2) — App.tsx needs them to drop the web header and to move
   bottom-docked page chrome above the bar, and a component file may only
   export components (react-refresh).

   On when the games app runs in its Capacitor shell; the web, the
   bela-turniri.com app and every browser keep the header exactly as it is.
   ────────────────────────────────────────────────────────────────────── */

/** The games app's native shell draws Igraj · Blok · Profil at the bottom. */
export const NATIVE_TAB_BAR: boolean = DESIGN.nativeTabBar && isNative && isGamesSite

/** UITabBar's own height (49 pt); the home-indicator inset comes on top. */
export const NATIVE_TAB_BAR_H = 49

/** `--safe-bottom` as index.html defines it, spelled out: App.tsx redefines
 *  `--safe-bottom` for the page while the bar is up (bar + inset), and a
 *  custom property cannot refer to itself. */
export const RAW_SAFE_BOTTOM = "max(env(safe-area-inset-bottom, 0px), var(--safe-area-inset-bottom, 0px))"

const TEXT_INPUT_TYPES = new Set(["text", "search", "email", "tel", "url", "number", "password", "date", "time", "datetime-local"])

function raisesKeyboard(el: Element | null): boolean {
    if (!(el instanceof HTMLElement)) return false
    if (el.isContentEditable || el instanceof HTMLTextAreaElement) return true
    return el instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(el.type)
}

/** True while a text field has focus — the bar steps aside for the keyboard,
 *  as MobileTabBar's does (2026-09-29). */
function useKeyboardOpen(): boolean {
    const [open, setOpen] = useState(() => typeof document !== "undefined" && raisesKeyboard(document.activeElement))
    useEffect(() => {
        if (!NATIVE_TAB_BAR) return
        const sync = () => setOpen(raisesKeyboard(document.activeElement))
        const onFocusOut = () => window.setTimeout(sync, 0)
        document.addEventListener("focusin", sync)
        document.addEventListener("focusout", onFocusOut)
        return () => {
            document.removeEventListener("focusin", sync)
            document.removeEventListener("focusout", onFocusOut)
        }
    }, [])
    return open
}

/** Whether the bar is on screen right now. Off in a game room (the room is a
 *  full-screen, modal-like place — `tab-bars.md`: "the exception is when a
 *  modal view covers the tab bar"; the room has its own way out), in the
 *  practice game (its hand docks on the bottom edge; it has its own X), and
 *  while the keyboard is up. */
export function useNativeTabBarVisible(): boolean {
    const { pathname } = useLocation()
    const keyboardOpen = useKeyboardOpen()
    if (!NATIVE_TAB_BAR || keyboardOpen) return false
    if (pathname.startsWith("/igra/soba")) return false
    if (pathname.startsWith(gameLearnPath)) return false
    return true
}
