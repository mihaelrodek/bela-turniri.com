import { describe, expect, it } from "vitest"
import type { Holiday } from "./holidayGreeting"
import { BUTTON_H, computeLayout, moonFor, scrimFor, type Insets, type Rect } from "./layout"
import { CHRISTMAS_TIMELINE, NEW_YEAR_TIMELINE, cue, settleTime } from "./scenes"

const NONE: Insets = { top: 0, right: 0, bottom: 0, left: 0 }

/** Viewports from the brief, with the insets a real device of that shape has. */
const SCREENS: { name: string; w: number; h: number; insets: Insets }[] = [
    { name: "360×640 Android", w: 360, h: 640, insets: { top: 24, right: 0, bottom: 0, left: 0 } },
    { name: "390×844 iPhone", w: 390, h: 844, insets: { top: 47, right: 0, bottom: 34, left: 0 } },
    { name: "844×390 iPhone landscape", w: 844, h: 390, insets: { top: 0, right: 47, bottom: 21, left: 47 } },
    { name: "768×1024 iPad", w: 768, h: 1024, insets: { top: 24, right: 0, bottom: 20, left: 0 } },
    { name: "1440×900 desktop", w: 1440, h: 900, insets: NONE },
]

/** The longest strings each occasion can show (four locales × both site names). */
const TEXTS: Record<Holiday, { title: string; body: string }[]> = {
    christmas: [
        { title: "Sretan Božić!", body: "Bela Turniri želi svim pripadnicima katoličke vjeroispovijesti sretan i blagoslovljen Božić." },
        { title: "Merry Christmas!", body: "Belot Games wishes all members of the Catholic faith a merry and blessed Christmas." },
        { title: "Vesel božič!", body: "Belot Games vsem pripadnikom katoliške vere želi vesel in blagoslovljen božič." },
        { title: "Srećan Božić!", body: "Belot Games želi svim pripadnicima katoličke veroispovesti srećan i blagosloven Božić." },
    ],
    newYear: [
        { title: "Sretna nova 2027. godina!", body: "Belot Games ti želi puno dobrih karata u novoj godini." },
        { title: "Srećna nova 2027. godina!", body: "Belot Games ti želi mnogo dobrih karata u novoj godini." },
        { title: "Happy New Year 2027!", body: "Belot Games wishes you plenty of good cards in the new year." },
        { title: "Srečno novo leto 2027!", body: "Belot Games ti želi veliko dobrih kart v novem letu." },
    ],
}

const EPS = 0.5

function inside(r: Rect, box: Rect): boolean {
    return r.x >= box.x - EPS && r.y >= box.y - EPS && r.x + r.w <= box.x + box.w + EPS && r.y + r.h <= box.y + box.h + EPS
}

function overlap(a: Rect, b: Rect): boolean {
    return a.x < b.x + b.w - EPS && b.x < a.x + a.w - EPS && a.y < b.y + b.h - EPS && b.y < a.y + a.h - EPS
}

describe("computeLayout", () => {
    for (const s of SCREENS) {
        for (const holiday of ["christmas", "newYear"] as const) {
            for (const text of TEXTS[holiday]) {
                it(`${holiday} on ${s.name}: "${text.title}"`, () => {
                    const L = computeLayout(holiday, s.w, s.h, s.insets, { titleChars: text.title.length, bodyChars: text.body.length })

                    // The safe area really is inside the viewport minus the insets.
                    expect(L.safe.x).toBeGreaterThanOrEqual(s.insets.left)
                    expect(L.safe.y).toBeGreaterThanOrEqual(s.insets.top)
                    expect(L.safe.x + L.safe.w).toBeLessThanOrEqual(s.w - s.insets.right)
                    expect(L.safe.y + L.safe.h).toBeLessThanOrEqual(s.h - s.insets.bottom)

                    const parts = { art: L.art, title: L.title, body: L.body, button: L.button }
                    for (const [name, r] of Object.entries(parts)) {
                        expect(r.w, name).toBeGreaterThan(0)
                        expect(r.h, name).toBeGreaterThan(0)
                        expect(inside(r, L.safe), `${name} inside the safe area`).toBe(true)
                    }
                    const names = Object.keys(parts) as (keyof typeof parts)[]
                    for (let i = 0; i < names.length; i++) {
                        for (let j = i + 1; j < names.length; j++) {
                            expect(overlap(parts[names[i]], parts[names[j]]), `${names[i]} × ${names[j]}`).toBe(false)
                        }
                    }

                    expect(L.button.h).toBe(BUTTON_H)
                    expect(L.button.w).toBeGreaterThanOrEqual(200)
                    expect(L.titleSize).toBeGreaterThanOrEqual(26)
                    expect(L.titleSize).toBeLessThanOrEqual(56)

                    if (holiday === "christmas") {
                        // The text sits on the scrim's full-strength zone, so it
                        // stays readable on the pale snow.
                        const scrim = scrimFor(L, s.w, s.h)
                        for (const [name, r] of [["title", L.title], ["body", L.body], ["button", L.button]] as const) {
                            expect(inside(r, scrim.rect), `${name} on the scrim`).toBe(true)
                        }
                        expect(scrim.from).toBeLessThan(scrim.full)
                        // The moon (with its bright halo) is in the sky, clear of text and scrim.
                        const moon = moonFor(L, s.w, s.h)
                        const halo = { x: moon.x - moon.r * 1.4, y: moon.y - moon.r * 1.4, w: moon.r * 2.8, h: moon.r * 2.8 }
                        expect(moon.r).toBeGreaterThanOrEqual(18)
                        expect(halo.x).toBeGreaterThanOrEqual(0)
                        expect(halo.y).toBeGreaterThanOrEqual(0)
                        expect(halo.x + halo.w).toBeLessThanOrEqual(s.w)
                        for (const r of [L.title, L.body, L.button]) expect(overlap(halo, r)).toBe(false)
                        if (scrim.axis === "y") expect(halo.y + halo.h).toBeLessThanOrEqual(scrim.from)
                        else expect(halo.x + halo.w).toBeLessThanOrEqual(scrim.from)
                        expect(L.yearSize).toBe(0)
                        expect(L.art.h).toBeGreaterThanOrEqual(150)
                        if (L.mode === "stack") expect(L.art.h).toBeLessThanOrEqual(s.h * 0.45 + EPS)
                        // The tree stands on the ground line.
                        expect(Math.abs(L.ground - (L.art.y + L.art.h))).toBeLessThan(EPS)
                    } else {
                        expect(L.yearSize).toBeGreaterThanOrEqual(72)
                        expect(L.yearSize).toBeLessThanOrEqual(180)
                        // Four numerals fit their box.
                        expect(L.art.w).toBeLessThanOrEqual(L.safe.w + EPS)
                    }
                })
            }
        }
    }

    it("puts the art beside the text on a short landscape phone", () => {
        const L = computeLayout("christmas", 844, 390, NONE, { titleChars: 16, bodyChars: 90 })
        expect(L.mode).toBe("side")
        expect(L.art.x + L.art.w).toBeLessThanOrEqual(L.column.x)
    })

    it("stacks on portrait phones and on desktop", () => {
        expect(computeLayout("christmas", 360, 640, NONE, { titleChars: 13, bodyChars: 90 }).mode).toBe("stack")
        expect(computeLayout("newYear", 1440, 900, NONE, { titleChars: 25, bodyChars: 55 }).mode).toBe("stack")
    })

    it("lets the New Year numerals grow to the cap on large screens", () => {
        expect(computeLayout("newYear", 1440, 900, NONE, { titleChars: 25, bodyChars: 55 }).yearSize).toBe(180)
        expect(computeLayout("newYear", 360, 640, NONE, { titleChars: 25, bodyChars: 55 }).yearSize).toBeGreaterThanOrEqual(96)
    })
})

describe("timelines", () => {
    for (const [name, tl] of [["christmas", CHRISTMAS_TIMELINE], ["newYear", NEW_YEAR_TIMELINE]] as const) {
        it(`${name}: cues are in start order, positive, and unique`, () => {
            for (let i = 1; i < tl.length; i++) expect(tl[i].start).toBeGreaterThanOrEqual(tl[i - 1].start)
            for (const c of tl) {
                expect(c.start).toBeGreaterThanOrEqual(0)
                expect(c.dur).toBeGreaterThan(0)
            }
            expect(new Set(tl.map((c) => c.id)).size).toBe(tl.length)
        })

        it(`${name}: the text comes in title → body → button, and the opening fits the brief`, () => {
            expect(cue(tl, "title").start).toBeLessThan(cue(tl, "body").start)
            expect(cue(tl, "body").start).toBeLessThan(cue(tl, "button").start)
            expect(settleTime(tl)).toBeGreaterThanOrEqual(3)
            expect(settleTime(tl)).toBeLessThanOrEqual(4.5)
        })
    }

    it("Christmas: tree before lights before star before title", () => {
        const tl = CHRISTMAS_TIMELINE
        expect(cue(tl, "tree").start).toBeLessThan(cue(tl, "lights").start)
        expect(cue(tl, "lights").start).toBeLessThan(cue(tl, "star").start)
        expect(cue(tl, "star").start).toBeLessThan(cue(tl, "title").start)
    })

    it("New Year: cannons, then rockets, then the year", () => {
        const tl = NEW_YEAR_TIMELINE
        expect(cue(tl, "cannons").start).toBeLessThan(cue(tl, "rockets").start)
        expect(cue(tl, "rockets").start).toBeLessThan(cue(tl, "year").start)
        expect(cue(tl, "year").start).toBeLessThan(cue(tl, "title").start)
    })

    it("Christmas: moon, forest and smoke are cued inside the opening", () => {
        const tl = CHRISTMAS_TIMELINE
        expect(cue(tl, "moon").start).toBeLessThan(cue(tl, "hills").start)
        expect(cue(tl, "forest").start).toBeGreaterThanOrEqual(cue(tl, "hills").start)
        expect(cue(tl, "smoke").start).toBeGreaterThan(cue(tl, "windows").start)
    })

    it("throws on an unknown cue", () => {
        expect(() => cue(CHRISTMAS_TIMELINE, "nope")).toThrow()
    })
})
