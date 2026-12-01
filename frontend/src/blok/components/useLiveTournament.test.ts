import { describe, expect, it, vi } from "vitest"

// The hook's fetch is irrelevant here; keep the axios/firebase chain out.
vi.mock("../../api/tournaments", () => ({ fetchTournaments: vi.fn() }))

import { isPlayingNow } from "./useLiveTournament"

const HOUR = 60 * 60 * 1000
const NOW = Date.parse("2026-11-11T20:00:00Z")
const iso = (ms: number) => new Date(ms).toISOString()

describe("isPlayingNow", () => {
    it("is false for any status but STARTED", () => {
        for (const status of ["DRAFT", "FINISHED"] as const) {
            expect(isPlayingNow({ status, startAt: iso(NOW), startedAt: iso(NOW) }, NOW)).toBe(false)
            expect(isPlayingNow({ status, startAt: null, startedAt: null }, NOW)).toBe(false)
        }
    })

    describe("with startedAt (the real start instant)", () => {
        it("is true up to 16 h after it", () => {
            const item = { status: "STARTED" as const, startAt: iso(NOW), startedAt: iso(NOW - 2 * HOUR) }
            expect(isPlayingNow(item, NOW)).toBe(true)
            expect(isPlayingNow({ ...item, startedAt: iso(NOW - 16 * HOUR) }, NOW)).toBe(true)
        })

        it("is false more than 16 h after it", () => {
            const item = { status: "STARTED" as const, startAt: iso(NOW), startedAt: iso(NOW - 16 * HOUR - 1) }
            expect(isPlayingNow(item, NOW)).toBe(false)
        })

        it("wins over an announced start days away (postponed, started anyway)", () => {
            const item = { status: "STARTED" as const, startAt: iso(NOW + 5 * 24 * HOUR), startedAt: iso(NOW - HOUR) }
            expect(isPlayingNow(item, NOW)).toBe(true)
        })

        it("wins over an announced start long past", () => {
            const item = { status: "STARTED" as const, startAt: iso(NOW - 10 * 24 * HOUR), startedAt: iso(NOW - HOUR) }
            expect(isPlayingNow(item, NOW)).toBe(true)
        })

        it("is false when it is stale even though the announced window is open", () => {
            const item = { status: "STARTED" as const, startAt: iso(NOW), startedAt: iso(NOW - 20 * HOUR) }
            expect(isPlayingNow(item, NOW)).toBe(false)
        })

        it("falls back to the announced window when it is not a valid date", () => {
            const item = { status: "STARTED" as const, startAt: iso(NOW - HOUR), startedAt: "not-a-date" }
            expect(isPlayingNow(item, NOW)).toBe(true)
            expect(isPlayingNow({ ...item, startAt: iso(NOW - 20 * HOUR) }, NOW)).toBe(false)
        })
    })

    describe("without startedAt (old rows): the announced-time window", () => {
        const at = (startAt: string | null) => ({ status: "STARTED" as const, startAt, startedAt: null })

        it("opens 3 h before startAt", () => {
            expect(isPlayingNow(at(iso(NOW + 3 * HOUR)), NOW)).toBe(true)
            expect(isPlayingNow(at(iso(NOW + 3 * HOUR + 1)), NOW)).toBe(false)
        })

        it("closes 16 h after startAt", () => {
            expect(isPlayingNow(at(iso(NOW - 16 * HOUR)), NOW)).toBe(true)
            expect(isPlayingNow(at(iso(NOW - 16 * HOUR - 1)), NOW)).toBe(false)
        })

        it("treats an undefined startedAt like null", () => {
            expect(isPlayingNow({ status: "STARTED", startAt: iso(NOW - 20 * HOUR) }, NOW)).toBe(false)
        })

        it("trusts STARTED when there is no startAt either", () => {
            expect(isPlayingNow(at(null), NOW)).toBe(true)
        })

        it("trusts STARTED when startAt is not a valid date", () => {
            expect(isPlayingNow(at("garbage"), NOW)).toBe(true)
        })
    })
})
