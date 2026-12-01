/* The deal/game state machine — README §1.2, §1.5, §1.6, §1.7.

   `reduce` is pure: it always returns a brand new state object and never
   mutates the one it was given (arrays and records that change are copied,
   untouched ones are shared). Illegal input throws EngineError. */

import type {
    Card,
    Declaration,
    GameAction,
    GameConfig,
    GameEvent,
    GameState,
    RngState,
    Seat,
    Suit,
    Team,
    TrickCard,
} from "./types"
import { DEFAULT_GAME_END_RULE, QUICK_MAX_DEALS, SEATS, SUITS, EngineError, isQuickGame } from "./types"
import { cardRank, cardSuit, fullDeck, sortHand } from "./cards"
import { createRng, nextInt, shuffle } from "./rng"
import { nextSeat, seatFrom, teamOf } from "./seats"
import { isForcedBid, legalMoves, trickPoints, trickWinner } from "./rules"
import { declarationsScoringTeam, findDeclarations } from "./declarations"
import { provisionalDealPoints, scoreDeal } from "./scoring"

const EMPTY_DECLARATIONS = (): Record<Seat, Declaration[]> => ({ 0: [], 1: [], 2: [], 3: [] })
/** Everybody declares unless they say otherwise (README §1.4). */
const ALL_DECLARING = (): Record<Seat, boolean> => ({ 0: true, 1: true, 2: true, 3: true })

function emptyHands(): Record<Seat, Card[]> {
    return { 0: [], 1: [], 2: [], 3: [] }
}

/** Shuffle and hand out 3+3 starting at next(dealer); the last 8 cards wait in the stock. */
function dealSix(
    rng: RngState,
    dealer: Seat,
): { hands: Record<Seat, Card[]>; stock: Card[]; rng: RngState } {
    const shuffled = shuffle(fullDeck(), rng)
    const deck = shuffled.items
    const hands = emptyHands()
    let i = 0
    for (let round = 0; round < 2; round++) {
        for (let step = 0; step < 4; step++) {
            const seat = seatFrom(dealer + 1 + step)
            for (let c = 0; c < 3; c++) {
                hands[seat].push(deck[i] as Card)
                i++
            }
        }
    }
    for (const seat of SEATS) hands[seat] = sortHand(hands[seat])
    return { hands, stock: deck.slice(i), rng: shuffled.rng }
}

/** The second round: 2 cards each from the stock, again starting at next(dealer). */
function dealStock(
    hands: Record<Seat, Card[]>,
    stock: readonly Card[],
    dealer: Seat,
): Record<Seat, Card[]> {
    const out = emptyHands()
    let i = 0
    for (const seat of SEATS) out[seat] = hands[seat].slice()
    for (let step = 0; step < 4; step++) {
        const seat = seatFrom(dealer + 1 + step)
        for (let c = 0; c < 2; c++) {
            out[seat].push(stock[i] as Card)
            i++
        }
    }
    for (const seat of SEATS) out[seat] = sortHand(out[seat])
    return out
}

/** A belot is a complete suit in one eight-card hand. Check in dealing order
 * so even the astronomically rarer case of several complete suits has one
 * deterministic winner: the first player after the dealer. */
export function findBelot(hands: Record<Seat, Card[]>, dealer: Seat): { seat: Seat; suit: Suit } | null {
    for (let step = 0; step < 4; step++) {
        const seat = seatFrom(dealer + 1 + step)
        const hand = hands[seat]
        const first = hand[0]
        if (hand.length !== 8 || first === undefined) continue
        const suit = cardSuit(first)
        if (hand.every((card) => cardSuit(card) === suit)) return { seat, suit }
    }
    return null
}

function startDeal(
    base: Pick<GameState, "config" | "score" | "history">,
    dealNo: number,
    dealer: Seat,
    rng: RngState,
): GameState {
    const dealt = dealSix(rng, dealer)
    const opener = nextSeat(dealer)
    return {
        config: base.config,
        dealNo,
        dealer,
        phase: "BIDDING",
        hands: dealt.hands,
        stock: dealt.stock,
        bidding: { turn: opener, passes: [], trump: null, caller: null },
        trick: { leader: opener, turn: opener, cards: [] },
        tricksWon: { A: [], B: [] },
        declarations: EMPTY_DECLARATIONS(),
        declaring: ALL_DECLARING(),
        declarationsScoringTeam: null,
        belaDeclared: null,
        belotSeat: null,
        belaRefused: null,
        dealScore: null,
        score: base.score,
        history: base.history,
        rng: dealt.rng,
        winner: null,
    }
}

/**
 * The `dosta` race, asked at THIS instant of the deal (README §1.7).
 *
 * "Dosta" is "tko prvi dođe do 1001": the game is over the moment a team's
 * total — its running score plus what it has provably collected in the deal
 * in progress (`provisionalDealPoints`) — reaches the target. The rest of the
 * deal is not played, and neither is the rest of the trick: the cards go down.
 *
 * Three consequences, all deliberate:
 *   • **No pass/fall.** The race is decided at the instant of the crossing,
 *     and a fall is only decided at settlement. A pair that called, crossed
 *     the target and would have fallen has already won — the fall never
 *     happens, because the deal never ends.
 *   • **Both sides are booked raw.** Whatever the other team collected in the
 *     unfinished deal is theirs too; nothing is redistributed. Which is why
 *     the answer carries the whole `score`, not just the winner.
 *   • **A level total never ends anything** — the same rule as §1.7's tie:
 *     with both teams at or past the target and equal, the race simply goes
 *     on (mid-deal to the next points, or into another deal).
 *
 * Returns null under `prolaz`, before trump is chosen (there is no deal to
 * count yet), and whenever the race is undecided.
 */
function dostaOutcome(state: GameState): { winner: Team; score: Record<Team, number> } | null {
    // "Brza 163" is settled at the END of a deal and nowhere else (2026-09-20),
    // so the mid-deal race never runs there. `newGame` already normalises the
    // rule away for a quick game; this is the belt to that braces, because a
    // GameState can also be handed in from outside (a saved game, a test).
    if (isQuickGame(state.config.targetScore)) return null
    if ((state.config.gameEndRule ?? DEFAULT_GAME_END_RULE) !== "dosta") return null
    if (state.bidding.trump === null) return null

    const inDeal = provisionalDealPoints(state)
    const score: Record<Team, number> = {
        A: state.score.A + inDeal.A,
        B: state.score.B + inDeal.B,
    }
    if (score.A === score.B) return null
    if (score.A < state.config.targetScore && score.B < state.config.targetScore) return null
    return { winner: score.A > score.B ? "A" : "B", score }
}

/**
 * End the game where the `dosta` race was won: the totals of the moment go in
 * as the final score, the unfinished deal is NOT scored (no `DealScore`, no
 * `history` entry, no `DEAL_SCORED`), and `GAME_OVER` is appended to whatever
 * event made it happen — the trick that was just taken, the "Bela!", the
 * declarations. The UI plays those in order, so the deciding moment is seen
 * before the dialog.
 */
function finishByDosta(
    state: GameState,
    outcome: { winner: Team; score: Record<Team, number> },
    events: GameEvent[],
): { state: GameState; events: GameEvent[] } {
    return {
        state: { ...state, phase: "GAME_OVER", score: outcome.score, winner: outcome.winner },
        events: [...events, { type: "GAME_OVER", winner: outcome.winner, score: { ...outcome.score } }],
    }
}

/**
 * Decide a game after a complete deal. Under `dosta`, reaching the target is
 * enough and the higher total wins — but by then the race (`dostaOutcome`)
 * has normally already ended the game mid-deal; this is the settled-deal
 * fallback and the answer for a DEAL_DONE handed in from outside. Under
 * `prolaz` (the default), the team that called must pass, reach the target
 * and lead on the running total. A level score always buys another deal,
 * however far past the target both teams are.
 *
 * Returns the winner, or null when the game goes on.
 */
function gameWinner(config: GameConfig, score: Record<Team, number>, dealScore: GameState["dealScore"]): Team | null {
    if (dealScore?.belot) return dealScore.belot
    const target = config.targetScore
    // A level total NEVER decides anything, in any discipline — including the
    // quick game, where it is the one thing that buys a fourth deal.
    if (score.A === score.B) return null
    /* "Brza 163" (2026-09-20). A plain end-of-deal comparison: no pass/fall
       condition (the caller need not have passed), no `dosta` race, no
       "caller must lead" clause. Either the target has fallen, or the three
       deals are up and whoever is ahead — at 87 points, if that is how the
       cards went — takes it. */
    if (isQuickGame(target)) {
        if (!config.playAllDeals && (score.A >= target || score.B >= target)) return score.A > score.B ? "A" : "B"
        // `dealScore` is the deal that was just settled, so its `dealNo` is
        // how many deals have been played. Null only for a state handed in
        // before any deal was scored, which cannot end a game either way.
        if ((dealScore?.dealNo ?? 0) >= QUICK_MAX_DEALS) return score.A > score.B ? "A" : "B"
        return null
    }
    if ((config.gameEndRule ?? "prolaz") === "dosta") {
        if (score.A < target && score.B < target) return null
        return score.A > score.B ? "A" : "B"
    }
    /* `prolaz`: checked only once a deal is played out and scored, and then
       it is a plain comparison — a pair at or over the target wins if it is
       ahead. Who called and who passed does NOT matter (2026-09-20, user's
       ruling after a table sat at 631 of 501 and kept dealing): a pair can
       fall in one deal and still have banked enough, and the defenders who
       brought a caller down take the game with his points. The only thing
       that separates it from `dosta` is WHEN the question is asked — never
       mid-deal. */
    if (score.A < target && score.B < target) return null
    return score.A > score.B ? "A" : "B"
}

export function newGame(config: GameConfig): GameState {
    const seeded = createRng(config.seed)
    const normalizedConfig: GameConfig = {
        ...config,
        // A quick game has no mid-deal finish, so `dosta` is meaningless in
        // it and is dropped rather than carried around as a lie the lobby row
        // would then advertise (2026-09-20).
        gameEndRule: isQuickGame(config.targetScore)
            ? DEFAULT_GAME_END_RULE
            : (config.gameEndRule ?? DEFAULT_GAME_END_RULE),
    }
    // The very first dealer comes out of the RNG; afterwards the deal rotates.
    const pick = nextInt(seeded, 4)
    const dealer = seatFrom(pick.value)
    return startDeal(
        { config: normalizedConfig, score: { A: 0, B: 0 }, history: [] },
        1,
        dealer,
        pick.rng,
    )
}

export function reduce(
    state: GameState,
    action: GameAction,
): { state: GameState; events: GameEvent[] } {
    if (action.type === "BID") return applyBid(state, action.seat, action.trump)
    if (action.type === "PASS") return applyPass(state, action.seat)
    if (action.type === "PLAY") return applyPlay(state, action.seat, action.card, action.bela)
    if (action.type === "DECLARE") return applyDeclare(state, action.seat, action.declare)
    if (action.type === "FINISH_DECLARING") return applyFinishDeclaring(state)
    if (action.type === "NEXT_DEAL") return applyNextDeal(state)
    throw new EngineError("BAD_REQUEST", `Nepoznata akcija: ${String((action as GameAction).type)}`)
}

function assertBidding(state: GameState, seat: Seat): void {
    if (state.phase !== "BIDDING") {
        throw new EngineError("BAD_PHASE", "Zvanje aduta nije u tijeku.")
    }
    if (state.bidding.turn !== seat) {
        throw new EngineError("NOT_YOUR_TURN", `Na potezu je sjedalo ${state.bidding.turn}.`)
    }
}

function applyBid(
    state: GameState,
    seat: Seat,
    trump: Suit,
): { state: GameState; events: GameEvent[] } {
    assertBidding(state, seat)
    if (!SUITS.includes(trump)) {
        throw new EngineError("BAD_REQUEST", `Nepoznata boja: ${String(trump)}`)
    }

    const forced = isForcedBid(state, seat)
    const events: GameEvent[] = [
        { type: "BID", seat, trump },
        { type: "TRUMP_SET", trump, caller: seat, forced },
    ]

    const hands = dealStock(state.hands, state.stock, state.dealer)
    events.push({ type: "HAND_COMPLETED" })

    /* Belot — all eight cards of one suit — is decided the instant complete
       hands exist. It is independent of the ordinary-declarations switch and
       ends the game before a card is led. Award the configured target exactly
       as the paper Blok does; adding a fixed 1001 would be wrong in 501/701. */
    const belot = findBelot(hands, state.dealer)
    if (belot !== null) {
        const winner = teamOf(belot.seat)
        const callerTeam = teamOf(seat)
        const total: Record<Team, number> = { A: 0, B: 0 }
        total[winner] = state.config.targetScore
        const dealScore = {
            dealNo: state.dealNo,
            trump,
            caller: seat,
            callerTeam,
            cardPoints: { A: 0, B: 0 },
            declarationPoints: { A: 0, B: 0 },
            stiglja: null,
            belot: winner,
            // There is no fall on an unplayed belot deal.
            passed: true,
            total,
        }
        const score: Record<Team, number> = {
            A: state.score.A + total.A,
            B: state.score.B + total.B,
        }
        events.push(
            { type: "BELOT", seat: belot.seat, suit: belot.suit },
            { type: "DEAL_SCORED", dealScore },
            { type: "GAME_OVER", winner, score: { ...score } },
        )
        return {
            state: {
                ...state,
                phase: "GAME_OVER",
                hands,
                stock: [],
                bidding: { turn: seat, passes: state.bidding.passes, trump, caller: seat },
                declarations: EMPTY_DECLARATIONS(),
                declarationsScoringTeam: null,
                belotSeat: belot.seat,
                dealScore,
                score,
                history: [...state.history, dealScore],
                winner,
            },
            events,
        }
    }

    const opener = nextSeat(state.dealer)
    const next: GameState = {
        ...state,
        phase: state.config.noDeclarations ? "PLAYING" : "DECLARING",
        hands,
        stock: [],
        bidding: { turn: seat, passes: state.bidding.passes, trump, caller: seat },
        trick: { leader: opener, turn: opener, cards: [] },
        declarations: EMPTY_DECLARATIONS(),
        // A fresh window for a fresh deal, whatever a hand-built state said.
        declaring: ALL_DECLARING(),
        declarationsScoringTeam: null,
    }

    /* With ordinary declarations OFF there is nothing to ask anybody about,
       so play opens at once, exactly as before the window existed. Otherwise
       the deal pauses in DECLARING (README §1.4 "Prozor za zvanja"): every
       seat may now opt out, and only `FINISH_DECLARING` computes, reveals
       and opens play. `dosta` cannot be decided here — nothing provable has
       been collected yet; it is asked when the declarations settle. */
    return { state: next, events }
}

function applyDeclare(
    state: GameState,
    seat: Seat,
    declare: boolean,
): { state: GameState; events: GameEvent[] } {
    if (state.phase !== "DECLARING") {
        throw new EngineError("BAD_PHASE", "Prijava zvanja nije u tijeku.")
    }
    if (!SEATS.includes(seat)) {
        throw new EngineError("BAD_REQUEST", `Nepoznato sjedalo: ${String(seat)}`)
    }
    if (typeof declare !== "boolean") {
        throw new EngineError("BAD_REQUEST", "Odgovor o zvanjima mora biti da ili ne.")
    }
    // No event, deliberately: an answer is private to the seat that gave it
    // (see `GameState.declaring`). The view carries it back to that seat only.
    if (state.declaring[seat] === declare) return { state, events: [] }
    return {
        state: { ...state, declaring: { ...state.declaring, [seat]: declare } },
        events: [],
    }
}

/**
 * The old tail of `applyBid`: find every seat's declarations — none for a
 * seat that opted out — decide who scores them, reveal, and open play.
 */
function applyFinishDeclaring(state: GameState): { state: GameState; events: GameEvent[] } {
    if (state.phase !== "DECLARING") {
        throw new EngineError("BAD_PHASE", "Prijava zvanja nije u tijeku.")
    }

    const declarations = EMPTY_DECLARATIONS()
    for (const s of SEATS) {
        // An opted-out seat's sequence is simply never found: as far as the
        // deal is concerned it was never there, so it neither scores nor
        // takes part in the "strongest declaration" comparison.
        if (state.declaring[s]) declarations[s] = findDeclarations(state.hands[s])
    }
    const scoringTeam = declarationsScoringTeam(declarations, state.dealer)
    // Only the SCORING pair travels (README §1.4). The server broadcasts
    // one identical events frame to the whole table, so the payload has to
    // be safe for every recipient — and the losing pair's declarations are
    // three-plus named cards of hands nobody has played yet. They are lost
    // at a real table too; here they simply never leave `state`.
    const perSeat: Partial<Record<Seat, Declaration[]>> = {}
    if (scoringTeam !== null) {
        for (const s of SEATS) {
            if (teamOf(s) === scoringTeam) perSeat[s] = declarations[s].slice()
        }
    }
    const events: GameEvent[] = [{ type: "DECLARATIONS_REVEALED", perSeat, scoringTeam }]

    const next: GameState = {
        ...state,
        phase: "PLAYING",
        declarations,
        declarationsScoringTeam: scoringTeam,
    }

    /* `dosta` can be decided before a card is led: declarations are settled
       here, and a pair that is 150 from home and reveals 150 is home (README
       §1.7). No "you must take a trick first" condition exists anywhere in
       these rules — §1.6 pays the defended declarations whatever the tricks
       say — so inventing one for `dosta` alone would contradict settlement. */
    const raced = dostaOutcome(next)
    if (raced !== null) return finishByDosta(next, raced, events)

    return { state: next, events }
}

function applyPass(state: GameState, seat: Seat): { state: GameState; events: GameEvent[] } {
    assertBidding(state, seat)
    if (isForcedBid(state, seat)) {
        throw new EngineError("ILLEGAL_MOVE", "Djelitelj mora zvati adut (mus).")
    }
    return {
        state: {
            ...state,
            bidding: {
                ...state.bidding,
                turn: nextSeat(seat),
                passes: [...state.bidding.passes, seat],
            },
        },
        events: [{ type: "PASS", seat }],
    }
}

function applyPlay(
    state: GameState,
    seat: Seat,
    card: Card,
    bela?: boolean,
): { state: GameState; events: GameEvent[] } {
    if (state.phase !== "PLAYING") {
        throw new EngineError("BAD_PHASE", "Štihovi se trenutno ne igraju.")
    }
    if (state.trick.turn !== seat) {
        throw new EngineError("NOT_YOUR_TURN", `Na potezu je sjedalo ${state.trick.turn}.`)
    }
    const trump = state.bidding.trump
    if (trump === null) throw new EngineError("BAD_PHASE", "Adut nije određen.")

    const hand = state.hands[seat]
    if (!hand.includes(card)) {
        throw new EngineError("ILLEGAL_MOVE", `Karta ${card} nije u ruci sjedala ${seat}.`)
    }
    if (!legalMoves(state, seat).includes(card)) {
        throw new EngineError("ILLEGAL_MOVE", `Karta ${card} nije legalan potez.`)
    }

    const events: GameEvent[] = [{ type: "CARD_PLAYED", seat, card }]

    /* Bela — the holder's CHOICE, decided on the FIRST of trump K/Q (README
       §1.4). "First" means the other one is still in hand at this moment.

       The `bela` flag is an answer, not an authority. Whether a bela exists at
       all is derived HERE, from the hand, exactly as it always was; the flag
       can only suppress it. So a `bela: true` the hand does not back is
       IGNORED rather than rejected: it could never have scored anything, and
       bouncing an otherwise legal card mid-trick over a stale flag (an old
       client build, a reconnect that mis-guessed) would punish the player for
       a claim that was harmless. `bela: false` is likewise ignored when there
       is nothing to decline.

       `undefined` means "no answer", and no answer DECLARES: the turn timer,
       a disconnected seat and every bot move arrive without a flag, and 20
       points is a gain on the large majority of deals, so silence must not
       cost them.

       A refusal is final for the deal, and it is silent: there is no event
       for it. Announcing "seat 2 declined a bela" would publish the very fact
       the player is hiding — that they hold K+Q of trump. */
    let belaDeclared = state.belaDeclared
    let belaRefused = state.belaRefused
    const belaAllowed = !state.config.noDeclarations || state.config.allowBela !== false
    if (belaAllowed && belaDeclared === null && belaRefused === null && cardSuit(card) === trump) {
        const rank = cardRank(card)
        const twin = rank === "K" ? `Q${trump}` : rank === "Q" ? `K${trump}` : null
        if (twin !== null && hand.includes(twin as Card)) {
            if (bela === false) {
                belaRefused = seat
            } else {
                belaDeclared = teamOf(seat)
                events.push({ type: "BELA", seat })
            }
        }
    }

    const hands: Record<Seat, Card[]> = { ...state.hands }
    hands[seat] = hand.filter((c) => c !== card)

    const trickCards: TrickCard[] = [...state.trick.cards, { seat, card }]

    if (trickCards.length < 4) {
        const mid: GameState = {
            ...state,
            hands,
            belaDeclared,
            belaRefused,
            trick: { ...state.trick, turn: nextSeat(seat), cards: trickCards },
        }
        /* An announced bela is 20 points the instant it is said, so under
           `dosta` it can end the game in the middle of a trick (README §1.7).
           It is the ONLY thing that can: the cards already on the table belong
           to nobody until the trick is taken, so a total cannot move mid-trick
           for any other reason — and asking anyway would let a hand-built
           state "cross" on a card that changed nothing. */
        if (belaDeclared !== state.belaDeclared) {
            const midRace = dostaOutcome(mid)
            if (midRace !== null) return finishByDosta(mid, midRace, events)
        }
        return { state: mid, events }
    }

    // Fourth card: resolve the trick immediately.
    const winner = trickWinner(trickCards, trump)
    const points = trickPoints(trickCards, trump)
    const trickNo = state.tricksWon.A.length + state.tricksWon.B.length + 1
    events.push({ type: "TRICK_WON", winner, cards: trickCards, points, trickNo })

    const winnerTeam: Team = teamOf(winner)
    const tricksWon = {
        A: state.tricksWon.A.slice(),
        B: state.tricksWon.B.slice(),
    }
    tricksWon[winnerTeam] = [
        ...tricksWon[winnerTeam],
        {
            no: trickNo,
            leader: state.trick.leader,
            winner,
            // Copied, not aliased: `trickCards` is also the array the events
            // carry, and a stored trick must never change afterwards.
            plays: trickCards.map((c) => ({ ...c })),
            cards: trickCards.map((c) => c.card),
        },
    ]

    let next: GameState = {
        ...state,
        hands,
        belaDeclared,
        belaRefused,
        tricksWon,
        trick: { leader: winner, turn: winner, cards: [] },
    }

    /* The trick is in the books, so its points are now provable: under
       `dosta` this is where the game normally ends (README §1.7). On the
       eighth trick the race is asked BEFORE settlement, because at that
       instant the last trick's +10 and a štiglja are provable too while the
       pass/fall verdict of §1.6 is not yet spoken — and `dosta` is decided by
       the crossing, not by the verdict. */
    const race = dostaOutcome(next)
    if (race !== null) return finishByDosta(next, race, events)

    if (trickNo === 8) {
        const dealScore = scoreDeal(next)
        const score: Record<Team, number> = {
            A: next.score.A + dealScore.total.A,
            B: next.score.B + dealScore.total.B,
        }
        // The deal that settles the game ENDS it here, not on the next
        // NEXT_DEAL (README §1.7). DEAL_DONE therefore means exactly one
        // thing — "another deal follows" — and nothing has to ask the player
        // for a deal that is never going to be played.
        const winner = gameWinner(next.config, score, dealScore)
        next = {
            ...next,
            phase: winner === null ? "DEAL_DONE" : "GAME_OVER",
            dealScore,
            score,
            history: [...next.history, dealScore],
            winner,
        }
        events.push({ type: "DEAL_SCORED", dealScore })
        if (winner !== null) events.push({ type: "GAME_OVER", winner, score: { ...score } })
    }

    return { state: next, events }
}

function applyNextDeal(state: GameState): { state: GameState; events: GameEvent[] } {
    if (state.phase !== "DEAL_DONE") {
        throw new EngineError("BAD_PHASE", "Nova podjela je moguća tek nakon obračuna.")
    }

    // Settlement already ends a decided game (see applyPlay), so in ordinary
    // play this never fires. It stays because DEAL_DONE is a state anyone may
    // hand the reducer — a saved game, a test, a future server that adjusts a
    // score between deals — and "one team is past the target" must mean the
    // same thing wherever the state came from.
    const winner = gameWinner(state.config, state.score, state.dealScore)
    if (winner !== null) {
        return {
            state: { ...state, phase: "GAME_OVER", winner },
            events: [{ type: "GAME_OVER", winner, score: { ...state.score } }],
        }
    }

    // Not there yet, or tied at/over the target → one more deal (README §1.7).
    const dealer = nextSeat(state.dealer)
    const dealNo = state.dealNo + 1
    const next = startDeal(
        { config: state.config, score: state.score, history: state.history },
        dealNo,
        dealer,
        state.rng,
    )
    return { state: next, events: [{ type: "DEALT", dealNo, dealer }] }
}
