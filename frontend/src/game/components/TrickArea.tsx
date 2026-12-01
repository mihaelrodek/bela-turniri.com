import { useLayoutEffect, useRef } from "react"
import { Box, useBreakpointValue } from "@chakra-ui/react"
import type { Card as CardId, Seat } from "@bela/protocol"
import type { TrickCard } from "@bela/engine"
import { cardScatter, positionOf, positionVector, type TablePosition } from "../util/seats"
import { MOTION, REDUCED_FADE_MS, mix, sampleAt, samplesDuration, springForDuration } from "../util/spring"
import { RUSH_COLLECT_MS, collectRushed, playOrigin, trackCollect } from "../util/trickMotion"
import PlayingCard from "./PlayingCard"

/* ──────────────────────────────────────────────────────────────────────────
   TrickArea — the middle of the table.

   A card lands in a distinct slot toward the seat that threw it and TILTED
   toward that seat. The four cards form a loose cross instead of one stacked
   pile, so ownership stays obvious throughout the trick. `cardScatter`
   assigns one fixed angle and offset to each table position, so every trick
   forms the same pile.

   The flight is 320 ms from the owner's edge at 45 % opacity — MY card from
   its real hand slot (2026-10-14) — then the trick holds (the page's
   TRICK_HOLD_MS) and slides to the winner. Both moves are WAAPI springs
   started from layout effects since 2026-10-14 (motion review; see the
   effects in `ThrownCard`). `prefers-reduced-motion` — or the manual
   "Smanji animacije" — makes both a 120 ms fade in place, never nothing.

   This component is PURE: what it is given is what is on the felt. It used to
   keep a sticky copy of the last non-empty trick, because the server clears
   `view.trick` in the same frame that carries TRICK_WON — but that race is
   now handled upstream (`GameRoomPage` renders the trick the event queue has
   released, not the raw view), and the sticky copy had a nasty side effect:
   four cards that had just been swept up would sail back to the middle for
   500 ms as soon as the next event started.
   ────────────────────────────────────────────────────────────────────── */

/** THE PILE IS `md` EVERYWHERE (2026-09-20, user request: "karte koje se
 *  bacaju na stol da su vece"). It used to follow the hand — `sm` on a phone —
 *  which made the four cards everybody is looking at the smallest cards on
 *  screen, most visibly in a browser tab where the hand had already eaten the
 *  height. The hand went the other way at the same time (`xs`, see
 *  `handLayout.ts`), so the felt now reads trick-first.
 *
 *  How big it ends up on a given phone is `--pile-k` (see the root below);
 *  the type stays a union because the rest/fly/collect tables are per size. */
export type PileSize = "sm" | "md" | "ml"

/** How far from the centre a resting card sits, per axis, per card size. The
 *  offsets leave only a small, natural overlap at the corners and make the
 *  throwing seat unambiguous. Seat geometry in tableStyles.ts clears these
 *  extents — `--seat-clear-x` / `--seat-clear-y` are stated against the `sm`
 *  numbers, since that is what a phone draws. */
const REST_X: Record<PileSize, number> = { sm: 50, md: 66, ml: 78 }
/** Tightened 42/54 → 32/42 (2026-09-20, user request: "svi bacaju karte na
 *  sredinu"). The vertical spread is what made the partner's card read as
 *  thrown from far away — the cross now closes up around the centre while the
 *  horizontal offsets, which are what makes the left/right owner obvious,
 *  stay as they were. The seat clearances in tableStyles.ts are stated
 *  against these numbers and only ever had slack to gain. */
const REST_Y: Record<PileSize, number> = { sm: 32, md: 42, ml: 50 }
/** The landscape table's cross (2026-10-12, owner: "karte na stolu
 *  premale"). Its trick is limited by HEIGHT — the partner's row of backs
 *  above, my fan below — while the width has room to spare, so the cross is
 *  squeezed vertically and spread sideways: the same band then fits a ~15 %
 *  bigger card. Sideways 82 → 62 the same day (owner: "da nije tolki
 *  razmak") — the side cards just touch the middle pair. Keep in step with `L_PILE_UPPER`/`L_PILE_LOWER`/
 *  `L_PILE_HALF_W` (useTableScale.ts) and `landscapeTableGeometry`. */
export const FLAT_REST_X = 62
export const FLAT_REST_Y = 30
/** Where a card starts its flight (off toward its owner). */
const FLY_IN: Record<PileSize, number> = { sm: 130, md: 170, ml: 200 }
/** Where the trick slides to when collected. */
const COLLECT: Record<PileSize, number> = { sm: 260, md: 340, ml: 400 }
/** DESIGN §2.5: 320 ms in, 500 ms out. `COLLECT_MS` is exported because the
 *  page has to know when the sweep is finished before it clears the felt
 *  (and `REDUCED_COLLECT_MS` for the reduced-motion fade, 2026-10-14). */
const FLY_MS = 320
/** A card leaving a seat's row of backs (landscape): the longer way gets
 *  420 ms, and it starts at about a back's size against a trick card. */
const FLY_FAR_MS = 420
const FLY_FAR_SCALE = 0.7
export const COLLECT_MS = 500
export const REDUCED_COLLECT_MS = REDUCED_FADE_MS

/** One card's place on the felt, in the pile's own (unscaled) pixels. */
interface Pose {
    x: number
    y: number
    rot: number
    scale: number
    opacity: number
}

const poseTransform = (pose: Pose) =>
    `translate(-50%, -50%) translate(${pose.x}px, ${pose.y}px) rotate(${pose.rot}deg) scale(${pose.scale})`

const mixPose = (from: Pose, to: Pose, p: number): Pose => ({
    x: mix(from.x, to.x, p),
    y: mix(from.y, to.y, p),
    rot: mix(from.rot, to.rot, p),
    scale: mix(from.scale, to.scale, p),
    opacity: mix(from.opacity, to.opacity, Math.min(1, Math.max(0, p))),
})

/** The old curve, for `MOTION.springs` off. */
const LEGACY_EASING = "cubic-bezier(0.22, 0.61, 0.36, 1)"

/** A running move: what it is and its samples, so a later move can pick it
 *  up from the presentation value (skill §3). */
interface Move {
    animation: Animation
    from: Pose
    to: Pose
    samples: number[] | null
    duration: number
}

/** Move `node` from one pose to another; the node's own style already holds
 *  `to`, so the animation needs no fill and its end is the resting frame. */
function animatePose(node: HTMLElement, from: Pose, to: Pose, durationMs: number): Move {
    if (MOTION.springs) {
        const samples = springForDuration(durationMs)
        const frames = samples.map((p) => {
            const pose = mixPose(from, to, p)
            return { transform: poseTransform(pose), opacity: pose.opacity }
        })
        const duration = samplesDuration(samples)
        return { animation: node.animate(frames, { duration, easing: "linear" }), from, to, samples, duration }
    }
    const animation = node.animate(
        [
            { transform: poseTransform(from), opacity: from.opacity },
            { transform: poseTransform(to), opacity: to.opacity },
        ],
        { duration: durationMs, easing: LEGACY_EASING },
    )
    return { animation, from, to, samples: null, duration: durationMs }
}

/** Where a move is right now — its presentation value. */
function presentPose(move: Move): Pose {
    const elapsed = Number(move.animation.currentTime ?? 0)
    if (move.samples) return mixPose(move.from, move.to, sampleAt(move.samples, elapsed).progress)
    // The legacy curve: close enough to read it as linear for a hand-off.
    return mixPose(move.from, move.to, Math.min(1, elapsed / move.duration))
}

function ThrownCard({
    entry,
    order,
    mySeat,
    size,
    flat,
    animateIn,
    collectTo,
    reducedMotion,
    flyFrom,
}: {
    entry: TrickCard
    /** Play order within the trick — later cards lie on top. */
    order: number
    mySeat: Seat | null
    /** The card size the hand is drawing at this width. */
    size: PileSize
    /** The landscape cross (`FLAT_REST_X`/`FLAT_REST_Y`). */
    flat: boolean
    /** false = this card was already on the felt when we started looking. */
    animateIn: boolean
    collectTo: Seat | null
    reducedMotion: boolean
    /** Where another seat's card REALLY comes from — its row of backs, in
     *  the pile's own (unscaled) px from the centre — when the table shows
     *  backs (landscape). Null: the fixed `FLY_IN` distance. */
    flyFrom?: (position: TablePosition) => { x: number; y: number } | null
}) {
    const nodeRef = useRef<HTMLDivElement | null>(null)
    const moveRef = useRef<Move | null>(null)

    const position = positionOf(entry.seat, mySeat)
    const vector = positionVector(position)
    const { tilt, dx, dy } = cardScatter(entry.seat, mySeat)

    // The top seat's transient status chip sits immediately above the
    // trick. Pull only that card a little toward the centre so the chip
    // reads above it instead of touching its top edge.
    const baseY = flat ? FLAT_REST_Y : REST_Y[size]
    const restX = flat ? FLAT_REST_X : REST_X[size]
    const restY = position === "top" ? baseY - 8 : baseY
    const rest: Pose = { x: vector.x * restX + dx, y: vector.y * restY + dy, rot: tilt, scale: 1, opacity: 1 }
    const away = collectTo !== null ? positionVector(positionOf(collectTo, mySeat)) : null
    const collected: Pose | null = away
        ? { x: away.x * COLLECT[size], y: away.y * COLLECT[size], rot: tilt, scale: 0.7, opacity: 0 }
        : null
    const resting = collected ?? rest
    // Read by the layout effects below, which run once per edge and must
    // not restart when a re-render hands them a new object.
    const poses = useRef({ rest, collected })
    poses.current = { rest, collected }

    /* THE FLY-IN (2026-10-14, motion review F2/F9). WAAPI from a LAYOUT
       effect — the old `requestAnimationFrame` + `setState` start relied on
       React painting before the passive effect, the same fragile shape that
       made the declarations flicker (DESIGN "Bez treptanja"); now the first
       painted frame is the first keyframe. A critically damped spring
       (`MOTION.springs`) at the old 320 ms.

       MY card (`MOTION.flightFromSlot`) starts where it really was: the
       hand slot `Hand` measured at the tap (`playOrigin`), at that
       slot's size and upright, fully opaque — it is the same card carrying
       on, not one conjured at a point 170 px below the centre. Everybody
       else's still comes in from their seat's direction at 45 % opacity.
       Reduced motion: a 120 ms fade in place. */
    useLayoutEffect(() => {
        const node = nodeRef.current
        if (!node || !animateIn || typeof node.animate !== "function") return
        if (reducedMotion) {
            node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: REDUCED_FADE_MS, easing: "ease-out" })
            return
        }
        const to = poses.current.rest
        let from: Pose = {
            x: vector.x * FLY_IN[size],
            y: vector.y * FLY_IN[size],
            rot: tilt * 1.6,
            scale: 0.88,
            opacity: 0.45,
        }
        let duration = FLY_MS
        // From the owner's backs when the table draws them (landscape,
        // 2026-10-29, owner: "nije prirodno kako karte lete iz ruke"): the
        // card leaves the fan at a back's size, fully opaque, and takes a
        // little longer for the longer way.
        const far = mySeat !== null && entry.seat === mySeat ? null : flyFrom?.(position) ?? null
        if (far) {
            from = { x: far.x, y: far.y, rot: tilt * 1.6, scale: FLY_FAR_SCALE, opacity: 1 }
            duration = FLY_FAR_MS
        }
        const origin = MOTION.flightFromSlot && mySeat !== null && entry.seat === mySeat ? playOrigin(entry.card) : null
        if (origin) {
            // The node is at rest (its style) inside the pile's
            // `scale(--pile-k)`. Its bounding box is the tilted card's,
            // centred on the card; the on-screen width of the UNtilted card
            // follows from the box and the tilt, and with it the pile's
            // scale — whatever zoom or scale sits above.
            const box = node.getBoundingClientRect()
            const w = node.offsetWidth
            const h = node.offsetHeight
            const rad = Math.abs(to.rot * Math.PI / 180)
            const screenW = box.width / (Math.cos(rad) + (h / Math.max(1, w)) * Math.sin(rad))
            const k = w > 0 && screenW > 0 ? screenW / w : 1
            const shiftX = (origin.left + origin.width / 2 - (box.left + box.width / 2)) / k
            const shiftY = (origin.top + origin.height / 2 - (box.top + box.height / 2)) / k
            if (Number.isFinite(shiftX) && Number.isFinite(shiftY) && w > 0) {
                from = { x: to.x + shiftX, y: to.y + shiftY, rot: 0, scale: origin.width / (w * k), opacity: 1 }
            }
        }
        const move = animatePose(node, from, to, duration)
        moveRef.current = move
        return () => move.animation.cancel()
        // Mount-only by design: a card flies in once.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    /* THE SWEEP. From wherever the card is NOW — mid-flight if its fly-in
       is still running (a rushed trick, skill §3: never from the target) —
       to the winner, fading out. 500 ms, or `RUSH_COLLECT_MS` when the
       leader tapped through the dwell (`MOTION.skipTrick`); a sweep already
       running is hurried by `rushCollect` itself. Reduced motion: a 120 ms
       fade where the card lies. */
    useLayoutEffect(() => {
        const node = nodeRef.current
        const target = poses.current.collected
        if (!node || target === null || typeof node.animate !== "function") return
        const running = moveRef.current
        const from = running && running.animation.playState === "running" ? presentPose(running) : poses.current.rest
        running?.animation.cancel()
        if (reducedMotion) {
            node.animate([{ opacity: from.opacity }, { opacity: 0 }], { duration: REDUCED_FADE_MS, easing: "ease-in" })
            return
        }
        const move = animatePose(node, from, target, collectRushed() ? RUSH_COLLECT_MS : COLLECT_MS)
        moveRef.current = move
        const untrack = trackCollect(move.animation)
        return () => {
            untrack()
            move.animation.cancel()
        }
    }, [collectTo, reducedMotion])

    return (
        <Box
            ref={nodeRef}
            position="absolute"
            left="0"
            top="0"
            zIndex={order + 1}
            style={{ transform: poseTransform(resting), opacity: resting.opacity }}
        >
            <PlayingCard card={entry.card} size={size} />
        </Box>
    )
}

export default function TrickArea({
    cards,
    mySeat,
    flyIn = null,
    collectTo = null,
    reducedMotion = false,
    size: sizeOverride,
    flat = false,
    flyFrom,
}: {
    /** Cards on the table — `view.trick.cards`, or the resolved trick while
     *  a TRICK_WON event is being shown. */
    cards: TrickCard[]
    mySeat: Seat | null
    /** Draw the pile at THIS size instead of the breakpoint's (2026-10-12):
     *  the landscape table is 667–930 px wide, i.e. on either side of the
     *  `md` breakpoint, and its `--pile-k` is worked out against one drawn
     *  size, so it names that size here. */
    size?: PileSize
    /** The landscape table's flatter, wider cross (2026-10-12). */
    flat?: boolean
    /** See `ThrownCard`. */
    flyFrom?: (position: TablePosition) => { x: number; y: number } | null
    /** Kept in the component contract for game-state callers. The current
     * design deliberately does not mark the card that is holding the trick. */
    holdingSeat?: Seat | null
    /**
     * The one card being thrown right now: the card of the CARD_PLAYED the
     * page's queue has just released. Only that card flies in. Everything
     * else was already lying there — cards hydrated from `view.trick` after a
     * join, rejoin or reconnect above all — and a pile that sails in as a
     * group would claim four people had just thrown at once.
     */
    flyIn?: CardId | null
    /** Winner's seat while the trick is being collected, otherwise null. */
    collectTo?: Seat | null
    reducedMotion?: boolean
}) {
    // `ml` (84 × 135) from 48em (2026-09-20, user request: bigger cards on
    // the web, where there is room); a phone keeps `md`, which `--pile-k`
    // then scales to the screen. Clearances in tableStyles.ts follow.
    const breakpointSize = (useBreakpointValue<PileSize>({ base: "md", md: "ml" }) ?? "md") as PileSize
    const size = sizeOverride ?? breakpointSize
    return (
        // Not aria-hidden: each card carries its Croatian name as an
        // aria-label, and the trick is exactly what a screen-reader user
        // needs read back. pointerEvents:none keeps it out of the way of the
        // hand and the panels layered above it.
        //
        // A ZERO-SIZED anchor sitting on the table's centre — which is
        // `--table-cy` from the top of the block, NOT 50 % of it, because the
        // bottom seat is normally absent (see tableStyles' `tableGeometry`).
        // Every card is placed relative to this point, so the pile, the felt
        // playing cloth and the seats all share one origin. Scaling a zero-sized box
        // scales the whole pile about that point, which is how a short screen
        // shrinks the trick rather than letting it collide with the seats.
        <Box
            position="absolute"
            left="50%"
            top="var(--table-cy, 50%)"
            w="0"
            h="0"
            zIndex={1}
            pointerEvents="none"
            // `--pile-k` comes from `useTableScale` on the room root: one
            // factor worked out from the real screen, instead of the three
            // media-query steps this used to carry. The seat clearances in
            // tableStyles.ts are multiplied by the same variable.
            // `Table` measures this zero-size anchor (the pile's centre on
            // screen) for a thrown card's flight from a seat's backs.
            data-trick-anchor=""
            css={{ transform: "scale(var(--pile-k, 1))" }}
        >
            {cards.map((entry, index) => (
                <ThrownCard
                    key={`${entry.seat}-${entry.card}`}
                    entry={entry}
                    order={index}
                    mySeat={mySeat}
                    size={size}
                    flat={flat}
                    flyFrom={flyFrom}
                    animateIn={entry.card === flyIn}
                    collectTo={collectTo}
                    reducedMotion={reducedMotion}
                />
            ))}
        </Box>
    )
}
