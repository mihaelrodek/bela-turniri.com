import type { MatchDto } from "../types/round"
import type { TournamentDetails, TournamentFormat } from "../types/tournaments"

/* ──────────────────────────────────────────────────────────────────────────
   "Po grupama" (2026-12-12): the SPA mirror of the backend's
   `services/GroupStage.java` — only what the page shows before asking the
   server: the group tables and the limits of the start dialog. The draw, the
   schedule and the bracket are the server's. Keep `groupStandings` identical
   to `GroupStage.standings`.
   ────────────────────────────────────────────────────────────────────── */

/** Server limits (StartTournamentRequest / GroupStage.MAX_QUALIFIERS). */
const MAX_GROUPS = 16
const MAX_ADVANCE = 8
const MAX_QUALIFIERS = 32

/** Missing (old cached payload) = the format every tournament had: po kolima. */
export function formatOf(t: Pick<TournamentDetails, "format"> | null | undefined): TournamentFormat {
    return t?.format === "GROUPS" ? "GROUPS" : "ROUNDS"
}

/** "A", "B", … "Z", "AA" … */
export function groupLabel(groupNo: number): string {
    let out = ""
    let n = groupNo
    do {
        out = String.fromCharCode(65 + (n % 26)) + out
        n = Math.floor(n / 26) - 1
    } while (n >= 0)
    return out
}

/** A group needs two pairs. 0 = the format is not possible with this many pairs. */
export function maxGroupCount(pairCount: number): number {
    const max = Math.min(MAX_GROUPS, Math.floor(pairCount / 2))
    return max >= 2 ? max : 0
}

/** No more than the smallest group holds, and no more than the bracket takes. */
export function maxAdvance(pairCount: number, groupCount: number): number {
    if (groupCount < 2) return 0
    return Math.max(0, Math.min(MAX_ADVANCE, Math.floor(pairCount / groupCount), Math.floor(MAX_QUALIFIERS / groupCount)))
}

/** What a table reads from a match; null like undefined (local rows carry null scores). */
type GroupMatch = {
    [K in "pair1Id" | "pair2Id" | "winnerPairId" | "score1" | "score2" | "groupNo"]?: number | null
} & Pick<MatchDto, "status" | "kind">

export type GroupRow = {
    pairId: number
    played: number
    wins: number
    losses: number
    scored: number
    conceded: number
}

function isDecidedGroupMatch(m: GroupMatch): boolean {
    return m.kind === "GROUP" && m.status === "FINISHED" && !!m.pair1Id && !!m.pair2Id && !!m.winnerPairId
}

/** Point difference, then points scored. */
function byPoints(a: GroupRow, b: GroupRow): number {
    return (b.scored - b.conceded) - (a.scored - a.conceded) || b.scored - a.scored
}

function breakTie(tied: GroupRow[], decided: GroupMatch[]): GroupRow[] {
    if (tied.length <= 1) return tied
    const ids = new Set(tied.map((r) => r.pairId))
    // Wins in the matches of THIS circle only.
    const h2h = new Map<number, number>()
    ids.forEach((id) => h2h.set(id, 0))
    for (const m of decided) {
        if (ids.has(m.pair1Id!) && ids.has(m.pair2Id!)) h2h.set(m.winnerPairId!, (h2h.get(m.winnerPairId!) ?? 0) + 1)
    }
    const sorted = [...tied].sort((a, b) => h2h.get(b.pairId)! - h2h.get(a.pairId)!)
    const result: GroupRow[] = []
    let k = 0
    while (k < sorted.length) {
        let l = k + 1
        const wk = h2h.get(sorted[k].pairId)!
        while (l < sorted.length && h2h.get(sorted[l].pairId)! === wk) l++
        const block = sorted.slice(k, l)
        if (block.length === 1) result.push(block[0])
        else if (block.length === sorted.length) result.push(...block.sort(byPoints))
        else result.push(...breakTie(block, decided))
        k = l
    }
    return result
}

/**
 * The table of one group, best first: wins; among pairs level on wins the
 * wins in the matches between them (again on every smaller circle that
 * splits off); then the overall point difference, then points scored; then
 * the lower pair id. Only decided GROUP matches between two members count.
 */
export function groupStandings(members: number[], matches: GroupMatch[]): GroupRow[] {
    const ids = new Set(members)
    const decided = matches.filter((m) => isDecidedGroupMatch(m) && ids.has(m.pair1Id!) && ids.has(m.pair2Id!))
    const rows: GroupRow[] = [...members].sort((a, b) => a - b).map((id) => {
        const row: GroupRow = { pairId: id, played: 0, wins: 0, losses: 0, scored: 0, conceded: 0 }
        for (const m of decided) {
            const first = m.pair1Id === id
            if (!first && m.pair2Id !== id) continue
            row.played++
            if (m.winnerPairId === id) row.wins++
            if (m.score1 != null && m.score2 != null) {
                row.scored += first ? m.score1 : m.score2
                row.conceded += first ? m.score2 : m.score1
            }
        }
        row.losses = row.played - row.wins
        return row
    })
    // Array.prototype.sort is stable: pairs nothing separates stay in id order.
    rows.sort((a, b) => b.wins - a.wins)
    let i = 0
    while (i < rows.length) {
        let j = i + 1
        while (j < rows.length && rows[j].wins === rows[i].wins) j++
        if (j - i > 1) {
            const ordered = breakTie(rows.slice(i, j), decided)
            for (let k = 0; k < ordered.length; k++) rows[i + k] = ordered[k]
        }
        i = j
    }
    return rows
}

export type GroupTable = { groupNo: number; rows: GroupRow[] }

/** Every group's table, A first. Pairs without a group are in none. */
export function groupTables(
    pairs: { id: number; groupNo?: number | null }[],
    rounds: { matches: GroupMatch[] }[],
): GroupTable[] {
    const members = new Map<number, number[]>()
    const placed = new Set<number>()
    const add = (id: number, groupNo: number) => {
        if (placed.has(id)) return
        placed.add(id)
        const list = members.get(groupNo)
        if (list) list.push(id)
        else members.set(groupNo, [id])
    }
    for (const p of pairs) {
        if (p.groupNo != null) add(p.id, p.groupNo)
    }
    const matches = rounds.flatMap((r) => r.matches)
    // A hidden roster gives visitors no pair list: the group stamped on each
    // group match is then all there is, and it is enough.
    for (const m of matches) {
        if (m.kind !== "GROUP" || m.groupNo == null) continue
        if (m.pair1Id) add(m.pair1Id, m.groupNo)
        if (m.pair2Id) add(m.pair2Id, m.groupNo)
    }
    return [...members.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([groupNo, ids]) => ({ groupNo, rows: groupStandings(ids, matches) }))
}

/** A round of the group stage (every row a GROUP match). */
export function isGroupRound(r: { matches: Pick<MatchDto, "kind">[] }): boolean {
    return r.matches.length > 0 && r.matches.every((m) => m.kind === "GROUP")
}

/**
 * A fresh random draw for the board: shuffled, then dealt one at a time so
 * group sizes differ by at most one (the server's `GroupStage.assign` does
 * the same for pairs nobody placed). `random` is injectable for tests.
 */
export function shuffleIntoGroups(
    pairIds: number[],
    groupCount: number,
    random: () => number = Math.random,
): Map<number, number> {
    const order = [...pairIds]
    for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1))
        ;[order[i], order[j]] = [order[j], order[i]]
    }
    return new Map(order.map((id, i) => [id, i % groupCount]))
}

/**
 * True once every two pairs of a group that are still in play have a group
 * match and nobody in play is without a group — nothing is left for the
 * next matchday, so the organiser's next step is the knockout. The server decides the same way
 * (`GroupStage.nextMatchday` returns nothing).
 */
export function groupStagePlayedOut(
    pairs: { id: number; groupNo?: number | null; isEliminated?: boolean }[],
    rounds: { matches: GroupMatch[] }[],
): boolean {
    const drawn = new Set<string>()
    for (const r of rounds) {
        for (const m of r.matches) {
            if (m.kind !== "GROUP" || !m.pair1Id || !m.pair2Id) continue
            drawn.add(m.pair1Id < m.pair2Id ? `${m.pair1Id}:${m.pair2Id}` : `${m.pair2Id}:${m.pair1Id}`)
        }
    }
    const members = new Map<number, number[]>()
    for (const p of pairs) {
        if (p.isEliminated) continue
        // In play but in no group yet (added after the draw): the next
        // matchday gives it one, so the stage is not over.
        if (p.groupNo == null) return false
        const list = members.get(p.groupNo)
        if (list) list.push(p.id)
        else members.set(p.groupNo, [p.id])
    }
    // No pair list (a visitor of a hidden roster): the groups stamped on the
    // matches say who is in which.
    if (pairs.length === 0) {
        for (const g of groupTables([], rounds)) members.set(g.groupNo, g.rows.map((r) => r.pairId))
    }
    for (const ids of members.values()) {
        for (let i = 0; i < ids.length; i++) {
            for (let j = i + 1; j < ids.length; j++) {
                const a = Math.min(ids[i], ids[j]), b = Math.max(ids[i], ids[j])
                if (!drawn.has(`${a}:${b}`)) return false
            }
        }
    }
    return true
}

/* ───────────── knockout round one: the organiser's own bracket ───────────── */

type Seat = { pair1Id: number | null; pair2Id: number | null }

/** "A1", "D2": the group and the place a pair finished in. */
export function seedLabel(q: { groupNo: number; place: number }): string {
    return `${groupLabel(q.groupNo)}${q.place + 1}`
}

/** Tables of round one for this many qualifiers (the bracket is the next power of two). */
export function knockoutTableCount(qualifiers: number): number {
    let n = 1
    while (n < qualifiers) n *= 2
    return Math.max(1, n / 2)
}

/**
 * A random round one: every qualifier once, BYEs where the bracket has more
 * places than pairs. Two pairs of the same group are kept apart when the
 * numbers allow it (the best of a bounded number of shuffles — a draw that
 * cannot avoid it still returns). `random` is injectable for tests.
 */
export function randomKnockout(
    qualifiers: { pairId: number; groupNo: number }[],
    random: () => number = Math.random,
): Seat[] {
    const tables = knockoutTableCount(qualifiers.length)
    const byes = tables * 2 - qualifiers.length
    const groupOf = new Map(qualifiers.map((q) => [q.pairId, q.groupNo]))
    const shuffle = <T,>(list: T[]): T[] => {
        const out = [...list]
        for (let i = out.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1))
            ;[out[i], out[j]] = [out[j], out[i]]
        }
        return out
    }
    let best: Seat[] = []
    let bestClashes = Infinity
    for (let attempt = 0; attempt < 60 && bestClashes > 0; attempt++) {
        const order = shuffle(qualifiers.map((q) => q.pairId))
        const seats: Seat[] = []
        for (let i = 0; i < byes; i++) seats.push({ pair1Id: order[i], pair2Id: null })
        for (let i = byes; i + 1 < order.length; i += 2) seats.push({ pair1Id: order[i], pair2Id: order[i + 1] })
        const clashes = seats.filter((s) =>
            s.pair1Id != null && s.pair2Id != null && groupOf.get(s.pair1Id) === groupOf.get(s.pair2Id)).length
        if (clashes < bestClashes) {
            best = shuffle(seats)
            bestClashes = clashes
        }
    }
    return best
}

export type SeatSlot = { table: number; side: 1 | 2 }

/**
 * The bracket with the contents of two places exchanged (a pair with a pair,
 * or a pair into a BYE's empty place). Null when that would leave a table
 * with nobody — such a move is refused, not repaired.
 */
export function swapKnockoutSlots(seats: Seat[], a: SeatSlot, b: SeatSlot): Seat[] | null {
    const read = (s: SeatSlot) => (s.side === 1 ? seats[s.table]?.pair1Id : seats[s.table]?.pair2Id) ?? null
    const va = read(a), vb = read(b)
    const out = seats.map((s) => ({ ...s }))
    const write = (s: SeatSlot, v: number | null) => {
        if (s.side === 1) out[s.table].pair1Id = v
        else out[s.table].pair2Id = v
    }
    write(a, vb)
    write(b, va)
    if (out.some((s) => s.pair1Id == null && s.pair2Id == null)) return null
    return out
}

/* ───────────────────── where a "po grupama" tournament is ───────────────────── */

/** The four stations of the format, plus "done". */
export type GroupsPhase = "draw" | "groups" | "knockout" | "final" | "done"

/** A knockout round by its size; "final" also covers the round with the third-place match. */
export type KnockoutStage = "r32" | "r16" | "qf" | "sf" | "final"

/** i18n key of a knockout round's name ("Četvrtfinale" …). */
export const KNOCKOUT_STAGE_KEY: Record<KnockoutStage, string> = {
    r32: "tournament.knockout.stage.r32",
    r16: "tournament.knockout.stage.r16",
    qf: "tournament.knockout.stage.qf",
    sf: "tournament.knockout.stage.sf",
    final: "tournament.bracket.finalRoundTitle",
}

/** What a knockout round is, read from its tables (the bracket is a power of two, BYEs included). */
export function knockoutStageOf(r: { matches: Pick<MatchDto, "kind">[] }): KnockoutStage | null {
    if (r.matches.length === 0 || isGroupRound(r)) return null
    if (r.matches.some((m) => m.kind === "FINAL")) return "final"
    switch (r.matches.length) {
        case 1: return "final"
        case 2: return "sf"
        case 4: return "qf"
        case 8: return "r16"
        case 16: return "r32"
        default: return null
    }
}

/** Which station the tournament stands at. */
export function groupsPhaseOf(
    rounds: { matches: Pick<MatchDto, "kind">[] }[],
    finished: boolean,
): GroupsPhase {
    if (finished) return "done"
    if (rounds.length === 0) return "draw"
    if (rounds.every(isGroupRound)) return "groups"
    return knockoutStageOf(rounds[rounds.length - 1]) === "final" ? "final" : "knockout"
}

const NOBODY: ReadonlySet<number> = new Set()

/** Ids of the pairs that left the tournament ("Izbaci par"): they owe no more matches. */
export function withdrawnIds(pairs: { id?: number | null; withdrawnAt?: string | null }[]): Set<number> {
    const out = new Set<number>()
    for (const p of pairs) if (p.withdrawnAt && typeof p.id === "number") out.add(p.id)
    return out
}

/** Matchdays the group stage takes: the biggest group decides (n − 1, or n when n is odd), counting the pairs still in play. */
export function groupMatchdayTotal(tables: GroupTable[], out: ReadonlySet<number> = NOBODY): number {
    let total = 0
    for (const g of tables) {
        const n = g.rows.filter((r) => !out.has(r.pairId)).length
        if (n >= 2) total = Math.max(total, n % 2 === 0 ? n - 1 : n)
    }
    return total
}

/**
 * One group's matches decided / to play in all. A pair that left keeps the
 * matches it played but owes no more, so `total` is what was decided plus
 * what the pairs still in play owe each other — it reaches `played` exactly
 * when the group is played out.
 */
export function groupProgress(
    table: GroupTable,
    rounds: { matches: GroupMatch[] }[],
    out: ReadonlySet<number> = NOBODY,
): { played: number; total: number } {
    const ids = table.rows.map((r) => r.pairId)
    const inGroup = new Set(ids)
    const decided = new Set<string>()
    for (const r of rounds) {
        for (const m of r.matches) {
            if (!isDecidedGroupMatch(m)) continue
            const a = m.pair1Id as number, b = m.pair2Id as number
            if (!inGroup.has(a) || !inGroup.has(b)) continue
            decided.add(a < b ? `${a}:${b}` : `${b}:${a}`)
        }
    }
    const active = ids.filter((id) => !out.has(id))
    let owed = 0
    for (let i = 0; i < active.length; i++) {
        for (let j = i + 1; j < active.length; j++) {
            const a = Math.min(active[i], active[j]), b = Math.max(active[i], active[j])
            if (!decided.has(`${a}:${b}`)) owed++
        }
    }
    return { played: decided.size, total: decided.size + owed }
}

/** The whole group stage: the sum of `groupProgress` over the groups. */
export function groupStageProgress(
    tables: GroupTable[],
    rounds: { matches: GroupMatch[] }[],
    out: ReadonlySet<number> = NOBODY,
): { played: number; total: number } {
    let played = 0
    let total = 0
    for (const g of tables) {
        const p = groupProgress(g, rounds, out)
        played += p.played
        total += p.total
    }
    return { played, total }
}
