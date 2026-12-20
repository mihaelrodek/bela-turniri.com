import { beforeEach, describe, expect, it } from "vitest"
import { t } from "../i18n"
import {
    activeHoliday,
    isGreetingRoute,
    isHolidaySeen,
    markHolidaySeen,
    occasionYear,
    pendingHoliday,
    resetHolidayMemoryForTests,
    type KeyValueStore,
} from "./holidayGreeting"

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
    const data = new Map<string, string>()
    return {
        data,
        getItem: (k) => data.get(k) ?? null,
        setItem: (k, v) => {
            data.set(k, v)
        },
    }
}

const throwingStore: KeyValueStore = {
    getItem: () => {
        throw new Error("SecurityError")
    },
    setItem: () => {
        throw new Error("QuotaExceededError")
    },
}

/** Local-time date, like the device sees it. */
const day = (y: number, m: number, d: number, hour = 12) => new Date(y, m - 1, d, hour)

beforeEach(() => resetHolidayMemoryForTests())

describe("activeHoliday", () => {
    it("is Christmas on 25 December only", () => {
        expect(activeHoliday(day(2026, 12, 24, 23))).toBeNull()
        expect(activeHoliday(day(2026, 12, 25, 0))).toBe("christmas")
        expect(activeHoliday(day(2026, 12, 25, 23))).toBe("christmas")
        expect(activeHoliday(day(2026, 12, 26, 0))).toBeNull()
    })

    it("is New Year on 1 January only", () => {
        expect(activeHoliday(day(2026, 12, 31, 23))).toBeNull()
        expect(activeHoliday(day(2027, 1, 1, 0))).toBe("newYear")
        expect(activeHoliday(day(2027, 1, 2, 0))).toBeNull()
    })

    it("is nothing on an ordinary day", () => {
        expect(activeHoliday(day(2026, 12, 2))).toBeNull()
        expect(activeHoliday(day(2027, 7, 1))).toBeNull()
    })
})

describe("occasionYear and the New Year title", () => {
    it("uses the current year on the day itself", () => {
        expect(occasionYear("newYear", day(2027, 1, 1))).toBe(2027)
        expect(occasionYear("christmas", day(2026, 12, 25))).toBe(2026)
    })

    it("names the coming year when New Year is forced in December", () => {
        expect(occasionYear("newYear", day(2026, 12, 2))).toBe(2027)
    })

    it("puts the year into the Croatian title", () => {
        const year = occasionYear("newYear", day(2027, 1, 1))
        expect(t("common.holiday.newYear.title", { year })).toBe("Sretna nova 2027. godina!")
        expect(t("common.holiday.christmas.body", { site: "Bela Turniri" })).toContain("Bela Turniri želi")
    })
})

describe("seen-state", () => {
    it("shows once per occasion per year, then never again that year", () => {
        const store = memoryStore()
        expect(pendingHoliday(day(2026, 12, 25), store)).toEqual({ holiday: "christmas", year: 2026 })
        markHolidaySeen("christmas", 2026, store)
        resetHolidayMemoryForTests() // a later page load: only storage remembers
        expect(pendingHoliday(day(2026, 12, 25, 20), store)).toBeNull()
        expect(JSON.parse(store.data.get("bela:holiday:v1") ?? "{}")).toEqual({ christmas: 2026 })
    })

    it("comes back the next year and keeps the occasions apart", () => {
        const store = memoryStore()
        markHolidaySeen("christmas", 2026, store)
        markHolidaySeen("newYear", 2027, store)
        resetHolidayMemoryForTests()
        expect(isHolidaySeen("christmas", 2026, store)).toBe(true)
        expect(isHolidaySeen("newYear", 2027, store)).toBe(true)
        expect(pendingHoliday(day(2027, 12, 25), store)).toEqual({ holiday: "christmas", year: 2027 })
        expect(pendingHoliday(day(2028, 1, 1), store)).toEqual({ holiday: "newYear", year: 2028 })
    })

    it("New Year seen does not hide Christmas", () => {
        const store = memoryStore()
        markHolidaySeen("newYear", 2026, store)
        resetHolidayMemoryForTests()
        expect(pendingHoliday(day(2026, 12, 25), store)).toEqual({ holiday: "christmas", year: 2026 })
    })

    it("ignores a corrupt stored value", () => {
        const store = memoryStore()
        store.setItem("bela:holiday:v1", "{not json")
        expect(pendingHoliday(day(2026, 12, 25), store)).toEqual({ holiday: "christmas", year: 2026 })
        markHolidaySeen("christmas", 2026, store)
        expect(JSON.parse(store.data.get("bela:holiday:v1") ?? "{}")).toEqual({ christmas: 2026 })
    })
})

describe("force flag", () => {
    it("shows the forced occasion on any date, seen or not", () => {
        const store = memoryStore()
        store.setItem("bela:holiday:force", "newYear")
        markHolidaySeen("newYear", 2027, store)
        resetHolidayMemoryForTests() // a fresh page load
        expect(pendingHoliday(day(2026, 12, 2), store)).toEqual({ holiday: "newYear", year: 2027 })
    })

    it("wins over the real occasion of the day", () => {
        const store = memoryStore()
        store.setItem("bela:holiday:force", "christmas")
        expect(pendingHoliday(day(2027, 1, 1), store)).toEqual({ holiday: "christmas", year: 2027 })
    })

    it("still shows only once per page load", () => {
        const store = memoryStore()
        store.setItem("bela:holiday:force", "christmas")
        markHolidaySeen("christmas", 2026, store)
        expect(pendingHoliday(day(2026, 7, 1), store)).toBeNull()
    })

    it("ignores an unknown value", () => {
        const store = memoryStore()
        store.setItem("bela:holiday:force", "easter")
        expect(pendingHoliday(day(2026, 7, 1), store)).toBeNull()
    })
})

describe("storage unavailable", () => {
    it("still shows the greeting, at most once per page load", () => {
        expect(pendingHoliday(day(2026, 12, 25), throwingStore)).toEqual({ holiday: "christmas", year: 2026 })
        expect(() => markHolidaySeen("christmas", 2026, throwingStore)).not.toThrow()
        expect(pendingHoliday(day(2026, 12, 25), throwingStore)).toBeNull()
    })

    it("works with no storage at all", () => {
        expect(pendingHoliday(day(2027, 1, 1), null)).toEqual({ holiday: "newYear", year: 2027 })
        markHolidaySeen("newYear", 2027, null)
        expect(pendingHoliday(day(2027, 1, 1), null)).toBeNull()
    })
})

describe("isGreetingRoute", () => {
    it("skips the game table and the sign-in / sign-up forms", () => {
        expect(isGreetingRoute("/igra/soba/abc123")).toBe(false)
        expect(isGreetingRoute("/prijava")).toBe(false)
        expect(isGreetingRoute("/registracija")).toBe(false)
        expect(isGreetingRoute("/zaboravljena-lozinka")).toBe(false)
        expect(isGreetingRoute("/racun/akcija")).toBe(false)
    })

    it("allows the home page, the lobby and tournament pages", () => {
        expect(isGreetingRoute("/")).toBe(true)
        expect(isGreetingRoute("/igra")).toBe(true)
        expect(isGreetingRoute("/turniri/zimski-kup")).toBe(true)
    })
})
