import { useEffect } from "react"

/* ── Home-only wallpaper (2026-10-14, art-director pass, critique I1) ──────
   The card art used to sit behind EVERY route — legal pages, forms, admin —
   where it stopped meaning anything. With `SITE_DESIGN.wallpaperHomeOnly`
   it paints only while a page asks for it through `useHomeWallpaper()`
   (today: the home listing, `TournamentsPage`); everywhere else the canvas
   is plain `bg.canvas`. `AppBackground` is mounted ABOVE the router
   (main.tsx, see the header for why), so it cannot read the route itself —
   a tiny ref-counted store carries the request instead. Flag off = always
   on, the previous behaviour. */
let wallpaperRequests = 0
const wallpaperListeners = new Set<() => void>()
const emitWallpaper = () => wallpaperListeners.forEach((l) => l())
export const subscribeWallpaper = (l: () => void) => {
    wallpaperListeners.add(l)
    return () => { wallpaperListeners.delete(l) }
}
export const wallpaperRequested = () => wallpaperRequests > 0

/** Show the card-art wallpaper while the calling page is mounted. */
export function useHomeWallpaper() {
    useEffect(() => {
        wallpaperRequests += 1
        emitWallpaper()
        return () => {
            wallpaperRequests -= 1
            emitWallpaper()
        }
    }, [])
}
