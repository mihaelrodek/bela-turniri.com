import { describe, expect, it } from "vitest"
import { mergeConfirmedScore } from "./useTournamentData"
import type { MatchLocal } from "../utils/tournamentMatch"
import type { MatchDto } from "../types/round"

const row: MatchLocal = {
    id: 7,
    tableNo: 3,
    status: "SCHEDULED",
    hasDrinks: true,
    _score1: "100",
    _score2: "",
    _dirty: true,
    _editing: true,
    _pending: true,
}

const saved: MatchDto = { id: 7, tableNo: 3, status: "FINISHED", score1: 1001, score2: 640, winnerPairId: 4 }

describe("mergeConfirmedScore", () => {
    it("keeps the row's hasDrinks when the saved match carries null", () => {
        expect(mergeConfirmedScore(row, { ...saved, hasDrinks: null }).hasDrinks).toBe(true)
    })

    it("keeps the row's hasDrinks when the saved match omits it", () => {
        expect(mergeConfirmedScore(row, saved).hasDrinks).toBe(true)
    })

    it("lets a non-null saved hasDrinks win", () => {
        expect(mergeConfirmedScore(row, { ...saved, hasDrinks: false }).hasDrinks).toBe(false)
        expect(mergeConfirmedScore({ ...row, hasDrinks: false }, { ...saved, hasDrinks: true }).hasDrinks).toBe(true)
    })

    it("takes the server's match and leaves a clean row", () => {
        expect(mergeConfirmedScore(row, saved)).toMatchObject({
            status: "FINISHED",
            score1: 1001,
            score2: 640,
            winnerPairId: 4,
            _score1: "1001",
            _score2: "640",
            _dirty: false,
            _editing: false,
            _pending: false,
        })
    })

    it("clears the typed boxes for scores the server does not have", () => {
        const merged = mergeConfirmedScore(row, { id: 7, tableNo: 3, status: "SCHEDULED" })
        expect(merged._score1).toBe("")
        expect(merged._score2).toBe("")
    })
})
