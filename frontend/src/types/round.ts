// src/api/rounds.ts
/** What a match is played for (2026-12-06); absent/null = an ordinary match. */
export type MatchKind = "FINAL" | "THIRD_PLACE" | "PLAYOFF" | "ROUND_ROBIN" | "GROUP"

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
    /** Final, third place, playoff for the final, round-robin or group-stage match; null = ordinary. */
    kind?: MatchKind | null
    /** A GROUP match only: its 0-based group (A = 0). Readable without the pair list. */
    groupNo?: number | null
}

/** One table of the knockout's round one ("po grupama"); a null side = BYE. */
export type KnockoutSeat = { pair1Id: number | null; pair2Id: number | null }

/** A pair that goes through from the groups; `place` is 0-based (0 = group winner). */
export type KnockoutQualifier = { pairId: number; name: string; groupNo: number; place: number }

/** `GET …/rounds/knockout-preview`: who goes through + the system's round one, in bracket order. */
export type KnockoutPreview = { qualifiers: KnockoutQualifier[]; pairs: KnockoutSeat[] }

export type RoundDto = {
    id: number
    number: number
    status: "IN_PROGRESS" | "COMPLETED"
    matches: MatchDto[]
}