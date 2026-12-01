import { useLayoutEffect, useRef } from "react"
import { Box, Portal } from "@chakra-ui/react"
import type { Card } from "@bela/protocol"
import { useGamePrefs } from "../hooks/useGamePrefs"
import { CARD_METRICS, MADJARICA_HEIGHT, isHungarianDeck } from "../util/cards"
import { MOTION, mix, springForDuration } from "../util/spring"
import PlayingCard from "./PlayingCard"
import type { FlightRect } from "./TrumpFlight"

/* ──────────────────────────────────────────────────────────────────────────
   CardFlight — one of MY cards leaving the hand for the felt, or coming
   back (2026-10-11, owner: declarations are laid on the table, not shown
   in a popup).

   The same FLIP shape as `TrumpFlight`: the page measures the card's box in
   the hand and the slot waiting for it on the felt (viewport rects, taken
   the moment the flight starts), and this renders a fixed-position CLONE of
   the same `PlayingCard` parked exactly over the first and moves it to the
   second. The real card in the hand is hidden for the trip (`Hand`'s
   `hiddenCards`) and the felt slot shows its own card only once the clone
   has landed, so at no instant is it missing (see THE HAND-OFFS below).

   THE THROW (2026-10-12, owner: "stronger"). Going OUT is three beats in
   one WAAPI animation per card, keyframe offsets doing the splitting:
   (a) the card RISES out of the hand, away from the table's centre —
   `direction` × 28 px and a touch bigger (1.06), 180 ms ease-out; (b) a
   160 ms hold in the air; (c) the THROW onto its slot — 280 ms on an
   overshoot curve, with a ±6° wobble that settles into the slot's own
   angle. Coming BACK is the plain 320 ms flight it always was. Cards
   leaving (or returning) together move AT ONCE — no per-card stagger
   (2026-10-12, owner: a declaration lands as one group).

   The clone is drawn at `sm` and SCALED, both at take-off and at landing:
   the hand card is `sm` × `--hand-k` on a phone and `md`/`ml` on the web,
   the felt slot is `sm` × `--decl-k`. The box is parked so that its CENTRE
   is the from-rect's centre and every transform is about that centre
   (the wobble has to turn the card about its middle, not a corner), so
   the keyframes carry centre-to-centre moves and plain scales.

   Reduced motion never reaches this component — the page swaps the cards
   over in place instead, and the felt layer cross-fades them
   (`DeclarationsOnTable`, 2026-10-14).

   THE HAND-OFFS (2026-10-13, owner: "flickering" on both legs, iPhone).
   The source card used to be hidden in the very commit that mounted the
   clone, and the clone's artwork is a freshly inserted `<img>`: when that
   first frame came up without its pixels (an async decode — WebKit does
   this even for an image in memory) the card was simply GONE for a frame,
   then back. At landing the clone unmounted in the commit that showed the
   destination, whose image had been sitting under `visibility: hidden`,
   with the same risk. Now each end overlaps instead of swapping:
   - TAKE-OFF: the clone mounts parked exactly over the source, which stays
     visible. Only once the clone's image has decoded (`img.decode()`,
     capped at `DECODE_WAIT_MS`) and a frame has passed does the animation
     start — and `onStart` tells the page to hide the source in that same
     frame, under a clone that is by then certainly painted.
   - LANDING: `onLand` tells the page to show the destination while the
     clone still covers it (it holds its last keyframe, `fill: both`), and
     only two frames later `onDone` lets the page drop the clone. The two
     are the same card in the same box for those frames — invisible.
   Started in a layout effect: the parked clone's first frame is already
   the animation's first keyframe.
   ────────────────────────────────────────────────────────────────────── */

/** Beat (a): out of the hand, away from the centre. */
const LIFT_MS = 180
const LIFT_PX = 28
const LIFT_SCALE = 1.06
/** Beat (b): held in the air. */
const HOLD_MS = 160
/** Beat (c): onto the slot, with the wobble and the settle. */
const THROW_MS = 280
const WOBBLE_DEG = 6
const THROW_EASING = "cubic-bezier(0.22, 1.2, 0.36, 1)"
/** The whole throw, take-off to landing, for one card. */
export const CARD_THROW_MS = LIFT_MS + HOLD_MS + THROW_MS
/** The way back into the hand — one plain move. */
export const CARD_RETURN_MS = 320
/** The longest the take-off waits for the clone's artwork to decode. */
const DECODE_WAIT_MS = 150
/** How long the clone lingers over its landed twin when frames are not
 *  being drawn (a hidden tab), in place of the two-frame overlap. */
const HANDOFF_FALLBACK_MS = 100

export default function CardFlight({
    card,
    from,
    to,
    direction,
    throwIn = false,
    onStart,
    onLand,
    onDone,
}: {
    card: Card
    from: FlightRect
    to: FlightRect
    /** Unit vector from the table's centre toward the seat the card belongs
     *  to — the way it rises before the throw (`positionVector`). */
    direction: { x: number; y: number }
    /** The three-beat throw onto the felt; false = the plain flight back. */
    throwIn?: boolean
    /** The clone is painted and moving: hide the source now. */
    onStart: () => void
    /** The clone is on its destination: show the destination now. */
    onLand: () => void
    /** Two frames after `onLand`: the clone may go. */
    onDone: () => void
}) {
    const [prefs] = useGamePrefs()
    const nodeRef = useRef<HTMLDivElement | null>(null)
    const callbacks = useRef({ onStart, onLand, onDone })
    callbacks.current = { onStart, onLand, onDone }
    const drawnW = Number.parseFloat(CARD_METRICS.sm.w)
    const drawnH = Number.parseFloat(isHungarianDeck(prefs.deck) ? MADJARICA_HEIGHT.sm : CARD_METRICS.sm.h)
    const fromScale = from.width > 0 ? from.width / drawnW : 1
    const toScale = to.width > 0 ? to.width / drawnW : 1
    const total = throwIn ? CARD_THROW_MS : CARD_RETURN_MS

    useLayoutEffect(() => {
        const node = nodeRef.current
        if (!node) return
        let cancelled = false
        let animation: Animation | null = null
        const timers: number[] = []
        const frames: number[] = []
        const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms))
        const nextFrame = (fn: () => void) => {
            if (typeof window.requestAnimationFrame === "function") frames.push(window.requestAnimationFrame(fn))
            else later(fn, 16)
        }
        /** Once only, whichever of a frame callback and its timer fallback
         *  comes first (a hidden tab draws no frames). */
        const once = (fn: () => void) => {
            let fired = false
            return () => {
                if (fired || cancelled) return
                fired = true
                fn()
            }
        }

        // Centre to centre: the box is parked on the from-rect's centre and
        // transforms about its own centre, so these are the whole move.
        const dx = to.left + to.width / 2 - (from.left + from.width / 2)
        const dy = to.top + to.height / 2 - (from.top + from.height / 2)
        const at = (x: number, y: number, scale: number, deg = 0) =>
            `translate(${x}px, ${y}px) rotate(${deg}deg) scale(${scale})`
        const keyframes: Keyframe[] = throwIn
            ? [
                  { offset: 0, transform: at(0, 0, fromScale), easing: "ease-out" },
                  {
                      offset: LIFT_MS / total,
                      transform: at(direction.x * LIFT_PX, direction.y * LIFT_PX, fromScale * LIFT_SCALE),
                      easing: "linear",
                  },
                  {
                      offset: (LIFT_MS + HOLD_MS) / total,
                      transform: at(direction.x * LIFT_PX, direction.y * LIFT_PX, fromScale * LIFT_SCALE, WOBBLE_DEG),
                      easing: THROW_EASING,
                  },
                  // Most of the way there, leaning the other way, so the
                  // overshoot curve settles the last few px AND the angle.
                  {
                      offset: (LIFT_MS + HOLD_MS + THROW_MS * 0.7) / total,
                      transform: at(dx * 0.92, dy * 0.92, toScale * 1.03, -WOBBLE_DEG),
                      easing: THROW_EASING,
                  },
                  { offset: 1, transform: at(dx, dy, toScale) },
              ]
            : MOTION.springs
              // The way home as a critically damped spring at the same
              // 320 ms (2026-10-14, motion review F9): sampled keyframes,
              // played linearly. The throw out is the owner's and stays.
              ? springForDuration(CARD_RETURN_MS).map((p) => ({ transform: at(mix(0, dx, p), mix(0, dy, p), mix(fromScale, toScale, p)), easing: "linear" }))
              : [
                  { transform: at(0, 0, fromScale), easing: "cubic-bezier(0.22, 0.61, 0.36, 1)" },
                  { transform: at(dx, dy, toScale) },
              ]

        // Landed: show the destination under the clone, drop the clone two
        // frames on.
        const land = once(() => {
            node.style.transform = at(dx, dy, toScale)
            callbacks.current.onLand()
            const done = once(() => callbacks.current.onDone())
            nextFrame(() => nextFrame(done))
            later(done, HANDOFF_FALLBACK_MS)
        })
        // Take-off: the clone has been painted over the source by now.
        const start = once(() => {
            if (typeof node.animate === "function") {
                animation = node.animate(keyframes, { duration: total, fill: "both" })
                animation.onfinish = land
            }
            callbacks.current.onStart()
            // No WAAPI (very old WebView): nothing moves, the card is simply
            // at its destination when the beat is over. And `onfinish` is
            // skipped when the tab is hidden and the animation throttled;
            // the card must still land (and the hand must be whole).
            later(land, total + 80)
        })
        const img = node.querySelector("img")
        const decoded: Promise<unknown> =
            img && typeof img.decode === "function" ? img.decode().catch(() => undefined) : Promise.resolve()
        void Promise.race([decoded, new Promise((resolve) => later(() => resolve(undefined), DECODE_WAIT_MS))]).then(() => {
            if (cancelled) return
            nextFrame(start)
            later(start, 50)
        })
        return () => {
            cancelled = true
            timers.forEach((id) => window.clearTimeout(id))
            frames.forEach((id) => window.cancelAnimationFrame(id))
            animation?.cancel()
        }
    }, [from, to, direction, throwIn, total, fromScale, toScale])

    return (
        <Portal>
            <Box
                ref={nodeRef}
                aria-hidden="true"
                position="fixed"
                // Parked with its CENTRE on the from-rect's centre; the box
                // itself is the drawn size, the rects are reached by scale.
                left={`${from.left + from.width / 2 - drawnW / 2}px`}
                top={`${from.top + from.height / 2 - drawnH / 2}px`}
                w={`${drawnW}px`}
                h={`${drawnH}px`}
                // Over the table and the hand, under nothing that matters —
                // it is on screen for well under a second.
                zIndex={1600}
                pointerEvents="none"
                transformOrigin="center"
                willChange="transform"
                style={{ transform: `scale(${fromScale})` }}
            >
                <PlayingCard card={card} size="sm" />
            </Box>
        </Portal>
    )
}
