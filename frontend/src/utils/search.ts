/**
 * One forgiving search rule for every tournament / pair search box.
 *
 * Folding: lower-case, diacritics stripped (č/ć → c, š → s, ž → z, đ → d,
 * plus "dj" → "d" so "djakovo" and "dakovo" both find "Đakovo"), anything
 * that is not a letter or digit becomes a space. Query and target are folded
 * the same way, so typing the diacritic also finds the plain spelling.
 *
 * Matching: the query is split into words and EVERY word has to match.
 * A word matches when, in order of quality,
 *   - it starts a word of the target            (score 0)
 *   - it is a substring of the target           (score 1)
 *   - it is within edit distance 1 (4–7 letters) or 2 (8+ letters) of the
 *     start of a target word — a missed, extra, swapped or wrong letter
 *                                                (score 2 + distance)
 * Words of 1–3 letters never go fuzzy; a 1-letter word must start a word.
 * Lower total score = better, so exact hits rank above typo hits.
 */

/** Folds text for comparison: see the file comment. */
export function foldText(v: string | null | undefined): string {
    return (v ?? "")
        .toLowerCase()
        .replace(/đ/g, "d")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/dj/g, "d")
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
}

/** Largest edit distance tolerated for a query word of this length. */
function allowedDistance(len: number): number {
    if (len >= 8) return 2
    if (len >= 4) return 1
    return 0
}

/** Optimal string alignment distance (insert, delete, replace, swap of neighbours). */
function editDistance(a: string, b: string): number {
    const n = a.length
    const m = b.length
    if (n === 0) return m
    if (m === 0) return n
    let prev2: number[] = []
    let prev: number[] = Array.from({ length: m + 1 }, (_, j) => j)
    for (let i = 1; i <= n; i++) {
        const cur: number[] = [i]
        for (let j = 1; j <= m; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1
            let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
                v = Math.min(v, prev2[j - 2] + 1)
            }
            cur[j] = v
        }
        prev2 = prev
        prev = cur
    }
    return prev[m]
}

/** Score of one folded query word against a folded target, or null. */
function wordScore(word: string, target: string, targetWords: string[]): number | null {
    if (targetWords.some((tw) => tw.startsWith(word))) return 0
    if (word.length === 1) return null
    if (target.includes(word)) return 1
    const maxD = allowedDistance(word.length)
    if (maxD === 0) return null
    let best: number | null = null
    for (const tw of targetWords) {
        for (let len = word.length - maxD; len <= word.length + maxD; len++) {
            if (len < 1 || len > tw.length) continue
            const d = editDistance(word, tw.slice(0, len))
            if (d <= maxD && (best === null || d < best)) best = d
        }
    }
    return best === null ? null : 2 + best
}

/**
 * Lower is better, null = no match. An empty query matches everything
 * with score 0. Fields are joined, so words may match across fields
 * (name + location).
 */
export function searchScore(query: string, ...fields: Array<string | null | undefined>): number | null {
    const words = foldText(query).split(" ").filter(Boolean)
    if (words.length === 0) return 0
    const target = fields.map(foldText).filter(Boolean).join(" ")
    if (!target) return null
    const targetWords = target.split(" ")
    let total = 0
    for (const w of words) {
        const s = wordScore(w, target, targetWords)
        if (s === null) return null
        total += s
    }
    return total
}

export function matchesQuery(query: string, ...fields: Array<string | null | undefined>): boolean {
    return searchScore(query, ...fields) !== null
}

/** Filters by the query and, while a query is typed, orders best match first (stable). */
export function rankByQuery<T>(
    items: readonly T[],
    query: string,
    fields: (item: T) => Array<string | null | undefined>,
): T[] {
    if (foldText(query) === "") return items.slice()
    const scored: Array<{ item: T; score: number; idx: number }> = []
    items.forEach((item, idx) => {
        const score = searchScore(query, ...fields(item))
        if (score !== null) scored.push({ item, score, idx })
    })
    scored.sort((a, b) => a.score - b.score || a.idx - b.idx)
    return scored.map((s) => s.item)
}
