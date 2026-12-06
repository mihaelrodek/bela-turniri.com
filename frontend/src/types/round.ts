// src/api/rounds.ts
/** What a match is played for (2026-12-06); absent/null = an ordinary match. */
export type MatchKind = "FINAL" | "THIRD_PLACE" | "PLAYOFF" | "ROUND_ROBIN"

export type MatchDto = {
    id: number
    tableNo: number
    pair1Id?: number
    pair1Name?: string
    pair2Id?: number
    pair2Name?: string
    score1?: number
    score2?: number
    winnerPairId?: number
    status: "SCHEDULED" | "FINISHED"
    /** ISO timestamp set when the bartender marks the drinks bill paid. */
    paidAt?: string | null
    /** True when the table has drinks on its bill (null/absent: unknown). */
    hasDrinks?: boolean | null
    /** Final, third place, playoff for the final, or round-robin match; null = ordinary. */
    kind?: MatchKind | null
}

export type RoundDto = {
    id: number
    number: number
    status: "IN_PROGRESS" | "COMPLETED"
    matches: MatchDto[]
}