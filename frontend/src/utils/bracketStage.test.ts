import { describe, expect, it } from "vitest"

import type { MatchKind } from "../types/round"
import {
    isFinalRound,
    lastLossRoundByPair,
    roundBlocksTournamentFinish,
    skipsPairStats,
    stageAllowsLife,
} from "./bracketStage"

type M = {
    pair1Id?: number
    pair2Id?: number
    winnerPairId?: number
    status: "SCHEDULED" | "FINISHED"
    kind?: MatchKind | null
}

const won = (p1: number, p2: number, w: number, kind: MatchKind | null = null): M =>
    ({ pair1Id: p1, pair2Id: p2, winnerPairId: w, status: "FINISHED", kind })
const open = (p1: number, p2: number, kind: MatchKind | null = null): M =>
    ({ pair1Id: p1, pair2Id: p2, status: "SCHEDULED", kind })
const bye = (p: number): M => ({ pair1Id: p, winnerPairId: p, status: "FINISHED" })
const round = (number: number, matches: M[]) => ({ number, matches })

describe("kinds", () => {
    it("third place and round robin never count on the pair", () => {
        expect(skipsPairStats("THIRD_PLACE")).toBe(true)
        expect(skipsPairStats("ROUND_ROBIN")).toBe(true)
        expect(skipsPairStats("FINAL")).toBe(false)
        expect(skipsPairStats("PLAYOFF")).toBe(false)
        expect(skipsPairStats(null)).toBe(false)
    })

    it("a round with a FINAL match is the final round", () => {
        expect(isFinalRound({ matches: [{ kind: "FINAL" }, { kind: "THIRD_PLACE" }] })).toBe(true)
        expect(isFinalRound({ matches: [{ kind: null }] })).toBe(false)
    })

    it("last loss ignores third-place and round-robin results", () => {
        const map = lastLossRoundByPair([
            round(1, [won(1, 2, 1), won(3, 4, 3)]),
            round(2, [won(1, 3, 1, "FINAL"), won(2, 4, 4, "THIRD_PLACE")]),
        ])
        expect(map.get(2)).toBe(1)
        expect(map.get(3)).toBe(2)
        expect(map.get(4)).toBe(1)
    })
})

describe("stageAllowsLife — mirrors BracketStage.lifeRefusal", () => {
    const r1of8 = round(1, [won(1, 2, 1), won(3, 4, 3), won(5, 6, 5), won(7, 8, 7)])

    it("FINALS / null allow a semifinal loss but never the final", () => {
        const semis = [r1of8, round(2, [won(1, 3, 1), won(5, 7, 5)])]
        expect(stageAllowsLife("FINALS", 3, semis, new Set([1, 5]))).toBe(true)
        expect(stageAllowsLife(null, 3, semis, new Set([1, 5]))).toBe(true)

        const fin = [...semis, round(3, [won(1, 5, 1, "FINAL"), open(3, 7, "THIRD_PLACE")])]
        expect(stageAllowsLife("FINALS", 5, fin, new Set([1]))).toBe(false)

        const plainLast = [round(1, [won(1, 2, 1)])]
        expect(stageAllowsLife("FINALS", 2, plainLast, new Set([1]))).toBe(false)
    })

    it("FIRST_ROUND only allows a round-1 loss", () => {
        expect(stageAllowsLife("FIRST_ROUND", 2, [r1of8], new Set([1, 3, 5, 7]))).toBe(true)
        const r2 = [r1of8, round(2, [won(1, 3, 1), won(5, 7, 5)])]
        expect(stageAllowsLife("FIRST_ROUND", 3, r2, new Set([1, 5]))).toBe(false)
    })

    it("SEMIFINALS blocks a loss in a round of four pairs or fewer", () => {
        expect(stageAllowsLife("SEMIFINALS", 2, [r1of8], new Set([1, 3, 5, 7]))).toBe(true)
        const semis = [r1of8, round(2, [won(1, 3, 1), won(5, 7, 5)])]
        expect(stageAllowsLife("SEMIFINALS", 3, semis, new Set([1, 5]))).toBe(false)
        const three = [round(4, [won(1, 2, 1), bye(5)])]
        expect(stageAllowsLife("SEMIFINALS", 2, three, new Set([1, 5]))).toBe(false)
    })

    it("a pair with no counted loss is left to the other rules", () => {
        expect(stageAllowsLife("FIRST_ROUND", 9, [r1of8], new Set([1]))).toBe(true)
    })
})

describe("roundBlocksTournamentFinish", () => {
    it("an open third-place match does not block, an open final does", () => {
        expect(roundBlocksTournamentFinish({
            status: "IN_PROGRESS",
            matches: [won(1, 3, 1, "FINAL"), open(2, 4, "THIRD_PLACE")],
        })).toBe(false)
        expect(roundBlocksTournamentFinish({
            status: "IN_PROGRESS",
            matches: [open(1, 3, "FINAL"), won(2, 4, 2, "THIRD_PLACE")],
        })).toBe(true)
    })

    it("a completed round never blocks; an undecided ordinary match does", () => {
        expect(roundBlocksTournamentFinish({ status: "COMPLETED", matches: [open(1, 2)] })).toBe(false)
        expect(roundBlocksTournamentFinish({ status: "IN_PROGRESS", matches: [open(1, 2), bye(3)] })).toBe(true)
    })
})
