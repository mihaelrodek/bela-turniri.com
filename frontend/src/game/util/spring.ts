/* ──────────────────────────────────────────────────────────────────────────
   spring.ts — Apple's (damping, response) spring as SAMPLED WAAPI keyframes
   (2026-10-14, motion review, Faza 1 + Faza 2 items 2 and 7).

   No `motion` library on purpose (docs/design/review-2026-10-14/
   motion-review.md, "Preporuka 1"): iOS 15/16 WebKit has no CSS `linear()`
   easing, the game chunk is precached offline, and the table's flights are
   WAAPI FLIPs with hard-won flicker fixes (decode-then-hide, layout-effect
   start, `fill: both` hand-offs) that a second animation engine would have
   to re-prove. This file only GENERATES numbers: a spring is simulated in
   JS at 60 Hz and the caller turns each sample into a keyframe, played with
   `easing: "linear"`. That runs on every WAAPI since iOS 13.4.

   Two designer parameters, as in UIKit / SwiftUI:
   - damping 1.0 = critically damped, no overshoot — the default for
     everything on the table. 0.8 (a little bounce) is reserved for a motion
     that a flick or a throw put momentum into (skill §4) — nothing in
     Faza 1/2 qualifies, so nothing here uses it yet.
   - response = how quickly the value gets there, in seconds. Not a
     duration: the settle time emerges from it. `springForDuration` solves
     the response for a settle time instead, so the pacing the owner tuned
     in milliseconds (320 ms fly-in, 500 ms collect, 650 ms trump) carries
     over within a frame.

   `samples` are PROGRESS values, 0 → 1, one per 1/60 s, the last always
   exactly 1. A caller maps each to whatever it animates (a translate, a
   scale, an opacity) — X and Y may use two different springs (`TrumpFlight`
   does: that is what bends a straight line into an arc, skill §3).
   ────────────────────────────────────────────────────────────────────── */

/** The motion review's feature switches (2026-10-14), one place to flip any
 *  of them back. Each guards one independently revertible change:
 *  - `pressFeedback`: the touched card answers on pointer-down (`_active`
 *    scale 0.97), and an illegal tap shakes the card it hit.
 *  - `optimisticPlay`: a tapped card is marked pending at once and the hand
 *    blocks a second send until the server answers.
 *  - `flightFromSlot`: MY card flies to the trick from its real hand slot
 *    instead of a fixed point below the centre.
 *  - `skipTrick`: the leader's tap during the previous trick's dwell sweeps
 *    it away fast and plays (`useEventQueue().skip`).
 *  - `springs`: fly-in, collect, the trump glyph and the declarations'
 *    return use these springs; off = the old cubic-béziers, same durations.
 *  - `timerOffReact`: the turn clock drains by one WAAPI animation per
 *    deadline instead of a 4 Hz React tick on the whole page — the bar and,
 *    since the leftovers pass, every seat's ring (`TurnRing`, SVG stroke).
 *  - `haptics`: the yourTurn / trickWon / bela / cardCommit / illegal cues. */
export const MOTION = {
    pressFeedback: true,
    optimisticPlay: true,
    flightFromSlot: true,
    // Off since 2026-11-03 (owner): leading the next trick while the last
    // one was still on the felt was "prebrzo" — the hand now waits for the
    // sweep, as before the motion pass.
    skipTrick: false,
    springs: true,
    timerOffReact: true,
    haptics: true,
} as const

/** Reduced motion (OS setting or "Smanji animacije") is a short cross-fade,
 *  never "nothing" (skill §14) — every animation the table owns uses this. */
export const REDUCED_FADE_MS = 120

const FPS = 60
const FRAME_MS = 1000 / FPS
/** Settled once the displacement is under 0.2 % of the travel (~0.7 px on
 *  the longest move on the table) and barely moving. */
const EPSILON = 0.002
/** Nothing on the table should ever need longer. */
const MAX_FRAMES = FPS * 2

export interface SpringOptions {
    /** 1 = critically damped (default); < 1 overshoots. */
    damping?: number
    /** Seconds; lower is snappier. */
    response?: number
    /** Initial PROGRESS velocity, in units of the whole travel per second —
     *  i.e. px/s divided by the distance still to go (skill §5). */
    velocity?: number
}

/** Displacement from the target at time t (s) for x0 = −1 (the start). */
function displacement(t: number, damping: number, w: number, v0: number): number {
    const x0 = -1
    if (damping >= 1) return (x0 + (v0 + w * x0) * t) * Math.exp(-w * t)
    const wd = w * Math.sqrt(1 - damping * damping)
    return Math.exp(-damping * w * t) * (x0 * Math.cos(wd * t) + ((v0 + damping * w * x0) / wd) * Math.sin(wd * t))
}

/** Progress 0 → 1 at 60 Hz until the spring settles; the last sample is 1. */
export function springProgress({ damping = 1, response = 0.35, velocity = 0 }: SpringOptions = {}): number[] {
    const w = (2 * Math.PI) / Math.max(0.01, response)
    const out = [0]
    let previous = -1
    for (let i = 1; i < MAX_FRAMES; i++) {
        const x = displacement(i / FPS, damping, w, velocity)
        out.push(1 + x)
        if (Math.abs(x) < EPSILON && Math.abs(x - previous) < EPSILON) break
        previous = x
    }
    out[out.length - 1] = 1
    return out
}

/** Settle time, in seconds, of a response-1 spring at rest — the factor the
 *  settle time scales by (it is linear in `response` for a spring at rest). */
const settleFactor = (() => {
    const cache = new Map<number, number>()
    return (damping: number) => {
        const known = cache.get(damping)
        if (known !== undefined) return known
        const factor = (springProgress({ damping, response: 1 }).length - 1) / FPS
        cache.set(damping, factor)
        return factor
    }
})()

/**
 * A spring that settles in `durationMs`: the response is solved for that
 * settle time, then the samples are cut or padded to exactly that many
 * frames (the cut only ever drops a sub-pixel tail). This is how the owner's
 * tuned millisecond budgets survive the move to springs.
 */
export function springForDuration(durationMs: number, { damping = 1, velocity = 0 }: Omit<SpringOptions, "response"> = {}): number[] {
    const frames = Math.max(2, Math.round(durationMs / FRAME_MS))
    const response = durationMs / 1000 / settleFactor(damping)
    const samples = springProgress({ damping, response, velocity }).slice(0, frames + 1)
    while (samples.length < frames + 1) samples.push(1)
    samples[samples.length - 1] = 1
    return samples
}

/** Duration in ms of a sample run (one frame between samples). */
export function samplesDuration(samples: readonly number[]): number {
    return Math.max(1, (samples.length - 1) * FRAME_MS)
}

/** Where a sampled run is at `elapsedMs`, and how fast it is moving there
 *  (progress per second) — for picking a spring up mid-flight (skill §3:
 *  start from the presentation value, carry its velocity). */
export function sampleAt(samples: readonly number[], elapsedMs: number): { progress: number; velocity: number } {
    if (samples.length === 0) return { progress: 1, velocity: 0 }
    const f = Math.max(0, elapsedMs / FRAME_MS)
    const i = Math.min(samples.length - 1, Math.floor(f))
    const j = Math.min(samples.length - 1, i + 1)
    const progress = samples[i] + (samples[j] - samples[i]) * (f - i)
    return { progress, velocity: (samples[j] - samples[i]) * FPS }
}

/** Linear interpolation, the one every caller maps samples through. */
export const mix = (from: number, to: number, p: number) => from + (to - from) * p
