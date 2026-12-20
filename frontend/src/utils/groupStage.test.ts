import { describe, expect, it } from "vitest"
import {
    formatOf, groupLabel, groupStagePlayedOut, groupStandings, groupTables, isGroupRound, maxAdvance, maxGroupCount,
    groupMatchdayTotal, groupProgress, groupsPhaseOf, groupStageProgress, knockoutStageOf, withdrawnIds,
    knockoutTableCount, randomKnockout, seedLabel, shuffleIntoGroups, swapKnockoutSlots,
} from "./groupStage"

type M = Parameters<typeof groupStandings>[1][number]

const won = (p1: number, p2: number, winner: number): M =>
    ({ pair1Id: p1, pair2Id: p2, winnerPairId: winner, status: "FINISHED", kind: "GROUP" })
const scored = (p1: number, p2: number, s1: number, s2: number): M =>
    ({ pair1Id: p1, pair2Id: p2, winnerPairId: s1 > s2 ? p1 : p2, status: "FINISHED", kind: "GROUP", score1: s1, score2: s2 })

describe("groupStage", () => {
    it("labels groups", () => {
        expect([0, 3, 25, 26].map(groupLabel)).toEqual(["A", "D", "Z", "AA"])
    })

    it("reads a missing format as po kolima", () => {
        expect(formatOf(null)).toBe("ROUNDS")
        expect(formatOf({})).toBe("ROUNDS")
        expect(formatOf({ format: "GROUPS" })).toBe("GROUPS")
    })

    it("limits the start dialog", () => {
        expect(maxGroupCount(3)).toBe(0)
        expect(maxGroupCount(4)).toBe(2)
        expect(maxGroupCount(17)).toBe(8)
        expect(maxGroupCount(100)).toBe(16)
        expect(maxAdvance(8, 2)).toBe(4)
        expect(maxAdvance(9, 4)).toBe(2)
        expect(maxAdvance(200, 16)).toBe(2)
    })

    it("ranks by wins, then by the match between the two", () => {
        // 3 beat 1; both end on two wins.
        const ms = [won(1, 2, 1), won(1, 4, 1), won(3, 1, 3), won(3, 2, 3), won(4, 3, 4), won(2, 4, 2)]
        expect(groupStandings([1, 2, 3, 4], ms).map((r) => r.pairId).slice(0, 2)).toEqual([3, 1])
    })

    it("keeps id order for a circle nothing splits", () => {
        const ms = [won(1, 2, 1), won(1, 3, 1), won(2, 3, 2), won(2, 4, 2), won(4, 1, 4), won(4, 3, 4)]
        const t = groupStandings([4, 3, 2, 1], ms)
        expect(t.map((r) => r.pairId)).toEqual([1, 2, 4, 3])
        expect(t[3]).toMatchObject({ wins: 0, losses: 3, played: 3 })
    })

    it("falls back to points when head to head cannot split", () => {
        const ms = [scored(1, 2, 1001, 900), scored(2, 3, 1001, 950), scored(3, 1, 1001, 400)]
        expect(groupStandings([1, 2, 3], ms).map((r) => r.pairId)).toEqual([3, 2, 1])
    })

    it("ignores open matches and other kinds", () => {
        const ms: M[] = [
            { pair1Id: 1, pair2Id: 2, winnerPairId: 2, status: "FINISHED", kind: null },
            { pair1Id: 1, pair2Id: 2, status: "SCHEDULED", kind: "GROUP" },
        ]
        expect(groupStandings([1, 2], ms).map((r) => r.played)).toEqual([0, 0])
    })

    it("builds one table per group, A first", () => {
        const pairs = [{ id: 1, groupNo: 1 }, { id: 2, groupNo: 0 }, { id: 3, groupNo: 1 }, { id: 4 }]
        const t = groupTables(pairs, [{ matches: [won(3, 1, 3)] }])
        expect(t.map((g) => g.groupNo)).toEqual([0, 1])
        expect(t[1].rows.map((r) => r.pairId)).toEqual([3, 1])
    })

    it("shuffles into groups of even size", () => {
        const out = shuffleIntoGroups([1, 2, 3, 4, 5, 6, 7], 3, () => 0.42)
        const sizes = [0, 0, 0]
        out.forEach((g) => sizes[g]++)
        expect(out.size).toBe(7)
        expect(sizes).toEqual([3, 2, 2])
    })

    it("knows when the groups are played out", () => {
        const pairs = [
            { id: 1, groupNo: 0 }, { id: 2, groupNo: 0 }, { id: 3, groupNo: 0 },
            { id: 4, groupNo: 1 }, { id: 5, groupNo: 1 },
        ]
        const open = [{ matches: [won(1, 2, 1), won(4, 5, 4)] }]
        expect(groupStagePlayedOut(pairs, open)).toBe(false)
        const done = [...open, { matches: [won(1, 3, 1)] }, { matches: [won(3, 2, 3)] }]
        expect(groupStagePlayedOut(pairs, done)).toBe(true)
        // Without a pair list the groups come from the matches.
        const stamped = (ms: M[], g: number) => ({ matches: ms.map((m) => ({ ...m, groupNo: g })) })
        expect(groupStagePlayedOut([], [stamped([won(1, 2, 1)], 0), stamped([won(1, 3, 1)], 0)])).toBe(false)
        expect(groupStagePlayedOut([], [stamped([won(1, 2, 1)], 0), stamped([won(1, 3, 1)], 0), stamped([won(2, 3, 2)], 0)])).toBe(true)
        // A pair added after the draw has no group yet: one more matchday.
        expect(groupStagePlayedOut([...pairs, { id: 9, groupNo: null }], done)).toBe(false)
        // A pair that left owes nothing.
        expect(groupStagePlayedOut(pairs.map((p) => (p.id === 3 ? { ...p, isEliminated: true } : p)), open)).toBe(true)
    })

    it("labels a seed by group and place", () => {
        expect(seedLabel({ groupNo: 0, place: 0 })).toBe("A1")
        expect(seedLabel({ groupNo: 3, place: 1 })).toBe("D2")
    })

    it("sizes the bracket to the next power of two", () => {
        expect([2, 3, 4, 6, 8, 12].map(knockoutTableCount)).toEqual([1, 2, 2, 4, 4, 8])
    })

    it("draws a random round one with everyone once and same-group pairs apart", () => {
        const qs = [0, 1, 2, 3].flatMap((g) => [{ pairId: g * 10 + 1, groupNo: g }, { pairId: g * 10 + 2, groupNo: g }])
        const seats = randomKnockout(qs)
        expect(seats).toHaveLength(4)
        const ids = seats.flatMap((s) => [s.pair1Id, s.pair2Id])
        expect([...ids].sort()).toEqual(qs.map((q) => q.pairId).sort())
        for (const s of seats) expect(Math.floor(s.pair1Id! / 10)).not.toBe(Math.floor(s.pair2Id! / 10))
    })

    it("gives byes when the bracket has more places than pairs", () => {
        const qs = [1, 2, 3, 4, 5, 6].map((id) => ({ pairId: id, groupNo: id % 3 }))
        const seats = randomKnockout(qs)
        expect(seats).toHaveLength(4)
        expect(seats.filter((s) => s.pair2Id == null)).toHaveLength(2)
        expect(seats.every((s) => s.pair1Id != null)).toBe(true)
    })

    it("swaps two places and refuses to empty a table", () => {
        const seats = [{ pair1Id: 1, pair2Id: 2 }, { pair1Id: 3, pair2Id: null }, { pair1Id: 4, pair2Id: null }]
        expect(swapKnockoutSlots(seats, { table: 0, side: 1 }, { table: 1, side: 1 })).toEqual([
            { pair1Id: 3, pair2Id: 2 }, { pair1Id: 1, pair2Id: null }, { pair1Id: 4, pair2Id: null },
        ])
        expect(swapKnockoutSlots(seats, { table: 0, side: 2 }, { table: 1, side: 2 })).toEqual([
            { pair1Id: 1, pair2Id: null }, { pair1Id: 3, pair2Id: 2 }, { pair1Id: 4, pair2Id: null },
        ])
        expect(swapKnockoutSlots(seats, { table: 1, side: 1 }, { table: 2, side: 2 })).toBeNull()
    })

    it("builds the tables from the matches alone when the roster is hidden", () => {
        const rounds = [{ matches: [{ ...won(1, 2, 1), groupNo: 0 }, { ...won(4, 5, 4), groupNo: 1 }] }]
        const tables = groupTables([], rounds)
        expect(tables.map((g) => g.groupNo)).toEqual([0, 1])
        expect(tables[0].rows.map((r) => r.pairId)).toEqual([1, 2])
    })

    it("names a knockout round by its size", () => {
        const round = (n: number, kind: "FINAL" | null = null) =>
            ({ matches: Array.from({ length: n }, (_, i) => ({ kind: i === 0 ? kind : null })) })
        expect([16, 8, 4, 2, 1].map((n) => knockoutStageOf(round(n)))).toEqual(["r32", "r16", "qf", "sf", "final"])
        expect(knockoutStageOf(round(2, "FINAL"))).toBe("final")
        expect(knockoutStageOf(round(3))).toBeNull()
        expect(knockoutStageOf({ matches: [{ kind: "GROUP" }] })).toBeNull()
    })

    it("knows the station the tournament stands at", () => {
        const group = { matches: [{ kind: "GROUP" as const }] }
        const semi = { matches: [{ kind: null }, { kind: null }] }
        const final = { matches: [{ kind: "FINAL" as const }, { kind: "THIRD_PLACE" as const }] }
        expect(groupsPhaseOf([], false)).toBe("draw")
        expect(groupsPhaseOf([group, group], false)).toBe("groups")
        expect(groupsPhaseOf([group, semi], false)).toBe("knockout")
        expect(groupsPhaseOf([group, semi, final], false)).toBe("final")
        expect(groupsPhaseOf([group, semi, final], true)).toBe("done")
    })

    it("counts the matchdays and the progress of the group stage", () => {
        const pairs = [
            { id: 1, groupNo: 0 }, { id: 2, groupNo: 0 }, { id: 3, groupNo: 0 },
            { id: 4, groupNo: 1 }, { id: 5, groupNo: 1 }, { id: 6, groupNo: 1 }, { id: 7, groupNo: 1 },
        ]
        const rounds = [{ matches: [won(1, 2, 1), won(4, 5, 4)] }]
        const tables = groupTables(pairs, rounds)
        expect(groupMatchdayTotal(tables)).toBe(3)
        expect(groupStageProgress(tables, rounds)).toEqual({ played: 2, total: 9 })
    })

    it("stops counting the matches a withdrawn pair will never play", () => {
        const pairs = [
            { id: 1, groupNo: 0 }, { id: 2, groupNo: 0 }, { id: 3, groupNo: 0 },
            { id: 4, groupNo: 0, withdrawnAt: "2026-12-19T10:00:00Z" },
        ]
        const out = withdrawnIds(pairs)
        expect([...out]).toEqual([4])
        // Matchday 1 with everyone, then pair 4 left.
        const first = [{ matches: [won(1, 4, 1), won(2, 3, 2)] }]
        const tables = groupTables(pairs, first)
        expect(groupProgress(tables[0], first, out)).toEqual({ played: 2, total: 4 })
        expect(groupProgress(tables[0], first)).toEqual({ played: 2, total: 6 })
        expect(groupMatchdayTotal(tables, out)).toBe(3)
        // The three left play each other: the group is played out at 4 of 4.
        const all = [...first, { matches: [won(1, 2, 1)] }, { matches: [won(1, 3, 3)] }]
        expect(groupStageProgress(groupTables(pairs, all), all, out)).toEqual({ played: 4, total: 4 })
    })

    it("recognises a group round", () => {
        expect(isGroupRound({ matches: [{ kind: "GROUP" }, { kind: "GROUP" }] })).toBe(true)
        expect(isGroupRound({ matches: [{ kind: null }] })).toBe(false)
        expect(isGroupRound({ matches: [] })).toBe(false)
    })
})
