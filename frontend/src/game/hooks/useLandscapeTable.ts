import { useSyncExternalStore } from "react"
import { useLocation } from "react-router-dom"
import { isTablet, subscribeTablet as subscribeTabletFact } from "../../utils/tablet"
import { LANDSCAPE_TABLE_QUERY, TABLET_LANDSCAPE_QUERY } from "../landscapeQuery"
import { usePreferNormalLayout, useTablePlaying } from "../landscapeTableStore"

/* ──────────────────────────────────────────────────────────────────────────
   useLandscapeTable — is THIS screen the full-screen landscape table?
   (2026-10-12, owner.)

   Three facts, all required: the route is a game room (`/igra/soba/*`),
   the viewport matches `LANDSCAPE_TABLE_QUERY` (a phone held sideways), and
   a TABLE is up — `landscapeTableStore`, written by the room page from its
   room status (third pass, 2026-10-12, owner): the waiting room and the
   finished game keep the ordinary layout and chrome however the phone is
   held. The query is the ONE constant in `landscapeQuery.ts` (re-exported
   by `tableStyles.ts` for `css` blocks), so a `css` block on the room page
   and this hook can never disagree about where the mode starts.

   `App.tsx` reads it to leave the NavBar, SiteFooter, MobileTabBar out of
   the tree; `GameRoomPage` reads it to swap the column for
   `GameRoomLandscape`. Portrait and md+ desktop are untouched: the query is
   false there, and so is this.

   A fourth fact (2026-10-12, owner): the player has not asked for the
   ordinary layout with the rotation button (`preferNormal` in
   `landscapeTableStore`, remembered per device).

   A tablet held sideways counts too (2026-10-29, owner): EITHER the phone
   query or `TABLET_LANDSCAPE_QUERY` && `isTablet()` (the touch/width fact
   and its dev override live in `utils/tablet.ts`) — one answer.
   `useTabletLandscapeMedia` tells the two apart where it matters (no
   "rotate to portrait" request on a tablet).
   ────────────────────────────────────────────────────────────────────── */

const ROOM_PREFIX = "/igra/soba/"

function hasMatchMedia(): boolean {
    return typeof window !== "undefined" && typeof window.matchMedia === "function"
}

function subscribeTo(queries: readonly string[]) {
    return (onChange: () => void): (() => void) => {
        if (!hasMatchMedia()) return () => {}
        const lists = queries.map((query) => window.matchMedia(query))
        lists.forEach((list) => list.addEventListener("change", onChange))
        const unsubscribeTablet = subscribeTabletFact(onChange)
        return () => {
            lists.forEach((list) => list.removeEventListener("change", onChange))
            unsubscribeTablet()
        }
    }
}

const subscribe = subscribeTo([LANDSCAPE_TABLE_QUERY, TABLET_LANDSCAPE_QUERY])
const subscribeTablet = subscribeTo([TABLET_LANDSCAPE_QUERY])

function tabletSnapshot(): boolean {
    if (!hasMatchMedia()) return false
    return isTablet() && window.matchMedia(TABLET_LANDSCAPE_QUERY).matches
}

function snapshot(): boolean {
    if (!hasMatchMedia()) return false
    return window.matchMedia(LANDSCAPE_TABLE_QUERY).matches || tabletSnapshot()
}

function serverSnapshot(): boolean {
    return false
}

/** True while the viewport is a landscape phone or a landscape tablet
 *  (route-independent). */
export function useLandscapeTableMedia(): boolean {
    return useSyncExternalStore(subscribe, snapshot, serverSnapshot)
}

/** True while the viewport is a landscape TABLET (2026-10-29, owner). */
export function useTabletLandscapeMedia(): boolean {
    return useSyncExternalStore(subscribeTablet, tabletSnapshot, serverSnapshot)
}

/** True on a game-room route on a landscape phone or tablet while the table is up,
 *  unless the player switched to the ordinary layout. */
export function useLandscapeTable(): boolean {
    const { pathname } = useLocation()
    const landscape = useLandscapeTableMedia()
    const playing = useTablePlaying()
    const preferNormal = usePreferNormalLayout()
    return landscape && playing && !preferNormal && pathname.startsWith(ROOM_PREFIX)
}
