import type { Card } from "@bela/engine"

/* The hands the "Zvanje aduta" chapter shows and asks (2026-09-29). Data
   only, so BidViews.tsx exports nothing but components. */

export interface BidPosition {
    hand: readonly Card[]
    passed: 0 | 1 | 2 | 3
}

export const BID_EXAMPLES: readonly BidPosition[] = [
    { hand: ["JKARA", "9KARA", "KKARA", "APIK", "8HERC", "7TREF"], passed: 0 },
    { hand: ["JTREF", "QTREF", "8TREF", "7TREF", "AKARA", "9HERC"], passed: 0 },
    { hand: ["7HERC", "QHERC", "8PIK", "KPIK", "10KARA", "8TREF"], passed: 1 },
    { hand: ["9HERC", "KHERC", "8HERC", "7PIK", "QKARA", "7TREF"], passed: 3 },
]

export const BID_TASKS: readonly (BidPosition & { intro: string })[] = [
    { intro: "game.learn.bid.step.first", hand: ["JHERC", "9HERC", "AHERC", "7PIK", "8KARA", "7TREF"], passed: 0 },
    { intro: "game.learn.bid.step.weak", hand: ["7HERC", "8HERC", "7PIK", "QKARA", "8TREF", "KTREF"], passed: 1 },
    { intro: "game.learn.bid.step.forced", hand: ["JPIK", "8PIK", "7PIK", "8HERC", "QKARA", "7TREF"], passed: 3 },
]
