import { useEffect, useState } from "react"

/** 4 Hz: enough for a ring that visibly drains, cheap enough to leave running. */
const TICK_MS = 250
/** Under this share of the turn left the clock is urgent (red, blinking). */
export const URGENT_FRACTION = 0.25

export interface TurnCountdown {
    /** Milliseconds left, never negative. A SNAPSHOT from the last render
     *  for `useTurnClock` (which does not tick) — animate from `deadline`. */
    remainingMs: number
    /** Whole seconds left — what the seat prints. Snapshot, as above. */
    seconds: number
    /** 1 → full, 0 → expired. Drives the countdown ring's conic gradient.
     *  Snapshot, as above. */
    fraction: number
    /** Under a quarter left: the ring turns red and the seat pulses. Always
     *  current, from either hook. */
    urgent: boolean
    /** The server's absolute deadline (epoch ms) this was computed from, or
     *  null when no clock runs — what an animation drains against
     *  (2026-10-14, motion review F6). */
    deadline: number | null
    /** What a full clock means, ms. */
    totalMs: number
}

const IDLE: TurnCountdown = { remainingMs: 0, seconds: 0, fraction: 0, urgent: false, deadline: null, totalMs: 0 }

function snapshot(deadline: number | null, totalMs: number, now: number): TurnCountdown {
    if (deadline === null || totalMs <= 0) return IDLE
    const remainingMs = Math.max(0, deadline - now)
    const fraction = Math.max(0, Math.min(1, remainingMs / totalMs))
    return {
        remainingMs,
        seconds: Math.ceil(remainingMs / 1000),
        fraction,
        urgent: fraction <= URGENT_FRACTION,
        deadline,
        totalMs,
    }
}

/**
 * Turns the server's absolute `turnDeadline` (epoch ms) into a ticking
 * countdown. Absolute rather than a duration on purpose: a tab that was
 * backgrounded, a socket that reconnected mid-turn and a client whose timers
 * were throttled all still agree with the server on when the turn runs out.
 *
 * Re-renders its caller 4× a second — keep it in small components (the
 * seat ring in `Table`, `DeclarePrompt`, my own avatar). A page that only
 * needs the urgent flag and a deadline to animate from uses `useTurnClock`.
 *
 * @param deadline epoch ms from `game.state`, or null when nobody is on turn.
 * @param totalMs the room's `turnTimeoutMs`, i.e. what a full ring means.
 */
export function useTurnCountdown(deadline: number | null, totalMs: number): TurnCountdown {
    const [now, setNow] = useState(() => Date.now())

    useEffect(() => {
        if (deadline === null) return
        setNow(Date.now())
        const id = setInterval(() => setNow(Date.now()), TICK_MS)
        return () => clearInterval(id)
    }, [deadline])

    return snapshot(deadline, totalMs, now)
}

/**
 * The same clock WITHOUT the tick (2026-10-14, motion review F6): its
 * caller re-renders when the deadline changes and once more when the clock
 * turns urgent — one timeout — and never in between. `GameRoomPage` used to
 * re-render all of itself 4× a second for a bar that `TurnProgressBar` now
 * drains with one WAAPI animation per deadline. `remainingMs` / `seconds` /
 * `fraction` are the values as of that render.
 */
export function useTurnClock(deadline: number | null, totalMs: number): TurnCountdown {
    const [urgentFor, setUrgentFor] = useState<number | null>(null)

    useEffect(() => {
        if (deadline === null || totalMs <= 0) return
        const delay = deadline - totalMs * URGENT_FRACTION - Date.now()
        if (delay <= 0) {
            setUrgentFor(deadline)
            return
        }
        const id = setTimeout(() => setUrgentFor(deadline), delay)
        return () => clearTimeout(id)
    }, [deadline, totalMs])

    const now = Date.now()
    const clock = snapshot(deadline, totalMs, now)
    if (clock.deadline === null) return clock
    // The timeout, not the render's clock, decides `urgent`, so the flag
    // flips exactly once per deadline whatever re-rendered us in between.
    return { ...clock, urgent: clock.urgent || urgentFor === deadline }
}
