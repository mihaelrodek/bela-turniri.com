import { describe, expect, it } from "vitest"
import { liveEntryFor, type EntryState } from "./entryState"
import type { BlokRound } from "./types"

const round = (id: string) => ({ id, caller: "us" }) as BlokRound

describe("liveEntryFor", () => {
    const rounds = [round("a"), round("b")]

    it("keeps an edit whose deal still exists (same reference)", () => {
        const entry: EntryState = { mode: "edit", round: round("b") }
        expect(liveEntryFor(entry, rounds)).toBe(entry)
    })

    it("closes an edit whose deal is gone", () => {
        expect(liveEntryFor({ mode: "edit", round: round("gone") }, rounds)).toEqual({ mode: "closed" })
    })

    it("closes an edit when the game has no deals left", () => {
        expect(liveEntryFor({ mode: "edit", round: round("a") }, [])).toEqual({ mode: "closed" })
    })

    it("passes add and closed through untouched", () => {
        const add: EntryState = { mode: "add", caller: "them" }
        const closed: EntryState = { mode: "closed" }
        expect(liveEntryFor(add, [])).toBe(add)
        expect(liveEntryFor(closed, rounds)).toBe(closed)
    })
})
