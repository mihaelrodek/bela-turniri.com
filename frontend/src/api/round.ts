import {http} from "./http"
import { t } from "../i18n"
import type { RoundDto, MatchDto, KnockoutPreview, KnockoutSeat } from "../types/round"

/**
 * `opts.silent` suppresses the interceptor's error toast — used by the
 * background live-poll on the tournament page, where a transient network
 * blip should not throw a red toast over whatever the user is reading.
 */
export async function fetchRounds(uuid: string, opts?: { silent?: boolean }): Promise<RoundDto[]> {
    const { data } = await http.get<RoundDto[]>(`/tournaments/${uuid}/rounds`, { silent: opts?.silent })
    return data
}

/** The organiser's choice when exactly three pairs are left (2026-12-06). */
export type ThreePairsChoice = {
    threePairs: "ROUND_ROBIN" | "BYE_TO_FINAL"
    /** BYE_TO_FINAL only: the pair sent straight to the final; null = fair draw. */
    byePairId?: number | null
}

/**
 * Automatic draw. With three active pairs the server answers 409
 * `THREE_PAIRS_CHOICE_REQUIRED` unless `choice` is sent; that 409 is left
 * to the caller (silent here), which opens the choice dialog — every other
 * 409 the caller must toast itself.
 */
export async function drawRound(
    uuid: string,
    choice?: ThreePairsChoice,
    /** "Po grupama", the draw that starts the knockout: the organiser's own
     *  round one in bracket order. A 400 `KNOCKOUT_INVALID` (the tables moved
     *  since the board was opened) is then left to the caller as well. */
    knockout?: KnockoutSeat[],
): Promise<RoundDto> {
    const { data } = await http.post<RoundDto>(
        `/tournaments/${uuid}/rounds/draw`,
        { ...(choice ?? {}), ...(knockout ? { knockout } : {}) },
        { silentErrorStatuses: knockout ? [400, 409] : [409] },
    )
    return data
}

/** "Po grupama": who goes through and the round one the system proposes. Organiser only. */
export async function fetchKnockoutPreview(uuid: string): Promise<KnockoutPreview> {
    const { data } = await http.get<KnockoutPreview>(
        `/tournaments/${uuid}/rounds/knockout-preview`,
        { silentErrorStatuses: true },
    )
    return data
}

/**
 * "Po grupama": store who plays in which group (0-based) and draw the first
 * matchday. Allowed only while no round exists; 409s (`GROUPS_ALREADY_DRAWN`,
 * `GROUPS_TOO_FEW_PAIRS`, `GROUPS_ADVANCE_TOO_MANY`) are left to the caller.
 */
export async function confirmGroups(
    uuid: string,
    assignments: { pairId: number; groupNo: number }[],
): Promise<RoundDto> {
    const { data } = await http.post<RoundDto>(
        `/tournaments/${uuid}/rounds/groups`,
        { assignments },
        { silentErrorStatuses: [409] },
    )
    return data
}

/** One entry in the manual round body — pair2Id null means BYE. */
export type ManualMatchInput = {
    pair1Id: number
    pair2Id: number | null
    tableNo: number
}

/**
 * Manual round generation — bypasses the random pairing logic by sending
 * the exact list of matches the organiser wants. Used in the late stage
 * of a small bracket where auto-draw doesn't pair the way the organiser
 * wants. Backend validates the request and returns 400 with a
 * descriptive message if any pair is already eliminated, appears twice,
 * or doesn't belong to this tournament.
 */
export async function drawManualRound(
    uuid: string,
    matches: ManualMatchInput[],
): Promise<RoundDto> {
    const { data } = await http.post<RoundDto>(
        `/tournaments/${uuid}/rounds/manual`,
        { matches },
        { successMessage: t("common.toast.roundGenerated") },
    )
    return data
}

/**
 * A match result. Either exact scores, or (`winnerOnly`) just the winning
 * pair: the server then ignores and nulls the scores, `winnerPairId` null
 * clears the result. On the override endpoint `winnerPairId` must be set.
 */
export type MatchResultBody = {
    score1: number | null
    score2: number | null
    winnerOnly?: boolean
    winnerPairId?: number | null
}

/**
 * `opts.silent` suppresses both the success and the error toast. The
 * "finish whole round" action saves every table in one go and would
 * otherwise stack one toast per match; it reports a single summary itself.
 *
 * `opts.opId` is the offline queue's operation id. It travels as
 * `X-Client-Op-Id`, and the backend applies a given id exactly once — which
 * is what makes replaying a score typed during a Wi-Fi outage safe. The
 * header is set per request rather than in an interceptor because
 * `api/http.ts` is shared by every call and most of them are not queued.
 */
export async function updateMatchScore(
    uuid: string,
    roundId: number,
    matchId: number,
    body: MatchResultBody,
    opts?: { silent?: boolean; opId?: string }
): Promise<MatchDto> {
    const { data } = await http.put<MatchDto>(
        `/tournaments/${uuid}/rounds/${roundId}/matches/${matchId}`,
        body,
        {
            silent: opts?.silent,
            ...(opts?.opId ? { headers: { "X-Client-Op-Id": opts.opId } } : {}),
        }
    )
    return data
}

/** Deletes the round with its matches. One call (2026-12-06): this used to try
 *  `DELETE …/rounds/{id}` first, a route the backend never had, so every reset
 *  toasted "Nije pronađeno." before the real request succeeded. */
export async function hardResetRound(uuid: string, roundId: number): Promise<void> {
    await http.delete(`/tournaments/${uuid}/rounds/${roundId}/matches`)
}

/**
 * Closes a round. This is the ONLY toast the "Završi rundu" flow shows —
 * the per-match score saves it runs first are all `silent`.
 */
export async function finishRound(tournamentUuid: string, roundId: number): Promise<RoundDto> {
    const { data } = await http.put<RoundDto>(
        `/tournaments/${tournamentUuid}/rounds/${roundId}/finish`,
        undefined,
        { successMessage: t("common.toast.roundFinished") },
    )
    return data
}

export async function overrideMatchScore(
    uuid: string,
    roundId: number,
    matchId: number,
    payload: MatchResultBody
): Promise<RoundDto> {
    const res = await http.patch<RoundDto>(
        `/tournaments/${uuid}/rounds/${roundId}/matches/${matchId}/override-score`,
        payload
    )
    return res.data
}