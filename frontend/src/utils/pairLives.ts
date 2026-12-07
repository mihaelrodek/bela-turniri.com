import type { PairShort } from "../types/pairs"

/* Bought lives ("repasaž"). One per pair always; a second only when the
   tournament has a price for it. Mirrors RepassageService on the backend. */

/** Lives this pair has bought. Falls back to the legacy flag for rows cached before `extraLives`. */
export function livesOf(p: Pick<PairShort, "extraLife" | "extraLives">): number {
    return typeof p.extraLives === "number" ? p.extraLives : p.extraLife ? 1 : 0
}

/** How many lives one pair may buy in this tournament. */
export function maxLivesOf(t?: { repassageSecondPrice?: number | null } | null): number {
    return typeof t?.repassageSecondPrice === "number" ? 2 : 1
}
