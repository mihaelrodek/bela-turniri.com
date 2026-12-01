import { LANDSCAPE_TABLE_QUERY } from "../landscapeQuery"
import { TABLET } from "../../utils/tablet"
import { WINTER } from "../../winter/winterMode"
import { TABLETOP } from "../../utils/formFactor"
import { CONTENT_TOP, NAVBAR_SAFE_TOP } from "../../components/navChrome"
/** Theme-aware game surfaces and responsive seat/card geometry. */

const BLUR = {
    backdropFilter: "saturate(150%) blur(12px)",
    WebkitBackdropFilter: "saturate(150%) blur(12px)",
} as const

const BLUR_STRONG = {
    backdropFilter: "saturate(150%) blur(16px)",
    WebkitBackdropFilter: "saturate(150%) blur(16px)",
} as const

export const TEAM = {
    /** My pair — me and the seat opposite me. */
    us: "brand.fg",
    /** The other pair. THEME.md (2026-09-21 rollout): team ONI = `tan`, the
     *  secondary accent, because the brand ramp is one hue and a second team
     *  needs a second one. */
    them: "tan",
} as const

export type TeamSide = keyof typeof TEAM

/** Neutral, theme-aware surfaces; the application artwork stays visible. */
export const PLAY_AREA = {
    bg: "transparent",
    color: "fg.ink",
    // Winter mode: a frosted upper rim, painted behind every child (first in
    // DOM order, pointer-events none). Contrast of anything on top is
    // untouched — the tint is under 12 % and only in the top 56 px.
    css: {
        [WINTER]: {
            "&::before": {
                content: '""',
                position: "absolute",
                insetInline: 0,
                top: 0,
                height: "56px",
                pointerEvents: "none",
                backgroundImage: "linear-gradient(to bottom, rgba(150,190,230,0.14), transparent)",
                _dark: { backgroundImage: "linear-gradient(to bottom, rgba(220,235,255,0.09), transparent)" },
            },
        },
    },
}

export const GLASS = {
    bg: "bg.panel",
    borderWidth: "1px",
    borderColor: "border.subtle",
    boxShadow: "0 2px 10px rgba(0,0,0,0.03)",
    css: BLUR,
}

export const GLASS_STRONG = {
    bg: "bg.opaque",
    borderWidth: "1px",
    borderColor: "border",
    css: BLUR_STRONG,
}

export const INK = "fg.ink"
export const INK_MUTED = "fg.muted"

/** A landscape phone (and any very short window): the table has to give the
 *  hand its 68 px and take the difference out of padding.
 *
 *  Since 2026-10-12 a landscape PHONE on the room route gets its own
 *  full-screen layout instead (`LANDSCAPE_TABLE`, `pages/GameRoomLandscape`),
 *  and that layout renders none of the elements carrying SHORT rules — so
 *  SHORT stays for whatever else is short, and the two never apply to the
 *  same element. */
export const SHORT = "@media (max-height: 560px)"

/** The full-screen landscape table (2026-10-12, owner): a phone held
 *  sideways on `/igra/soba/*`. The bare query is what `matchMedia` takes
 *  (`hooks/useLandscapeTable.ts`); `LANDSCAPE_TABLE` is the same thing for
 *  a `css` block. One constant, reused — never a second guess at the height. */
export { LANDSCAPE_TABLE_QUERY }
export const LANDSCAPE_TABLE = `@media ${LANDSCAPE_TABLE_QUERY}`

/** A small phone in portrait (iPhone SE and friends). The scoreboard and the
 *  hand tray are fixed costs, so what is left for the felt is thin enough
 *  that a full-size trick would run into the seats: the pile scales down
 *  instead of the seats being pushed off the felt. */
export const TIGHT = "@media (max-height: 700px)"

/** Narrow phones (320–360 px wide). Seat names give up a little width and
 * the trick contracts before either can be clipped by the viewport edge. */
export const NARROW = "@media (max-width: 360px)"

/** The `md` breakpoint as a raw query, so the table's geometry variables can
 *  live in ONE nested `css` object instead of being split between a Chakra
 *  responsive prop and two media queries that would then disagree. */
export const WIDE = "@media (min-width: 48em)"

/** Desktop pointers only. A "lift on hover" on a touch screen fires on the
 *  tap that plays the card, i.e. always and pointlessly. */
export const HOVER = "@media (hover: hover) and (pointer: fine)"

/* ── tabletop / flex mode (2026-10-29, owner; docs/FOLDABLES.md §4) ─────
   The portrait column split at a horizontal hinge: the top segment is
   looked at (score + felt), the bottom one is touched (pill, hand, action
   slot). Three wrappers that are `display: contents` everywhere else, so a
   flat device lays the same children out exactly as before. The column's
   top sits under the (possibly hidden) navbar — `NAVBAR_SAFE_TOP` below
   48em, `CONTENT_TOP` from it, the room root's own offsets — so the upper
   wrapper ends on the hinge; the hinge band is a spacer; the lower wrapper
   takes the rest and centres its rows. */
const TT_UPPER_BASE = `calc(var(--fold-segment-start-height, 50vh) - ${NAVBAR_SAFE_TOP.base})`
const TT_UPPER_WIDE = `calc(var(--fold-segment-start-height, 50vh) - ${CONTENT_TOP.md})`
/** The score panel above the felt in the top segment, for `--box-h`. */
const TT_HEADER = 106

export const TABLETOP_UPPER = {
    display: "contents",
    [TABLETOP]: {
        display: "flex",
        flexDirection: "column",
        flex: "none",
        minHeight: 0,
        height: TT_UPPER_BASE,
        [WIDE]: { height: TT_UPPER_WIDE },
    },
} as const

export const TABLETOP_HINGE = {
    display: "none",
    [TABLETOP]: { display: "block", flex: "none", height: "var(--fold-height, 0px)" },
} as const

export const TABLETOP_LOWER = {
    display: "contents",
    [TABLETOP]: {
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        flex: "1 1 0",
        minHeight: 0,
    },
} as const

/** Shared geometry keeps player seats clear of the central trick.
 * The centre follows the available height, including compact desktop windows. */

/** The reserved height of one seat block: the 42 px avatar in its 3 px ring
 *  (48), 10 px of padding above it that clears the dealer/caller badges'
 *  overhang (2026-09-20, user report — was 2 px, which let the turn frame's
 *  border cut across both badges; see the padding comment in `Seat.tsx`), 4
 *  px, the name pill (22), 2 px, and the 17 px status slot. Stated here
 *  because the anchors clamp against it and the box's own floor is the sum
 *  of it and the two gaps — see `Seat.tsx` for the drawing. */
const SEAT_BLOCK = "102px"
/** The same block on a tablet: a 72 px avatar (+30) and a 15 px name (+6)
 *  — `Seat.tsx` sizes both off `useTablet()` (2026-10-29, owner: avatars
 *  bigger; was 52 / 13 → 114). Keep in step with `TABLET_SEAT_EXTRA` in
 *  `hooks/useTableScale.ts`. */
const TABLET_SEAT_BLOCK = "138px"

/**
 * The geometry block for the table's root element.
 *
 * @param bottomSeat true when seat "bottom" is actually drawn on the felt
 *   (i.e. we are a spectator); then the centre has to sit a full seat above
 *   the bottom edge instead of just clearing the pile, and the box needs the
 *   height to put that seat in.
 */
export function tableGeometry(bottomSeat: boolean) {
    const cyBottom = bottomSeat
        ? "calc(var(--seat-y) + var(--seat-h))"
        : "var(--cy-free)"
    // A spectator's box carries two full seat blocks (top and bottom) plus
    // both gaps, so its floor is ~90 px taller than a player's.
    // The table lives in the remaining height after the score board, hand,
    // reactions and iPhone safe areas. `vh` alone is wrong there: a standalone
    // iPhone PWA loses the status-bar inset, while DevTools commonly does not.
    // Keep the requested clamp, but cap it at the parent we actually received
    // so the seat anchors and trick centre shrink with the visible felt.
    const boxH = (min: number, vh: number, max: number) =>
        `min(100%, clamp(${bottomSeat ? min + 90 : min}px, ${vh}vh, ${bottomSeat ? max + 90 : max}px))`
    // How fast the vertical gap grows with the box. On a phone the box is
    // barely taller than the ring, so this stays at the pile's clearance: the
    // partner sits right above the trick, and the slack lives OUTSIDE the
    // box, where the parent splits it evenly (2026-09-20). A spectator's ring
    // has to fit twice over (`--cy-bottom` is a whole seat for them).
    const vy = bottomSeat ? "0.22" : "0.24"
    // From 48em the column is not height-starved (the hand is one row there),
    // so the felt keeps the geometry it has always had: a centred ring and a
    // gentler rate. The compaction below is a phone fix, not a desktop one.
    const vyWide = bottomSeat ? "0.22" : "0.32"
    // A tablet's box is up to 960 px, so the partner may go further up —
    // a spectator's ring still has to fit twice (2026-10-28, owner).
    const vyTablet = bottomSeat ? "0.30" : "0.36"

    return {
        // Just the ring: partner block (102, see SEAT_BLOCK) + its 14 px
        // offset + `--seat-y` above the centre, `--cy-free` below it.
        //
        // ON A PHONE THE RING FOLLOWS `--pile-k` (2026-09-20). The trick is
        // drawn at `md` and scaled by that factor, which `useTableScale`
        // works out from the real screen; the two clearances that stand off
        // from the trick scale with it, so the box is exactly as tall as the
        // ring it holds — 116 px that never change plus 214 px that do. There
        // is no `vh` term and no TIGHT step any more: both were guesses at
        // what the hook now measures. Keep 116/214 in step with RING_FIXED /
        // RING_SCALED in `hooks/useTableScale.ts`.
        "--box-h": `min(100%, calc(${bottomSeat ? 206 : 116}px + var(--pile-k, 1) * 214px))`,
        "--seat-w": "92px",
        "--seat-h": SEAT_BLOCK,
        /** How close a flank seat may come to the felt's own edge. Without
         *  it the turn frame's 2 px green border ended up ON the screen edge
         *  on a phone and was all but invisible (2026-09-20, user report). */
        "--seat-gutter": "8px",
        "--seat-overlap": "18px",
        // Clearances for the `md` pile (TrickArea's REST_X/REST_Y plus half a
        // 72 × 116 card: 66+36 and 42+58), times the factor the pile is
        // actually drawn at.
        "--seat-clear-x": "calc(var(--pile-k, 1) * 104px)",
        "--seat-clear-y": "calc(var(--pile-k, 1) * 102px)",
        /** Grows with the box, never below the pile's clearance, and capped
         *  so a very tall window does not fling the seats into the corners. */
        "--seat-x": "max(var(--seat-clear-x), min(calc(0.46 * var(--box-h)), 200px))",
        "--seat-y": `max(var(--seat-clear-y), min(calc(${vy} * var(--box-h)), 200px))`,
        /** Room under the pile when nothing is seated there: the `sm` pile's
         *  own half-height plus a small margin, as a CONSTANT. Tying it to
         *  `--seat-y` made it grow with the box, and every pixel it grew was
         *  a pixel of empty felt between the trick and the hand tray. */
        "--cy-free": "calc(var(--pile-k, 1) * 112px)",
        "--cy-bottom": cyBottom,
        /** Distance of the table's centre from the TOP of the box. For a
         *  player it is the complement of `--cy-bottom`, so the pile always
         *  rests the same short distance above the turn pill however tall the
         *  box turns out to be, and whatever slack a tall phone has left over
         *  collects as felt around the seats instead of as one hole under the
         *  trick (2026-09-20). A spectator keeps the symmetric centre: they
         *  have a seat down there to put the other half of the box to use. */
        "--table-cy": bottomSeat ? "50%" : "calc(100% - var(--cy-free))",
        /** The stadium: as wide as the ring of seats (plus the rim they sit
         *  on), capped at 94 % so it never touches the column's own edge. */
        "--table-w": "min(94%, calc(2 * var(--seat-x) + 2 * var(--seat-overlap)))",
        /** …and as tall as the ring allows, but never so tall that its lower
         *  half runs past the bottom of the box and under the hand tray. */
        "--table-h": "min(calc(2 * var(--cy-bottom) - 10px), calc(2 * var(--seat-y) + 2 * var(--seat-overlap)))",
        height: "var(--box-h)",

        // From 48em the pile is `ml` (84 × 135; 2026-09-20, user request), so
        // the clearances are its REST_X/REST_Y plus half a card: 78 + 42 and
        // 50 + 68, with a little air. The box is taller too (was 392/50/520),
        // because the table now sits at the TOP of its row on the web as well
        // — the partner used to float a hand's breadth under the score box.
        //
        // SHORT WIDE SCREENS (2026-10-12, owner — a Fold held sideways at
        // 840 × 690, a tablet at 1133 × 744): the felt row is 270–330 px
        // there, and a full-size `ml` cross centred at 60 % ran into the
        // partner and under the turn pill. The clearances now follow
        // `--pile-k` as on a phone (`computeWideScale` sizes it from the
        // MEASURED row: `(row − 108) / 236`), and the player's centre is
        // clamped between "the pile's top clears the partner block" and "its
        // bottom stays in the box". At `--pile-k` 1 in a box of 430+ px the
        // clamp is a no-op — a desktop is exactly what it was.
        [WIDE]: {
            "--box-h": boxH(430, 54, 580),
            "--seat-w": "116px",
            "--seat-clear-x": "calc(var(--pile-k, 1) * 132px)",
            "--seat-clear-y": "calc(var(--pile-k, 1) * 126px)",
            "--seat-x": "max(var(--seat-clear-x), min(calc(0.46 * var(--box-h)), 240px))",
            "--seat-y": `max(var(--seat-clear-y), min(calc(${vyWide} * var(--box-h)), 190px))`,
            "--cy-free": "calc(var(--seat-y) + 10px)",
            "--table-cy": bottomSeat
                ? "50%"
                : "clamp(calc(var(--seat-h) + 4px + var(--pile-k, 1) * 118px), 60%, calc(100% - var(--pile-k, 1) * 118px - 2px))",
        },

        // TABLETS (2026-10-28, owner: "na stolu da su igrači dalje jedni od
        // drugih, karte da su veće"). `html[data-tablet]` (utils/tablet.ts):
        // a touch screen from 48em and 640 px tall — an iPad (not the mini,
        // which is below 48em and on the phone budget) or an Android tablet,
        // either way up. A desktop browser never matches, so the WIDE block
        // above is exactly what it was there; this key wins over it by
        // specificity, not by order. The box takes the felt row: 64vh is
        // about the row on a portrait iPad (13": 880 of ~900, 11": 764 of
        // ~766) and `min(100%)` catches a landscape tablet's shorter row.
        // The flanks go to the column's edge — 0.5·box is past the anchors'
        // own `100% − seat-w − gutter` clamp (`SEAT_ANCHORS`) on any column
        // up to ~1100 px — and the partner to 0.36·box above the centre;
        // both stay floored by the pile's clearances, so a 1.8 trick (238 /
        // 227 px) can still never reach a seat. The block grows with the 72
        // px avatar (`TABLET_SEAT_BLOCK`, 156 px wide; 2026-10-29, owner);
        // the centre keeps the WIDE clamp, whose bounds stay ordered for
        // every box the trick can be drawn in (pile 1.74 in an 880 box:
        // lower 138 + 4 + 205 = 347, upper 880 − 207 = 673). Keep 430/64/960 in step with `TABLET_BOX` in
        // `hooks/useTableScale.ts`, which mirrors it for `--felt-lift`.
        [TABLET]: {
            "--box-h": boxH(430, 64, 960),
            "--seat-w": "156px",
            "--seat-h": TABLET_SEAT_BLOCK,
            "--seat-x": "max(var(--seat-clear-x), min(calc(0.5 * var(--box-h)), 480px))",
            "--seat-y": `max(var(--seat-clear-y), min(calc(${vyTablet} * var(--box-h)), 330px))`,
        },

        // TABLETOP (2026-10-29, owner): the felt row fills the top segment
        // (`TABLETOP_UPPER`), so the box may take all of it rather than
        // just the ring; seats spread inside it. Wins over WIDE/TABLET by
        // specificity (two attributes). `useTableScale` sizes `--pile-k`
        // from the same row (`computeTabletopScale`).
        [TABLETOP]: {
            "--box-h": `min(100%, calc(var(--fold-segment-start-height, 100%) - ${NAVBAR_SAFE_TOP.base} - ${TT_HEADER}px))`,
        },

        [NARROW]: {
            "--seat-w": "82px",
            "--seat-x": "max(var(--seat-clear-x), min(calc(0.42 * var(--box-h)), 132px))",
            "--table-w": "min(98%, calc(2 * var(--seat-x) + 2 * var(--seat-overlap)))",
        },

        // Landscape: width is free, height is not. The seats go out to the
        // flanks, the top seat comes down, the seat block drops its status
        // slot (Seat.tsx does the same under SHORT — keep the two in step),
        // and the box takes whatever height the column has left rather than
        // asking for its own. The gaps are stated as plain numbers here
        // because `--box-h` is no longer a length we control.
        [SHORT]: {
            // 94 (base, old) − 19 (the status slot + its gap, dropped below)
            // = 75, rounded up to 76; now 102 (base, new) − 19 = 83, rounded
            // to 84 the same way (2026-09-20, badge-clipping fix — keep this
            // in step with SEAT_BLOCK and `Seat.tsx`'s own SHORT query).
            "--seat-h": "84px",
            "--seat-clear-x": "72px",
            "--seat-clear-y": "80px",
            "--seat-overlap": "14px",
            "--seat-x": "170px",
            "--seat-y": "84px",
            "--cy-free": "86px",
            height: "100%",
        },
    } as const
}


/* ──────────────────────────────────────────────────────────────────────────
   The landscape felt (2026-10-12, owner): the whole screen is the table.
   Brand green, a radial cloth gradient, an inset vignette and a soft-light
   turbulence texture (the same recipe DESIGN §6.3 describes for the old
   stadium) — no card or panel frame around it. Tokens only, so it follows
   the colour mode with the rest of the game.
   ────────────────────────────────────────────────────────────────────── */

const FELT_TEXTURE =
    "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")"

export const LANDSCAPE_FELT = {
    position: "relative",
    isolation: "isolate",
    background:
        "radial-gradient(ellipse at 50% 42%, var(--chakra-colors-brand-600) 0%, var(--chakra-colors-brand-700) 45%, var(--chakra-colors-brand-800) 80%, var(--chakra-colors-brand-900) 100%)",
    boxShadow: "inset 0 0 120px rgba(0,0,0,0.45)",
    "&::before": {
        content: "''",
        position: "absolute",
        inset: 0,
        zIndex: -1,
        backgroundImage: FELT_TEXTURE,
        backgroundSize: "160px 160px",
        mixBlendMode: "soft-light",
        opacity: 0.35,
        pointerEvents: "none",
    },
} as const

/** The left rail's width (the ZVANJA / ŠTIHOVI strip) and the corner
 *  controls' column on the right — the flank seats sit just inboard of
 *  these. Px, because the seat anchors do arithmetic with them. */
export const LANDSCAPE_RAIL_W = 40

/**
 * Geometry for the landscape table's root (the felt above the turn pill).
 *
 * The box takes whatever height the column leaves it — no `--box-h`, no
 * `vh`. The partner hangs from its top edge, the flanks sit at the trick's
 * height just inboard of the rail, and the trick's centre is `--cy-free`
 * above the BOTTOM of the box, exactly as in portrait: a 390 px-tall phone
 * has no room for a centred ring (partner 84 + pile 200 + pile 200 + hand),
 * so the pile rests just above the pill and whatever slack is left is felt
 * between it and the partner. `--cy-free` follows `--pile-k`, which
 * `computeLandscapeScale` works out from the real screen — keep 100/88 in
 * step with `L_PILE_LOWER` / `L_PILE_UPPER` in hooks/useTableScale.ts.
 */
export function landscapeTableGeometry() {
    return {
        "--seat-w": "92px",
        // What the block really is (seventh pass, 2026-10-12 — it was
        // stated as 80, and the partner's backs and declared cards hang
        // off its bottom edge now): the turn frame's 10 px top padding,
        // 2 + 2 px border and 1 px bottom padding, the 48 px avatar frame,
        // and the name pill's 22 (2 margin + 2·2 padding + 11 px × 1.45).
        // The status slot is gone (the backs in front of the seat say what
        // it would have), see `Seat.tsx`.
        "--seat-h": "85px",
        "--seat-gutter": `${LANDSCAPE_RAIL_W + 4}px`,
        "--seat-overlap": "0px",
        // The flat cross (2026-10-12, `FLAT_REST_X`/`FLAT_REST_Y` in
        // TrickArea): 62 + 36 sideways, 30 + 58 up and down, + 12 below.
        "--seat-clear-x": "calc(var(--pile-k, 1) * 98px)",
        "--seat-clear-y": "calc(var(--pile-k, 1) * 88px)",
        "--seat-x": "var(--seat-clear-x)",
        "--seat-y": "var(--seat-clear-y)",
        "--cy-free": "calc(var(--pile-k, 1) * 100px)",
        "--cy-bottom": "var(--cy-free)",
        "--table-cy": "calc(100% - var(--cy-free))",
        "--table-w": "100%",
        "--table-h": "100%",
        height: "100%",
    } as const
}
