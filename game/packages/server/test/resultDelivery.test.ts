/* README §8.4 "Dostava" (2026-12-02): a finished game's report is retried
   while the backend is away instead of being dropped after one failed POST.
   Pure unit tests of `ResultDeliveryQueue`: fake timers, an injected fetch, a
   fixed `random` so the jitter is predictable. No server, no network. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { classifyStatus, ResultDeliveryQueue } from "../src/resultDelivery.js"

const TARGET = { url: "http://backend:8085/api/internal/game-results", token: "secret-token" }

interface Body {
    resultId: string
    playedAt: string
}

function body(id: string): Body {
    return { resultId: id, playedAt: "2026-12-02T20:00:00.000Z" }
}

function ok(): Response {
    return new Response(JSON.stringify({ recorded: true }), { status: 200 })
}

function status(code: number, headers: Record<string, string> = {}): Response {
    return new Response("{}", { status: code, headers })
}

/** Let the queue's promise chain run after a fetch mock settled. */
async function settle(): Promise<void> {
    for (let i = 0; i < 5; i++) await Promise.resolve()
}

function sentIds(fetchMock: ReturnType<typeof vi.fn>): string[] {
    return fetchMock.mock.calls.map((call) => {
        const init = call[1] as RequestInit
        return (JSON.parse(init.body as string) as Body).resultId
    })
}

describe("classifyStatus", () => {
    it("delivers 2xx, retries 408/429/5xx, rejects every other status", () => {
        expect(classifyStatus(200)).toBe("ok")
        expect(classifyStatus(204)).toBe("ok")
        for (const code of [408, 429, 500, 502, 503, 504]) expect(classifyStatus(code)).toBe("retry")
        for (const code of [301, 400, 401, 403, 404, 409, 413, 422]) expect(classifyStatus(code)).toBe("reject")
    })
})

describe("ResultDeliveryQueue", () => {
    let fetchMock: ReturnType<typeof vi.fn>
    let queue: ResultDeliveryQueue<Body>

    beforeEach(() => {
        vi.useFakeTimers()
        vi.setSystemTime(new Date("2026-12-02T20:00:00.000Z"))
        fetchMock = vi.fn()
        // random() = 0 → the jitter takes the lower half exactly: delays are
        // 1 s, 2 s, 4 s, 8 s, 16 s, 30 s, 30 s … for base 2 s / cap 60 s.
        queue = new ResultDeliveryQueue<Body>({ fetch: fetchMock as unknown as typeof fetch, random: () => 0 })
    })

    afterEach(() => {
        queue.clear()
        vi.useRealTimers()
    })

    it("sends once and forgets the body on 2xx", async () => {
        fetchMock.mockResolvedValue(ok())
        queue.enqueue(TARGET, body("r-1"))
        await settle()
        expect(fetchMock).toHaveBeenCalledTimes(1)
        const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
        expect(url).toBe(TARGET.url)
        expect(init.method).toBe("POST")
        expect(init.headers).toMatchObject({ "X-Internal-Token": "secret-token", "Content-Type": "application/json" })
        expect(queue.size()).toBe(0)
        await vi.advanceTimersByTimeAsync(10 * 60_000)
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it("retries a network error with exponential backoff until it is delivered", async () => {
        fetchMock
            .mockRejectedValueOnce(new TypeError("fetch failed"))
            .mockRejectedValueOnce(new TypeError("fetch failed"))
            .mockResolvedValueOnce(ok())
        queue.enqueue(TARGET, body("r-1"))
        await settle()
        expect(fetchMock).toHaveBeenCalledTimes(1)

        // First retry after 1 s (2 s with the lower-half jitter), not before.
        await vi.advanceTimersByTimeAsync(999)
        expect(fetchMock).toHaveBeenCalledTimes(1)
        await vi.advanceTimersByTimeAsync(1)
        expect(fetchMock).toHaveBeenCalledTimes(2)

        // Second retry doubles: 2 s.
        await vi.advanceTimersByTimeAsync(1_999)
        expect(fetchMock).toHaveBeenCalledTimes(2)
        await vi.advanceTimersByTimeAsync(1)
        expect(fetchMock).toHaveBeenCalledTimes(3)
        expect(queue.size()).toBe(0)
        expect(sentIds(fetchMock)).toEqual(["r-1", "r-1", "r-1"])
    })

    it("retries 5xx, 503, 429 and 408", async () => {
        fetchMock
            .mockResolvedValueOnce(status(500))
            .mockResolvedValueOnce(status(503))
            .mockResolvedValueOnce(status(429))
            .mockResolvedValueOnce(status(408))
            .mockResolvedValueOnce(ok())
        queue.enqueue(TARGET, body("r-1"))
        await vi.advanceTimersByTimeAsync(60_000)
        expect(fetchMock).toHaveBeenCalledTimes(5)
        expect(queue.size()).toBe(0)
    })

    it("treats an aborted (timed-out) request like a network error", async () => {
        fetchMock
            .mockRejectedValueOnce(new DOMException("The operation was aborted due to timeout", "TimeoutError"))
            .mockResolvedValueOnce(ok())
        queue.enqueue(TARGET, body("r-1"))
        await vi.advanceTimersByTimeAsync(1_000)
        expect(fetchMock).toHaveBeenCalledTimes(2)
        expect(queue.size()).toBe(0)
    })

    it("never retries a 4xx other than 408/429", async () => {
        for (const code of [400, 401, 404, 409, 422]) {
            fetchMock.mockReset()
            fetchMock.mockResolvedValue(status(code))
            queue.enqueue(TARGET, body(`r-${code}`))
            await vi.advanceTimersByTimeAsync(10 * 60_000)
            expect(fetchMock).toHaveBeenCalledTimes(1)
            expect(queue.size()).toBe(0)
        }
    })

    it("caps the backoff at 60 s (jitter in [30 s, 60 s])", async () => {
        fetchMock.mockResolvedValue(status(503))
        queue.enqueue(TARGET, body("r-1"))
        await settle()
        // 1 + 2 + 4 + 8 + 16 s, then the cap: every further gap is 30 s here.
        await vi.advanceTimersByTimeAsync(31_000)
        expect(fetchMock).toHaveBeenCalledTimes(6)
        await vi.advanceTimersByTimeAsync(29_999)
        expect(fetchMock).toHaveBeenCalledTimes(6)
        await vi.advanceTimersByTimeAsync(1)
        expect(fetchMock).toHaveBeenCalledTimes(7)
    })

    it("uses the upper end of the jitter when random() is near 1", async () => {
        const q = new ResultDeliveryQueue<Body>({ fetch: fetchMock as unknown as typeof fetch, random: () => 0.999999 })
        fetchMock.mockRejectedValueOnce(new TypeError("down")).mockResolvedValueOnce(ok())
        q.enqueue(TARGET, body("r-1"))
        await settle()
        // round(1 s + 0.999999 × 1 s) = 2 s: the top of the first window.
        await vi.advanceTimersByTimeAsync(1_999)
        expect(fetchMock).toHaveBeenCalledTimes(1)
        await vi.advanceTimersByTimeAsync(1)
        expect(fetchMock).toHaveBeenCalledTimes(2)
        q.clear()
    })

    it("honours Retry-After (seconds) on 429/503, still capped", async () => {
        fetchMock.mockResolvedValueOnce(status(503, { "Retry-After": "10" })).mockResolvedValueOnce(ok())
        queue.enqueue(TARGET, body("r-1"))
        await settle()
        await vi.advanceTimersByTimeAsync(9_999)
        expect(fetchMock).toHaveBeenCalledTimes(1)
        await vi.advanceTimersByTimeAsync(1)
        expect(fetchMock).toHaveBeenCalledTimes(2)
    })

    it("gives up after ~30 minutes of failures and forgets the body", async () => {
        fetchMock.mockRejectedValue(new TypeError("down"))
        queue.enqueue(TARGET, body("r-1"))
        await vi.advanceTimersByTimeAsync(31 * 60_000)
        const attempts = fetchMock.mock.calls.length
        expect(attempts).toBeGreaterThan(10)
        expect(queue.size()).toBe(0)
        await vi.advanceTimersByTimeAsync(60 * 60_000)
        expect(fetchMock.mock.calls.length).toBe(attempts)
    })

    it("drops the oldest body when the queue is full", async () => {
        const q = new ResultDeliveryQueue<Body>({ fetch: fetchMock as unknown as typeof fetch, random: () => 0, maxQueued: 2 })
        fetchMock.mockRejectedValue(new TypeError("down"))
        q.enqueue(TARGET, body("old"))
        q.enqueue(TARGET, body("mid"))
        q.enqueue(TARGET, body("new"))
        await settle()
        expect(q.size()).toBe(2)
        fetchMock.mockReset()
        fetchMock.mockResolvedValue(ok())
        await vi.advanceTimersByTimeAsync(1_000)
        expect(sentIds(fetchMock).sort()).toEqual(["mid", "new"])
        expect(q.size()).toBe(0)
    })

    it("sends the very same body on every retry (playedAt is the end of the game)", async () => {
        fetchMock.mockRejectedValueOnce(new TypeError("down")).mockResolvedValueOnce(status(503)).mockResolvedValueOnce(ok())
        queue.enqueue(TARGET, body("r-1"))
        await vi.advanceTimersByTimeAsync(10 * 60_000)
        const bodies = fetchMock.mock.calls.map((c) => (c[1] as RequestInit).body)
        expect(bodies).toHaveLength(3)
        expect(new Set(bodies).size).toBe(1)
    })

    it("arms only unref'd timers", async () => {
        const spy = vi.spyOn(globalThis, "setTimeout")
        fetchMock.mockRejectedValue(new TypeError("down"))
        queue.enqueue(TARGET, body("r-1"))
        await settle()
        const timer = spy.mock.results.at(-1)?.value as { hasRef?: () => boolean } | undefined
        expect(timer?.hasRef?.()).toBe(false)
        spy.mockRestore()
    })

    it("flush makes one last attempt for a body waiting on a retry, then stops", async () => {
        fetchMock.mockRejectedValueOnce(new TypeError("down")).mockResolvedValueOnce(ok())
        queue.enqueue(TARGET, body("r-1"))
        await settle()
        expect(fetchMock).toHaveBeenCalledTimes(1)
        await queue.flush(3_000)
        expect(fetchMock).toHaveBeenCalledTimes(2)
        expect(queue.size()).toBe(0)
    })

    it("flush resolves at its deadline when the backend hangs, and arms no new retry", async () => {
        fetchMock.mockRejectedValueOnce(new TypeError("down")).mockReturnValueOnce(new Promise(() => undefined))
        queue.enqueue(TARGET, body("r-1"))
        await settle()
        const flushed = queue.flush(3_000)
        await vi.advanceTimersByTimeAsync(3_000)
        await flushed
        expect(queue.size()).toBe(0)
        await vi.advanceTimersByTimeAsync(10 * 60_000)
        expect(fetchMock).toHaveBeenCalledTimes(2)
    })

    it("flush with nothing pending is immediate", async () => {
        await queue.flush(3_000)
        expect(fetchMock).not.toHaveBeenCalled()
    })
})
