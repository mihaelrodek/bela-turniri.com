import { useCallback, useEffect, useState, type CSSProperties } from "react"
import { FAN_EXPOSURE, FAN_HANG, PHONE_GRID_H, PHONE_GRID_W, handRowWidth } from "../components/handLayout"
import { SEAT_FAN_DEPTH, TABLET_SEAT_GUTTER, TABLET_SEAT_H, TABLET_SEAT_W } from "../components/landscapeGeometry"
import { useTablet } from "../../utils/tablet"
import { usePosture } from "../../utils/formFactor"

/* ──────────────────────────────────────────────────────────────────────────
   useTableScale — how big the hand and the trick are on THIS screen.

   Until 2026-09-20 a phone got fixed steps: an `sm` hand, an `sm` (then `md`)
   trick, and three media queries that shrank the trick again. Every step was
   tuned against one screenshot and wrong on the next one — an installed PWA,
   the same phone in a Safari tab (URL bar + toolbar on screen) and a tall
   Android differ by 200 px of height, and a step cannot follow that (user
   report, twice in one day: first "karte na stolu su jako male", then, after
   an `xs` hand, "karte u ruci se jedva vide").

   So the phone layout is now a BUDGET. The room's own box is measured, the
   rows that never change are subtracted, and what is left is split between
   the two things that can flex:

     --hand-k   zoom of the two-row hand, drawn at `sm` (56 × 90)
     --pile-k   scale of the trick, drawn at `md` (72 × 116) — and of the
                seat clearances that stand off from it (`tableStyles.ts`)

   The split aims at ONE thing: a card on the felt and a card in the hand
   about the same width. Neither of the two complaints above was about an
   absolute size — each was about one pile of cards being visibly smaller
   than the other. So the height is divided such that `72 * pile` comes out
   near `56 * hand`; the hand is then capped by the width a page-centred grid has
   between my avatar and its mirror image, and whatever that cap frees goes to the trick. Over-estimating
   the fixed rows only leaves a little slack; under-estimating would squeeze
   the ring, so the constants lean generous.

   From 48em up nothing here applies: the hand is one row in a fixed size
   and the felt has height to spare, so both factors are 1.
   ────────────────────────────────────────────────────────────────────── */

/** Score panel + turn pill + reactions/bidding row, in px — everything in
 *  the column that is not felt or hand. Measured off a 393 pt iPhone. */
const FIXED_ROWS = 106 + 32 + 56
/** The iPhone home indicator, which only an installed PWA has to clear: in a
 *  browser tab the toolbar sits there instead and is outside our box. */
const HOME_INDICATOR = 34
/** The hand's own vertical padding around the grid. */
const HAND_PAD = 12
/** The page's own margin either side of the two-row hand. My avatar sat here
 *  (62 px a side) until 2026-12-12; it lives in the bottom row now (owner
 *  request), so the hand has the whole width. */
const HAND_SIDE = 8
/** How much of its width-capped size the trick keeps when the hand grows
 *  past the old "hand a touch smaller than the trick" rule (2026-12-12,
 *  owner: "neka budu karte veće"). The hand takes whatever height is left
 *  after a trick of that size. */
const PILE_KEEP = 0.9
/** The ring that does not scale with the trick: the partner's seat block and
 *  its offset (`SEAT_BLOCK` + 14 in tableStyles.ts). */
const RING_FIXED = 116
/** …and the part that does: `--seat-clear-y` + `--cy-free` at scale 1. */
const RING_SCALED = 214
/** Pile scale per unit of hand scale at which both cards are equally wide:
 *  56 px (`sm`) against 72 px (`md`). */
const PILE_PER_HAND = 56 / 72

/** Half the `md` pile's width at scale 1 (REST_X 66 + half a 72 px card)
 *  plus a breath — `--seat-clear-x` in tableStyles.ts. */
const PILE_HALF_W = 104
/** A flank seat (`--seat-w` 92) + `--seat-gutter` 8 + the table's own px 8. */
const FLANK_SEAT = 108
/** How far the pile may reach into a flank seat's (mostly empty) box. */
const SEAT_INTRUSION = 8
/** Hand card width relative to a trick card's. "Malo prevelike" for both was
 *  the verdict on the first dynamic build (2026-09-20), so the trick is also
 *  capped just under its drawn size. */
const HAND_VS_PILE = 0.92
const PILE_MAX = 1

const PHONE_MAX_W = 768

/* ── bigger screens on the phone layout (2026-10-12, owner: "skršeno" on
   foldables and tablets) ───────────────────────────────────────────────
   Everything under 48em is the phone layout, and that includes an unfolded
   Galaxy Z Fold (690–744 × 840–860) and an iPad mini in portrait (744 ×
   1133). `PILE_MAX` 1 was tuned for a 393 px phone; on those screens it left
   a 72 px trick and a 66 px hand in a third of the height, with a hole of
   300+ px under the felt. So the trick's ceiling grows with the WIDTH, from
   1 at 480 px (every phone keeps exactly what it had) to `PILE_MAX_BIG` at
   720 px, and the hand's ceiling follows it at the usual `HAND_VS_PILE`
   ratio. The height budget below still decides — the ceiling only stops
   being the thing that binds. */
const PILE_GROW_FROM = 480
const PILE_GROW_SPAN = 400
const PILE_MAX_BIG = 1.6
/** The hand's ceiling on a phone (unchanged since 2026-09-20). */
const HAND_MAX = 1.5

/* ── what is left over (2026-10-12, owner) ───────────────────────────────
   The slack the budget cannot spend — a Fold's cover screen (344 × 882) or
   a flip phone, width-bound with 150 px of height to spare, or a portrait
   tablet whose felt box stops at 580 px — used to collect as ONE hole
   between the trick and the turn pill. Past `LIFT_KEEP` px of it, half of
   the excess goes above the table instead (`--felt-lift`, the felt row's
   top padding), so the ring sits in the middle of its row. Below that the
   partner keeps hugging the score panel as the owner asked (2026-09-20);
   an ordinary phone (430 × 932 included) has well under `LIFT_KEEP` px
   of slack, so its numbers do not move. */
const LIFT_KEEP = 96
/** The felt row's own top padding (`pt="1"` in GameRoomPage). */
const FELT_PAD = 4

/* ── from 48em (2026-10-12, owner) ───────────────────────────────────────
   Until today the one-row layout had no budget at all: hand 1, trick 1,
   fixed clearances. That holds on a desktop, but a Fold held sideways (840
   × 690) or a landscape tablet (1133 × 744) has 270–330 px of felt, and the
   `ml` trick (± 118 px about a centre at 60 %) ran into the partner and
   under the turn pill. Now:
     · the TRICK is sized from the felt row's MEASURED height — the ring
       needs the partner block (102) + 4 px above the pile and the pile's
       two halves (2 × 118 × k): `(felt − 108) / 236`, never above 1, so a
       desktop is exactly what it was;
     · the HAND (one row, `md` 72 × 116 or `ml` 84 × 135) zooms down only
       when the column is too short for it and a trick of the same width,
       from an estimate of the fixed rows (it cannot be measured: the felt
       row's height depends on it). */
/** Score panel + progress bar + turn pill + reactions row, from 48em, in
 *  px. Generous: an over-estimate only shrinks the hand on short screens. */
const WIDE_FIXED_ROWS = 210
/** `Hand`'s own padding from 48em (16 above, 2 below). */
const WIDE_HAND_PAD = 18
/** Partner block (`SEAT_BLOCK` 102) + 4 px of air above the pile, and half
 *  the `ml` pile's height at scale 1 (REST_Y 50 + half a 135 card). */
const WIDE_RING_FIXED = 108
const WIDE_PILE_HALF_H = 118
/** A spectator's ring has the bottom seat too. */
const WIDE_SPECTATOR_EXTRA = 108
/** The `ml` trick card's width, against which the hand is balanced. */
const WIDE_PILE_CARD_W = 84
const WIDE_HAND_MIN = 0.8
const WIDE_PILE_MIN = 0.5
/** Chakra's `lg`: the hand is `ml` from here (`HAND_CARD_SIZE`). */
const LG_MIN_W = 1024

/* ── tablets (2026-10-28, owner: "na stolu da su igrači dalje jedni od
   drugih, karte da su veće") ─────────────────────────────────────────────
   `useTablet()` (utils/tablet.ts): a touch screen from 48em and 640 px tall
   — an iPad (not the mini, which is below 48em and on the phone budget) or
   an Android tablet, either way up. A desktop browser never matches, so the
   wide maths stay byte-identical there (DESIGN §7.6 asserts factor 1 on
   1440 × 900). On a tablet the two ceilings of 1 go up to 1.6 — the phone
   budget's `PILE_MAX_BIG` — and three things bound them:
     · the height budget above (it never binds on a portrait tablet);
     · the WIDTH: one row of eight × `--hand-k` has to leave my docked
       avatar room on both sides of the page-centred grid — on an 880 px
       column that is 1.04, on 1000 px 1.20, so the ceiling is only reached
       on a wider column (`GameRoomPage`'s `maxW`, not this file's call);
     · the trick tied to the hand — since 2026-10-29 at
       `TABLET_PILE_VS_HAND`, i.e. deliberately BIGGER than the hand (below).
   The seats are the TABLET block of `tableGeometry`: the box there is
   `clamp(430, 64vh, 960)`, mirrored by `TABLET_BOX` for `--felt-lift`. */
const TABLET_HAND_MAX = 1.6
/* The trick BIGGER than the hand (2026-10-29, owner: "karte bi mogle biti
   malo veće koje su bačene na stol"): on a portrait tablet the felt has
   height to spare, so the trick may reach 1.45 × the hand's factor (not the
   balanced ~1.09) and 1.8 at most, still bounded by the measured felt
   (`byFelt`). 1032 × 1376: hand 1.20, trick 1.74 (146 px cards); 834 ×
   1194: hand ~1.07, trick ~1.55 (130 px). The seat clearances follow
   `--pile-k`, so the ring stays clear (tableStyles' TABLET block). */
const TABLET_PILE_MAX = 1.8
const TABLET_PILE_VS_HAND = 1.45
/** My avatar docked beside the one-row hand from 48em (`GameRoomPage`): the
 *  10 px gap, the 44 px avatar's 50 px frame and the dealer badge's ~9 px
 *  overhang, rounded up. The grid is page-centred, so both sides pay it. */
const WIDE_AVATAR_RESERVE = 70
/** The seat block is 138 px on a tablet (72 px avatar, 15 px name —
 *  `TABLET_SEAT_BLOCK` in tableStyles.ts; 2026-10-29, owner), 36 more than
 *  `SEAT_BLOCK`. */
const TABLET_SEAT_EXTRA = 36
/** `boxH(430, 64, 960)` in `tableGeometry`'s TABLET block. */
const TABLET_BOX = { min: 430, vh: 0.64, max: 960 }

export interface TableScale {
    /** Attach to the room's root element. */
    ref: (node: HTMLElement | null) => void
    /** Attach to the felt row (the flex row the `Table` sits in), when there
     *  is one: its measured height caps the trick and places the slack. */
    feltRef: (node: HTMLElement | null) => void
    /** Attach to the tabletop's bottom-segment wrapper (`TABLETOP_LOWER` in
     *  tableStyles.ts): its measured height is the hand's budget there. */
    lowerRef: (node: HTMLElement | null) => void
    /** CSS variables for the root element. */
    style: CSSProperties
}

function clamp(min: number, value: number, max: number): number {
    return Math.max(min, Math.min(value, max))
}

function isStandalone(): boolean {
    if (typeof window === "undefined") return false
    const nav = window.navigator as Navigator & { standalone?: boolean }
    return nav.standalone === true || window.matchMedia?.("(display-mode: standalone)").matches === true
}

export interface ScaleResult {
    hand: number
    pile: number
    /** Px of top padding for the felt row (see `LIFT_KEEP`). */
    lift: number
}

/** The screen the breakpoints see — the room's own box is narrower than
 *  the viewport from 48em (the 760–900 px column). */
export interface ViewportSize {
    w: number
    h: number
}

export function computeScale(
    width: number,
    height: number,
    seated: boolean,
    standalone: boolean,
    felt = 0,
    viewport: ViewportSize = { w: width, h: height },
    tablet = false,
): ScaleResult {
    if (width <= 0 || height <= 0) return { hand: 1, pile: 1, lift: 0 }
    if (viewport.w >= PHONE_MAX_W) return computeWideScale(width, height, seated, felt, viewport, tablet)
    const reserve = HAND_SIDE
    const avail = height - FIXED_ROWS - (standalone ? HOME_INDICATOR : 0)
    // 1 on every phone, more on an unfolded Fold / portrait tablet.
    const pileMax = clamp(PILE_MAX, PILE_MAX + (width - PILE_GROW_FROM) / PILE_GROW_SPAN, PILE_MAX_BIG)
    const handMax = Math.max(HAND_MAX, (pileMax / PILE_PER_HAND) * HAND_VS_PILE)

    // WIDTH LIMITS THE TRICK TOO (2026-09-20, user report: the pile ran into
    // both flank seats on a 393 px phone). Half the screen has to hold half
    // the pile (104 px at scale 1), a flank seat and its gutter; the seat's
    // own box is mostly air around a 48 px avatar, so the pile may reach
    // `SEAT_INTRUSION` px into it.
    const pileByWidth = (width / 2 - (FLANK_SEAT - SEAT_INTRUSION)) / PILE_HALF_W
    const pileCap = Math.min(pileMax, pileByWidth)

    // Height such that hand and trick cards come out equally wide:
    //   PHONE_GRID_H*k + HAND_PAD + RING_FIXED + RING_SCALED*PILE_PER_HAND*k = avail
    const balanced = (avail - HAND_PAD - RING_FIXED) / (PHONE_GRID_H + RING_SCALED * PILE_PER_HAND)
    const byWidth = (width - 2 * reserve) / PHONE_GRID_W
    // The hand follows the trick, a touch smaller (`HAND_VS_PILE`): a wide
    // row is no reason for hand cards to outgrow the ones on the felt.
    const byPile = (Math.min(pileCap, balanced * PILE_PER_HAND) / PILE_PER_HAND) * HAND_VS_PILE
    // Floor 0.95 (≈53 px cards): the `xs` experiment showed that below this
    // the hand stops being readable, so on a short screen the trick gives way
    // first. Only the row's real width may push the hand under it.
    const followsPile = clamp(Math.min(0.95, byWidth), Math.min(balanced, byWidth, byPile), handMax)
    // Bigger than that when the screen is tall enough (2026-12-12, owner):
    // the hand may take the height a trick at `PILE_KEEP` of its cap does
    // not need. Never smaller than the old rule gave, so a short phone keeps
    // exactly what it had.
    const byTrickKept = (avail - HAND_PAD - RING_FIXED - RING_SCALED * PILE_KEEP * pileCap) / PHONE_GRID_H
    const hand = Math.min(handMax, Math.max(followsPile, Math.min(byWidth, byTrickKept)))
    const left = avail - (PHONE_GRID_H * hand + HAND_PAD) - RING_FIXED
    // The felt row as MEASURED (2026-10-12): the estimate above leans
    // generous, so this only ever binds where it was wrong — and for a
    // spectator, whose ring carries the bottom seat as well (206, not 116;
    // `tableGeometry(true)`), which the estimate never knew about.
    const ringFixed = seated ? RING_FIXED : RING_FIXED + 90
    const byFelt = felt > 0 ? (felt - FELT_PAD - ringFixed) / RING_SCALED : Infinity
    const pile = clamp(0.64, Math.min(pileCap, left / RING_SCALED, byFelt), pileMax)
    const ring = ringFixed + RING_SCALED * pile
    return { hand, pile, lift: liftFor(felt, ring) }
}

function liftFor(felt: number, box: number): number {
    if (felt <= 0) return 0
    return Math.max(0, Math.round((felt - FELT_PAD - box - LIFT_KEEP) / 2))
}

function computeWideScale(
    width: number,
    height: number,
    seated: boolean,
    felt: number,
    viewport: ViewportSize,
    tablet: boolean,
): ScaleResult {
    // A landscape phone in the ordinary layout: its felt is short, so the
    // trick keeps the factor the old SHORT query gave it (`tableGeometry`'s
    // SHORT block sets its own clearances there).
    if (viewport.h <= 560) return { hand: 1, pile: 0.66, lift: 0 }
    const large = viewport.w >= LG_MIN_W
    const cardW = large ? 84 : 72
    const cardH = large ? 135 : 116
    const ringFixed = WIDE_RING_FIXED + (seated ? 0 : WIDE_SPECTATOR_EXTRA) + (tablet ? TABLET_SEAT_EXTRA : 0)
    // Trick scale per unit of hand scale at which the hand card is
    // `HAND_VS_PILE` of the trick card, as on a phone.
    const pilePerHand = cardW / (WIDE_PILE_CARD_W * HAND_VS_PILE)
    // A tablet's trick follows the hand at `TABLET_PILE_VS_HAND` (2026-10-29),
    // so the hand's height budget pays for that pile, not the balanced one.
    const pileRatio = tablet ? TABLET_PILE_VS_HAND : Math.max(pilePerHand, 1)
    const handBudget = (height - WIDE_FIXED_ROWS - WIDE_HAND_PAD - ringFixed)
        / (cardH + 2 * WIDE_PILE_HALF_H * (tablet ? pileRatio : pilePerHand))
    // A tablet's ceiling (2026-10-28): 1.6, or what the measured column
    // leaves the row of eight beside my avatar — whichever is lower.
    const rowW = handRowWidth(large ? "ml" : "md")
    const handByWidth = rowW === null ? Infinity : (width - 2 * WIDE_AVATAR_RESERVE) / rowW
    const handMax = tablet ? Math.max(WIDE_HAND_MIN, Math.min(TABLET_HAND_MAX, handByWidth)) : 1
    const hand = clamp(WIDE_HAND_MIN, handBudget, handMax)
    if (felt <= 0) return { hand, pile: 1, lift: 0 }
    const box = felt - FELT_PAD
    const byFelt = (box - ringFixed) / (2 * WIDE_PILE_HALF_H)
    // Never wider than the hand at its balanced ratio — but at `md` (72 px
    // hand cards) the trick stays the `ml` it has always been at hand 1:
    // the two only shrink together. A tablet's trick outgrows the hand
    // (`TABLET_PILE_VS_HAND`, 2026-10-29, owner).
    const pileMax = tablet ? TABLET_PILE_MAX : PILE_MAX
    const pile = clamp(WIDE_PILE_MIN, Math.min(byFelt, hand * pileRatio), pileMax)
    // The felt box from 48em is `clamp(430, 54vh, 580)` (+90 for a
    // spectator), capped at the row (`tableGeometry`'s WIDE block); on a
    // tablet `clamp(430, 64vh, 960)` (its TABLET block, `TABLET_BOX`).
    const extra = seated ? 0 : 90
    const wideBox = tablet
        ? Math.min(box, clamp(TABLET_BOX.min + extra, TABLET_BOX.vh * viewport.h, TABLET_BOX.max + extra))
        : Math.min(box, clamp(430 + extra, 0.54 * viewport.h, 580 + extra))
    return { hand, pile, lift: liftFor(felt, wideBox) }
}

/* ── the landscape table (2026-10-12, owner) ─────────────────────────────
   `pages/GameRoomLandscape`: partner seat at the top of the felt, the trick
   low on it (`--cy-free` above the pill row, as in portrait), the fan of my
   cards along the bottom edge. Same budget idea, different fixed rows. All
   px, at scale 1; the geometry in `landscapeTableGeometry` reads the same
   `--pile-k`, and `Hand`'s fan the same `--hand-k`. */

/** The partner's seat block, from the top of the screen: the felt box's
 *  4 px top padding + the block itself (`--seat-h` 85). */
const L_TOP_SEAT = 89
/** …and what hangs under it since the seventh pass (2026-10-12): the
 *  partner's row of backs (`SEAT_FAN_DEPTH`) and 4 px of air. The HAND's
 *  budget ignores it (owner, fourth pass: the hand stays big); the TRICK
 *  pays for it — the pile's top card must clear that row. */
const L_TOP_FAN = SEAT_FAN_DEPTH + 4
/** The fan's own padding: room for the hover lift above, 2 px below. The
 *  turn pill and the clock are in the bottom-right CORNER (2026-10-12,
 *  owner, second pass), so they cost the column nothing. */
const L_HAND_PAD = 18
/** Hand card width relative to a trick card's, landscape: 1.22, i.e. the
 *  hand a fifth WIDER than the trick (owner, fourth pass — "cards look
 *  small/narrow"; portrait keeps `HAND_VS_PILE` 0.92). Gives ~72 px cards
 *  at 844 × 390 (trick 59), ~82 at 932 × 430 (trick 67), the trick paying.
 *  Since the eighth pass the fan is capped at `L_HAND_MAX` (≈64 px cards),
 *  so on most phones the hand stops at the cap and the trick takes the
 *  height it frees; this ratio only rules on screens below the cap. */
const L_HAND_VS_PILE = 1.22
/** What the fan costs in height at its drawn size: one `sm` card (90) less
 *  the part that hangs off the bottom edge (`FAN_HANG`, eighth pass
 *  2026-10-12). */
const L_HAND_H = 90 - FAN_HANG
/** The fan's ceiling (eighth pass, 2026-10-12, owner — "cards may be
 *  smaller, but easier to tap"): ~64 px cards, each showing a 48 px strip
 *  (was up to 1.6, i.e. 71 px cards with 37 px strips on 852 × 393). */
const L_HAND_MAX = 1.15
/** The trick's preferred floor (43 px cards) and its hard minimum (32 px),
 *  see the end of `computeLandscapeScale`. */
const L_PILE_FLOOR = 0.6
const L_PILE_MIN = 0.45
/** The flat `md` cross above its centre (`FLAT_REST_Y` 30 + half a 116
 *  card; was REST_Y 42 → 100 before 2026-10-12, owner: "karte na stolu
 *  premale") … */
const L_PILE_UPPER = 88
/** … and the room kept under it (`--cy-free` at scale 1). */
const L_PILE_LOWER = 100
/** Half the flat cross's width (`FLAT_REST_X` 62 + half a 72 card). */
const L_PILE_HALF_W = 98
/** Rail (40) + gutter (44) + flank seat (92) + its column of backs
 *  (`SEAT_FAN_DEPTH`) + 8 px of air: half the screen minus this is what
 *  half the pile may span. */
const L_FLANK = 40 + 44 + 92 + SEAT_FAN_DEPTH + 8
/** The 8-card fan's drawn width: one card plus seven strips of
 *  `FAN_EXPOSURE` (85 %), the cell width `Hand` rounds to. */
const L_FAN_W = 56 + 7 * Math.round(56 * FAN_EXPOSURE)
/** The bottom corners (fourth pass, 2026-10-12): the turn block at the
 *  left wants up to 180 px plus its inset and air, so the fan's WIDTH
 *  budget leaves that much free on both sides. This only sizes the cards:
 *  where the corner blocks actually go is decided from the MEASURED fan
 *  (`useFanRect`, sixth pass 2026-10-12) — a block whose corner turns out
 *  too narrow moves above the fan's end rather than over a card. */
const L_CORNER_MAX = 180
const L_CORNER_OFF = 170
const L_CORNER_AIR = 14
/** The iPhone home indicator in landscape, standalone only. */
const L_HOME_INDICATOR = 21

/* ── a sideways TABLET (2026-10-29, owner: "tablet da koristi cijeli
   ekran") ────────────────────────────────────────────────────────────────
   `useLandscapeTable` takes `TABLET_LANDSCAPE_QUERY` too, and on a tablet
   (`useTablet()`) this budget swaps in the tablet seat (`TABLET_SEAT_*` in
   landscapeGeometry: 141 px block, 156 px wide, 64 px gutter — the 72 px
   avatar since 2026-10-29), a 24 px
   corner inset and a 220 px turn block, and lifts the two ceilings: hand
   1.15 → 1.8, trick 1 → 1.6. The height/width budget below still bounds
   both — on 1376 × 1032 it allows > 2, so the caps bind; on 1194 × 834 the
   corners bind the hand at 1.76 (trick 1.6); on 1280 × 800 hand 1.8, trick
   1.6. Without a tablet every constant is the phone's. */
const LT_HAND_MAX = 1.8
const LT_PILE_MAX = 1.6
/** Felt box padding (4) + the tablet seat block. */
const LT_TOP_SEAT = 4 + TABLET_SEAT_H
/** Rail + tablet gutter + tablet seat + its column of backs + air. */
const LT_FLANK = 40 + TABLET_SEAT_GUTTER + TABLET_SEAT_W + SEAT_FAN_DEPTH + 8
/** The turn block's width on a tablet (`GameRoomLandscape`), and the corner
 *  inset beyond the phone's 6 px: 24 − 6. */
const LT_CORNER_MAX = 220
const LT_CORNER_INSET = 18

export function computeLandscapeScale(
    width: number,
    height: number,
    standalone: boolean,
    tablet = false,
): { hand: number; pile: number } {
    if (width <= 0 || height <= 0) return { hand: 1, pile: 1 }
    const topSeat = tablet ? LT_TOP_SEAT : L_TOP_SEAT
    const handMax = tablet ? LT_HAND_MAX : L_HAND_MAX
    const pileMax = tablet ? LT_PILE_MAX : PILE_MAX
    const flank = tablet ? LT_FLANK : L_FLANK
    const cornerMax = tablet ? LT_CORNER_MAX : L_CORNER_MAX
    const cornerInset = tablet ? LT_CORNER_INSET : 0
    const avail = height - topSeat - L_HAND_PAD - (standalone ? L_HOME_INDICATOR : 0)
    // Height such that hand and trick cards come out equally wide:
    //   L_HAND_H*k + (L_PILE_UPPER + L_PILE_LOWER) * pile = avail,
    //   pile = k * PILE_PER_HAND / L_HAND_VS_PILE
    const pilePerHand = PILE_PER_HAND / L_HAND_VS_PILE
    const balanced = avail / (L_HAND_H + (L_PILE_UPPER + L_PILE_LOWER) * pilePerHand)
    const corner = L_CORNER_AIR + cornerInset + Math.max(0, Math.min(cornerMax, width / 2 - L_CORNER_OFF))
    const handByWidth = (width - 2 * corner) / L_FAN_W
    const pileByWidth = (width / 2 - flank) / L_PILE_HALF_W
    const hand = clamp(0.95, Math.min(balanced, handByWidth), handMax)
    // The trick gets what is left once the hand AND the partner's row of
    // backs are paid for. The hand is kept big (fourth pass) as long as the
    // trick can still be drawn at `L_PILE_FLOOR`; below that the HAND gives
    // way first, down to its readability floor (0.95); only a screen too
    // short for both (≤ ~340 px) takes the trick under `L_PILE_FLOOR`, to
    // `L_PILE_MIN`. Never: a pile whose top card runs into the partner's
    // row of backs at a size this budget could have avoided.
    const pileRow = L_PILE_UPPER + L_PILE_LOWER
    const roomAt = (k: number) => avail - L_TOP_FAN - L_HAND_H * k
    const handFitted = roomAt(hand) / pileRow >= L_PILE_FLOOR
        ? hand
        : clamp(0.95, (avail - L_TOP_FAN - L_PILE_FLOOR * pileRow) / L_HAND_H, hand)
    const pile = clamp(L_PILE_MIN, Math.min(pileMax, pileByWidth, roomAt(handFitted) / pileRow), pileMax)
    return { hand: handFitted, pile }
}

/* ── tabletop / flex mode (2026-10-29, owner; docs/FOLDABLES.md §4) ─────
   Half-opened with the hinge across (a Flip in flex mode, a Fold as a
   laptop): the column is split at the hinge — score + felt in the TOP
   segment, pill + hand + action slot in the BOTTOM one (`TABLETOP_UPPER` /
   `TABLETOP_LOWER` in tableStyles.ts). The two halves no longer share one
   height, so the two factors stop sharing one budget: the trick is sized
   from the felt row MEASURED in the top segment, the hand from the bottom
   segment's wrapper, MEASURED too — both are a pure function of the
   `--fold-*` variables via CSS layout, never of a device name. No lift:
   the ring rests on the hinge, nearest the hand.
     360 × 880 (Flip, 428 + 24 + 428): hand min((428−107)/186 = 1.73,
       (360−124)/242 = 0.98) = 0.98; felt ≈ 428 − 106 = 322, trick
       min(width (180−100)/104 = 0.77, felt (322−4−116)/214 = 0.94) = 0.77.
     707 × 823 (Fold, 400 + 24 + 399): hand min((399−107)/186 = 1.57,
       2.41, cap 1.85) = 1.57; felt ≈ 294, trick (294−4−116)/214 = 0.81. */
/** Bottom segment, phone (two-row hand): progress bar + pill row (32) and
 *  the action slot (`DECLARE_SHEET_H` 55 + 8). */
const TT_FIXED = 32 + 63
/** …from 48em (one-row hand): bar 8 + pill row 32 + action slot 63. */
const TT_WIDE_FIXED = 103
const TT_PILE_MIN = 0.5

export function computeTabletopScale(
    width: number,
    felt: number,
    lower: number,
    seated: boolean,
    standalone: boolean,
    viewport: ViewportSize,
    tablet = false,
): ScaleResult {
    const bottom = lower - (standalone ? HOME_INDICATOR : 0)
    if (viewport.w >= PHONE_MAX_W) {
        const large = viewport.w >= LG_MIN_W
        const rowW = handRowWidth(large ? "ml" : "md")
        const byHeight = (bottom - TT_WIDE_FIXED - WIDE_HAND_PAD) / (large ? 135 : 116)
        const byWidth = rowW === null ? Infinity : (width - 2 * WIDE_AVATAR_RESERVE) / rowW
        const hand = clamp(0.5, Math.min(byHeight, byWidth), tablet ? TABLET_HAND_MAX : 1)
        const ringFixed = WIDE_RING_FIXED + (seated ? 0 : WIDE_SPECTATOR_EXTRA) + (tablet ? TABLET_SEAT_EXTRA : 0)
        const byFelt = (felt - FELT_PAD - ringFixed) / (2 * WIDE_PILE_HALF_H)
        const pile = clamp(WIDE_PILE_MIN, byFelt, tablet ? TABLET_PILE_MAX : PILE_MAX)
        return { hand, pile, lift: 0 }
    }
    const reserve = HAND_SIDE
    const pileMax = clamp(PILE_MAX, PILE_MAX + (width - PILE_GROW_FROM) / PILE_GROW_SPAN, PILE_MAX_BIG)
    const handMax = Math.max(HAND_MAX, (pileMax / PILE_PER_HAND) * HAND_VS_PILE)
    const byHeight = (bottom - TT_FIXED - HAND_PAD) / PHONE_GRID_H
    const byWidth = (width - 2 * reserve) / PHONE_GRID_W
    const hand = Math.max(0.5, Math.min(byHeight, byWidth, handMax))
    const pileByWidth = (width / 2 - (FLANK_SEAT - SEAT_INTRUSION)) / PILE_HALF_W
    const ringFixed = seated ? RING_FIXED : RING_FIXED + 90
    const byFelt = (felt - FELT_PAD - ringFixed) / RING_SCALED
    const pile = clamp(TT_PILE_MIN, Math.min(pileMax, pileByWidth, byFelt), pileMax)
    return { hand, pile, lift: 0 }
}

export function useTableScale(seated: boolean, landscape = false): TableScale {
    const [node, setNode] = useState<HTMLElement | null>(null)
    const [feltNode, setFeltNode] = useState<HTMLElement | null>(null)
    const [lowerNode, setLowerNode] = useState<HTMLElement | null>(null)
    const [size, setSize] = useState({ w: 0, h: 0, felt: 0, vw: 0, vh: 0, lower: 0 })
    const ref = useCallback((el: HTMLElement | null) => setNode(el), [])
    const feltRef = useCallback((el: HTMLElement | null) => setFeltNode(el), [])
    const lowerRef = useCallback((el: HTMLElement | null) => setLowerNode(el), [])
    // The root box keeps its height when the device folds, so the posture
    // (root attributes, observed by `usePosture`) re-runs the read below.
    const posture = usePosture()

    useEffect(() => {
        if (!node) return
        const read = (): void => {
            const rect = node.getBoundingClientRect()
            const w = Math.round(rect.width)
            const h = Math.round(rect.height)
            const felt = feltNode ? Math.round(feltNode.getBoundingClientRect().height) : 0
            const vw = typeof window === "undefined" ? w : window.innerWidth
            const vh = typeof window === "undefined" ? h : window.innerHeight
            const lower = lowerNode ? Math.round(lowerNode.getBoundingClientRect().height) : 0
            setSize((prev) => (prev.w === w && prev.h === h && prev.felt === felt && prev.vw === vw && prev.vh === vh && prev.lower === lower
                ? prev
                : { w, h, felt, vw, vh, lower }))
        }
        read()
        // `read` also takes the viewport (innerWidth/innerHeight), which can
        // change while the observed boxes do not (URL bar, keyboard,
        // split-screen) — so the window is always listened to as well.
        window.addEventListener("resize", read)
        const viewport = window.visualViewport
        viewport?.addEventListener("resize", read)
        const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(read)
        if (observer) {
            observer.observe(node)
            if (feltNode) observer.observe(feltNode)
            if (lowerNode) observer.observe(lowerNode)
        }
        return () => {
            window.removeEventListener("resize", read)
            viewport?.removeEventListener("resize", read)
            observer?.disconnect()
        }
    }, [node, feltNode, lowerNode, posture])

    // Subscribed, not read once: the dev override and a window dragged
    // across 48em on a touch screen both re-run the budget (2026-10-28).
    const tablet = useTablet()
    const viewport = { w: size.vw || size.w, h: size.vh || size.h }
    const tabletop = !landscape && posture === "tabletop" && size.felt > 0 && size.lower > 0
    // Landscape measures the VIEWPORT: the table is a full-screen box, and
    // since it is portalled (2026-10-29) the in-page root this hook
    // measures is empty — budgeting from it shrank every card to its floor.
    const { hand, pile, lift } = landscape
        ? { ...computeLandscapeScale(viewport.w, viewport.h, isStandalone(), tablet), lift: 0 }
        : tabletop
            ? computeTabletopScale(size.w, size.felt, size.lower, seated, isStandalone(), viewport, tablet)
                : computeScale(size.w, size.h, seated, isStandalone(), size.felt, viewport, tablet)
    return {
        ref,
        feltRef,
        lowerRef,
        style: {
            "--hand-k": hand.toFixed(3),
            "--pile-k": pile.toFixed(3),
            "--felt-lift": `${lift}px`,
        } as CSSProperties,
    }
}
