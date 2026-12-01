import { describe, expect, it, vi } from "vitest"

vi.mock("../../platform", () => ({ isNative: false }))
vi.mock("../../platform/native", () => ({ nativeInAppReview: vi.fn() }))

import { gameOverCountStep } from "./appReview"

const live = {
    phase: "GAME_OVER",
    dialogOpen: true,
    alreadyCounted: false,
    seated: true,
    hasView: true,
    seenLive: true,
}

describe("gameOverCountStep", () => {
    it("counts a GAME_OVER seen live, from a seat, with the dialog open", () => {
        expect(gameOverCountStep(live)).toBe("count")
    })

    it("re-arms when the room is not at GAME_OVER", () => {
        expect(gameOverCountStep({ ...live, phase: "PLAYING" })).toBe("reset")
        expect(gameOverCountStep({ ...live, phase: null })).toBe("reset")
    })

    it("never counts a reload/rejoin into a finished room (no live event)", () => {
        expect(gameOverCountStep({ ...live, seenLive: false })).toBe("skip")
    })

    it("counts once: an already counted game is skipped", () => {
        expect(gameOverCountStep({ ...live, alreadyCounted: true })).toBe("skip")
    })

    it("waits for the dialog, a seat and a view", () => {
        expect(gameOverCountStep({ ...live, dialogOpen: false })).toBe("skip")
        expect(gameOverCountStep({ ...live, seated: false })).toBe("skip")
        expect(gameOverCountStep({ ...live, hasView: false })).toBe("skip")
    })
})
