/* ──────────────────────────────────────────────────────────────────────────
   One source of truth for the sticky header's height.

   Several screens pin something directly under the navbar — the tournament
   sidebar, the mobile section band, the map's computed height — and each of
   them used to hard-code its own guess. When the header changed size those
   guesses silently drifted, leaving either a gap or an overlap.

   Keep NavBar's rendered height equal to these values: they are the padding
   (py) plus the logo box plus the 1px bottom hairline.
   ────────────────────────────────────────────────────────────────────── */

/** Rendered navbar height, in px, per breakpoint — the row content only. On
 *  an installed iPhone PWA, or a native app on Android 16+, the header also
 *  carries `padding-top: var(--safe-top)` to clear the notch/Dynamic
 *  Island/status bar (see NavBar.tsx and index.html's `--safe-top`), so its
 *  actual on-screen height is this plus that inset. `NAVBAR_SAFE_TOP` below
 *  is that combined figure — every consumer that positions something UNDER
 *  the header must use it, not the raw px. */
import { isGamesSite } from "../site"

export const NAVBAR_H = { base: 48, md: 52 } as const

/** `NAVBAR_H` plus the safe-area inset, as a CSS length. `var(--safe-top)`
 *  (index.html) resolves to 0px wherever neither source applies (Android,
 *  desktop, an ordinary browser tab), so this is a no-op everywhere except a
 *  notched iPhone running the installed PWA or an edge-to-edge Android app. */
/*
 *  2026-10-12, owner: the lengths read `--nav-h` / `--nav-pin` (src/index.css)
 *  instead of baking in the px. Those variables equal NAVBAR_H at both
 *  breakpoints, so nothing moves on a portrait phone or a desktop; on a phone
 *  held sideways (`utils/shortLandscape.ts`) the bar is 40 px and scrolls
 *  away, and every consumer follows without knowing about that mode:
 *  `--nav-h` (the bar's height, for "fit the viewport under the bar" maths)
 *  drops to 40 px, `--nav-pin` (where sticky things pin) drops to 0. */
export const NAVBAR_SAFE_TOP = {
    base: "calc(var(--nav-h) + var(--safe-top))",
    md: "calc(var(--nav-h) + var(--safe-top))",
}

/** Where a sticky element pins under the bar, as CSS lengths — for `top`.
 *  The bar's height except on a phone held sideways, where the bar is not
 *  sticky and this is just the safe-area inset. */
export const NAVBAR_TOP = {
    base: "calc(var(--nav-pin) + var(--safe-top))",
    md: "calc(var(--nav-pin) + var(--safe-top))",
}

/** Navbar + the app Container's top padding (py={6} → 24px): where a card
 *  pinned inside the content column should come to rest. Pins, so it reads
 *  `--nav-pin` like NAVBAR_TOP. */
export const CONTENT_STICKY_TOP = {
    base: "calc(var(--nav-pin) + 24px + var(--safe-top))",
    md: "calc(var(--nav-pin) + 24px + var(--safe-top))",
}

/** Navbar + the app Container's top padding as a LAYOUT height — where the
 *  content column starts, for "fill the rest of the viewport" maths
 *  (`calc(100dvh - CONTENT_TOP.md)`). Same as CONTENT_STICKY_TOP except on a
 *  phone held sideways, where the bar is 40 px and not pinned: a sticky
 *  card rests at 24 px, but the column still starts under the bar. */
export const CONTENT_TOP = {
    base: "calc(var(--nav-h) + 24px + var(--safe-top))",
    md: "calc(var(--nav-h) + 24px + var(--safe-top))",
}

/** Where the shared toaster (`src/toaster.ts`) should start its "top"
 *  placement stack, as a single CSS length (zag-js's `offsets.top` is a
 *  plain string, not a Chakra responsive object, so this picks the larger
 *  `md` navbar height — 4px of extra clearance on `base` is harmless).
 *
 *  Why this exists: iOS 26 Safari tints the status bar from whatever fixed
 *  element touches the very top of the viewport, and never re-samples while
 *  a page (e.g. the game table) has scrolling locked. A toast placed at
 *  `top: 0` — zag-js's default — sits over that edge, so an error toast can
 *  leave the status bar red long after the toast itself is gone. Starting
 *  the stack below the sticky navbar keeps every toast, of any colour, off
 *  the top edge entirely. `max(env(safe-area-inset-top), offset)` in
 *  zag-js's own placement math means this value already dominates the
 *  bare safe-area inset, so no extra calc is needed on top of it. */
export const TOAST_TOP_OFFSET = `calc(${NAVBAR_H.md}px + var(--safe-top) + 8px)`

/** Approximate rendered height of `MobileTabBar` (below 600 px only — it is
 *  hidden from `NAV_TOP_QUERY` up): its own `pt="2"` + icon/label row + `py="2"` on each cell,
 *  NOT counting the `padding-bottom: var(--safe-bottom)` it adds on top for
 *  the home-indicator area. Anything else that must float clear of the bar
 *  on mobile (a bottom sheet, a floating action button) should add this
 *  PLUS that same safe-area term via `MOBILE_TABBAR_CLEARANCE` below, rather
 *  than re-guess the bar's height independently. */
export const MOBILE_TABBAR_H: number = isGamesSite ? 0 : 64

/* 2026-10-12, owner: the header's pill navigation takes over from the bottom
   tab bar at 600 px (37.5rem), not at Chakra's `md` (768 px). Between the two
   sit a Galaxy Fold opened in portrait (~690–744 px), a small tablet and a
   phone-sized browser window: wide enough that a phone tab bar looked lost,
   and in the owner's report on the Fold there was no navigation in sight.
   From here up the header row renders (icons-only pills below `md`, labels
   below `lg`, both from `lg`), the tab bar steps aside and `--tabbar-h`
   (src/index.css) drops to 0, so every clearance below follows on its own.
   `NAV_TOP_QUERY` is repeated in index.css (plain CSS cannot import it) —
   change both together. A phone held sideways (`SHORT_LANDSCAPE`) gets the
   header row too, at any width. */
export const NAV_TOP_QUERY = "(min-width: 37.5rem)"
/** `NAV_TOP_QUERY` as a `css` block key. */
export const NAV_TOP = `@media screen and ${NAV_TOP_QUERY}`

/** `MOBILE_TABBAR_H` plus the safe-area inset the bar itself pads for. Reads
 *  `--tabbar-h` (src/index.css): 64 px while the tab bar is drawn, 0 where the
 *  header carries the navigation instead (≥ 600 px, a phone held sideways). */
export const MOBILE_TABBAR_CLEARANCE = isGamesSite
    ? "calc(0px + var(--safe-bottom))"
    : "calc(var(--tabbar-h, 64px) + var(--safe-bottom))"

/** Padding for a full-screen `position: fixed; inset: 0` overlay — the belot
 *  stage, the declarations reveal, the trick history, the trump flash.
 *
 *  Such an overlay deliberately COVERS the whole screen, notch and home
 *  indicator included, because its backdrop is supposed to reach every edge.
 *  Its contents must not: with the WebView full-bleed on both platforms
 *  (`ios.contentInset: "never"`, Android's enforced edge-to-edge) nothing
 *  native is left to save a centred card from a landscape cutout or a close
 *  button from the gesture bar. Spread into the overlay's `css`, not its
 *  props, so it is one decision in one place.
 *
 *  The horizontal terms keep the 3-spacing gutter those overlays already had
 *  and only grow past it where a device edge is genuinely unusable; the
 *  vertical terms are the bare inset, since these overlays centre their
 *  content and had no vertical gutter to preserve. All four resolve to 0 on
 *  desktop and in an ordinary browser tab. */
export const OVERLAY_SAFE_INSET = {
    paddingTop: "var(--safe-top)",
    paddingBottom: "var(--safe-bottom)",
    paddingInlineStart: "max(var(--chakra-spacing-3), var(--safe-left))",
    paddingInlineEnd: "max(var(--chakra-spacing-3), var(--safe-right))",
} as const

/** The site footer's height (SiteFooter.tsx), px, where it is PINNED to the
 *  viewport bottom — `lg`+ (2026-10-12, owner; it was `md`+). A pane that is
 *  itself pinned and sized to the viewport (the tournament / profile sidebar,
 *  the map, the pairs panes) must stop above it, or its last rows sit behind
 *  the footer for good. One row: 12 px padding twice + a 32 px link row + the
 *  1 px hairline, rounded up. */
export const SITE_FOOTER_H = 58

/** Where the "Novosti" FAB (`whatsNew/WhatsNewFab.tsx`) sits, so that the
 *  active-room pill (`game/components/ActiveRoomWidget.tsx`) can dock right
 *  beside it instead of guessing — px, per breakpoint. */
export const WHATS_NEW_FAB = {
    size: 48,
    /** Gutter from the viewport's right edge, in px. The SAFE-AREA term is
     *  not baked in here because `ActiveRoomWidget` docks beside the FAB and
     *  needs to do arithmetic on this number; both consumers add
     *  `var(--safe-right)` on top (see `WHATS_NEW_FAB_RIGHT` below for the
     *  FAB's own ready-made value). Without it, a phone held in landscape
     *  puts both of them under the cutout. */
    right: { base: 16, md: 24 },
    bottom: {
        base: `calc(${MOBILE_TABBAR_CLEARANCE} + 12px)`,
        /* md+ has no tab bar, so nothing else is paying for the home
           indicator at this edge — an iPad in a native shell would otherwise
           put the FAB on top of it. */
        md: "calc(88px + var(--safe-bottom))",
    },
} as const

/** `WHATS_NEW_FAB.right` with the landscape-cutout inset already added, for
 *  anything docking to the right edge that is NOT doing arithmetic on the
 *  gutter. */
export const WHATS_NEW_FAB_RIGHT = {
    base: `calc(${WHATS_NEW_FAB.right.base}px + var(--safe-right))`,
    md: `calc(${WHATS_NEW_FAB.right.md}px + var(--safe-right))`,
}
