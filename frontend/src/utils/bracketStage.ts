import type { MatchDto, MatchKind } from "../types/round"

/* ──────────────────────────────────────────────────────────────────────────
   End of the bracket (2026-12-06): what a match is played for, and the SPA
   mirror of the backend's `services/BracketStage.java` rules the UI needs
   to know before asking the server — which losses may still buy a life
   ("Repasaž do"), and whether an open round still blocks "Završi turnir".
   Keep the life rule identical to `BracketStage.lifeRefusal`.
   ────────────────────────────────────────────────────────────────────── */

/** The minimum a rule here reads from a round. */
type StageMatch = Pick<MatchDto, "pair1Id" | "pair2Id" | "winnerPairId" | "status" | "kind">
type StageRound = { number: number; matches: StageMatch[] }

export type RepassageUntil = "FINALS" | "SEMIFINALS" | "FIRST_ROUND"

/** i18n key of the row label per kind. */
export const MATCH_KIND_KEY: Record<MatchKind, string> = {
    FINAL: "tournament.bracket.kind.FINAL",
    THIRD_PLACE: "tournament.bracket.kind.THIRD_PLACE",
    PLAYOFF: "tournament.bracket.kind.PLAYOFF",
    ROUND_ROBIN: "tournament.bracket.kind.ROUND_ROBIN",
    GROUP: "tournament.bracket.kind.GROUP",
}

/** Third-place, round-robin and group-stage results are never a win or loss on the pair. */
export function skipsPairStats(kind: MatchKind | null | undefined): boolean {
    return kind === "THIRD_PLACE" || kind === "ROUND_ROBIN" || kind === "GROUP"
}

/** A round holding the final is headed "Finale" instead of "Runda N". */
export function isFinalRound(r: { matches: Pick<MatchDto, "kind">[] }): boolean {
    return r.matches.some((m) => m.kind === "FINAL")
}

function isDecidedTwoPair(m: StageMatch): boolean {
    return m.status === "FINISHED" && !!m.pair1Id && !!m.pair2Id && !!m.winnerPairId
}

function loserOf(m: StageMatch): number | null {
    if (!isDecidedTwoPair(m)) return null
    return m.winnerPairId === m.pair1Id ? m.pair2Id! : m.pair1Id!
}

/** Round number of each pair's last COUNTED loss (third place / round robin excluded). */
export function lastLossRoundByPair(rounds: StageRound[]): Map<number, number> {
    const map = new Map<number, number>()
    for (const r of rounds) {
        for (const m of r.matches) {
            if (skipsPairStats(m.kind)) continue
            const loser = loserOf(m)
            if (loser == null) continue
            if (r.number > (map.get(loser) ?? 0)) map.set(loser, r.number)
        }
    }
    return map
}

function participants(r: StageRound): number {
    const ids = new Set<number>()
    for (const m of r.matches) {
        if (m.pair1Id) ids.add(m.pair1Id)
        if (m.pair2Id) ids.add(m.pair2Id)
    }
    return ids.size
}

/**
 * May "Repasaž do" still sell this pair a life for its last loss? Only the
 * STAGE rule — the caller keeps the one-loss / no-life-yet / next-round
 * checks. Mirrors `BracketStage.lifeRefusal`:
 *   - never for a loss in the final (a FINAL match, or a loss that left only
 *     that match's winner active);
 *   - FIRST_ROUND: only a loss in round 1;
 *   - SEMIFINALS: not a loss in a round with four or fewer pairs in it;
 *   - FINALS / null: nothing more.
 *
 * @param activeIds pairs not eliminated now (the buyer excluded)
 */
export function stageAllowsLife(
    until: RepassageUntil | string | null | undefined,
    pairId: number,
    rounds: StageRound[],
    activeIds: ReadonlySet<number>,
): boolean {
    const lossRound = lastLossRoundByPair(rounds).get(pairId)
    if (!lossRound) return true // no counted loss: other rules decide
    const round = rounds.find((r) => r.number === lossRound)
    if (!round) return true
    const lossMatch = round.matches.find((m) =>
        !skipsPairStats(m.kind) && loserOf(m) === pairId)
    if (!lossMatch) return true

    const others = [...activeIds].filter((id) => id !== pairId)
    const finalLoss = lossMatch.kind === "FINAL"
        || (others.length === 1 && others[0] === lossMatch.winnerPairId)
    if (finalLoss) return false
    if (until === "FIRST_ROUND") return lossRound === 1
    if (until === "SEMIFINALS") return participants(round) > 4
    return true
}

/**
 * Does this round still block "Završi turnir"? A round blocks while any
 * of its real matches is undecided — except a third-place match: the
 * tournament can be closed as soon as the final is decided, and the
 * third-place result can still be entered afterwards (it then fills 3rd).
 */
export function roundBlocksTournamentFinish(r: { status: string; matches: StageMatch[] }): boolean {
    if (r.status === "COMPLETED") return false
    return r.matches.some((m) => {
        if (!m.pair1Id || !m.pair2Id) return false // BYE
        if (m.kind === "THIRD_PLACE") return false
        return !(m.status === "FINISHED" && !!m.winnerPairId)
    })
}
