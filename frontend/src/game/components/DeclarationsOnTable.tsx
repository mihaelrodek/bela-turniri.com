import { useCallback, useLayoutEffect, useRef, type CSSProperties, type Ref } from "react"
import { Box, Flex } from "@chakra-ui/react"
import type { Card, Seat } from "@bela/protocol"
import type { Declaration, Team } from "@bela/engine"
import { useTranslation } from "../../i18n"
import { useGamePrefs } from "../hooks/useGamePrefs"
import { CARD_METRICS, MADJARICA_HEIGHT, isHungarianDeck } from "../util/cards"
import { SEATS, positionOf, positionVector, teamOf, type TablePosition } from "../util/seats"
import { REDUCED_FADE_MS } from "../util/spring"
import PlayingCard from "./PlayingCard"
import { SHORT, TEAM, WIDE, type TeamSide } from "./tableStyles"
import { TABLET } from "../../utils/tablet"

/* ──────────────────────────────────────────────────────────────────────────
   DeclarationsOnTable — the declared cards lying on the felt (2026-10-11,
   owner: "kao da su igrači fizički položili zvanja na stol").

   The reveal used to be a popup over the whole table. Now, for the server's
   no-play window after `DECLARATIONS_REVEALED`, every seat of the scoring
   pair has its declaration cards face up on the felt just inboard of its
   avatar — a fanned row under the partner (and under a spectator's bottom
   seat), stacked rows beside each flank seat (a column until 2026-10-13),
   and a row at the foot of the felt for the viewer's own. Only the scoring pair ever has cards here,
   because only the scoring pair's are ever sent (README §1.4). Next to each
   group, at the end facing the table's centre, a small badge says what it
   is worth — "+20", "+150" — and nothing else: the cards are the
   declaration, the number is its value, no word is spoken (owner,
   2026-10-12).

   GEOMETRY is the table's own: every slot is stated against the variables
   `tableGeometry` sets on the table root (`--seat-x`, `--seat-y`,
   `--table-cy`, `--cy-bottom`), the same ones `SEAT_ANCHORS` use, so a slot
   sits exactly where its seat's inner edge is on this screen — phone, web,
   landscape, spectator — and the middle of the felt, which is EMPTY for the
   whole window (no card has been played yet), is what the cards spread
   into. The cards are drawn at `sm` and scaled by `--decl-k`, a touch
   smaller than the hand on a phone and full size on the web.

   MOTION (2026-10-12, owner: "stronger"). Another seat's card is THROWN
   from its avatar in three beats, one WAAPI animation per card: it rises
   out of the avatar away from the centre (28 px further out, 1.06, 180 ms
   ease-out), hangs for 160 ms, then is thrown onto its slot — 280 ms on an
   overshoot curve with a ±6° wobble settling to the slot's angle. ALL
   cards of every declaration move AT ONCE (2026-10-12, owner: the
   one-by-one stagger is gone) — one beat for the whole layer. The badges
   fade in as the cards land. The way OUT, when `leaving` goes true, stays
   the quick 220 ms deal-out toward the avatar, every card together, badge
   with it; the page unmounts this `DECL_EXIT_MS` later. MY OWN cards do neither: they are the real cards
   of my hand flying over (`CardFlight`, driven by the page), so their
   group starts invisible (`myCardsHidden`) and shows — badge fading in —
   once the flight has landed. Reduced motion drops every animation.

   NO FLICKER (2026-10-13, owner report from an iPhone). The throw-in used
   to start in a passive `useEffect`, i.e. AFTER the first paint: for one
   frame every card lay fully drawn on its slot, then jumped to the avatar
   at opacity 0 and was thrown in — the flash the owner saw on every reveal.
   Every animation here now starts in a LAYOUT effect, so the first painted
   frame already is the animation's first keyframe. My own cards are
   hidden and shown ONE BY ONE (`myHiddenCards`), so the page can hand each
   over to and from its flying clone in the same frame.

   LAYOUT (2026-10-13, owner: the flank columns showed a 26 px strip of
   each card and sat on the avatar and the name). Every seat's cards now
   lie in ROWS, one row per declaration — the flanks too, rows stacked and
   centred on the seat's height, just inboard of the seat block (the old
   portrait formula ignored the seat's edge clamp and put the column under
   the name on a phone). Each card but the last shows `ROW_EXPOSURE` px —
   26 of 56, 46 %, the rank-and-suit corner whole. A seat's rows are FITTED
   to the felt in a layout effect (`--decl-fit`, never above `--decl-k`):
   a flank row may reach the table's centre line (or past it when the
   opposite flank has nothing), the vertical stack stays between the
   partner's seat and the foot of the felt, a top/bottom row stays inside
   the felt's width. When both flanks have cards and it buys a bigger
   card, they STAGGER (`--decl-shift`): the left's rows just above the
   centre line, the right's just below, each free to cross it. A flank's badge hangs off the row's inboard end; a
   top/bottom badge off its inboard edge, centred on its own group.
   ────────────────────────────────────────────────────────────────────── */

/** The throw-in, one card: rise (180) + hold (160) + throw (280). */
const LIFT_MS = 180
const HOLD_MS = 160
const THROW_MS = 280
export const DECL_THROW_MS = LIFT_MS + HOLD_MS + THROW_MS
/** Deal-out of another seat's cards when the window closes — all at once,
 *  like the throw-in (no per-card stagger since 2026-10-12, owner). */
export const DECL_DEAL_MS = 220
/** Where a card starts (and ends) at its avatar, from its slot. */
const DEAL_DISTANCE = 36
/** How much further out the rise takes it before the throw. */
const LIFT_PX = 28
const LIFT_SCALE = 1.06
const WOBBLE_DEG = 6
const THROW_EASING = "cubic-bezier(0.22, 1.2, 0.36, 1)"
/** The badge's fade, once the last card of its group is down. */
const BADGE_MS = 160
/** The visible strip of every card but the last: 26 of the `sm` card's
 *  56 px, 46 % — the whole rank-and-suit corner (2026-10-13, owner asked
 *  for 40–50 %; the flank columns showed 26 of 90 px, a sliver). */
const ROW_EXPOSURE = 26
/** How far a flank's badge reaches past the end of its row (a 34 px badge
 *  overlapping the last card by 10). Counted in the fit. */
const FLANK_BADGE_REACH = 24
const FLANK_BADGE_OVERLAP = 10
/** The fit (`--decl-fit`): felt kept clear at the centre line between two
 *  flanks' rows, at the felt's edges and under the partner's seat. */
const FIT_CENTRE_GAP = 10
const FIT_EDGE = 6
/** Never smaller than this, whatever the fit says: a card has to stay a card. */
const FIT_MIN = 0.5

const isFlank = (position: TablePosition) => position === "left" || position === "right"

/** Where a seat's cards lie, against the table's own geometry variables.
 *  Each slot is anchored at the edge nearest its seat and scales about that
 *  edge, so a bigger or smaller `--decl-k` always grows INWARD, into the
 *  empty middle, never into the seat. `bottom` differs for a spectator
 *  (seat 0 is drawn on the felt and the cards go above it) and for a player
 *  (no bottom seat — the cards sit at the foot of the felt, just above the
 *  hand they came from). */
export type DeclSlotFn = (position: TablePosition, spectator: boolean) => CSSProperties

function slotStyle(position: TablePosition, spectator: boolean): CSSProperties {
    switch (position) {
        // Under the partner's seat block, its bottom edge stated with the
        // SAME clamp `SEAT_ANCHORS.top` uses (2026-10-13: the old formula
        // skipped the clamp and started 8 px inside the block).
        case "top":
            return {
                left: "50%",
                top: "calc(100% - min(calc(100% - var(--seat-h)), calc(var(--cy-bottom) + var(--seat-y) + 14px)) + 4px)",
                transform: "translate(-50%, 0) scale(var(--decl-fit, var(--decl-k, 1)))",
                transformOrigin: "top center",
            }
        case "bottom":
            return spectator
                ? {
                      left: "50%",
                      bottom: "calc(100% - min(calc(100% - var(--seat-h)), calc(var(--table-cy) + var(--seat-y))) + 4px)",
                      transform: "translate(-50%, 0) scale(var(--decl-fit, var(--decl-k, 1)))",
                      transformOrigin: "bottom center",
                  }
                : {
                      left: "50%",
                      bottom: "2px",
                      transform: "translate(-50%, 0) scale(var(--decl-fit, var(--decl-k, 1)))",
                      transformOrigin: "bottom center",
                  }
        // Just inboard of the flank's seat block — its inner edge with the
        // `--seat-gutter` clamp of `SEAT_ANCHORS.left/right` (on a 390 px
        // phone that clamp is what places the seat, and the old
        // `50% - --seat-x` slot lay 36 px inside it, on the avatar).
        case "left":
            return {
                left: "calc(max(calc(var(--seat-w) + var(--seat-gutter)), calc(50% - var(--seat-x))) + 6px)",
                top: "var(--table-cy)",
                transform: "translate(0, calc(-50% + var(--decl-shift, 0px))) scale(var(--decl-fit, var(--decl-k, 1)))",
                transformOrigin: "left center",
            }
        case "right":
            return {
                right: "calc(max(calc(var(--seat-w) + var(--seat-gutter)), calc(50% - var(--seat-x))) + 6px)",
                top: "var(--table-cy)",
                transform: "translate(0, calc(-50% + var(--decl-shift, 0px))) scale(var(--decl-fit, var(--decl-k, 1)))",
                transformOrigin: "right center",
            }
    }
}

/** The badge's place beside its group: the EDGE facing the table's centre.
 *  A flank's rows run toward the centre, so the badge hangs off the row's
 *  inboard end, vertically centred. A row (top/bottom) used to put it after
 *  its last card — and a seat with TWO declarations (two tercas) laid the
 *  second group right over the first group's badge, so only one "+20" was
 *  ever seen (2026-10-12, owner report). The badge now sits on the row's
 *  inboard edge instead — the bottom edge under the partner, the top edge
 *  of my own row — centred on its own group, where no neighbour can cover
 *  it; and every badge paints above the cards (`zIndex`). */
function badgeStyle(position: TablePosition): CSSProperties {
    switch (position) {
        // A flank's row runs toward the centre, so its badge hangs off the
        // row's inboard END, overlapping the last card a little so it reads
        // as that group's (2026-10-13).
        case "right":
            return { top: "50%", right: "100%", transform: `translate(${FLANK_BADGE_OVERLAP}px, -50%)` }
        case "left":
            return { top: "50%", left: "100%", transform: `translate(-${FLANK_BADGE_OVERLAP}px, -50%)` }
        case "top":
            return { left: "50%", top: "100%", transform: "translate(-50%, -8px)" }
        case "bottom":
            return { left: "50%", bottom: "100%", transform: "translate(-50%, 8px)" }
    }
}

export default function DeclarationsOnTable({
    perSeat,
    scoringTeam,
    mySeat,
    leaving,
    myHiddenCards,
    myBadgeShown,
    reducedMotion,
    rootRef,
    slotFor = slotStyle,
    scale,
}: {
    /** The SCORING pair only — what `DECLARATIONS_REVEALED` carries. */
    perSeat: Partial<Record<Seat, Declaration[]>>
    /** …and whose they are, for the badge's colour. */
    scoringTeam: Team | null
    mySeat: Seat | null
    /** The window is over: everybody else's cards deal back to their seats. */
    leaving: boolean
    /** My own cards that are NOT on the felt right now — still in the hand,
     *  or riding their flying clone (2026-10-13: per card, so the page can
     *  swap each one with its clone in the same frame). */
    myHiddenCards: ReadonlySet<Card>
    /** My badge: in once every card of mine has landed, out as they leave. */
    myBadgeShown: boolean
    reducedMotion: boolean
    /** The layer's root, for the page to find my slots (`data-decl-card`)
     *  and measure where the flight has to land. */
    rootRef?: Ref<HTMLDivElement>
    /** Where a seat's cards lie — the portrait slots by default; the
     *  landscape table passes its own map (`landscapeDeclSlot`, 2026-10-12)
     *  so the portrait values are never touched for it. */
    slotFor?: DeclSlotFn
    /** A fixed `--decl-k` in place of the breakpoint steps. */
    scale?: string
}) {
    const { t } = useTranslation()
    const [prefs] = useGamePrefs()
    const cardW = Number.parseFloat(CARD_METRICS.sm.w)
    const cardH = Number.parseFloat(isHungarianDeck(prefs.deck) ? MADJARICA_HEIGHT.sm : CARD_METRICS.sm.h)
    const spectator = mySeat === null
    // Team colour is relative to the VIEWER; a spectator looks from seat 0.
    const viewerTeam = teamOf(mySeat ?? 0)
    const side: TeamSide = scoringTeam !== null && scoringTeam !== viewerTeam ? "them" : "us"

    /* Every card node of the OTHER seats, with the direction it is thrown
       from, every badge, and every seat's block — for the WAAPI passes and
       the fit below. */
    const cardNodes = useRef(new Map<Card, { node: HTMLElement; dx: number; dy: number }>())
    const badgeNodes = useRef(new Map<string, { node: HTMLElement; mine: boolean }>())
    const seatNodes = useRef(new Map<TablePosition, HTMLElement>())
    const layerRef = useRef<HTMLDivElement | null>(null)
    const registerCard = (card: Card, dx: number, dy: number) => (node: HTMLElement | null) => {
        if (node) cardNodes.current.set(card, { node, dx, dy })
        else cardNodes.current.delete(card)
    }
    const registerBadge = (key: string, mine: boolean) => (node: HTMLElement | null) => {
        if (node) badgeNodes.current.set(key, { node, mine })
        else badgeNodes.current.delete(key)
    }
    const registerSeat = (position: TablePosition) => (node: HTMLElement | null) => {
        if (node) seatNodes.current.set(position, node)
        else seatNodes.current.delete(position)
    }
    // The page's ref and ours on the one root.
    const setRoot = useCallback((node: HTMLDivElement | null) => {
        layerRef.current = node
        if (typeof rootRef === "function") rootRef(node)
        else if (rootRef) (rootRef as { current: HTMLDivElement | null }).current = node
    }, [rootRef])
    const canAnimate = (node: HTMLElement) => typeof node.animate === "function"

    /* THE FIT (2026-10-13). Each seat's block is scaled to the felt it has:
       `--decl-fit` = the largest factor up to `--decl-k` at which its rows
       stay clear of the seats and of each other. `offsetWidth/Left/Top`
       ignore transforms, so these are the block's natural box and its
       anchor whatever the current scale. A layout effect, so the first
       painted frame — and the page's measurement of my landing slots,
       which runs a render later — already sees the fitted size; refitted
       when the felt changes size. */
    useLayoutEffect(() => {
        const root = layerRef.current
        if (!root) return
        const fit = () => {
            const baseK = Number.parseFloat(getComputedStyle(root).getPropertyValue("--decl-k")) || 1
            const width = root.clientWidth
            const height = root.clientHeight
            if (width === 0 || height === 0) return
            const nodes = seatNodes.current
            const topSeat = root.parentElement?.querySelector<HTMLElement>('[data-table-seat="top"]')
            const topSeatBottom = topSeat ? topSeat.offsetTop + topSeat.offsetHeight : 0
            const clampK = (...limits: number[]) => Math.max(FIT_MIN, Math.min(baseK, ...limits))
            const bothFlanks = nodes.has("left") && nodes.has("right")
            /* A flank's two ways to lie. CENTRED on the seat's height (its
               rows may reach the centre line, or the far seat when the
               other flank is empty), or — only when BOTH flanks have
               cards — STAGGERED: the left's rows above the centre line,
               the right's below, each free to run the whole width between
               the seats. Whichever lets the smaller of the two be bigger
               wins; on a 390 px phone one terca a side is 0.64 centred and
               0.86 (the cap) staggered. */
            const flank = new Map<TablePosition, { centred: number; staggered: number; height: number }>()
            for (const position of ["left", "right"] as const) {
                const node = nodes.get(position)
                if (!node) continue
                const naturalW = node.offsetWidth + FLANK_BADGE_REACH
                const naturalH = node.offsetHeight
                if (naturalW === 0 || naturalH === 0) continue
                // The anchor's distance from its own side of the felt.
                const edge = position === "left" ? node.offsetLeft : width - node.offsetLeft - node.offsetWidth
                const cy = node.offsetTop
                const above = cy - topSeatBottom - FIT_EDGE
                const below = height - cy - FIT_EDGE
                const centredW = bothFlanks ? width / 2 - FIT_CENTRE_GAP / 2 - edge : width - 2 * edge
                const centred = clampK(centredW / naturalW, (2 * Math.min(above, below)) / naturalH)
                const staggered = clampK(
                    (width - 2 * edge) / naturalW,
                    ((position === "left" ? above : below) - FIT_CENTRE_GAP / 2) / naturalH,
                )
                flank.set(position, { centred, staggered, height: naturalH })
            }
            const worst = (mode: "centred" | "staggered") =>
                Math.min(...Array.from(flank.values(), (entry) => entry[mode]))
            const stagger = bothFlanks && flank.size === 2 && worst("staggered") > worst("centred") + 0.02
            for (const [position, node] of nodes) {
                const entry = flank.get(position)
                if (entry) {
                    const k = stagger ? entry.staggered : entry.centred
                    const shift = stagger ? (entry.height * k) / 2 + FIT_CENTRE_GAP / 2 : 0
                    node.style.setProperty("--decl-fit", k.toFixed(3))
                    node.style.setProperty("--decl-shift", `${(position === "left" ? -shift : shift).toFixed(1)}px`)
                    continue
                }
                if (isFlank(position)) continue
                // A row under the partner or at the foot: the felt's width.
                const naturalW = node.offsetWidth
                if (naturalW === 0) continue
                node.style.setProperty("--decl-fit", clampK((width - 2 * FIT_EDGE) / naturalW).toFixed(3))
            }
        }
        fit()
        if (typeof ResizeObserver === "undefined") return
        const observer = new ResizeObserver(fit)
        observer.observe(root)
        return () => observer.disconnect()
    }, [])

    // The throw-in, once, on mount — every card together; the other seats'
    // badges fade in as they land. A LAYOUT effect (2026-10-13): started
    // from `useEffect` the cards painted one frame fully drawn on their
    // slots before the first keyframe pulled them back to the avatar —
    // the reveal's flash. (Effectively mount-only: the set of cards is
    // fixed for the life of one reveal, and the page remounts the layer
    // per reveal.)
    useLayoutEffect(() => {
        if (reducedMotion) {
            // Reduced motion (2026-10-14, motion review F7): the layer
            // cross-fades in, 120 ms — never a one-frame pop.
            const layer = layerRef.current
            if (!layer || !canAnimate(layer)) return
            const fade = layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: REDUCED_FADE_MS, easing: "ease-out" })
            return () => fade.cancel()
        }
        const animations: Animation[] = []
        for (const { node, dx, dy } of cardNodes.current.values()) {
            if (!canAnimate(node)) continue
            const lift = (f: number) => `translate(${dx + dx / DEAL_DISTANCE * LIFT_PX * f}px, ${dy + dy / DEAL_DISTANCE * LIFT_PX * f}px)`
            animations.push(
                node.animate(
                    [
                        // (a) out of the avatar, away from the centre…
                        { offset: 0, transform: `${lift(0)} scale(1)`, opacity: 0, easing: "ease-out" },
                        { offset: LIFT_MS / DECL_THROW_MS, transform: `${lift(1)} scale(${LIFT_SCALE})`, opacity: 1, easing: "linear" },
                        // (b) …held…
                        { offset: (LIFT_MS + HOLD_MS) / DECL_THROW_MS, transform: `${lift(1)} rotate(${WOBBLE_DEG}deg) scale(${LIFT_SCALE})`, opacity: 1, easing: THROW_EASING },
                        // (c) …and thrown onto the slot, wobbling the other
                        // way on the way down so the overshoot settles the
                        // angle along with the last few px.
                        { offset: (LIFT_MS + HOLD_MS + THROW_MS * 0.7) / DECL_THROW_MS, transform: `translate(${dx * 0.08}px, ${dy * 0.08}px) rotate(${-WOBBLE_DEG}deg) scale(1.03)`, opacity: 1, easing: THROW_EASING },
                        { offset: 1, transform: "translate(0, 0) rotate(0deg) scale(1)", opacity: 1 },
                    ],
                    { duration: DECL_THROW_MS, fill: "both" },
                ),
            )
        }
        for (const { node, mine } of badgeNodes.current.values()) {
            if (mine || !canAnimate(node)) continue
            animations.push(
                node.animate([{ opacity: 0 }, { opacity: 1 }], {
                    duration: BADGE_MS,
                    delay: DECL_THROW_MS,
                    easing: "ease-out",
                    fill: "both",
                }),
            )
        }
        return () => animations.forEach((animation) => animation.cancel())
    }, [reducedMotion])

    // My own badge: in as my last card lands, out as my cards take off for
    // home (the page drives `myBadgeShown`). `fill: both` holds each end
    // state, so the inline opacity below never shows through between them.
    const myBadgeWasShown = useRef(false)
    useLayoutEffect(() => {
        if (reducedMotion) return
        if (!myBadgeShown && !myBadgeWasShown.current) return
        myBadgeWasShown.current = true
        const animations: Animation[] = []
        for (const { node, mine } of badgeNodes.current.values()) {
            if (!mine) continue
            if (!canAnimate(node)) {
                node.style.opacity = myBadgeShown ? "1" : "0"
                continue
            }
            animations.push(
                node.animate(myBadgeShown ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], {
                    duration: BADGE_MS,
                    easing: myBadgeShown ? "ease-out" : "ease-in",
                    fill: "both",
                }),
            )
        }
        return () => animations.forEach((animation) => animation.cancel())
    }, [myBadgeShown, reducedMotion])

    // …and back out towards the seat when the window closes, badges fading
    // with their cards. `fill: forwards` keeps everything gone until the
    // page unmounts the layer; a layout effect, so the frame `leaving`
    // commits is already the deal-out's first.
    useLayoutEffect(() => {
        if (!leaving) return
        if (reducedMotion) {
            // …and out the same way; the page waits `REDUCED_FADE_MS`
            // before it drops the layer (2026-10-14).
            const layer = layerRef.current
            if (!layer) return
            if (!canAnimate(layer)) {
                layer.style.opacity = "0"
                return
            }
            const fade = layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: REDUCED_FADE_MS, easing: "ease-in", fill: "forwards" })
            return () => fade.cancel()
        }
        const animations: Animation[] = []
        for (const { node, dx, dy } of cardNodes.current.values()) {
            if (!canAnimate(node)) {
                node.style.opacity = "0"
                continue
            }
            animations.push(
                node.animate(
                    [
                        { transform: "translate(0, 0)", opacity: 1 },
                        { transform: `translate(${dx}px, ${dy}px)`, opacity: 0 },
                    ],
                    { duration: DECL_DEAL_MS, easing: "ease-in", fill: "forwards" },
                ),
            )
        }
        for (const { node, mine } of badgeNodes.current.values()) {
            if (mine) continue
            if (!canAnimate(node)) {
                node.style.opacity = "0"
                continue
            }
            animations.push(node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DECL_DEAL_MS, easing: "ease-in", fill: "forwards" }))
        }
        return () => animations.forEach((animation) => animation.cancel())
    }, [leaving, reducedMotion])

    return (
        <Box
            ref={setRoot}
            role="group"
            aria-label={t("game.declarations.title")}
            position="absolute"
            inset="0"
            // Under the seats (z 6) and over the (empty) trick (z 1): a seat's
            // badges may overhang a slot's edge, the cards never cover a face.
            zIndex={4}
            pointerEvents="none"
            css={scale !== undefined
                ? { "--decl-k": scale }
                : {
                    "--decl-k": "0.86",
                    [WIDE]: { "--decl-k": "1" },
                    [SHORT]: { "--decl-k": "0.72" },
                    // A portrait tablet (2026-10-29, owner: "i kad se na
                    // stolu prikazuju zvanja"): ~73 px cards, about `md`.
                    // The fit (`--decl-fit`) still shrinks a seat's rows
                    // that would not clear the seats; the trick is empty
                    // for the whole window, so it is not in the way.
                    [TABLET]: { "--decl-k": "1.9" }, // ≈ the hand's 101 px cards (2026-10-29, owner: "još malo mala" at 1.3)
                }}
        >
            {SEATS.map((seat) => {
                const declarations = perSeat[seat]
                if (!declarations || declarations.length === 0) return null
                const position = positionOf(seat, mySeat)
                const flank = isFlank(position)
                const mine = seat === mySeat
                const vector = positionVector(position)
                return (
                    <Flex
                        key={seat}
                        ref={registerSeat(position)}
                        data-decl-seat={seat}
                        position="absolute"
                        // One ROW per declaration everywhere (2026-10-13):
                        // a flank's rows stacked and hugging the seat's side
                        // (each badge at its own row's inboard end), the
                        // top/bottom seat's side by side.
                        direction={flank ? "column" : "row"}
                        align={flank ? (position === "left" ? "flex-start" : "flex-end") : "flex-end"}
                        // A badge is 34 px and hangs between two groups of
                        // one seat side by side; stacked rows need less.
                        gap={flank ? "2" : "3"}
                        style={slotFor(position, spectator)}
                    >
                        {declarations.map((declaration) => {
                            const groupKey = `${seat}:${declaration.cards.join("-")}`
                            return (
                                <Flex
                                    key={groupKey}
                                    position="relative"
                                    direction="row"
                                    align="flex-start"
                                    flexShrink={0}
                                >
                                    {declaration.cards.map((card, i) => (
                                        <Box
                                            key={card}
                                            data-decl-card={card}
                                            ref={mine ? undefined : registerCard(card, vector.x * DEAL_DISTANCE, vector.y * DEAL_DISTANCE)}
                                            flexShrink={0}
                                            w={`${cardW}px`}
                                            h={`${cardH}px`}
                                            // Mine are measured by the page while
                                            // invisible and shown the frame their
                                            // clone lands; visibility, not display,
                                            // so the rects exist either way.
                                            visibility={mine && myHiddenCards.has(card) ? "hidden" : undefined}
                                            style={i === 0 ? undefined : { marginLeft: `${ROW_EXPOSURE - cardW}px` }}
                                        >
                                            <PlayingCard card={card} size="sm" />
                                        </Box>
                                    ))}
                                    {/* The value, and only the value. Starts
                                        invisible (the fade sets it) unless
                                        nothing animates at all. */}
                                    <Flex
                                        ref={registerBadge(groupKey, mine)}
                                        as="span"
                                        position="absolute"
                                        zIndex={1}
                                        style={badgeStyle(position)}
                                        align="center"
                                        justify="center"
                                        h="20px"
                                        minW="34px"
                                        px="1.5"
                                        rounded="full"
                                        bg="bg.panel"
                                        borderWidth="1px"
                                        borderColor="border.subtle"
                                        color={TEAM[side]}
                                        fontSize="11px"
                                        fontFamily="mono"
                                        fontWeight="bold"
                                        fontVariantNumeric="tabular-nums"
                                        lineHeight="1"
                                        whiteSpace="nowrap"
                                        boxShadow="0 1px 3px rgba(0,0,0,0.18)"
                                        opacity={reducedMotion ? (mine && !myBadgeShown ? 0 : 1) : 0}
                                    >
                                        +{declaration.points}
                                    </Flex>
                                </Flex>
                            )
                        })}
                    </Flex>
                )
            })}
        </Box>
    )
}
