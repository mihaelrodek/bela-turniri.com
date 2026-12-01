import type { ManualDealInput } from "@bela/engine"

/* The deals the "Bodovanje" chapter shows and asks (2026-09-29). Data only,
   so ScoreViews.tsx exports nothing but components. */

export type ScoreExample =
    | { kind: "total" }
    | { kind: "deal"; line: string; deal: ManualDealInput }
    | { kind: "stiglja"; deal: ManualDealInput }

const STIGLJA: ManualDealInput = {
    caller: "us",
    cards: { us: 252, them: 0 },
    declarations: { us: [], them: [] },
    stiglja: "us",
}

export const SCORE_EXAMPLES: readonly ScoreExample[] = [
    { kind: "total" },
    {
        kind: "deal",
        line: "game.learn.score.ex.passed",
        deal: { caller: "us", cards: { us: 92, them: 70 }, declarations: { us: [], them: [] }, stiglja: null },
    },
    {
        kind: "deal",
        line: "game.learn.score.ex.equal",
        deal: { caller: "us", cards: { us: 81, them: 81 }, declarations: { us: [], them: [] }, stiglja: null },
    },
    {
        kind: "deal",
        line: "game.learn.score.ex.declaration",
        deal: { caller: "us", cards: { us: 74, them: 88 }, declarations: { us: [50], them: [] }, stiglja: null },
    },
    { kind: "stiglja", deal: STIGLJA },
]

export type ScoreQuestion =
    | { kind: "verdict"; intro: string; deal: ManualDealInput }
    | { kind: "written"; intro: string; deal: ManualDealInput }

export const SCORE_QUESTIONS: readonly ScoreQuestion[] = [
    {
        kind: "verdict",
        intro: "game.learn.score.q.fall",
        deal: { caller: "us", cards: { us: 78, them: 84 }, declarations: { us: [], them: [] }, stiglja: null },
    },
    {
        kind: "verdict",
        intro: "game.learn.score.q.declaration",
        deal: { caller: "us", cards: { us: 76, them: 86 }, declarations: { us: [20], them: [] }, stiglja: null },
    },
    { kind: "written", intro: "game.learn.score.q.stiglja", deal: STIGLJA },
]
