import type { RewardType } from "../types/tournaments"

/* The organiser's cash box: what has been collected and what goes out.
   Pure arithmetic over the tournament's prices and the pair list, in cents so
   percentages of odd totals do not accumulate float noise. */

export type PrizeFundInput = {
    entryPrice?: number | null
    repassagePrice?: number | null
    repassageSecondPrice?: number | null
    rewardType?: RewardType | null
    rewardFirst?: number | null
    rewardSecond?: number | null
    rewardThird?: number | null
    /** Approved pairs with the entry fee marked paid / not marked. */
    paidPairs: number
    unpaidPairs: number
    /** Pairs that bought a life. */
    repassages: number
    /** Pairs that bought a second life. */
    secondRepassages: number
}

export type PrizeFund = {
    entry: number
    entryOutstanding: number
    repassage: number
    repassageSecond: number
    /** Collected so far. */
    total: number
    /** `total` plus the entry fees still owed. */
    expected: number
    /** Payouts for places 1–3 off `total`; null when no rewards are set. */
    payouts: [number, number, number] | null
    /** `total` minus the payouts; negative when the prizes exceed the fund. */
    remainder: number
}

const cents = (n?: number | null) => Math.round((n ?? 0) * 100)
const euros = (c: number) => c / 100

export function computePrizeFund(i: PrizeFundInput): PrizeFund {
    const entry = cents(i.entryPrice) * i.paidPairs
    const entryOutstanding = cents(i.entryPrice) * i.unpaidPairs
    const repassage = cents(i.repassagePrice) * i.repassages
    const repassageSecond = cents(i.repassageSecondPrice) * i.secondRepassages
    const total = entry + repassage + repassageSecond

    const rewards = [i.rewardFirst, i.rewardSecond, i.rewardThird]
    const payoutCents = !i.rewardType
        ? null
        : rewards.map((r) => (i.rewardType === "PERCENTAGE" ? Math.round((total * (r ?? 0)) / 100) : cents(r)))
    const paidOut = payoutCents ? payoutCents.reduce((a, b) => a + b, 0) : 0

    return {
        entry: euros(entry),
        entryOutstanding: euros(entryOutstanding),
        repassage: euros(repassage),
        repassageSecond: euros(repassageSecond),
        total: euros(total),
        expected: euros(total + entryOutstanding),
        payouts: payoutCents ? (payoutCents.map(euros) as [number, number, number]) : null,
        remainder: euros(total - paidOut),
    }
}
