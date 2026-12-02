/* ──────────────────────────────────────────────────────────────────────────
   Delivery of finished-game reports to the backend (README §8.4, "Dostava").

   2026-12-02: `statsReporter` used to make ONE `fetch` and drop the result on
   any failure, so every game that ended while the backend was restarting
   (each deploy) vanished from the statistics for good. The backend endpoint
   is idempotent on `resultId` — a replayed id answers "already recorded" —
   so sending the same body again is always safe, and this queue does exactly
   that until the backend has it, the result is too old, or the queue is full.

   Deliberately in-process and in-memory: the game server keeps nothing on
   disk (README §8, "ne drži ništa perzistentno sam"), and a crash of THIS
   process loses the live games anyway. What the queue protects against is the
   common case — the backend going away for a few seconds or minutes.

   Policy:
   * retry: network error, timeout, 408, 429, 5xx — exponential backoff from
     `baseDelayMs` (2 s) doubling up to `maxDelayMs` (60 s), "equal jitter"
     (half fixed, half random) so a backend coming back is not hit by every
     queued game in the same millisecond; a `Retry-After` in seconds is
     honoured up to the same cap;
   * never retry any other 4xx: that is a contract bug between Node and
     Java, logged as ERROR with the status and `resultId`, and resending the
     same body would only fail the same way;
   * give up after `maxAgeMs` (30 min) counted from the game's end, or when
     the queue holds `maxQueued` bodies (the oldest is dropped): WARN with the
     `resultId`, so a lost game can still be found in the log.

   The body is handed in already built (at GAME_OVER — the room mutates
   afterwards) and is never rebuilt, so `playedAt` stays the moment the game
   ended however late the delivery succeeds. Every timer is `unref`'d: a
   pending retry never keeps the process alive on its own. Nothing here
   throws to the caller.
   ────────────────────────────────────────────────────────────────────── */

import { log } from "./log.js"

export interface DeliveryTarget {
    /** Full URL of the endpoint, e.g. `{backendInternalUrl}/internal/game-results`. */
    url: string
    token: string
}

/** The part of a body this queue reads; the rest travels untouched. */
export interface DeliverableBody {
    resultId: string
}

export interface DeliveryOptions {
    /** Injected for tests; defaults to the global `fetch` at call time. */
    fetch?: typeof fetch
    now?: () => number
    random?: () => number
    baseDelayMs?: number
    maxDelayMs?: number
    maxAgeMs?: number
    maxQueued?: number
    requestTimeoutMs?: number
}

export type StatusVerdict = "ok" | "retry" | "reject"

/** 2xx delivered; 408 / 429 / 5xx worth another try; anything else is a bug. */
export function classifyStatus(status: number): StatusVerdict {
    if (status >= 200 && status < 300) return "ok"
    if (status === 408 || status === 429 || status >= 500) return "retry"
    return "reject"
}

interface Pending<B extends DeliverableBody> {
    readonly body: B
    readonly target: DeliveryTarget
    readonly enqueuedAt: number
    attempts: number
    timer: ReturnType<typeof setTimeout> | null
    inFlight: Promise<void> | null
}

const DEFAULTS = {
    baseDelayMs: 2_000,
    maxDelayMs: 60_000,
    maxAgeMs: 30 * 60_000,
    // A body is a few kB plus its replay (tens of kB, capped at 512 kB by
    // `statsReporter`); 200 typical games are a few MB of heap. A 30-minute
    // outage of a site this size does not produce more finished games.
    maxQueued: 200,
    requestTimeoutMs: 5_000,
} as const

function unref(t: ReturnType<typeof setTimeout>): ReturnType<typeof setTimeout> {
    if (typeof t.unref === "function") t.unref()
    return t
}

/** `Retry-After` as delta-seconds only; an HTTP-date is ignored (backoff wins). */
function retryAfterMs(res: Response): number | null {
    const raw = res.headers.get("retry-after")
    if (raw === null || !/^\s*\d+\s*$/.test(raw)) return null
    return Number(raw.trim()) * 1_000
}

export class ResultDeliveryQueue<B extends DeliverableBody = DeliverableBody> {
    /** Insertion order = age, so the first key is always the oldest. */
    private readonly pending = new Map<string, Pending<B>>()
    private readonly opts: Required<Omit<DeliveryOptions, "fetch">> & { fetch: typeof fetch | undefined }
    /** Set by `flush`: from then on every body gets one attempt and no timer. */
    private closing = false

    constructor(options: DeliveryOptions = {}) {
        this.opts = {
            fetch: options.fetch,
            now: options.now ?? (() => Date.now()),
            random: options.random ?? Math.random,
            baseDelayMs: options.baseDelayMs ?? DEFAULTS.baseDelayMs,
            maxDelayMs: options.maxDelayMs ?? DEFAULTS.maxDelayMs,
            maxAgeMs: options.maxAgeMs ?? DEFAULTS.maxAgeMs,
            maxQueued: options.maxQueued ?? DEFAULTS.maxQueued,
            requestTimeoutMs: options.requestTimeoutMs ?? DEFAULTS.requestTimeoutMs,
        }
    }

    /** Bodies not yet acknowledged (queued, waiting for a retry, or in flight). */
    size(): number {
        return this.pending.size
    }

    /** Queue one body and try it right away. Never throws. */
    enqueue(target: DeliveryTarget, body: B): void {
        const id = body.resultId
        // One game is reported once (`gameRoom.ts`); a second enqueue of the
        // same id would only race the first for the same row.
        if (this.pending.has(id)) return
        const item: Pending<B> = { body, target, enqueuedAt: this.opts.now(), attempts: 0, timer: null, inFlight: null }
        this.pending.set(id, item)
        while (this.pending.size > this.opts.maxQueued) {
            const oldest = this.pending.values().next().value
            if (!oldest) break
            this.forget(oldest)
            log.warn("stats.report.dropped", { resultId: oldest.body.resultId, reason: "queue-full", limit: this.opts.maxQueued })
        }
        if (this.pending.get(id) === item) this.attempt(item, this.opts.requestTimeoutMs)
    }

    /**
     * Shutdown: one last attempt for everything still pending, then stop.
     * Resolves after every attempt settled or after `deadlineMs`, whichever is
     * first, and logs the `resultId`s that did not make it.
     */
    async flush(deadlineMs: number): Promise<void> {
        if (this.pending.size === 0) return
        this.closing = true
        const attempts: Promise<void>[] = []
        for (const item of this.pending.values()) {
            if (item.timer) {
                clearTimeout(item.timer)
                item.timer = null
            }
            if (!item.inFlight) this.attempt(item, Math.max(1, Math.min(this.opts.requestTimeoutMs, deadlineMs)))
            if (item.inFlight) attempts.push(item.inFlight)
        }
        let deadline: ReturnType<typeof setTimeout> | null = null
        await Promise.race([
            Promise.allSettled(attempts),
            new Promise<void>((resolve) => {
                deadline = unref(setTimeout(resolve, deadlineMs))
            }),
        ])
        if (deadline) clearTimeout(deadline)
        if (this.pending.size > 0) {
            log.warn("stats.report.lostOnShutdown", {
                count: this.pending.size,
                resultIds: [...this.pending.keys()],
            })
        }
        // Logged above, so forgotten here: the queue is usable again, which
        // matters only where one process closes more than one server (tests).
        // An attempt still in flight past the deadline may yet land; the
        // backend's idempotency makes that harmless either way.
        for (const item of [...this.pending.values()]) this.forget(item)
        this.closing = false
    }

    /** Drop everything without sending it. Tests only. */
    clear(): void {
        for (const item of [...this.pending.values()]) this.forget(item)
        this.closing = false
    }

    private forget(item: Pending<B>): void {
        if (item.timer) clearTimeout(item.timer)
        item.timer = null
        if (this.pending.get(item.body.resultId) === item) this.pending.delete(item.body.resultId)
    }

    private isLive(item: Pending<B>): boolean {
        return this.pending.get(item.body.resultId) === item
    }

    private attempt(item: Pending<B>, timeoutMs: number): void {
        item.timer = null
        item.attempts += 1
        const run = this.send(item, timeoutMs)
            .catch((err: unknown) => {
                log.error("stats.report.unexpected", { err, resultId: item.body.resultId })
                this.forget(item)
            })
            .finally(() => {
                if (item.inFlight === run) item.inFlight = null
            })
        item.inFlight = run
    }

    private async send(item: Pending<B>, timeoutMs: number): Promise<void> {
        const resultId = item.body.resultId
        const doFetch = this.opts.fetch ?? globalThis.fetch
        let res: Response
        try {
            res = await doFetch(item.target.url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-Internal-Token": item.target.token,
                },
                body: JSON.stringify(item.body),
                signal: AbortSignal.timeout(timeoutMs),
            })
        } catch (err) {
            this.retryOrGiveUp(item, { err }, null)
            return
        }
        // The body is not needed; releasing it frees the pooled connection.
        try {
            void res.body?.cancel().catch(() => undefined)
        } catch {
            // A body that cannot be cancelled is not worth a log line.
        }
        const verdict = classifyStatus(res.status)
        if (verdict === "ok") {
            if (item.attempts > 1) log.info("stats.report.delivered", { resultId, attempts: item.attempts })
            this.forget(item)
            return
        }
        if (verdict === "reject") {
            log.error("stats.report.rejected", { resultId, status: res.status, attempts: item.attempts })
            this.forget(item)
            return
        }
        this.retryOrGiveUp(item, { status: res.status }, retryAfterMs(res))
    }

    /** Exponential, capped, half of it random; never below a `Retry-After`. */
    private delayFor(attempts: number, hintMs: number | null): number {
        const exp = Math.min(this.opts.maxDelayMs, this.opts.baseDelayMs * 2 ** Math.max(0, attempts - 1))
        const jittered = exp / 2 + this.opts.random() * (exp / 2)
        if (hintMs === null) return Math.round(jittered)
        return Math.round(Math.max(jittered, Math.min(hintMs, this.opts.maxDelayMs)))
    }

    private retryOrGiveUp(item: Pending<B>, why: Record<string, unknown>, hintMs: number | null): void {
        const resultId = item.body.resultId
        // Dropped meanwhile (queue overflow): its slot is gone, so is its retry.
        if (!this.isLive(item)) return
        // Shutting down: no more timers. The item stays pending so `flush`
        // reports it as lost instead of it disappearing silently.
        if (this.closing) {
            log.warn("stats.report.failedOnShutdown", { resultId, attempts: item.attempts, ...why })
            return
        }
        const delay = this.delayFor(item.attempts, hintMs)
        const age = this.opts.now() - item.enqueuedAt
        if (age + delay > this.opts.maxAgeMs) {
            log.warn("stats.report.gaveUp", { resultId, attempts: item.attempts, ageMs: age, ...why })
            this.forget(item)
            return
        }
        log.warn("stats.report.retrying", { resultId, attempt: item.attempts, delayMs: delay, ...why })
        item.timer = unref(setTimeout(() => {
            if (this.isLive(item) && !this.closing) this.attempt(item, this.opts.requestTimeoutMs)
        }, delay))
    }
}
