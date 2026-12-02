/* 2026-12-02: a real person who gives a seat up for good mid-game is handed to
   the running game (`GameRoom.noteAbandoned`) BEFORE the chair becomes a bot,
   so the result at GAME_OVER can report him in it (README §8.4 `abandoned`).

   Pure unit test of `Room`: built directly, seats written by hand, a fake
   GameRoom that only records what it is told. No server, no sockets. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Seat } from "@bela/engine"
import type { Timings } from "../src/config.js"
import type { GameRoom } from "../src/gameRoom.js"
import { Room } from "../src/room.js"
import type { Connection } from "../src/ws.js"

const GRACE_MS = 30_000

function player(uid: string, name: string, guest = false) {
    return {
        kind: "PLAYER" as const,
        uid,
        user: { uid, name, avatarUrl: null, ...(guest ? { guest: true } : {}) },
        ready: true,
        connected: true,
    }
}

function fakeGame() {
    return {
        runId: "run-1",
        noteAbandoned: vi.fn(),
        onPresenceChanged: vi.fn(),
        abandon: vi.fn(),
        dispose: vi.fn(),
        liveSnapshot: vi.fn(),
    }
}

function buildPlayingRoom(): { room: Room; game: ReturnType<typeof fakeGame> } {
    const room = new Room({
        id: "room-1",
        name: "Soba",
        code: "1234",
        host: { uid: "uid-ivan", name: "Ivan", avatarUrl: null },
        targetScore: 1001,
        private: false,
        lobby: { changed: () => undefined, remove: () => undefined },
        timings: { reconnectGraceMs: GRACE_MS, emptyRoomTtlMs: 60_000, turnTimeoutMs: 10_000 } as unknown as Timings,
    })
    room.seats[0] = player("uid-ivan", "Ivan")
    room.seats[1] = player("uid-ana", "Ana")
    room.seats[2] = player("guest:marko", "Gost Marko", true)
    room.seats[3] = { kind: "BOT", name: "Bot Luka" }
    room.status = "PLAYING"
    const game = fakeGame()
    room.game = game as unknown as GameRoom
    return { room, game }
}

function connFor(room: Room, seat: Seat): Connection {
    const slot = room.slotAt(seat)
    if (slot?.kind !== "PLAYER") throw new Error("not a player seat")
    const conn = { user: slot.user, roomId: room.id, send: vi.fn() } as unknown as Connection
    room.conns.add(conn)
    return conn
}

describe("Room → GameRoom.noteAbandoned", () => {
    beforeEach(() => {
        // Karma reports go to `fetch`; with no token they stop before it.
        vi.stubEnv("GAME_RESULTS_TOKEN", "")
        vi.stubGlobal("fetch", vi.fn())
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.unstubAllEnvs()
        vi.unstubAllGlobals()
    })

    it("'Napusti igru' mid-game names the leaver to the game, then seats a bot", () => {
        const { room, game } = buildPlayingRoom()
        room.abandonSeat("uid-ana")
        expect(game.noteAbandoned).toHaveBeenCalledWith(1, { uid: "uid-ana", guest: false, name: "Ana" })
        expect(room.slotAt(1)?.kind).toBe("BOT")
    })

    it("carries the guest flag for a guest leaver", () => {
        const { room, game } = buildPlayingRoom()
        room.abandonSeat("guest:marko")
        expect(game.noteAbandoned).toHaveBeenCalledWith(2, { uid: "guest:marko", guest: true, name: "Gost Marko" })
    })

    it("an expired reconnect hold names the leaver too", () => {
        vi.useFakeTimers()
        const { room, game } = buildPlayingRoom()
        const conn = connFor(room, 1)
        room.onDisconnect(conn)
        expect(game.noteAbandoned).not.toHaveBeenCalled()
        vi.advanceTimersByTime(GRACE_MS)
        expect(game.noteAbandoned).toHaveBeenCalledWith(1, { uid: "uid-ana", guest: false, name: "Ana" })
        expect(room.slotAt(1)?.kind).toBe("BOT")
    })

    it("a player who comes back inside the hold is not a leaver", () => {
        vi.useFakeTimers()
        const { room, game } = buildPlayingRoom()
        const conn = connFor(room, 1)
        room.onDisconnect(conn)
        vi.advanceTimersByTime(GRACE_MS / 2)
        room.attach(conn)
        vi.advanceTimersByTime(GRACE_MS)
        expect(game.noteAbandoned).not.toHaveBeenCalled()
        expect(room.slotAt(1)?.kind).toBe("PLAYER")
    })

    it("leaving a LOBBY seat is not an abandonment of a game", () => {
        const { room, game } = buildPlayingRoom()
        room.status = "LOBBY"
        room.abandonSeat("uid-ana")
        expect(game.noteAbandoned).not.toHaveBeenCalled()
    })
})
