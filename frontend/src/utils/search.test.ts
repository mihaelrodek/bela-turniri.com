import { describe, expect, it } from "vitest"
import { foldText, matchesQuery, rankByQuery, searchScore } from "./search"

describe("foldText", () => {
    it("strips diacritics and case", () => {
        expect(foldText("KOŽINA I KUŠ")).toBe("kozina i kus")
        expect(foldText("Đakovo")).toBe("dakovo")
        expect(foldText("Čakovec – Šibenik")).toBe("cakovec sibenik")
        expect(foldText(null)).toBe("")
    })
})

describe("diacritics both ways", () => {
    it.each([
        ["Kozina", "KOŽINA I KUŠ"],
        ["kožina", "KOZINA I KUS"],
        ["cic", "ZOK I ČIČ"],
        ["čič", "ZOK I CIC"],
        ["cakovec", "Čakovec"],
        ["dakovo", "Đakovo"],
        ["djakovo", "Đakovo"],
        ["đakovo", "Dakovo"],
        ["sibenik", "Šibenik"],
        ["pavlinic", "PAVLINIĆ - JUNKOVIĆ"],
    ])("%s finds %s", (q, target) => {
        expect(matchesQuery(q, target)).toBe(true)
    })
})

describe("typos", () => {
    it.each([
        ["pavlnic", "PAVLINIĆ - JUNKOVIĆ"],
        ["pavlinci", "PAVLINIĆ - JUNKOVIĆ"],
        ["pavlinix", "PAVLINIĆ - JUNKOVIĆ"],
        ["pavllinic", "PAVLINIĆ - JUNKOVIĆ"],
        ["turnri", "Turnir Zagreb 2026"],
        ["zagrb turnir", "Turnir Zagreb 2026"],
    ])("%s finds %s", (q, target) => {
        expect(matchesQuery(q, target)).toBe(true)
    })

    it("allows two edits only for 8+ letters", () => {
        expect(matchesQuery("pavlnnic", "PAVLINIĆ")).toBe(true) // 8 letters, 1-2 edits
        expect(matchesQuery("pavlxxnic", "PAVLINIĆ")).toBe(true)
        expect(matchesQuery("zagxxb", "Zagreb")).toBe(false) // 6 letters, 2 edits
    })
})

describe("negatives", () => {
    it("short words stay exact", () => {
        expect(matchesQuery("zgx", "Zagreb")).toBe(false)
        expect(matchesQuery("ab", "Zagreb")).toBe(false)
    })
    it("one letter only starts a word", () => {
        expect(matchesQuery("z", "Zagreb")).toBe(true)
        expect(matchesQuery("g", "Zagreb")).toBe(false)
    })
    it("all words must match", () => {
        expect(matchesQuery("turnir split", "Turnir Zagreb")).toBe(false)
    })
    it("unrelated words do not match", () => {
        expect(matchesQuery("kovac", "PAVLINIĆ - JUNKOVIĆ")).toBe(false)
        expect(matchesQuery("osijek", "Turnir Zagreb")).toBe(false)
    })
    it("empty query matches everything, empty target nothing", () => {
        expect(matchesQuery("  ", "x")).toBe(true)
        expect(matchesQuery("abc", null)).toBe(false)
    })
})

describe("ranking", () => {
    it("exact beats fuzzy", () => {
        const exact = searchScore("turnir", "Turnir Zagreb") as number
        const fuzzy = searchScore("turnri", "Turnir Zagreb") as number
        expect(exact).toBeLessThan(fuzzy)
    })
    it("rankByQuery puts exact first and drops misses", () => {
        const items = ["Turnir Split", "Turnri Rijeka", "Kup Osijek", "Mali turnir"]
        expect(rankByQuery(items, "turnir", (s) => [s])).toEqual([
            "Turnir Split",
            "Mali turnir",
            "Turnri Rijeka",
        ])
    })
})
