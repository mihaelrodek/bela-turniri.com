/* README §8: the Node server reports GAME_OVER to the backend. Since
   2026-09-22 (§8.7) it reports EVERY finished game that had at least one real
   person at the table and carries §8.1's verdict in `eligible`, instead of
   dropping the ineligible ones on the floor. These tests exercise
   `reportGameResult` directly against hand-built `Room`-shaped objects and a
   hand-built terminal `GameState`, per the task's own suggestion — wiring a
   full room + gameRoom just to reach GAME_OVER would test the engine, not
   this module. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { DealScore, GameState, Seat } from "@bela/engine"
import { createRng } from "@bela/engine"
import type { TargetScore } from "@bela/protocol"
import type { DemoIdentity } from "../src/demo/types.js"
import type { Room, SeatSlot } from "../src/room.js"
import {
    pendingGameResults,
    reportGameAbandonment,
    reportGameResult,
    resetGameResultQueue,
} from "../src/statsReporter.js"
import type { SeatLeaver } from "../src/statsReporter.js"

type SeatKind = "human" | "guest" | "bot" | "demo"

function demoIdentity(seat: number): DemoIdentity {
    return {
        uid: `demo:person-${seat}`,
        name: `Lažni ${seat}`,
        avatarPreset: "a",
        gameStats: null,
        karma: 10,
        reliability: { karma: 10, recentAbandons: 0, recentGames: 0, totalAbandons: 0, windowDays: 30 },
        tempo: "NORMAL",
    } as unknown as DemoIdentity
}

function buildRoom(kinds: readonly [SeatKind, SeatKind, SeatKind, SeatKind], targetScore: TargetScore = 1001): Room {
    const seats: SeatSlot[] = kinds.map((kind, seat): SeatSlot => {
        if (kind === "bot") return { kind: "BOT", name: `Bot ${seat}` }
        if (kind === "demo") return { kind: "DEMO", identity: demoIdentity(seat) }
        const uid = kind === "guest" ? `guest:${seat}` : `uid-${seat}`
        return {
            kind: "PLAYER",
            uid,
            user: {
                uid,
                name: kind === "guest" ? `Gost ${seat}` : `Player ${seat}`,
                avatarUrl: null,
                ...(kind === "guest" ? { guest: true } : {}),
            },
            ready: true,
            connected: true,
        }
    })
    return {
        targetScore,
        slotAt: (seat: Seat) => seats[seat] ?? null,
    } as unknown as Room
}

async function sentBody(fetchMock: ReturnType<typeof vi.fn>): Promise<Record<string, unknown>> {
    await new Promise((r) => setTimeout(r, 0))
    const init = fetchMock.mock.calls[0]![1] as RequestInit
    return JSON.parse(init.body as string) as Record<string, unknown>
}

function dealScore(dealNo: number): DealScore {
    return {
        dealNo,
        trump: "HERC",
        caller: 0,
        callerTeam: "A",
        cardPoints: { A: 100, B: 62 },
        declarationPoints: { A: 0, B: 0 },
        stiglja: null,
        passed: false,
        total: { A: 100, B: 62 },
    }
}

function buildGameOverState(over: Partial<GameState> = {}): GameState {
    return {
        config: { targetScore: 1001, seed: "test" },
        dealNo: 3,
        dealer: 3,
        phase: "GAME_OVER",
        hands: { 0: [], 1: [], 2: [], 3: [] },
        stock: [],
        bidding: { turn: 0, passes: [], trump: null, caller: null },
        trick: { leader: 0, turn: 0, cards: [] },
        tricksWon: { A: [], B: [] },
        declarations: { 0: [], 1: [], 2: [], 3: [] },
        declaring: { 0: true, 1: true, 2: true, 3: true },
        declarationsScoringTeam: null,
        belaDeclared: null,
        belaRefused: null,
        dealScore: dealScore(3),
        score: { A: 1041, B: 789 },
        history: [dealScore(1), dealScore(2), dealScore(3)],
        rng: createRng("test"),
        winner: "A",
        ...over,
    }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

describe("reportGameResult", () => {
    let fetchMock: ReturnType<typeof vi.fn>

    beforeEach(() => {
        fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ recorded: true }), { status: 200 }))
        vi.stubGlobal("fetch", fetchMock)
        vi.stubEnv("GAME_RESULTS_TOKEN", "secret-token")
        vi.stubEnv("BACKEND_INTERNAL_URL", "http://backend:8085/api")
    })

    afterEach(() => {
        // A failed POST now leaves a retry queued (README §8.4 "Dostava");
        // it must not leak into the next test's fetch mock.
        resetGameResultQueue()
        vi.unstubAllEnvs()
        vi.unstubAllGlobals()
    })

    it("reports guests by their in-game name, without persisting a browser identity", async () => {
        const room = buildRoom(["human", "guest", "bot", "bot"])
        reportGameResult(room, buildGameOverState())
        const body = await sentBody(fetchMock)
        const players = body["players"] as Record<string, unknown>[]
        expect(players[1]).toEqual({
            seat: 1, team: "B", uid: null, isBot: false, isGuest: true,
            name: "Gost 1", kind: "GUEST",
        })
        expect(players[0]!["uid"]).toBe("uid-0")
        expect(players[0]!["kind"]).toBe("PLAYER")
    })

    it("STILL reports a 1-human-3-bots game, marked not eligible (§8.7)", async () => {
        const room = buildRoom(["human", "bot", "bot", "bot"])
        reportGameResult(room, buildGameOverState())
        const body = await sentBody(fetchMock)
        expect(fetchMock).toHaveBeenCalledTimes(1)
        expect(body["eligible"]).toBe(false)
        const players = body["players"] as Record<string, unknown>[]
        expect(players[1]).toEqual({ seat: 1, team: "B", uid: null, isBot: true, name: "Bot 1", kind: "BOT" })
    })

    it("reports a game against demo people, marked not eligible and kind DEMO", async () => {
        const room = buildRoom(["human", "demo", "demo", "demo"])
        reportGameResult(room, buildGameOverState())
        const body = await sentBody(fetchMock)
        expect(body["eligible"]).toBe(false)
        const players = body["players"] as Record<string, unknown>[]
        expect(players[1]).toEqual({ seat: 1, team: "B", uid: null, isBot: true, name: "Lažni 1", kind: "DEMO" })
        // A fake person's uid never leaves this process.
        expect(JSON.stringify(body)).not.toContain("demo:")
    })

    it("skips a table with no real person at all", async () => {
        reportGameResult(buildRoom(["bot", "demo", "bot", "demo"]), buildGameOverState())
        await new Promise((r) => setTimeout(r, 0))
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it("reports a 2-humans-vs-2-humans game with the exact body from README §8.4", async () => {
        const room = buildRoom(["human", "human", "human", "human"], 1001)
        const state = buildGameOverState({
            score: { A: 1041, B: 789 },
            winner: "A",
            history: [dealScore(1), dealScore(2), dealScore(3)],
        })
        reportGameResult(room, state)
        await new Promise((r) => setTimeout(r, 0))

        expect(fetchMock).toHaveBeenCalledTimes(1)
        const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
        expect(url).toBe("http://backend:8085/api/internal/game-results")
        expect(init.method).toBe("POST")
        const headers = init.headers as Record<string, string>
        expect(headers["Content-Type"]).toBe("application/json")
        expect(headers["X-Internal-Token"]).toBe("secret-token")

        const body = JSON.parse(init.body as string) as Record<string, unknown>
        expect(body["resultId"]).toMatch(UUID_RE)
        expect(typeof body["playedAt"]).toBe("string")
        expect(new Date(body["playedAt"] as string).toISOString()).toBe(body["playedAt"])
        expect(body["targetScore"]).toBe(1001)
        expect(body["winnerTeam"]).toBe("A")
        expect(body["scoreA"]).toBe(1041)
        expect(body["scoreB"]).toBe(789)
        expect(body["dealsCount"]).toBe(3)
        expect(body["eligible"]).toBe(true)
        expect(body["players"]).toEqual([
            { seat: 0, team: "A", uid: "uid-0", isBot: false, name: "Player 0", kind: "PLAYER" },
            { seat: 1, team: "B", uid: "uid-1", isBot: false, name: "Player 1", kind: "PLAYER" },
            { seat: 2, team: "A", uid: "uid-2", isBot: false, name: "Player 2", kind: "PLAYER" },
            { seat: 3, team: "B", uid: "uid-3", isBot: false, name: "Player 3", kind: "PLAYER" },
        ])
    })

    it("reports a human+bot vs 2-humans game (mixed team is still eligible)", async () => {
        const room = buildRoom(["human", "human", "bot", "human"])
        const state = buildGameOverState({ winner: "B" })
        reportGameResult(room, state)
        await new Promise((r) => setTimeout(r, 0))

        expect(fetchMock).toHaveBeenCalledTimes(1)
        const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
        const body = JSON.parse(init.body as string) as { players: unknown[]; eligible: boolean }
        expect(body.eligible).toBe(true)
        expect(body.players).toEqual([
            { seat: 0, team: "A", uid: "uid-0", isBot: false, name: "Player 0", kind: "PLAYER" },
            { seat: 1, team: "B", uid: "uid-1", isBot: false, name: "Player 1", kind: "PLAYER" },
            { seat: 2, team: "A", uid: null, isBot: true, name: "Bot 2", kind: "BOT" },
            { seat: 3, team: "B", uid: "uid-3", isBot: false, name: "Player 3", kind: "PLAYER" },
        ])
    })

    it("never throws when fetch rejects, and doesn't affect the caller", async () => {
        fetchMock.mockRejectedValue(new Error("network down"))
        const room = buildRoom(["human", "human", "human", "human"])
        const state = buildGameOverState()

        expect(() => reportGameResult(room, state)).not.toThrow()
        await new Promise((r) => setTimeout(r, 0))
        // No unhandled rejection escaped, and the state object is untouched.
        expect(state.phase).toBe("GAME_OVER")
        expect(state.winner).toBe("A")
    })

    it("skips the network call entirely when GAME_RESULTS_TOKEN is unset", async () => {
        vi.stubEnv("GAME_RESULTS_TOKEN", "")
        const room = buildRoom(["human", "human", "human", "human"])
        const state = buildGameOverState()
        reportGameResult(room, state)
        await new Promise((r) => setTimeout(r, 0))
        expect(fetchMock).not.toHaveBeenCalled()
    })
})

/* 2026-12-02: a player who gave his seat up mid-game is reported in it,
   flagged `abandoned`, instead of the bot that finished his cards. */
describe("reportGameResult — abandoned seats", () => {
    let fetchMock: ReturnType<typeof vi.fn>

    beforeEach(() => {
        fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ recorded: true }), { status: 200 }))
        vi.stubGlobal("fetch", fetchMock)
        vi.stubEnv("GAME_RESULTS_TOKEN", "secret-token")
        vi.stubEnv("BACKEND_INTERNAL_URL", "http://backend:8085/api")
    })

    afterEach(() => {
        resetGameResultQueue()
        vi.unstubAllEnvs()
        vi.unstubAllGlobals()
    })

    const ivan: SeatLeaver = { uid: "uid-ivan", guest: false, name: "Ivan" }
    const gost: SeatLeaver = { uid: "guest:abc", guest: true, name: "Gost Marko" }

    it("reports the leaver in his seat, abandoned, instead of the bot", async () => {
        const room = buildRoom(["human", "human", "bot", "human"])
        reportGameResult(room, buildGameOverState({ winner: "A" }), undefined, null, new Map([[2 as Seat, ivan]]))
        const body = await sentBody(fetchMock)
        const players = body["players"] as Record<string, unknown>[]
        expect(players[2]).toEqual({
            seat: 2, team: "A", uid: "uid-ivan", isBot: false, name: "Ivan", kind: "PLAYER", abandoned: true,
        })
        // Nobody else is flagged, and the flag is omitted rather than false.
        for (const seat of [0, 1, 3]) expect(players[seat]).not.toHaveProperty("abandoned")
    })

    it("keeps the game eligible when a team's only human left (no flip to 'vs bots')", async () => {
        // Seat 1 was Ivan's; his partner seat 3 was a bot from the start.
        const room = buildRoom(["human", "bot", "human", "bot"])
        reportGameResult(room, buildGameOverState(), undefined, null, new Map([[1 as Seat, ivan]]))
        const body = await sentBody(fetchMock)
        expect(body["eligible"]).toBe(true)
        const players = body["players"] as Record<string, unknown>[]
        expect(players[1]).toMatchObject({ kind: "PLAYER", uid: "uid-ivan", isBot: false, abandoned: true })
        expect(players[3]).toMatchObject({ kind: "BOT", isBot: true })
    })

    it("without the leaver the same table is ineligible, as before", async () => {
        reportGameResult(buildRoom(["human", "bot", "human", "bot"]), buildGameOverState())
        const body = await sentBody(fetchMock)
        expect(body["eligible"]).toBe(false)
    })

    it("reports a guest leaver as a GUEST without a uid", async () => {
        const room = buildRoom(["human", "bot", "bot", "bot"])
        reportGameResult(room, buildGameOverState(), undefined, null, new Map([[1 as Seat, gost]]))
        const body = await sentBody(fetchMock)
        const players = body["players"] as Record<string, unknown>[]
        expect(players[1]).toEqual({
            seat: 1, team: "B", uid: null, isGuest: true, isBot: false, name: "Gost Marko", kind: "GUEST", abandoned: true,
        })
        expect(body["eligible"]).toBe(true)
        expect(JSON.stringify(body)).not.toContain("guest:abc")
    })

    it("still reports a table everybody left and bots finished, so the leavers get their loss", async () => {
        const room = buildRoom(["bot", "bot", "bot", "bot"])
        reportGameResult(room, buildGameOverState(), undefined, null, new Map([[0 as Seat, ivan]]))
        await new Promise((r) => setTimeout(r, 0))
        expect(fetchMock).toHaveBeenCalledTimes(1)
        const body = await sentBody(fetchMock)
        expect(body["eligible"]).toBe(false)
        expect((body["players"] as Record<string, unknown>[])[0]).toMatchObject({ uid: "uid-ivan", abandoned: true })
    })

    it("does not start reporting scenery tables: bots and demo people with no leaver", async () => {
        reportGameResult(buildRoom(["bot", "demo", "bot", "demo"]), buildGameOverState(), undefined, null, new Map())
        reportGameResult(buildRoom(["demo", "demo", "demo", "demo"]), buildGameOverState())
        await new Promise((r) => setTimeout(r, 0))
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it("a DEMO person who took the seat over wins over the leaver (demo room)", async () => {
        const room = buildRoom(["demo", "demo", "demo", "demo"])
        reportGameResult(room, buildGameOverState(), undefined, null, new Map([[0 as Seat, ivan]]))
        await new Promise((r) => setTimeout(r, 0))
        // Policy: only a BOT (or empty) chair is attributed to the leaver, so
        // this table is all fake people again and is not reported.
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it("a real person in the chair at the end keeps it, whoever left it before", async () => {
        const room = buildRoom(["human", "human", "human", "human"])
        reportGameResult(room, buildGameOverState(), undefined, null, new Map([[2 as Seat, ivan]]))
        const body = await sentBody(fetchMock)
        const players = body["players"] as Record<string, unknown>[]
        expect(players[2]).toEqual({ seat: 2, team: "A", uid: "uid-2", isBot: false, name: "Player 2", kind: "PLAYER" })
    })

    it("never reports the same uid twice (leaver who is also seated at the end)", async () => {
        const room = buildRoom(["human", "human", "bot", "human"])
        const seatedAgain: SeatLeaver = { uid: "uid-0", guest: false, name: "Player 0" }
        reportGameResult(room, buildGameOverState(), undefined, null, new Map([[2 as Seat, seatedAgain]]))
        const body = await sentBody(fetchMock)
        const players = body["players"] as Record<string, unknown>[]
        expect(players[2]).toMatchObject({ kind: "BOT", isBot: true })
        expect(players.filter((p) => p["uid"] === "uid-0")).toHaveLength(1)
    })
})

/* 2026-12-02: the body is built once, at GAME_OVER, and replayed verbatim by
   the retry queue — `playedAt` is the end of the game, not the retry. */
describe("reportGameResult — delivery", () => {
    let fetchMock: ReturnType<typeof vi.fn>

    beforeEach(() => {
        vi.useFakeTimers()
        fetchMock = vi.fn()
        vi.stubGlobal("fetch", fetchMock)
        vi.stubEnv("GAME_RESULTS_TOKEN", "secret-token")
        vi.stubEnv("BACKEND_INTERNAL_URL", "http://backend:8085/api")
    })

    afterEach(() => {
        resetGameResultQueue()
        vi.useRealTimers()
        vi.unstubAllEnvs()
        vi.unstubAllGlobals()
    })

    it("keeps playedAt at the end of the game across retries", async () => {
        vi.setSystemTime(new Date("2026-12-02T20:00:00.000Z"))
        fetchMock
            .mockRejectedValueOnce(new TypeError("fetch failed"))
            .mockResolvedValueOnce(new Response("{}", { status: 503 }))
            .mockResolvedValueOnce(new Response(JSON.stringify({ recorded: true }), { status: 200 }))
        const room = buildRoom(["human", "human", "human", "human"])
        reportGameResult(room, buildGameOverState(), "run-1")
        await vi.advanceTimersByTimeAsync(5 * 60_000)

        expect(fetchMock).toHaveBeenCalledTimes(3)
        const bodies = fetchMock.mock.calls.map((c) => JSON.parse((c[1] as RequestInit).body as string) as Record<string, unknown>)
        for (const b of bodies) {
            expect(b["resultId"]).toBe("run-1")
            expect(b["playedAt"]).toBe("2026-12-02T20:00:00.000Z")
        }
        expect(pendingGameResults()).toBe(0)
    })

    it("captures the room at GAME_OVER: a later change of seat does not reach a retry", async () => {
        fetchMock
            .mockRejectedValueOnce(new TypeError("fetch failed"))
            .mockResolvedValueOnce(new Response(JSON.stringify({ recorded: true }), { status: 200 }))
        const room = buildRoom(["human", "human", "human", "human"])
        reportGameResult(room, buildGameOverState(), "run-2")
        // The finished room goes back to the lobby and somebody stands up.
        ;(room as unknown as { slotAt: (s: Seat) => SeatSlot }).slotAt = () => null
        await vi.advanceTimersByTimeAsync(60_000)
        const last = JSON.parse((fetchMock.mock.calls.at(-1)![1] as RequestInit).body as string) as Record<string, unknown>
        expect((last["players"] as Record<string, unknown>[])[0]!["uid"]).toBe("uid-0")
    })

    it("does not retry a 400 — a contract bug, not an outage", async () => {
        fetchMock.mockResolvedValue(new Response("{}", { status: 400 }))
        reportGameResult(buildRoom(["human", "human", "human", "human"]), buildGameOverState(), "run-3")
        await vi.advanceTimersByTimeAsync(30 * 60_000)
        expect(fetchMock).toHaveBeenCalledTimes(1)
        expect(pendingGameResults()).toBe(0)
    })
})

describe("reportGameAbandonment", () => {
    let fetchMock: ReturnType<typeof vi.fn>

    beforeEach(() => {
        fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ recorded: true }), { status: 200 }))
        vi.stubGlobal("fetch", fetchMock)
        vi.stubEnv("GAME_RESULTS_TOKEN", "secret-token")
        vi.stubEnv("BACKEND_INTERNAL_URL", "http://backend:8085/api")
    })

    afterEach(() => {
        vi.unstubAllEnvs()
        vi.unstubAllGlobals()
    })

    it("reports one deterministic, authenticated abandonment event", async () => {
        reportGameAbandonment("1f616df1-2ad0-40cb-8c57-c9de2e55d2d0", "firebase-user")
        await new Promise((r) => setTimeout(r, 0))

        const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
        expect(url).toBe("http://backend:8085/api/internal/game-reliability-events")
        expect(init.headers).toMatchObject({ "X-Internal-Token": "secret-token" })
        expect(JSON.parse(init.body as string)).toMatchObject({
            userUid: "firebase-user",
            eventType: "ABANDONED",
            eventId: expect.stringMatching(/^[a-f0-9]{64}$/),
        })
    })

    it("does not track anonymous guests or local development users", async () => {
        reportGameAbandonment("run", "guest:anonymous")
        reportGameAbandonment("run", "dev:local")
        await new Promise((r) => setTimeout(r, 0))
        expect(fetchMock).not.toHaveBeenCalled()
    })
})
