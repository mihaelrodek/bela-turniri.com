import { useSyncExternalStore } from "react"
import { Box } from "@chakra-ui/react"
import { SITE_DESIGN } from "../designFlagsSite"
import { subscribeWallpaper, wallpaperRequested } from "./wallpaper"
import { useWinterMode } from "../winter/winterMode"

/* ──────────────────────────────────────────────────────────────────────────
   AppBackground — the faint four-suit card art behind the whole app.

   Previously this was `background-image` + `background-attachment: fixed`
   directly on `html, body` (see the removed comment in system.ts). That
   relies on `background-attachment: fixed`, which iOS Safari does not
   honour on the document's scrolling element — it silently falls back to
   `scroll`. Two visible bugs followed, both reported live: the art appeared
   to sit at a different spot per tab, and it moved with the page instead of
   staying anchored to the screen. The reason for both is the same: with
   `background-attachment: scroll`, `background-position: center` centres
   within the ELEMENT'S OWN painted box — for `body` that is its full
   scrollable content height, not the viewport — so a tab with more content
   (a taller `body`) centres the image lower down that taller box, and
   scrolling moves the page under it exactly like any other background that
   scrolls with content.

   The fix is a real DOM node with `position: fixed`, not a CSS property that
   iOS ignores. A fixed-position element's box IS the viewport by definition
   (as long as no ancestor establishes a containing block via `transform`/
   `filter`/`will-change` — this is mounted as a top-level sibling in
   `main.tsx`, above the router and every dialog/portal, specifically to
   avoid that), so `background-position: center` now always means the centre
   of the SCREEN, on every tab, unaffected by scroll or page height. This
   sidesteps the iOS bug entirely rather than working around it, because
   nothing here depends on `background-attachment` doing anything at all.

   `pointerEvents="none"` so it never intercepts a tap; `aria-hidden` because
   it is decorative.

   `zIndex: -1` — the obvious choice for "paint behind everything" — does
   NOT work in this app and must stay `0` (Chakra's default; the prop is
   omitted below on purpose). Confirmed live: at -1 the image never painted
   at any opacity, at 0 it sits correctly behind every panel, at a large
   positive value it draws over them. Something in the ChakraProvider tree
   (very likely its own root wrapper painting an opaque background at
   `z-index: auto`, the same class of issue this file's own header used to
   describe for a `body::before` pseudo) sits between this element and the
   true canvas — a negative z-index here ends up BEHIND that opaque layer,
   not in front of it. `z-index: 0` plus DOM ORDER does the actual work:
   this component is mounted before the router tree (main.tsx), so at equal
   stacking level every real panel — rendered later — simply paints on top
   of it, which is all "behind everything opaque, visible through the gaps"
   ever required.
   ────────────────────────────────────────────────────────────────────── */

/** Winter mode: a faint cold tint at the top and a soft snow-drift band at the
 *  bottom. Same layer rules as the wallpaper (fixed, z 0, DOM order, no
 *  pointer events); rendered only while winter mode is on, on every page. */
function WinterBackdrop() {
    return (
        <Box
            aria-hidden="true"
            pointerEvents="none"
            position="fixed"
            inset="0"
            css={{
                "--wb-tint": "rgba(120,160,205,0.10)",
                "--wb-drift": "rgba(176,204,232,0.30)",
                _dark: { "--wb-tint": "rgba(130,170,220,0.07)", "--wb-drift": "rgba(205,225,250,0.07)" },
                backgroundImage: [
                    "radial-gradient(ellipse 120% 40% at 50% 0%, var(--wb-tint), transparent 70%)",
                    "radial-gradient(ellipse 45% 100% at 12% 100%, var(--wb-drift) 0 60%, transparent 61%)",
                    "radial-gradient(ellipse 55% 100% at 55% 100%, var(--wb-drift) 0 55%, transparent 56%)",
                    "radial-gradient(ellipse 40% 100% at 92% 100%, var(--wb-drift) 0 60%, transparent 61%)",
                ].join(", "),
                backgroundSize: "100% 100%, 100% 9vh, 100% 11vh, 100% 8vh",
                backgroundPosition: "0 0, 0 100%, 0 100%, 0 100%",
                backgroundRepeat: "no-repeat",
            }}
        />
    )
}

export default function AppBackground() {
    const requested = useSyncExternalStore(subscribeWallpaper, wallpaperRequested, wallpaperRequested)
    const { on: winter } = useWinterMode()
    const wallpaper = !(SITE_DESIGN.wallpaperHomeOnly && !requested)
    if (!wallpaper && !winter) return null
    return (
        <>
            {winter && <WinterBackdrop />}
            {wallpaper && <Wallpaper />}
        </>
    )
}

function Wallpaper() {
    return (
        <Box
            aria-hidden="true"
            pointerEvents="none"
            position="fixed"
            inset="0"
            // zIndex deliberately omitted (defaults to 0) — see the header
            // comment: -1 never painted in this app, 0 does.
            // No backgroundColor here on purpose: `html, body` (system.ts)
            // still owns `bg.canvas`, which shows through this element's
            // transparent pixels without this needing its own copy.
            backgroundImage="url(/bg-cards-faded.png)"
            backgroundSize={{ base: "95%", md: "70%", lg: "55%" }}
            backgroundPosition="center"
            backgroundRepeat="no-repeat"
            // THEME.md --art-opacity: .10 light / .07 dark. `bg-cards-faded.png`
            // ALREADY has the light value baked into its alpha channel (max
            // alpha 25/255 = .098), so light is left at 1 — multiplying by .10
            // again would make the art ~1 % and effectively invisible. Dark
            // scales that baked .098 by .7 to land on .07. This is the layer's
            // own opacity (decorative, no text), not text dimming.
            opacity={{ base: 1, _dark: 0.7 }}
        />
    )
}
