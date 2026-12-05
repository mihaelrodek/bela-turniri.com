import { describe, expect, it } from "vitest"
import {
    type MatchLocal,
    type RoundLocal,
    canFinish,
    matchVisualState,
    scoreEntryOf,
    winnerOf,
    withPendingScores,
} from "./tournamentMatch"

const match = (over: Partial<MatchLocal> = {}): MatchLocal => ({
    id: 1,
    tableNo: 1,
    pair1Id: 10,
    pair2Id: 20,
    status: "SCHEDULED",
    _score1: "",
    _score2: "",
    ...over,
})

const round = (matches: MatchLocal[]): RoundLocal => ({ id: 5, number: 1, status: "IN_PROGRESS", matches })

describe("winnerOf", () => {
    it("derives the winner from scores", () => {
        expect(winnerOf(match({ score1: 2, score2: 1, _score1: "2", _score2: "1" }))).toBe(10)
        expect(winnerOf(match({ score1: 0, score2: 2, _score1: "0", _score2: "2" }))).toBe(20)
    })

    it("reads the stored winner of a winner-only result (no scores)", () => {
        expect(winnerOf(match({ status: "FINISHED", score1: null, score2: null, winnerPairId: 20 }))).toBe(20)
        expect(winnerOf(match({ status: "FINISHED", winnerPairId: 10 }))).toBe(10)
    })

    it("ignores a stored winner that is not one of the two pairs", () => {
        expect(winnerOf(match({ winnerPairId: 99 }))).toBeNull()
    })

    it("is null without scores and without a stored winner", () => {
        expect(winnerOf(match())).toBeNull()
    })

    it("a half-typed score is undecided even when a winner is stored", () => {
        expect(winnerOf(match({ winnerPairId: 10, _score1: "3" }))).toBeNull()
    })

    it("a draw is undecided", () => {
        expect(winnerOf(match({ score1: 1, score2: 1, _score1: "1", _score2: "1" }))).toBeNull()
    })

    it("a bye has no winner", () => {
        expect(winnerOf(match({ pair2Id: undefined, winnerPairId: 10 }))).toBeNull()
    })
})

describe("canFinish", () => {
    it("counts a winner-only match as decided", () => {
        const r = round([
            match({ id: 1, status: "FINISHED", winnerPairId: 10 }),
            match({ id: 2, pair1Id: 11, pair2Id: 21, status: "FINISHED", score1: 2, score2: 0, winnerPairId: 11, _score1: "2", _score2: "0" }),
            match({ id: 3, pair1Id: 12, pair2Id: undefined }),
        ])
        expect(canFinish(r)).toBe(true)
    })

    it("stays false while one match has no result", () => {
        expect(canFinish(round([match({ status: "FINISHED", winnerPairId: 10 }), match({ id: 2 })]))).toBe(false)
    })
})

describe("withPendingScores", () => {
    it("stamps a queued winner on top of a fresh row", () => {
        const [r] = withPendingScores(
            [round([match({ score1: 2, score2: 1, winnerPairId: 10, status: "FINISHED" })])],
            new Map([[1, { score1: null, score2: null, winnerOnly: true, winnerPairId: 20 }]]),
        )
        expect(r.matches[0]).toMatchObject({
            score1: null,
            score2: null,
            winnerPairId: 20,
            status: "FINISHED",
            _score1: "",
            _pending: true,
        })
        expect(winnerOf(r.matches[0])).toBe(20)
    })

    it("a queued cleared winner leaves no result", () => {
        const [r] = withPendingScores(
            [round([match({ status: "FINISHED", winnerPairId: 10 })])],
            new Map([[1, { score1: null, score2: null, winnerOnly: true, winnerPairId: null }]]),
        )
        expect(r.matches[0].status).toBe("SCHEDULED")
        expect(winnerOf(r.matches[0])).toBeNull()
        expect(matchVisualState(r.matches[0])).toBe("unsaved")
    })

    it("a queued emptied score does not fall back to an old stored winner", () => {
        const [r] = withPendingScores(
            [round([match({ status: "FINISHED", winnerPairId: 10 })])],
            new Map([[1, { score1: null, score2: null }]]),
        )
        expect(winnerOf(r.matches[0])).toBeNull()
    })

    it("leaves other rows alone", () => {
        const rounds = [round([match()])]
        expect(withPendingScores(rounds, new Map())).toBe(rounds)
    })
})

describe("scoreEntryOf", () => {
    it("only an explicit WINNER switches the mode", () => {
        expect(scoreEntryOf({ scoreEntry: "WINNER" })).toBe("WINNER")
        expect(scoreEntryOf({ scoreEntry: "SCORE" })).toBe("SCORE")
        expect(scoreEntryOf({})).toBe("SCORE")
        expect(scoreEntryOf({ scoreEntry: null })).toBe("SCORE")
        expect(scoreEntryOf(null)).toBe("SCORE")
    })
})
