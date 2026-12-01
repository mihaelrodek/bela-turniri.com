import { useSyncExternalStore } from "react"
import type { Card } from "@bela/protocol"

/* ──────────────────────────────────────────────────────────────────────────
   trickMotion — three hand-offs between the page, the hand and the trick
   (2026-10-14, motion review).

   They live several components apart (`Hand` in the tray, `TrickArea`
   inside `Table`, on two layouts, `GameRoomLandscape` in between), and what
   passes is a measurement, a speed-up for an animation already running, or
   one card id. A tiny module store keeps them out of five components'
   props; only one table is ever mounted.

   1. PLAY ORIGINS (`MOTION.flightFromSlot`, review F2). `Hand` records the
      viewport rect of the slot a card was played from, at the tap; the
      trick's `ThrownCard` reads it in the layout effect that starts its
      flight, so MY card leaves from where it really was. Stale after
      `ORIGIN_TTL_MS` (a card the server played for me after a timeout
      flies in from the seat vector, as everybody else's does).
   2. THE PENDING PLAY (`MOTION.optimisticPlay`, review F1). The card I
      tapped and sent, until the server answers: the page owns it, the hand
      (on either layout) draws it pressed and dimmed. A subscribable store
      so the landscape hand needs no new prop threaded through.
   3. THE RUSH (`MOTION.skipTrick`, review F5). The page asks the sweep now
      running to finish within `RUSH_COLLECT_MS`; a sweep that has not
      started yet reads `collectRushed()` and runs fast from the start.
   ────────────────────────────────────────────────────────────────────── */

export interface OriginRect {
    left: number
    top: number
    width: number
    height: number
}

/** A rushed sweep, start to clear (the review's ≤ 250 ms). */
export const RUSH_COLLECT_MS = 220
const ORIGIN_TTL_MS = 15000

const origins = new Map<Card, { rect: OriginRect; at: number }>()

export function rememberPlayOrigin(card: Card, rect: OriginRect): void {
    origins.set(card, { rect, at: Date.now() })
}

/** The slot `card` was played from; null when unknown or stale. Not
 *  consumed on read (a dev StrictMode double effect must see it twice); a
 *  new tap overwrites it and the TTL retires it. */
export function playOrigin(card: Card): OriginRect | null {
    const entry = origins.get(card)
    if (!entry) return null
    if (Date.now() - entry.at > ORIGIN_TTL_MS) {
        origins.delete(card)
        return null
    }
    return entry.rect
}

let rushed = false
const collecting = new Set<Animation>()

/** Is the current trick's sweep to run fast? */
export function collectRushed(): boolean {
    return rushed
}

/** A sweep is running: register it so a rush can speed it up. */
export function trackCollect(animation: Animation): () => void {
    collecting.add(animation)
    const drop = () => collecting.delete(animation)
    animation.addEventListener?.("finish", drop)
    animation.addEventListener?.("cancel", drop)
    return drop
}

/** Hurry the trick off the felt: running sweeps finish within the rush
 *  budget, sweeps not yet started will run fast. */
export function rushCollect(): void {
    rushed = true
    for (const animation of collecting) {
        try {
            const total = Number(animation.effect?.getComputedTiming().duration ?? 0)
            const now = Number(animation.currentTime ?? 0)
            const left = Math.max(0, total - now)
            const rate = left / RUSH_COLLECT_MS
            if (rate <= 1) continue
            if (typeof animation.updatePlaybackRate === "function") animation.updatePlaybackRate(rate)
            else animation.playbackRate = rate
        } catch {
            // An animation that is already gone — nothing to hurry.
        }
    }
}

/** The trick is gone (or a new one began): back to the normal pace. */
export function resetRush(): void {
    rushed = false
}

let pendingPlay: Card | null = null
const pendingListeners = new Set<() => void>()

/** Mark the card just sent (null = answered, refused or given up on). */
export function setPendingPlay(card: Card | null): void {
    if (pendingPlay === card) return
    pendingPlay = card
    pendingListeners.forEach((listener) => listener())
}

function subscribePending(listener: () => void): () => void {
    pendingListeners.add(listener)
    return () => pendingListeners.delete(listener)
}

const readPending = () => pendingPlay

/** The card waiting for the server's answer, or null. */
export function usePendingPlay(): Card | null {
    return useSyncExternalStore(subscribePending, readPending, readPending)
}
