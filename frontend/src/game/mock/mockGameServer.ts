import { DEFAULTS, LIMITS } from "@bela/protocol"
import { heuristicBot } from "../../../../game/packages/bots/src/heuristicBot"
import type {
    ClientMessage,
    ClientMessageType,
    ErrorCode,
    RoomState,
    RoomSummary,
    SeatInfo,
    ServerMessage,
    UserInfo,
} from "@bela/protocol"
import type {
    BiddingState,
    Card,
    DealScore,
    Declaration,
    GameEvent,
    GameEndRule,
    Phase,
    PlayerView,
    Seat,
    Suit,
    TargetScore,
    Team,
    TrickCard,
    TrickReview,
    TrickState,
    WonTrick,
} from "@bela/engine"
import { QUICK_MAX_DEALS, findBelot, isQuickGame } from "@bela/engine"
import { BASE_AVATAR_IDS as AVATAR_IDS, isAvatarId } from "../../components/avatars/avatarArt"
import { t } from "../../i18n"
import { SUITS, cardRank, cardSuit, makeCard } from "../util/cards"
import { SEATS, nextSeat, teamOf } from "../util/seats"
import type { GameTransport, GameTransportHandlers } from "../types"
import {
    cardPoints,
    declarationTotal,
    declarationsScoringTeam,
    findDeclarations,
    fullDeck,
    legalMoves,
    shuffle,
    trickPoints,
    trickWinner,
} from "./mockRules"

/* ──────────────────────────────────────────────────────────────────────────
   In-browser fake game server — DEV ONLY, reached with `/igra?mock=1`.

   The real thing is a Node process (`game/packages/server`) written in
   parallel with this UI. Rather than block on it, `useGameSocket` can swap its
   transport for this module: it speaks the same `@bela/protocol` frames, in
   the same order, with the same latency-ish delays, so every screen — lobby,
   room, bidding, tricks, declarations, the deal summary, game over — can be
   built and demoed standalone.

   What it is NOT: authoritative, networked, or shared. One browser tab, one
   human (seat you sit on) and bots on the rest. `mockRules.ts` carries just
   enough of README §1 to make the deal believable. It is loaded through a
   dynamic `import()` so none of it reaches a production bundle.
   ────────────────────────────────────────────────────────────────────── */

const BOT_THINK_MS = 1800
const DECLARATIONS_MS = 8_000
/** The server's `dealDoneAutoMs` fallback (game/packages/server/src/config.ts):
 *  the deal advances on the seat's ack (`game.nextDeal`, sent by
 *  `DealSummary` when it closes) and only otherwise on this timer. */
const DEAL_DONE_AUTO_MS = 5_000
const NETWORK_MS = 40
/** The backend's `GameNameService.CHANGE_INTERVAL`, mirrored for the mock. */
const NAME_CHANGE_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000

const MOCK_STATS: NonNullable<UserInfo["gameStats"]> = {
    global: { games: 31, wins: 18, losses: 13, winRate: 0.581 },
    byTargetScore: {
        "501": { games: 12, wins: 8, losses: 4, winRate: 0.667 },
        "1001": { games: 19, wins: 10, losses: 9, winRate: 0.526 },
    },
}

/* Rooms and their games live at MODULE scope, not on the connection: the
   lobby page and the room page each own their own socket, so a room created
   on /igra and then navigated to on /igra/soba/{id} would otherwise be gone
   by the time the second connection asks for it. The module survives an
   in-SPA navigation; a reload starts fresh, which is exactly what a fake
   server should do. */
const rooms = new Map<string, RoomState>()
const games = new Map<string, MockGame>()
let seeded = false

const MOCK_BOT_NAMES = [
    "Bot Ivo", "Bot Ana", "Bot Mate", "Bot Jana", "Bot Luka", "Bot Ema",
    "Bot Filip", "Bot Petra", "Bot Tin", "Bot Nina", "Bot Karlo", "Bot Sara",
    "Bot Toni", "Bot Dora", "Bot Marko", "Bot Lea", "Bot Ivan", "Bot Mia",
    "Bot Marin", "Bot Klara", "Bot Stjepan", "Bot Lucija", "Bot Josip", "Bot Tea",
] as const

function botUser(usedNames: readonly string[] = []): string {
    const available = MOCK_BOT_NAMES.filter((name) => !usedNames.includes(name))
    const pool = available.length > 0 ? available : MOCK_BOT_NAMES
    return pool[Math.floor(Math.random() * pool.length)] ?? "Bot Ivo"
}

function botAvatar() {
    return AVATAR_IDS[Math.floor(Math.random() * AVATAR_IDS.length)] ?? AVATAR_IDS[0]
}

/* Small stand-in for the real server's `roomNames.ts` (game/packages/server) —
   same "adjective-noun" shape, its own short lists since the mock has no
   access to the Node package. Used when `room.create.name` is absent/blank. */
const MOCK_ADJECTIVES = ["veseli", "brzi", "lukavi", "medeni", "stari", "zlatni", "divlji", "tihi"] as const
const MOCK_NOUNS = ["fakultet", "tigar", "vrana", "medvjed", "vuk", "sokol", "mlinar", "putnik"] as const

function randomMockRoomName(): string {
    const adj = MOCK_ADJECTIVES[Math.floor(Math.random() * MOCK_ADJECTIVES.length)]
    const noun = MOCK_NOUNS[Math.floor(Math.random() * MOCK_NOUNS.length)]
    return `${adj}-${noun}`
}

/** 4-digit join code, unique among the rooms this mock still has open. */
function allocateMockCode(): string {
    for (let i = 0; i < 50; i++) {
        const code = String(Math.floor(Math.random() * 10_000)).padStart(4, "0")
        if (![...rooms.values()].some((r) => r.code === code)) return code
    }
    return String(Math.floor(Math.random() * 10_000)).padStart(4, "0")
}

function emptySeatRow(): [SeatInfo, SeatInfo, SeatInfo, SeatInfo] {
    return [0, 1, 2, 3].map((s) => ({ seat: s as Seat, occupant: null })) as [
        SeatInfo, SeatInfo, SeatInfo, SeatInfo,
    ]
}

function countSeats(room: RoomState): void {
    room.seatsTaken = room.seats.filter((s) => s.occupant !== null).length
    room.humans = room.seats.filter((s) => s.occupant?.kind === "PLAYER").length
    room.occupants = room.seats.map((s) => {
        const o = s.occupant
        if (!o) return null
        if (o.kind === "BOT") return { kind: "BOT", name: o.name }
        return {
            kind: "PLAYER",
            name: o.user.name,
            connected: o.connected,
            avatarPreset: o.user.avatarPreset ?? null,
        }
    }) as RoomState["occupants"]
    room.joinable = canAdmitNewcomer(room)
}

/** The mock's copy of the server's `SEAT_FILL_ORDER` (game/README.md §3.3):
 *  0→2→1→3, so one pair fills before the other and the second arrival is the
 *  host's partner. Kept identical to `packages/server/src/room.ts` — a mock
 *  that seats people differently teaches the UI a table the server never
 *  builds. */
const SEAT_FILL_ORDER: readonly Seat[] = [0, 2, 1, 3]

/** The seat the next arrival gets, or null — the mock's copy of
 *  `Room.nextSeatForNewcomer`. */
function freeSeat(room: RoomState): Seat | null {
    return SEAT_FILL_ORDER.find((s) => room.seats[s].occupant === null) ?? null
}

/** `Room.canAdmitNewcomer`: a free seat in the lobby, or spectating allowed. */
function canAdmitNewcomer(room: RoomState): boolean {
    if (room.status === "PLAYING") return room.allowSpectators
    return freeSeat(room) !== null || room.allowSpectators
}

function summary(room: RoomState): RoomSummary {
    countSeats(room)
    return {
        id: room.id,
        name: room.name,
        // No uid and no private code on the public row — same redaction the
        // real server does in `Room.toSummary`.
        code: "",
        status: room.status,
        targetScore: room.targetScore,
        gameEndRule: room.gameEndRule,
        noDeclarations: room.noDeclarations,
        private: room.private,
        allowSpectators: room.allowSpectators,
        minWinRatePercent: room.minWinRatePercent,
        seatsTaken: room.seatsTaken,
        humans: room.humans,
        occupants: room.occupants,
        joinable: room.joinable,
        createdAt: room.createdAt,
    }
}

/* ─────────────────────────── the fake deal ─────────────────────────── */

class MockGame {
    readonly gameEndRule: GameEndRule
    readonly noDeclarations: boolean
    readonly allowBela: boolean
    /** "Gledanje štihova" (game/README.md §1.8) — redacted in `view()` exactly
     *  as the real engine's `viewFor` does it, so the mock cannot show the UI
     *  something the server would never send. */
    readonly trickReview: TrickReview
    readonly targetScore: TargetScore
    dealNo = 0
    dealer: Seat = 3
    phase: Phase = "BIDDING"
    hands: Record<Seat, Card[]> = { 0: [], 1: [], 2: [], 3: [] }
    stock: Card[] = []
    bidding: BiddingState = { turn: 0, passes: [], trump: null, caller: null }
    trick: TrickState = { leader: 0, turn: 0, cards: [] }
    declarations: Record<Seat, Declaration[]> = { 0: [], 1: [], 2: [], 3: [] }
    declarationsUntil = 0
    declarationsRevealed = false
    scoringTeam: Team | null = null
    belaDeclared: Team | null = null
    belotSeat: Seat | null = null
    belaAnnounced = false
    /** The seat that DECLINED to announce bela this deal (engine
     *  `GameState.belaRefused`, README §1.4). Final for the deal, and never in
     *  `view()`: "seat 2 declined" says "seat 2 holds K+Q of trump". */
    belaRefused: Seat | null = null
    tricks: WonTrick[] = []
    lastTrick: WonTrick | null = null
    dealScore: DealScore | null = null
    score: Record<Team, number> = { A: 0, B: 0 }
    history: DealScore[] = []
    winner: Team | null = null
    played: Card[] = []
    events: GameEvent[] = []

    constructor(targetScore: TargetScore, gameEndRule: GameEndRule = "prolaz", noDeclarations = false, allowBela = true, trickReview: TrickReview = "off") {
        this.targetScore = targetScore
        // "Brza 163" is settled at the end of a deal and nowhere else, so the
        // `dosta` race is normalised away exactly as the engine's `newGame`
        // and the server's `Room` do it (2026-09-20).
        this.gameEndRule = isQuickGame(targetScore) ? "prolaz" : gameEndRule
        this.noDeclarations = isQuickGame(targetScore) || noDeclarations
        this.allowBela = isQuickGame(targetScore) || allowBela
        this.trickReview = trickReview
    }

    private rnd = () => Math.random()

    /** 6 cards each, 8 held back for after the bidding (README §1.2). */
    startDeal(): void {
        this.dealNo += 1
        this.dealer = this.dealNo === 1 ? 3 : nextSeat(this.dealer)
        const deck = shuffle(fullDeck(), this.rnd)
        this.hands = { 0: [], 1: [], 2: [], 3: [] }
        for (const seat of SEATS) this.hands[seat] = deck.splice(0, 6)
        this.stock = deck
        this.phase = "BIDDING"
        this.bidding = { turn: nextSeat(this.dealer), passes: [], trump: null, caller: null }
        this.trick = { leader: nextSeat(this.dealer), turn: nextSeat(this.dealer), cards: [] }
        this.declarations = { 0: [], 1: [], 2: [], 3: [] }
        this.declarationsRevealed = false
        this.scoringTeam = null
        this.belaDeclared = null
        this.belotSeat = null
        this.belaAnnounced = false
        this.belaRefused = null
        this.tricks = []
        this.lastTrick = null
        this.dealScore = null
        this.played = []
        this.events.push({ type: "DEALT", dealNo: this.dealNo, dealer: this.dealer })
    }

    bid(seat: Seat, trump: Suit): void {
        if (this.phase !== "BIDDING" || this.bidding.turn !== seat) return
        const forced = this.bidding.passes.length === 3
        this.events.push({ type: "BID", seat, trump })
        this.bidding.trump = trump
        this.bidding.caller = seat
        this.events.push({ type: "TRUMP_SET", trump, caller: seat, forced })
        this.completeHands()
    }

    pass(seat: Seat): void {
        if (this.phase !== "BIDDING" || this.bidding.turn !== seat) return
        // "Mus": the dealer is the fourth to speak and may not pass.
        if (this.bidding.passes.length === 3) return
        this.bidding.passes.push(seat)
        this.events.push({ type: "PASS", seat })
        this.bidding.turn = nextSeat(seat)
    }

    /** Two more cards each, then the automatic declaration scan (README §1.4). */
    private completeHands(): void {
        for (const seat of SEATS) this.hands[seat] = [...this.hands[seat], ...this.stock.splice(0, 2)]
        this.stock = []
        this.events.push({ type: "HAND_COMPLETED" })

        const belot = findBelot(this.hands, this.dealer)
        if (belot !== null) {
            const winner = teamOf(belot.seat)
            const caller = this.bidding.caller ?? this.dealer
            const total: Record<Team, number> = { A: 0, B: 0 }
            total[winner] = this.targetScore
            const dealScore: DealScore = {
                dealNo: this.dealNo,
                trump: this.bidding.trump ?? belot.suit,
                caller,
                callerTeam: teamOf(caller),
                cardPoints: { A: 0, B: 0 },
                declarationPoints: { A: 0, B: 0 },
                stiglja: null,
                belot: winner,
                passed: true,
                total,
            }
            this.belotSeat = belot.seat
            this.dealScore = dealScore
            this.history = [...this.history, dealScore]
            this.score = { A: this.score.A + total.A, B: this.score.B + total.B }
            this.winner = winner
            this.phase = "GAME_OVER"
            this.events.push(
                { type: "BELOT", seat: belot.seat, suit: belot.suit },
                { type: "DEAL_SCORED", dealScore },
                { type: "GAME_OVER", winner, score: { ...this.score } },
            )
            return
        }

        if (!this.noDeclarations) {
            for (const seat of SEATS) this.declarations[seat] = findDeclarations(this.hands[seat])
        }
        this.scoringTeam = declarationsScoringTeam(this.declarations, this.dealer)
        this.declarationsRevealed = true
        if (!this.noDeclarations) {
            this.declarationsUntil = Date.now() + DECLARATIONS_MS
            // Only the SCORING pair, exactly as the engine does (README §1.4):
            // the real server broadcasts one events frame to the whole table.
            this.events.push({
                type: "DECLARATIONS_REVEALED",
                perSeat: this.scoringDeclarations(),
                scoringTeam: this.scoringTeam,
            })
        }
        this.phase = "PLAYING"
        this.trick = { leader: nextSeat(this.dealer), turn: nextSeat(this.dealer), cards: [] }

        // `dosta` can be decided before a card is led: the declarations are
        // settled right here (game/README.md §1.7).
        const raced = this.dostaOutcome()
        if (raced !== null) this.finishByDosta(raced)
    }

    legalFor(seat: Seat): Card[] {
        if (Date.now() < this.declarationsUntil || this.phase !== "PLAYING" || this.trick.turn !== seat) return []
        const trump = this.bidding.trump
        if (!trump) return []
        return legalMoves(this.hands[seat], this.trick.cards, trump)
    }

    /** `bela` is the player's answer to "Zovi belu?" — same contract as the
     *  engine's `PLAY` action: absent/`true` announces, `false` declines for
     *  the whole deal, and a flag the hand does not back does nothing. */
    play(seat: Seat, card: Card, bela?: boolean): boolean {
        const trump = this.bidding.trump
        if (this.phase !== "PLAYING" || this.trick.turn !== seat || !trump) return false
        if (!this.legalFor(seat).includes(card)) return false

        this.hands[seat] = this.hands[seat].filter((c) => c !== card)
        this.trick.cards.push({ seat, card })
        this.played.push(card)
        this.events.push({ type: "CARD_PLAYED", seat, card })

        // Bela: K + Q of trump in one hand, DECIDED on the first of the two
        // (README §1.4). No answer announces — the mock's bots never send a
        // flag, exactly like the real server's.
        const belaBefore = this.belaDeclared
        if ((!this.noDeclarations || this.allowBela) && !this.belaAnnounced && this.belaRefused === null && cardSuit(card) === trump && (cardRank(card) === "K" || cardRank(card) === "Q")) {
            const partner = cardRank(card) === "K" ? makeCard("Q", trump) : makeCard("K", trump)
            if (this.hands[seat].includes(partner)) {
                if (bela === false) {
                    this.belaRefused = seat
                } else {
                    this.belaAnnounced = true
                    this.belaDeclared = teamOf(seat)
                    this.events.push({ type: "BELA", seat })
                }
            }
        }

        if (this.trick.cards.length < 4) {
            this.trick.turn = nextSeat(seat)
            // An announced bela is 20 points the instant it is said, so under
            // `dosta` it can end the game in the middle of a trick (§1.7) —
            // and it is the only thing that can, since the cards on the table
            // belong to nobody until the trick is taken. Same guard as the
            // engine's `applyPlay`.
            if (this.belaDeclared !== belaBefore) {
                const midRace = this.dostaOutcome()
                if (midRace !== null) this.finishByDosta(midRace)
            }
            return true
        }
        this.resolveTrick(trump)
        return true
    }

    private resolveTrick(trump: Suit): void {
        const cards: TrickCard[] = this.trick.cards
        const winner = trickWinner(cards, trump)
        const isLast = this.hands[0].length === 0
        const points = trickPoints(cards, trump) + (isLast ? 10 : 0)
        const won: WonTrick = {
            no: this.tricks.length + 1,
            leader: this.trick.leader,
            winner,
            plays: cards.map((c) => ({ ...c })),
            cards: cards.map((c) => c.card),
        }
        this.tricks.push(won)
        this.lastTrick = won
        this.events.push({
            type: "TRICK_WON",
            winner,
            cards: [...cards],
            points,
            trickNo: this.tricks.length,
        })


        this.trick = { leader: winner, turn: winner, cards: [] }
        // The trick's points are now provable, so this is where `dosta`
        // normally ends a game — on the eighth trick too, before settlement
        // speaks its pass/fall verdict (§1.7).
        const race = this.dostaOutcome()
        if (race !== null) {
            this.finishByDosta(race)
            return
        }
        if (isLast) this.scoreDeal(trump)
    }

    private scoreDeal(trump: Suit): void {
        const caller = this.bidding.caller ?? this.dealer
        const callerTeam = teamOf(caller)
        const cardPointsPerTeam: Record<Team, number> = { A: 0, B: 0 }

        this.tricks.forEach((won, index) => {
            const team = teamOf(won.winner)
            cardPointsPerTeam[team] += won.cards.reduce((sum, c) => sum + cardPoints(c, trump), 0)
            if (index === this.tricks.length - 1) cardPointsPerTeam[team] += 10
        })

        const stigljaTeam = (["A", "B"] as Team[]).find(
            (team) => this.tricks.every((won) => teamOf(won.winner) === team),
        ) ?? null
        if (stigljaTeam) cardPointsPerTeam[stigljaTeam] += 90

        // The same figure the scoreboard has been showing all deal — one
        // derivation, so the summary can never contradict the "+x" chip.
        // …CONFIRMED by a trick (engine `confirmedDeclarationPoints`): a pair
        // that took none hands its declarations, bela included, to the other.
        const declarationPoints = this.confirmedDeclarationPoints(true)

        const totals: Record<Team, number> = {
            A: cardPointsPerTeam.A + declarationPoints.A,
            B: cardPointsPerTeam.B + declarationPoints.B,
        }
        const opponents: Team = callerTeam === "A" ? "B" : "A"
        const passed = totals[callerTeam] > totals[opponents]
        const total: Record<Team, number> = passed
            ? { ...totals }
            : ({ [callerTeam]: 0, [opponents]: totals.A + totals.B } as Record<Team, number>)

        const dealScore: DealScore = {
            dealNo: this.dealNo,
            trump,
            caller,
            callerTeam,
            cardPoints: cardPointsPerTeam,
            declarationPoints,
            stiglja: stigljaTeam,
            passed,
            total,
        }
        this.dealScore = dealScore
        this.history = [...this.history, dealScore]
        this.score = { A: this.score.A + total.A, B: this.score.B + total.B }
        this.phase = "DEAL_DONE"
        this.events.push({ type: "DEAL_SCORED", dealScore })

        const dostaWinner = this.score.A >= this.targetScore || this.score.B >= this.targetScore
            ? (this.score.A > this.score.B ? "A" : this.score.B > this.score.A ? "B" : null)
            : null
        // `prolaz` asks the same question as `dosta`, only never mid-deal:
        // who called and who passed does not matter (engine `gameWinner`).
        const prolazWinner = dostaWinner
        /* "Brza 163" (2026-09-20), mirroring the engine's `gameWinner`: a plain
           end-of-deal comparison with no pass/fall condition. The target, or
           three deals, whichever comes first; a level score decides nothing and
           buys a fourth deal (and a fifth…) until the totals differ. */
        const quickWinner = this.score.A === this.score.B
            ? null
            : this.score.A >= this.targetScore || this.score.B >= this.targetScore || this.dealNo >= QUICK_MAX_DEALS
                ? (this.score.A > this.score.B ? "A" : "B")
                : null
        this.winner = isQuickGame(this.targetScore)
            ? quickWinner
            : this.gameEndRule === "dosta" ? dostaWinner : prolazWinner
        if (this.winner !== null) {
            this.phase = "GAME_OVER"
            this.events.push({ type: "GAME_OVER", winner: this.winner, score: { ...this.score } })
        }
    }

    nextDeal(): void {
        if (this.phase !== "DEAL_DONE") return
        this.startDeal()
    }

    turn(): Seat | null {
        if (this.phase === "BIDDING") return this.bidding.turn
        if (this.phase === "PLAYING") return this.trick.turn
        return null
    }

    /** README §1.8: `leaderPair` is the pair of the seat that LEADS the
     *  current trick, not the seat whose turn it is. */
    private mayReview(seat: Seat | null): boolean {
        if (this.trickReview === "all") return true
        if (this.trickReview === "off") return false
        if (seat === null) return false
        return teamOf(seat) === teamOf(this.trick.leader)
    }

    /** The declarations that may reach ANY recipient: the scoring pair's only
     *  (README §1.4). The losing pair's are lost and never transmitted. */
    private scoringDeclarations(): Partial<Record<Seat, Declaration[]>> {
        const out: Partial<Record<Seat, Declaration[]>> = {}
        if (this.scoringTeam === null) return out
        for (const s of SEATS) {
            if (teamOf(s) === this.scoringTeam) out[s] = this.declarations[s]
        }
        return out
    }

    /** The live declaration bonus per team — the scoreboard's "+150". Mirrors
     *  the engine's `declarationPoints`: the scoring pair's declarations plus
     *  20 for an announced bela, to whichever team announced it. */
    private declarationPoints(): Record<Team, number> {
        const points: Record<Team, number> = { A: 0, B: 0 }
        if (this.scoringTeam !== null) {
            points[this.scoringTeam] = SEATS
                .filter((s) => teamOf(s) === this.scoringTeam)
                .reduce<number>((sum, s) => sum + declarationTotal(this.declarations[s]), 0)
        }
        if (this.belaDeclared !== null) points[this.belaDeclared] += 20
        return points
    }

    /** Mirror of the engine's `provisionalDealPoints` (game/README.md §1.7):
     *  what each team has PROVABLY collected in the deal in progress — tricks
     *  already taken, the settled declarations and an announced bela, plus the
     *  last trick's +10 and a štiglja once the eighth trick is in. No pass/fall:
     *  that verdict belongs to settlement, and `dosta` is decided before it. */
    private provisionalDealPoints(): Record<Team, number> {
        const points: Record<Team, number> = { A: 0, B: 0 }
        const trump = this.bidding.trump
        if (trump === null) return points
        for (const won of this.tricks) {
            points[teamOf(won.winner)] += won.cards.reduce((sum, c) => sum + cardPoints(c, trump), 0)
        }
        if (this.tricks.length === 8) {
            const last = this.tricks[this.tricks.length - 1] as WonTrick
            points[teamOf(last.winner)] += 10
            const stiglja = (["A", "B"] as Team[]).find(
                (team) => this.tricks.every((won) => teamOf(won.winner) === team),
            ) ?? null
            if (stiglja) points[stiglja] += 90
        }
        const declarations = this.confirmedDeclarationPoints(this.tricks.length === 8)
        return { A: points.A + declarations.A, B: points.B + declarations.B }
    }

    /** Mirror of the engine's `confirmedDeclarationPoints` (2026-09-20):
     *  declarations count only for a pair with at least one trick; once all
     *  eight are in, a trickless pair's declarations go to the opponents. */
    private confirmedDeclarationPoints(final: boolean): Record<Team, number> {
        const declared = this.declarationPoints()
        const confirmed: Record<Team, number> = { A: 0, B: 0 }
        for (const team of ["A", "B"] as Team[]) {
            const hasTrick = this.tricks.some((won) => teamOf(won.winner) === team)
            if (hasTrick) confirmed[team] += declared[team]
            else if (final) confirmed[team === "A" ? "B" : "A"] += declared[team]
        }
        return confirmed
    }

    /** Mirror of the engine's `dostaOutcome`: "tko prvi dođe do cilja". Null
     *  under `prolaz`, before trump, and while the race is undecided — which
     *  includes a level total at or past the target (§1.7's tie). */
    private dostaOutcome(): { winner: Team; score: Record<Team, number> } | null {
        if (this.gameEndRule !== "dosta" || this.bidding.trump === null) return null
        const inDeal = this.provisionalDealPoints()
        const score: Record<Team, number> = { A: this.score.A + inDeal.A, B: this.score.B + inDeal.B }
        if (score.A === score.B) return null
        if (score.A < this.targetScore && score.B < this.targetScore) return null
        return { winner: score.A > score.B ? "A" : "B", score }
    }

    /** The unfinished deal is NOT scored: no DealScore, no history entry, no
     *  DEAL_SCORED — only the totals of the moment and GAME_OVER behind the
     *  event that caused it. Exactly the engine's `finishByDosta`. */
    private finishByDosta(outcome: { winner: Team; score: Record<Team, number> }): void {
        this.score = { ...outcome.score }
        this.winner = outcome.winner
        this.phase = "GAME_OVER"
        this.events.push({ type: "GAME_OVER", winner: outcome.winner, score: { ...outcome.score } })
    }

    view(seat: Seat | null): PlayerView {
        const declarations: Partial<Record<Seat, Declaration[]>> = {}
        if (seat !== null) declarations[seat] = this.declarations[seat]
        if (this.declarationsRevealed) {
            Object.assign(declarations, this.scoringDeclarations())
        }
        const tricksWon: Record<Team, number> = { A: 0, B: 0 }
        const currentDealPoints: Record<Team, number> = { A: 0, B: 0 }
        for (const won of this.tricks) tricksWon[teamOf(won.winner)] += 1
        const trump = this.bidding.trump
        if (trump !== null) {
            for (const won of this.tricks) {
                currentDealPoints[teamOf(won.winner)] += trickPoints(
                    won.cards.map((card, index) => ({ seat: index as Seat, card })),
                    trump,
                )
            }
        }

        return {
            seat,
            phase: this.phase,
            dealNo: this.dealNo,
            dealer: this.dealer,
            targetScore: this.targetScore,
            // null unless the discipline plans a fixed number of deals — only
            // "Brza 163" does (2026-09-20). Same value `viewFor` publishes.
            maxDeals: isQuickGame(this.targetScore) ? QUICK_MAX_DEALS : null,
            hand: seat === null ? [] : [...this.hands[seat]],
            handSizes: {
                0: this.hands[0].length,
                1: this.hands[1].length,
                2: this.hands[2].length,
                3: this.hands[3].length,
            },
            bidding: { ...this.bidding, passes: [...this.bidding.passes] },
            trick: { ...this.trick, cards: [...this.trick.cards] },
            tricksWon,
            currentDealPoints,
            lastTrick: this.lastTrick,
            trickHistory: this.mayReview(seat) ? this.tricks.map((won) => ({ ...won })) : null,
            declarations,
            declarationPoints: this.declarationPoints(),
            declarationsRevealed: this.declarationsRevealed,
            declarationsScoringTeam: this.declarationsRevealed ? this.scoringTeam : null,
            belaDeclared: this.belaDeclared,
            belotSeat: this.belotSeat,
            dealScore: this.dealScore,
            score: { ...this.score },
            history: [...this.history],
            winner: this.winner,
            turn: this.turn(),
            legalMoves: seat === null ? [] : this.legalFor(seat),
            legalBids:
                seat !== null && this.phase === "BIDDING" && this.bidding.turn === seat
                    ? { canPass: this.bidding.passes.length < 3, suits: [...SUITS] }
                    : null,
            played: this.tricks.flatMap((won) => won.cards),
        }
    }

    /**
     * The view a BOT decides from: the same one a person in that seat gets,
     * except that the completed tricks are always there. The room's
     * `trickReview` setting governs what a PERSON may look at on screen; a bot
     * is stateless, so without this it would forget every trick and none of
     * the signalling in game/BOT.md could work. The server does exactly this
     * (`viewFor(state, seat, { recallTricks: true })`) and the mock has to
     * match it, or the bots play differently here than in a real room.
     */
    private botView(seat: Seat): PlayerView {
        return { ...this.view(seat), trickHistory: this.tricks.map((won) => ({ ...won })) }
    }

    botBid(seat: Seat): void {
        // The real bot, not a copy of it. This used to be a hand-rolled
        // re-implementation of "README §5's bidding heuristic, roughly", which
        // meant the mock's bots called on a different rule from the server's —
        // and it silently stopped tracking the real one (game/BOT.md §1).
        const legal = { canPass: this.bidding.passes.length < 3, suits: [...SUITS] }
        const choice = heuristicBot.chooseBid(this.botView(seat), legal, this.rnd)
        if (choice === "PASS" && legal.canPass) this.pass(seat)
        else this.bid(seat, choice === "PASS" ? (SUITS[0] as Suit) : choice)
    }

    botPlay(seat: Seat): void {
        const legal = this.legalFor(seat)
        if (legal.length === 0) return
        this.play(seat, heuristicBot.chooseCard(this.botView(seat), legal, this.rnd))
    }
}

/* ─────────────────────────── the fake server ─────────────────────────── */

class MockServer {
    private readonly handlers: GameTransportHandlers
    private readonly timers = new Set<ReturnType<typeof setTimeout>>()
    private disposed = false
    private me: UserInfo
    /** When the in-game name was last changed in THIS mock session, or null. */
    private nameChangedAt: number | null = null
    private roomId: string | null = null
    private mySeat: Seat | null = null

    constructor(handlers: GameTransportHandlers) {
        this.handlers = handlers
        this.me = { uid: "mock-me", name: t("game.mock.youName"), avatarUrl: null, gameStats: MOCK_STATS, karma: 10, reliability: { recentAbandons: 0, recentGames: 20, totalAbandons: 0, windowDays: 30 } }
        if (!seeded) {
            seeded = true
            this.seedRooms()
        }
        this.later(() => this.handlers.onOpen(), 60)
    }

    /** The game attached to the room this connection is in, if it has one. */
    private get game(): MockGame | null {
        return this.roomId ? games.get(this.roomId) ?? null : null
    }

    dispose(): void {
        this.disposed = true
        for (const id of this.timers) clearTimeout(id)
        this.timers.clear()
        this.handlers.onClose()
    }

    private later(fn: () => void, ms: number): void {
        const id = setTimeout(() => {
            this.timers.delete(id)
            if (!this.disposed) fn()
        }, ms)
        this.timers.add(id)
    }

    private emit(msg: ServerMessage, ms = NETWORK_MS): void {
        this.later(() => this.handlers.onMessage(msg), ms)
    }

    private seedRooms(): void {
        const now = Date.now()
        const demo = this.makeRoom(t("game.mock.roomName"), 1001, false, "mock-host")
        demo.createdAt = now - 120_000
        demo.seats[1] = { seat: 1, occupant: { kind: "BOT", name: botUser(), avatarPreset: botAvatar() } }
        demo.seats[2] = {
            seat: 2,
            occupant: {
                kind: "PLAYER",
                user: { uid: "mock-host", name: t("game.mock.otherName"), avatarUrl: null, gameStats: {
                    global: { games: 47, wins: 29, losses: 18, winRate: 0.617 },
                    byTargetScore: { "1001": { games: 21, wins: 12, losses: 9, winRate: 0.571 } },
                }, karma: 8, reliability: { recentAbandons: 2, recentGames: 25, totalAbandons: 5, windowDays: 30 } },
                ready: true,
                connected: true,
            },
        }
        countSeats(demo)
        rooms.set(demo.id, demo)
    }

    private makeRoom(name: string | undefined, targetScore: TargetScore, isPrivate: boolean, hostUid: string): RoomState {
        const id = `mock-${Math.random().toString(36).slice(2, 8)}`
        return {
            id,
            // The real server generates a two-word Croatian name when the
            // client sends none (protocol `room.create.name?`).
            name: name?.trim() || randomMockRoomName(),
            code: allocateMockCode(),
            hostUid,
            status: "LOBBY",
            targetScore,
            gameEndRule: "prolaz",
            private: isPrivate,
            allowSpectators: false,
            minWinRatePercent: 0,
            noDeclarations: isQuickGame(targetScore),
            allowBela: true,
            trickReview: "off",
            seatsTaken: 0,
            humans: 0,
            // Recomputed by `countSeats` on every push, like `seatsTaken`.
            occupants: [null, null, null, null],
            joinable: true,
            createdAt: Date.now(),
            seats: emptySeatRow(),
            spectators: [],
            turnTimeoutMs: DEFAULTS.turnTimeoutMs,
        }
    }

    private room(): RoomState | null {
        return this.roomId ? rooms.get(this.roomId) ?? null : null
    }

    /** Shared tail of `room.join` / `room.joinByCode`, mirroring the real
     *  server (game/README.md §3.2): a free seat is TAKEN, and a newcomer who
     *  can neither sit nor watch is refused rather than parked as a spectator. */
    private joinRoom(room: RoomState, codeProvided = false): void {
        const ref: ClientMessageType = codeProvided ? "room.joinByCode" : "room.join"
        const returning = room.seats.some((s) => s.occupant?.kind === "PLAYER" && s.occupant.user.uid === this.me.uid)
        if (room.private && !codeProvided && !returning) {
            this.error("ROOM_CODE_REQUIRED", ref)
            return
        }
        if (!returning && (this.me.gameStats?.global.winRate ?? 0) * 100 < room.minWinRatePercent) {
            this.error("WIN_RATE_TOO_LOW", ref)
            return
        }
        if (!returning && !canAdmitNewcomer(room)) {
            this.error(room.status === "PLAYING" ? "SPECTATORS_DISABLED" : "ROOM_FULL", ref)
            return
        }
        this.roomId = room.id
        this.mySeat = room.seats.find((s) => s.occupant?.kind === "PLAYER" && s.occupant.user.uid === this.me.uid)?.seat ?? null
        if (this.mySeat === null && room.status === "LOBBY") {
            const free = freeSeat(room)
            if (free !== null) {
                room.seats[free] = {
                    seat: free,
                    occupant: { kind: "PLAYER", user: this.me, ready: false, connected: true },
                }
                this.mySeat = free
            }
        }
        if (this.mySeat === null && !room.spectators.some((u) => u.uid === this.me.uid)) {
            room.spectators = [...room.spectators, this.me]
        }
        this.pushRoom(true)
        this.pushLobby()
        if (this.game) this.pushGame()
    }

    private pushLobby(): void {
        this.emit({ t: "lobby.rooms", rooms: [...rooms.values()].map(summary) })
    }

    private pushRoom(joined = false): void {
        const room = this.room()
        if (!room) return
        countSeats(room)
        this.emit({ t: joined ? "room.joined" : "room.state", room: { ...room, code: room.private ? room.code : "" }, yourSeat: this.mySeat })
    }

    /** The real server sends a Croatian sentence here; the client renders the
     *  CODE through the dictionary anyway, so echoing it is enough. */
    private error(code: ErrorCode, ref?: ClientMessageType): void {
        this.emit({ t: "error", code, message: code, ref })
    }

    handle(msg: ClientMessage): void {
        if (this.disposed) return
        switch (msg.t) {
            case "liveActivity.tokens":
                // iOS lock-screen tokens mean nothing without APNs behind
                // them; accept the frame silently so `/igra?mock=1` never
                // answers it with an error.
                return
            case "hello":
                if (msg.guest) this.me = {
                    uid: `mock-guest:${msg.guest.secret.slice(0, 12)}`,
                    name: msg.guest.name,
                    avatarUrl: null,
                    guest: true,
                    gameStats: MOCK_STATS,
                }
                this.emit({ t: "hello.ok", user: this.me, v: msg.v }, 30)
                return
            case "ping":
                this.emit({ t: "pong" }, 5)
                return
            case "lobby.subscribe":
                this.pushLobby()
                return
            case "lobby.unsubscribe":
                return
            case "room.create": {
                const room = this.makeRoom(msg.name, msg.targetScore, msg.private, this.me.uid)
                room.gameEndRule = isQuickGame(room.targetScore) ? "prolaz" : (msg.gameEndRule ?? "prolaz")
                room.noDeclarations = isQuickGame(room.targetScore) || msg.noDeclarations === true
                room.allowBela = isQuickGame(room.targetScore) || !room.noDeclarations || msg.allowBela !== false
                room.allowSpectators = msg.allowSpectators === true
                room.minWinRatePercent = msg.minWinRatePercent ?? 0
                room.trickReview = msg.trickReview ?? "off"
                room.seats[0] = {
                    seat: 0,
                    occupant: { kind: "PLAYER", user: this.me, ready: false, connected: true },
                }
                rooms.set(room.id, room)
                this.roomId = room.id
                this.mySeat = 0
                this.pushRoom(true)
                this.pushLobby()
                return
            }
            case "room.join": {
                const room = rooms.get(msg.roomId)
                if (!room) {
                    this.error("ROOM_NOT_FOUND", msg.t)
                    return
                }
                this.joinRoom(room)
                return
            }
            case "room.joinByCode": {
                const room = [...rooms.values()].find((r) => r.private && r.code === msg.code)
                if (!room) {
                    this.error("ROOM_NOT_FOUND", msg.t)
                    return
                }
                this.joinRoom(room, true)
                return
            }
            case "room.leave": {
                const room = this.room()
                if (room) {
                    if (this.mySeat !== null) room.seats[this.mySeat] = { seat: this.mySeat, occupant: null }
                    room.spectators = room.spectators.filter((u) => u.uid !== this.me.uid)
                    countSeats(room)
                    const hasHuman = room.seats.some((slot) => slot.occupant?.kind === "PLAYER")
                    if (room.status === "LOBBY" && !hasHuman && room.spectators.length === 0) {
                        rooms.delete(room.id)
                        games.delete(room.id)
                    }
                }
                this.roomId = null
                this.mySeat = null
                this.emit({ t: "room.left" })
                this.pushLobby()
                return
            }
            case "room.sit": {
                const room = this.room()
                if (!room) return
                if (room.seats[msg.seat].occupant) {
                    this.error("SEAT_TAKEN", msg.t)
                    return
                }
                if (this.mySeat !== null) room.seats[this.mySeat] = { seat: this.mySeat, occupant: null }
                room.seats[msg.seat] = {
                    seat: msg.seat,
                    occupant: { kind: "PLAYER", user: this.me, ready: false, connected: true },
                }
                room.spectators = room.spectators.filter((u) => u.uid !== this.me.uid)
                this.mySeat = msg.seat
                this.pushRoom()
                return
            }
            case "room.stand": {
                const room = this.room()
                if (!room || this.mySeat === null) return
                // Standing up makes you a spectator, so a room without them
                // refuses it (server `Room.stand`).
                if (!room.allowSpectators) { this.error("SPECTATORS_DISABLED", msg.t); return }
                room.seats[this.mySeat] = { seat: this.mySeat, occupant: null }
                room.spectators = [...room.spectators, this.me]
                this.mySeat = null
                this.pushRoom()
                return
            }
            case "room.addBot": {
                const room = this.room()
                if (!room) return
                if (room.seats[msg.seat].occupant) {
                    this.error("SEAT_TAKEN", msg.t)
                    return
                }
                room.seats[msg.seat] = {
                    seat: msg.seat,
                    occupant: {
                        kind: "BOT",
                        name: botUser(room.seats.flatMap((seat) => seat.occupant?.kind === "BOT" ? [seat.occupant.name] : [])),
                        avatarPreset: botAvatar(),
                    },
                }
                this.pushRoom()
                return
            }
            case "room.removeBot": {
                const room = this.room()
                if (!room) return
                if (room.seats[msg.seat].occupant?.kind !== "BOT") return
                room.seats[msg.seat] = { seat: msg.seat, occupant: null }
                this.pushRoom()
                return
            }
            case "room.setPrivate": {
                const room = this.room()
                if (!room) return
                // Any seated player, like the real server (`Room.setPrivate`).
                if (this.mySeat === null) { this.error("BAD_REQUEST", msg.t); return }
                room.private = msg.private
                this.pushRoom()
                this.pushLobby()
                return
            }
            case "profile.setName": {
                /* The in-game name (protocol `profile.setName`). The real
                   server hands the write to the backend, which owns the
                   once-a-week clock; the mock keeps that clock in memory so
                   `/igra?mock=1` shows the refusal too — a second change in
                   the same session is exactly how the limit is met in real
                   life. */
                const name = typeof msg.name === "string" ? msg.name.trim() : ""
                if (name.length === 0 || name.length > LIMITS.playerNameMax) { this.error("BAD_REQUEST", msg.t); return }
                if (this.nameChangedAt !== null) {
                    const nextChangeAt = this.nameChangedAt + NAME_CHANGE_INTERVAL_MS
                    this.emit({ t: "profile.name", name: this.me.name, nextChangeAt })
                    this.error("NAME_RATE_LIMITED", msg.t)
                    return
                }
                this.nameChangedAt = Date.now()
                this.me = { ...this.me, name }
                const room = this.room()
                if (room) {
                    for (const seat of room.seats) {
                        const occupant = seat.occupant
                        if (occupant?.kind === "PLAYER" && occupant.user.uid === this.me.uid) occupant.user = this.me
                    }
                }
                this.emit({ t: "profile.name", name, nextChangeAt: this.nameChangedAt + NAME_CHANGE_INTERVAL_MS })
                if (room) { this.pushRoom(); this.pushLobby() }
                return
            }
            case "profile.setAvatar": {
                /* The picked face (protocol `profile.setAvatar`). The real
                   server validates against the same 16 ids and, having no
                   internal write for the avatar, keeps the change on the
                   connection; the mock has no backend at all, so "in memory"
                   is the faithful behaviour here rather than a shortcut. */
                if (!isAvatarId(msg.preset)) { this.error("BAD_REQUEST", msg.t); return }
                this.me = { ...this.me, avatarPreset: msg.preset }
                const avatarRoom = this.room()
                if (avatarRoom) {
                    for (const seat of avatarRoom.seats) {
                        const occupant = seat.occupant
                        if (occupant?.kind === "PLAYER" && occupant.user.uid === this.me.uid) occupant.user = this.me
                    }
                }
                this.emit({ t: "profile.avatar", preset: msg.preset })
                if (avatarRoom) this.pushRoom()
                return
            }
            case "room.setOptions": {
                // The mock mirrors the server's guards (game/README.md §3):
                // host only, lobby only, absent fields left alone, and the
                // bela follows the declarations exactly as `room.create` sets
                // it. A mock that accepts what the server refuses teaches the
                // UI a room the server never builds.
                const room = this.room()
                if (!room) return
                if (room.hostUid !== this.me.uid) { this.error("NOT_HOST", msg.t); return }
                // Same code the real server sends (`Room.requireLobby`).
                if (room.status === "PLAYING") { this.error("ALREADY_STARTED", msg.t); return }
                if (msg.targetScore !== undefined) room.targetScore = msg.targetScore
                if (msg.gameEndRule !== undefined) room.gameEndRule = msg.gameEndRule
                // Re-resolved from the pair, like the server's `setOptions`.
                if (isQuickGame(room.targetScore)) room.gameEndRule = "prolaz"
                if (msg.allowSpectators !== undefined) room.allowSpectators = msg.allowSpectators
                if (msg.noDeclarations !== undefined) room.noDeclarations = msg.noDeclarations
                if (msg.allowBela !== undefined) room.allowBela = msg.allowBela
                if (msg.trickReview !== undefined) room.trickReview = msg.trickReview
                if (isQuickGame(room.targetScore)) {
                    room.noDeclarations = true
                    room.allowBela = true
                } else if (!room.noDeclarations) room.allowBela = true
                this.pushRoom()
                this.pushLobby()
                return
            }
            case "room.ready": {
                const room = this.room()
                if (!room || this.mySeat === null) return
                const occupant = room.seats[this.mySeat].occupant
                if (occupant?.kind === "PLAYER") {
                    room.seats[this.mySeat] = {
                        seat: this.mySeat,
                        occupant: { ...occupant, ready: msg.ready },
                    }
                }
                this.pushRoom()
                return
            }
            case "room.start": {
                const room = this.room()
                if (!room) return
                if (this.mySeat === null) {
                    this.error("BAD_REQUEST", msg.t)
                    return
                }
                const humans = room.seats
                    .map((seat) => seat.occupant)
                    .filter((occupant) => occupant?.kind === "PLAYER")
                if (humans.length === 0 || humans.some((occupant) => !occupant.ready)) {
                    this.error("BAD_REQUEST", msg.t)
                    return
                }
                if (room.seats.some((seat) => seat.occupant === null)) {
                    this.error("NOT_ENOUGH_PLAYERS", msg.t)
                    return
                }
                room.status = "PLAYING"
                const game = new MockGame(room.targetScore, room.gameEndRule, room.noDeclarations, room.allowBela, room.trickReview)
                game.startDeal()
                games.set(room.id, game)
                this.pushRoom()
                this.pushLobby()
                this.pushGame(300)
                this.scheduleBot()
                return
            }
            case "game.bid": {
                if (!this.game || this.mySeat === null) return
                if (this.game.turn() !== this.mySeat) {
                    this.error("NOT_YOUR_TURN", msg.t)
                    return
                }
                this.game.bid(this.mySeat, msg.trump)
                this.pushGame()
                this.scheduleBot()
                return
            }
            case "game.pass": {
                if (!this.game || this.mySeat === null) return
                if (this.game.turn() !== this.mySeat) {
                    this.error("NOT_YOUR_TURN", msg.t)
                    return
                }
                this.game.pass(this.mySeat)
                this.pushGame()
                this.scheduleBot()
                return
            }
            case "game.play": {
                if (!this.game || this.mySeat === null) return
                if (this.game.turn() !== this.mySeat) {
                    this.error("NOT_YOUR_TURN", msg.t)
                    return
                }
                if (!this.game.play(this.mySeat, msg.card, msg.bela)) {
                    this.error("ILLEGAL_MOVE", msg.t)
                    return
                }
                this.pushGame()
                this.scheduleBot()
                return
            }
            case "game.nextDeal": {
                // The real server counts this as one ACK per connected human
                // seat and advances when the last one is in (README §3.1).
                // A mock table has exactly one human — us — so our ack IS the
                // last one; a spectator has no seat and no vote.
                if (!this.game || this.mySeat === null) return
                this.game.nextDeal()
                this.pushGame()
                this.scheduleBot()
                return
            }
            case "chat.react": {
                // Echoed straight back so `/igra?mock=1` can demo the seat
                // bubbles; the real server also fans it out to the room and
                // enforces `LIMITS.reactionCooldownMs`.
                this.emit({
                    t: "chat.reaction",
                    from: this.me,
                    seat: this.mySeat,
                    reaction: msg.reaction,
                    at: Date.now(),
                })
                return
            }
        }
    }

    /** One `game.state` + one `game.events` frame, exactly like the server. */
    private pushGame(ms = NETWORK_MS): void {
        const game = this.game
        if (!game) return
        const room = this.room()
        if (game.phase === "GAME_OVER" && room?.status === "PLAYING") {
            room.status = "LOBBY"
            for (const slot of room.seats) {
                if (slot.occupant?.kind === "PLAYER") slot.occupant.ready = false
            }
            this.pushRoom()
            this.pushLobby()
        }
        const events = game.events
        game.events = []
        const turn = game.turn()
        const paused = turn === null || game.declarationsUntil > Date.now()
        const playerTurn = turn !== null && room?.seats[turn]?.occupant?.kind === "PLAYER"
        const turnDeadline = paused || !playerTurn ? null : Date.now() + DEFAULTS.turnTimeoutMs
        // EVENTS BEFORE THE STATE, exactly like `gameRoom.ts#apply`: the
        // events describe the transition and the state is its result. The
        // other way round — which this mock used to do — the client saw
        // `phase: "DEAL_DONE"` with an empty event queue for one frame, so
        // the deal summary opened, closed again when the trick's events
        // landed a moment later, and reopened after their dwell. A flicker
        // that exists only in the mock is worse than no mock at all.
        if (events.length > 0) this.emit({ t: "game.events", events }, ms)
        this.emit({
            t: "game.state",
            view: game.view(this.mySeat),
            declarationsPending: game.declarationsUntil > Date.now(),
            turnDeadline,
            turnDurationMs: turnDeadline === null ? null : DEFAULTS.turnTimeoutMs,
            autoPlayed: false,
        }, ms)
    }

    /** Bots think for a beat so the table doesn't snap through a whole deal. */
    private scheduleBot(): void {
        const game = this.game
        if (!game) return
        if (game.declarationsUntil > Date.now()) {
            this.later(() => { if (this.game !== game) return; this.pushGame(); this.scheduleBot() }, game.declarationsUntil - Date.now() + 5)
            return
        }
        if (game.phase === "DEAL_DONE") {
            // The ack fallback, mirroring the real server: normally the
            // client's `game.nextDeal` gets here first.
            this.later(() => {
                if (this.game !== game || game.phase !== "DEAL_DONE") return
                game.nextDeal()
                this.pushGame()
                this.scheduleBot()
            }, DEAL_DONE_AUTO_MS)
            return
        }
        const turn = game.turn()
        if (turn === null || turn === this.mySeat) return
        this.later(() => {
            if (!this.game || this.game !== game) return
            if (game.phase === "BIDDING") game.botBid(turn)
            else game.botPlay(turn)
            this.pushGame()
            this.scheduleBot()
        }, BOT_THINK_MS)
    }
}

/** Transport factory `useGameSocket` swaps in for `?mock=1`. */
export function createMockTransport(handlers: GameTransportHandlers): GameTransport {
    const server = new MockServer(handlers)
    return {
        send: (msg) => server.handle(msg),
        close: () => server.dispose(),
    }
}
