import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

/* gameConnection is a module singleton (socket, timers, retainers, the probe
   chain all live in module scope) and registers its wake listeners on
   `document`/`window` at import time. So every case gets a fresh `window`,
   `document` and `WebSocket` on globalThis, then a fresh copy of the module.

   Node environment on purpose: the module only needs an EventTarget-shaped
   window/document and a WebSocket constructor, and a hand-made `document`
   lets the test flip `visibilityState` freely. */

/** Mirrors of the module's private timing constants (gameConnection.ts). */
const PING_MS = 20_000
const PONG_TIMEOUT_MS = 8_000
const WAKE_PONG_MS = 3_500
const WAKE_RETRY_PONG_MS = 3_500
const STALE_TIMER_SLACK_MS = 1_500
const IDLE_CLOSE_MS = 3_000
/** Far beyond the slack: what a frozen page / once-a-minute throttled timer looks like. */
const FREEZE_MS = 60_000

interface Frame {
    t: string
    [key: string]: unknown
}

class FakeWebSocket {
    static readonly CONNECTING = 0
    static readonly OPEN = 1
    static readonly CLOSING = 2
    static readonly CLOSED = 3
    static instances: FakeWebSocket[] = []

    readonly url: string
    readyState = FakeWebSocket.CONNECTING
    sent: Frame[] = []
    closeCalls = 0
    onopen: (() => void) | null = null
    onmessage: ((ev: { data: string }) => void) | null = null
    onclose: (() => void) | null = null
    onerror: (() => void) | null = null

    constructor(url: string) {
        this.url = url
        FakeWebSocket.instances.push(this)
    }

    send(data: string): void {
        this.sent.push(JSON.parse(data) as Frame)
    }

    /** Like the browser: the close event is NOT delivered synchronously. */
    close(): void {
        this.closeCalls += 1
        this.readyState = FakeWebSocket.CLOSED
    }

    // ── test drivers ──
    open(): void {
        this.readyState = FakeWebSocket.OPEN
        this.onopen?.()
    }

    deliver(frame: Frame): void {
        this.onmessage?.({ data: JSON.stringify(frame) })
    }

    fireClose(): void {
        this.readyState = FakeWebSocket.CLOSED
        this.onclose?.()
    }

    get closed(): boolean {
        return this.closeCalls > 0
    }

    pings(): number {
        return this.sent.filter((f) => f.t === "ping").length
    }
}

class FakeDocument extends EventTarget {
    visibilityState: "visible" | "hidden" = "visible"
}

class FakeWindow extends EventTarget {
    WebSocket = FakeWebSocket
}

let fakeDocument: FakeDocument
let fakeWindow: FakeWindow

async function flush(): Promise<void> {
    for (let i = 0; i < 5; i++) await Promise.resolve()
}

async function load() {
    vi.resetModules()
    vi.doMock("../platform", () => ({ wsOrigin: "ws://test" }))
    // Guest path, no Firebase: with no `setAuth`, `hello` carries `token:
    // undefined` and whatever the stored guest is — here none.
    vi.doMock("./hooks/guestIdentity", () => ({ readGuest: () => null }))
    return import("./gameConnection")
}

type Conn = Awaited<ReturnType<typeof load>>

const latest = (): FakeWebSocket => {
    const ws = FakeWebSocket.instances.at(-1)
    if (!ws) throw new Error("no socket was opened")
    return ws
}

/** Retain actively, open the socket and complete the hello handshake. */
async function connected(conn: Conn, retainer: Parameters<Conn["retain"]>[0] = { active: true, lobby: true }) {
    const release = conn.retain(retainer)
    const ws = latest()
    ws.open()
    await flush()
    expect(ws.sent[0]?.t).toBe("hello")
    ws.deliver({ t: "hello.ok", user: { uid: "guest:1", name: "Ivo" } })
    return { ws, release }
}

/** Run the next due timer only after the clock jumped `FREEZE_MS` ahead,
 *  i.e. the timer fires very late (frozen page / throttled tab). */
function lateTick(ms: number): void {
    vi.setSystemTime(Date.now() + FREEZE_MS)
    vi.advanceTimersByTime(ms)
}

beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-11-11T12:00:00Z") })
    FakeWebSocket.instances = []
    fakeDocument = new FakeDocument()
    fakeWindow = new FakeWindow()
    vi.stubGlobal("document", fakeDocument)
    vi.stubGlobal("window", fakeWindow)
    vi.stubGlobal("WebSocket", FakeWebSocket)
})

afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.doUnmock("../platform")
    vi.doUnmock("./hooks/guestIdentity")
})

describe("heartbeat / pong deadline", () => {
    it("a keepalive ping that gets no reply by its deadline drops the socket and reconnects", async () => {
        const conn = await load()
        const { ws } = await connected(conn)
        expect(conn.getSnapshot().status).toBe("open")
        // Baseline once greeted: only the keepalive interval.
        expect(vi.getTimerCount()).toBe(1)

        vi.advanceTimersByTime(PING_MS)
        expect(ws.pings()).toBe(1)
        expect(vi.getTimerCount()).toBe(2) // + the pong deadline

        vi.advanceTimersByTime(PONG_TIMEOUT_MS - 1)
        expect(ws.closed).toBe(false)
        vi.advanceTimersByTime(1)
        expect(ws.closed).toBe(true)

        // Reconnect is immediate (no back-off): a fresh socket is already dialling.
        expect(FakeWebSocket.instances).toHaveLength(2)
        expect(latest()).not.toBe(ws)
        expect(conn.getSnapshot().status).toBe("connecting")
        // Only the keepalive interval is left — no stray pong or back-off timer.
        expect(vi.getTimerCount()).toBe(1)

        // The dropped socket's own late close must not touch the replacement.
        ws.fireClose()
        expect(conn.getSnapshot().status).toBe("connecting")
        expect(FakeWebSocket.instances).toHaveLength(2)
        expect(vi.getTimerCount()).toBe(1)
    })

    it("any inbound frame before the deadline clears it", async () => {
        const conn = await load()
        const { ws } = await connected(conn)
        vi.advanceTimersByTime(PING_MS)
        expect(ws.pings()).toBe(1)

        vi.advanceTimersByTime(PONG_TIMEOUT_MS / 2)
        // Not a pong — any frame proves the socket alive.
        ws.deliver({ t: "lobby.rooms", rooms: [] })
        expect(vi.getTimerCount()).toBe(1)

        vi.advanceTimersByTime(PONG_TIMEOUT_MS)
        expect(ws.closed).toBe(false)
        expect(FakeWebSocket.instances).toHaveLength(1)
    })

    it("a late first deadline does not drop: it sends a fresh probe ping instead", async () => {
        const conn = await load()
        const { ws } = await connected(conn)
        vi.advanceTimersByTime(PING_MS)
        expect(ws.pings()).toBe(1)

        expect(FREEZE_MS).toBeGreaterThan(STALE_TIMER_SLACK_MS)
        lateTick(PONG_TIMEOUT_MS)
        expect(ws.closed).toBe(false)
        expect(ws.pings()).toBe(2)
        expect(vi.getTimerCount()).toBe(2) // interval + the probe's deadline
    })

    it("under sustained throttling the stale probe spends its retry and then drops — it never re-probes forever", async () => {
        const conn = await load()
        const { ws } = await connected(conn)
        vi.advanceTimersByTime(PING_MS)
        expect(ws.pings()).toBe(1)

        // Every deadline from here on fires a minute late; nothing ever arrives.
        let ticks = 0
        const deadlines = [PONG_TIMEOUT_MS, WAKE_PONG_MS, WAKE_RETRY_PONG_MS]
        while (!ws.closed && ticks < 10) {
            lateTick(deadlines[Math.min(ticks, deadlines.length - 1)])
            ticks += 1
        }
        // keepalive deadline (late) → stale probe ping; its deadline (late)
        // → the one retry ping; the retry's deadline (late) → drop.
        expect(ws.closed).toBe(true)
        expect(ticks).toBe(3)
        expect(ws.pings()).toBe(3)
        expect(FakeWebSocket.instances).toHaveLength(2)
        expect(vi.getTimerCount()).toBe(1)
    })

    it("a frame arriving during the probe chain saves the socket", async () => {
        const conn = await load()
        const { ws } = await connected(conn)
        vi.advanceTimersByTime(PING_MS)
        lateTick(PONG_TIMEOUT_MS) // → stale probe
        lateTick(WAKE_PONG_MS) // → retry ping
        expect(ws.pings()).toBe(3)

        ws.deliver({ t: "pong" })
        expect(vi.getTimerCount()).toBe(1)
        // Where the retry's deadline would have fired — late, then on time.
        // (Stays short of the next keepalive tick, whose own unanswered ping
        // would legitimately drop the socket.)
        lateTick(WAKE_RETRY_PONG_MS)
        vi.advanceTimersByTime(WAKE_RETRY_PONG_MS)
        expect(ws.closed).toBe(false)
        expect(FakeWebSocket.instances).toHaveLength(1)
    })

    it("a frame right after the stale probe ping also ends the chain", async () => {
        const conn = await load()
        const { ws } = await connected(conn)
        vi.advanceTimersByTime(PING_MS)
        lateTick(PONG_TIMEOUT_MS)
        expect(ws.pings()).toBe(2)
        ws.deliver({ t: "pong" })
        vi.advanceTimersByTime(WAKE_PONG_MS + WAKE_RETRY_PONG_MS)
        expect(ws.closed).toBe(false)
        expect(ws.pings()).toBe(2)
    })

    it("visibilitychange to visible starts an unmarked wake probe (a late deadline still gets the one stale re-probe)", async () => {
        const conn = await load()
        const { ws } = await connected(conn)
        // `lastFrameAt >= probe.sentAt` counts a same-millisecond frame as an
        // answer, so let the clock move past the hello.ok first.
        vi.advanceTimersByTime(1_000)

        fakeDocument.visibilityState = "hidden"
        fakeDocument.dispatchEvent(new Event("visibilitychange"))
        expect(ws.pings()).toBe(0)

        fakeDocument.visibilityState = "visible"
        fakeDocument.dispatchEvent(new Event("visibilitychange"))
        expect(ws.pings()).toBe(1)
        // pageshow + online arriving with it are answered by the same probe.
        fakeWindow.dispatchEvent(new Event("pageshow"))
        fakeWindow.dispatchEvent(new Event("online"))
        expect(ws.pings()).toBe(1)

        // Unmarked: its own late deadline is treated as stale → fresh probe,
        // not a retry against the old one and not a drop.
        lateTick(WAKE_PONG_MS)
        expect(ws.closed).toBe(false)
        expect(ws.pings()).toBe(2)
        // That stale probe is bounded like any other: retry, then drop.
        lateTick(WAKE_PONG_MS)
        expect(ws.pings()).toBe(3)
        expect(ws.closed).toBe(false)
        lateTick(WAKE_RETRY_PONG_MS)
        expect(ws.closed).toBe(true)
        expect(vi.getTimerCount()).toBe(1)
    })

    it("an on-time wake probe: one retry ping, then drop after WAKE_PONG_MS + WAKE_RETRY_PONG_MS", async () => {
        const conn = await load()
        const { ws } = await connected(conn)
        vi.advanceTimersByTime(1_000) // past the hello.ok frame, see above
        fakeWindow.dispatchEvent(new Event("online"))
        expect(ws.pings()).toBe(1)
        vi.advanceTimersByTime(WAKE_PONG_MS)
        expect(ws.pings()).toBe(2)
        expect(ws.closed).toBe(false)
        vi.advanceTimersByTime(WAKE_RETRY_PONG_MS - 1)
        expect(ws.closed).toBe(false)
        vi.advanceTimersByTime(1)
        expect(ws.closed).toBe(true)
        expect(FakeWebSocket.instances).toHaveLength(2)
    })

    it("pageshow also wakes, and the keepalive does not re-arm over a probe in flight", async () => {
        const conn = await load()
        const { ws } = await connected(conn)
        vi.advanceTimersByTime(PING_MS - 1_000)
        fakeWindow.dispatchEvent(new Event("pageshow"))
        expect(ws.pings()).toBe(1)
        // The keepalive tick lands while the wake probe waits: no extra ping.
        vi.advanceTimersByTime(1_000)
        expect(ws.pings()).toBe(1)
        ws.deliver({ t: "pong" })
        expect(vi.getTimerCount()).toBe(1)
    })

    it("no timers leak after teardown", async () => {
        const conn = await load()
        const { ws, release } = await connected(conn)
        vi.advanceTimersByTime(PING_MS) // pong deadline pending
        expect(vi.getTimerCount()).toBe(2)
        release()
        vi.advanceTimersByTime(IDLE_CLOSE_MS)
        expect(ws.closed).toBe(true)
        expect(conn.getSnapshot().status).toBe("closed")
        expect(vi.getTimerCount()).toBe(0)
        expect(FakeWebSocket.instances).toHaveLength(1)
    })
})

describe("retainers / idle close", () => {
    it("closes IDLE_CLOSE_MS after the last active retainer goes", async () => {
        const conn = await load()
        const { ws, release } = await connected(conn)
        const releaseSecond = conn.retain({ active: true })
        release()
        vi.advanceTimersByTime(IDLE_CLOSE_MS * 2)
        expect(ws.closed).toBe(false)

        releaseSecond()
        vi.advanceTimersByTime(IDLE_CLOSE_MS - 1)
        expect(ws.closed).toBe(false)
        vi.advanceTimersByTime(1)
        expect(ws.closed).toBe(true)
        expect(conn.getSnapshot().status).toBe("closed")
        expect(vi.getTimerCount()).toBe(0)
    })

    it("a new active retainer within the grace keeps the same socket", async () => {
        const conn = await load()
        const { ws, release } = await connected(conn)
        release()
        vi.advanceTimersByTime(IDLE_CLOSE_MS - 1)
        conn.retain({ active: true })
        vi.advanceTimersByTime(IDLE_CLOSE_MS * 2)
        expect(ws.closed).toBe(false)
        expect(FakeWebSocket.instances).toHaveLength(1)
        expect(conn.getSnapshot().status).toBe("open")
    })

    it("a passive retainer never opens a socket and does not keep one open", async () => {
        const conn = await load()
        const releasePassive = conn.retain({ active: false })
        expect(FakeWebSocket.instances).toHaveLength(0)
        expect(vi.getTimerCount()).toBe(0)

        const { ws, release } = await connected(conn)
        release()
        vi.advanceTimersByTime(IDLE_CLOSE_MS)
        expect(ws.closed).toBe(true)
        releasePassive()
        expect(FakeWebSocket.instances).toHaveLength(1)
        expect(vi.getTimerCount()).toBe(0)
    })
})

describe("leaveIdleRoomAfter", () => {
    const room = (status: "LOBBY" | "PLAYING") => ({
        id: "r1",
        status,
        seats: [],
        spectators: [],
    })

    async function seatedAt(status: "LOBBY" | "PLAYING") {
        const conn = await load()
        const retainer = { active: true, roomId: "r1", table: true }
        const { ws, release } = await connected(conn, retainer)
        expect(ws.sent.some((f) => f.t === "room.join" && f.roomId === "r1")).toBe(true)
        ws.deliver({ t: "room.joined", room: room(status), yourSeat: 0 })
        expect(conn.getSnapshot().room?.id).toBe("r1")
        return { conn, ws, release }
    }

    const leaves = (ws: FakeWebSocket) => ws.sent.filter((f) => f.t === "room.leave").length

    it("leaving the table page of a non-PLAYING room leaves it on the next tick", async () => {
        const { conn, ws, release } = await seatedAt("LOBBY")
        release()
        expect(leaves(ws)).toBe(0)
        vi.advanceTimersByTime(0)
        expect(leaves(ws)).toBe(1)
        expect(conn.getSnapshot().room).toBeNull()
        expect(conn.getSnapshot().stickyRoomId).toBeNull()
    })

    it("a StrictMode remount (table retainer back before the tick) does not leave", async () => {
        const { conn, ws, release } = await seatedAt("LOBBY")
        release()
        conn.retain({ active: true, roomId: "r1", table: true })
        vi.advanceTimersByTime(IDLE_CLOSE_MS * 2)
        expect(leaves(ws)).toBe(0)
        expect(conn.getSnapshot().room?.id).toBe("r1")
        expect(ws.closed).toBe(false)
    })

    it("a PLAYING room is never left this way", async () => {
        const { conn, ws, release } = await seatedAt("PLAYING")
        release()
        vi.advanceTimersByTime(0)
        expect(leaves(ws)).toBe(0)
        expect(conn.getSnapshot().room?.id).toBe("r1")
        expect(conn.getSnapshot().stickyRoomId).toBe("r1")
    })
})
