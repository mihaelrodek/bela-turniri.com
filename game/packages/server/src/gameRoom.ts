/* ──────────────────────────────────────────────────────────────────────────
   The authoritative game inside a started room (README §3 "Igra", "Timeri").

   Holds the full `GameState` — which never leaves this process. Every member
   receives only `viewFor(state, theirSeat)`; spectators get `viewFor(state, null)`.

   Turn handling:
     • human on turn (connected OR on a seat hold) → `turnTimeoutMs` deadline;
       on expiry the seat's bot plays ONE move for them and the next
       `game.state` carries `autoPlayed: true`. An away player is deliberately
       NOT fast-forwarded: the table keeps its normal rhythm while their seat
       is held, and they can walk back in mid-deadline (README §3 "Timeri")
     • bot seat → the bot acts after a random think delay
     • DECLARING                → nobody is on turn. One timer, `declaringMs`
       (README §3.1), closes the opt-out window with `FINISH_DECLARING`;
       `game.declare` from a seated human flips that seat's answer meanwhile.
       The deadline is fixed when the window opens and survives every
       re-`schedule()` in between — an answer must not restart the clock
     • DEAL_DONE                → `game.nextDeal` is a per-seat ACK: the deal
       advances as soon as every CONNECTED human seat has acked (bots and
       seats on hold do not vote), and otherwise on the `dealDoneAutoMs`
       fallback timer. Acks are kept per deal and reset with it.
       A deal that DECIDES the game never gets here: the engine settles it
       straight into GAME_OVER (README §1.7), so this phase always means
       "another deal follows" and nothing has to auto-advance a finished game
     • GAME_OVER                → the room is marked FINISHED and, once,
       `statsReporter.reportGameResult` tells the backend about it (README §8)
       and every seated human's Live Activity gets its `end` (README §3)
   ────────────────────────────────────────────────────────────────────── */

import {
    EngineError,
    legalBids,
    legalMoves,
    newGame,
    reduce,
    SEATS,
    viewFor,
} from "@bela/engine"
import type { Card, GameAction, GameEvent, GameState, PlayerView, Seat, Suit } from "@bela/engine"
import type { ServerMessage } from "@bela/protocol"
import type { Timings } from "./config.js"
import { codeFromEngine, ProtocolError } from "./errors.js"
import { chooseBid, chooseCard, makeBot, thinkDelay } from "./bots.js"
import type { Bot } from "./bots.js"
// Two numbers from the demo CONTRACT, never from `demo/identities.ts`: this
// module runs in every server and must not pull the name corpus into memory on
// one started without the flag.
import { DEMO_TEMPO_CEILING_MS, DEMO_TEMPO_HEADROOM_MS } from "./demo/types.js"
import type { DemoTempo } from "./demo/types.js"

/** A fake person's "no thinking needed" throw, ms (`demoThinkMs`). */
const DEMO_SNAP_MS: readonly [number, number] = [350, 950]
/** How often a fake person with real options throws without visible thought. */
const DEMO_SNAP_CHANCE = 0.3
import { newSeed } from "./ids.js"
import { randomUUID } from "node:crypto"
import { reportGameAbandoned, reportGameCompleted, reportGameStarted } from "./analyticsReporter.js"
import type { LiveActivitySnapshot } from "./liveActivity.js"
import { log } from "./log.js"
import type { Room } from "./room.js"
import { ReplayRecorder } from "./replay.js"
import { reportGameResult } from "./statsReporter.js"
import type { SeatLeaver } from "./statsReporter.js"
import type { Connection } from "./ws.js"


type Timer = ReturnType<typeof setTimeout>

function unref(t: Timer): Timer {
    if (typeof t.unref === "function") t.unref()
    return t
}

export class GameRoom {
    state: GameState
    private declarationsUntil = 0
    /** Epoch ms when the current `DECLARING` window closes; null outside it. */
    private declaringUntil: number | null = null

    private readonly room: Room
    private readonly t: Timings
    /** One bot serves every bot seat: it is stateless and level-free (README §5). */
    private readonly bot: Bot
    /** Seats that have acked the deal currently on screen (`dealAcksFor`). */
    private readonly dealAcks: Set<Seat>
    private dealAcksFor: number | null
    private turnTimer: Timer | null
    private botTimer: Timer | null
    private dealDoneTimer: Timer | null
    private declaringTimer: Timer | null
    private turnDeadline: number | null
    private turnDurationMs: number | null
    private lastAutoPlayed: boolean
    private scheduledSeat: Seat | null
    private scheduledAsBot: boolean | null
    private disposed: boolean
    private readonly analyticsRunId: string
    private readonly startedAt: number
    private autoPlayedActions: number
    private analyticsTerminalReported: boolean
    /**
     * The full record of this game, kept alongside the state because the
     * engine does not keep it: hands and tricks are discarded when the next
     * deal starts (`replay.ts`). Bounded, in-memory, and read exactly once —
     * at GAME_OVER, to travel with the stats report (README §8.8).
     */
    private readonly replay: ReplayRecorder
    /**
     * 2026-12-02: the last real person who gave each seat up for good during
     * THIS run (`noteAbandoned`). Per GameRoom, and a GameRoom is one run, so
     * a rematch starts with none. Read once, at GAME_OVER, so the leaver is
     * reported in his own seat instead of the bot that finished it.
     */
    private readonly leavers = new Map<Seat, SeatLeaver>()

    constructor(room: Room, timings: Timings) {
        this.room = room
        this.t = timings
        this.bot = makeBot()
        this.dealAcks = new Set<Seat>()
        this.dealAcksFor = null
        this.turnTimer = null
        this.botTimer = null
        this.dealDoneTimer = null
        this.declaringTimer = null
        this.turnDeadline = null
        this.turnDurationMs = null
        this.lastAutoPlayed = false
        this.scheduledSeat = null
        this.scheduledAsBot = null
        this.disposed = false
        this.analyticsRunId = randomUUID()
        this.startedAt = Date.now()
        this.autoPlayedActions = 0
        this.analyticsTerminalReported = false
        // `trickReview` travels in the engine config because `viewFor(state,
        // seat)` — the only place the redaction can be enforced — has nothing
        // but the state to read it from. It changes no rule of play.
        this.state = newGame({ targetScore: room.targetScore, gameEndRule: room.gameEndRule, seed: newSeed(), noDeclarations: room.noDeclarations, allowBela: room.allowBela, trickReview: room.trickReview })
        // After `newGame`, because deal 1 is already dealt by then and the
        // recorder opens its first deal from the state it is handed.
        this.replay = new ReplayRecorder(this.state, this.startedAt)
    }

    /** Stable id for lifecycle reports belonging to this one started game. */
    get runId(): string {
        return this.analyticsRunId
    }

    /**
     * A real person confirmed-abandoned `seat` mid-game (README §8.4,
     * `abandoned`). The last one wins: whoever left the seat most recently is
     * the one whose cards the bot played to the end.
     */
    noteAbandoned(seat: Seat, leaver: SeatLeaver): void {
        if (this.state.phase === "GAME_OVER") return
        this.leavers.set(seat, leaver)
    }

    /** First broadcast + first timer, right after `room.start`. */
    begin(): void {
        reportGameStarted(this.analyticsRunId, this.room, this.startedAt)
        this.schedule()
        this.broadcastState()
    }

    /* ───────────────────────── client actions ───────────────────────── */

    private seatOf(conn: Connection): Seat {
        const uid = conn.user?.uid
        if (!uid) throw new ProtocolError("UNAUTHENTICATED")
        const seat = this.room.seatOfUid(uid)
        if (seat === null) throw new ProtocolError("NOT_YOUR_TURN", "Ne sjedite za stolom.")
        return seat
    }

    bid(conn: Connection, trump: Suit): void {
        this.applyChecked({ type: "BID", seat: this.seatOf(conn), trump }, false)
    }

    pass(conn: Connection): void {
        this.applyChecked({ type: "PASS", seat: this.seatOf(conn) }, false)
    }

    /** `bela` is the answer to "Zovi belu?" the client asked before sending the
     *  move (README §1.4). Absent = announce, which is also what the turn
     *  timeout and every bot move below produce. */
    play(conn: Connection, card: Card, bela?: boolean): void {
        if (this.declarationsUntil > Date.now()) throw new ProtocolError("BAD_REQUEST", "Pričekajte prikaz zvanja.")
        this.applyChecked({ type: "PLAY", seat: this.seatOf(conn), card, bela }, false)
    }

    /**
     * "Želiš li prijaviti zvanja?" — the seat's answer during the `DECLARING`
     * window (README §1.4). Any seated human, any number of times; the engine
     * refuses it outside the window (`BAD_PHASE`). `autoPlayed: false`: a
     * choice somebody made is not a move the server made for them. No event
     * leaves the engine for it, so this is a state broadcast only, and the
     * answer rides back to its own seat as `PlayerView.myDeclaring`.
     */
    declare(conn: Connection, declare: boolean): void {
        this.applyChecked({ type: "DECLARE", seat: this.seatOf(conn), declare }, false)
    }

    /**
     * "I have read the receipt." NOT "deal now": one player closing their
     * summary used to yank the table forward under everybody else, which is
     * why the client stopped sending this at all and the 8 s timer became the
     * only pace. It is an ACK now — the table advances when every connected
     * human has acked, so a solo game against bots is instant and a table of
     * four waits for the slowest of the four, capped by `dealDoneAutoMs`.
     *
     * `seatOf` throws for a spectator: watching is not voting.
     */
    nextDeal(conn: Connection): void {
        const seat = this.seatOf(conn)
        if (this.state.phase !== "DEAL_DONE") return
        this.ackDeal(seat)
    }

    /** Record one seat's ack for the deal on screen and advance if it was the
     *  last one outstanding. */
    private ackDeal(seat: Seat): void {
        if (this.dealAcksFor !== this.state.dealNo) {
            this.dealAcksFor = this.state.dealNo
            this.dealAcks.clear()
        }
        this.dealAcks.add(seat)
        this.advanceIfAllAcked()
    }

    /** Every connected human seat has acked (and there is at least one). A
     *  disconnected player — seat on hold — and a bot never hold the table. */
    private allConnectedHumansAcked(): boolean {
        if (this.dealAcksFor !== this.state.dealNo) return false
        let voters = 0
        for (const seat of SEATS) {
            const slot = this.room.slotAt(seat)
            if (!slot || slot.kind !== "PLAYER" || !slot.connected) continue
            voters += 1
            if (!this.dealAcks.has(seat)) return false
        }
        return voters > 0
    }

    private advanceIfAllAcked(): boolean {
        if (this.state.phase !== "DEAL_DONE") return false
        if (!this.allConnectedHumansAcked()) return false
        // `autoPlayed: false` — a deal somebody asked for is not a deal the
        // server played for them.
        this.autoApply({ type: "NEXT_DEAL" }, false)
        return true
    }

    /* ───────────────────────── engine plumbing ───────────────────────── */

    private applyChecked(action: GameAction, autoPlayed: boolean): void {
        if (this.disposed) throw new ProtocolError("BAD_REQUEST", "Igra više nije aktivna.")
        try {
            this.apply(action, autoPlayed)
        } catch (e) {
            throw toProtocolError(e)
        }
    }

    private apply(action: GameAction, autoPlayed: boolean): void {
        if (autoPlayed && action.type !== "NEXT_DEAL") this.autoPlayedActions += 1
        const before = this.state
        const result = reduce(before, action)
        this.state = result.state
        // Before the broadcasts, and never inside a try/catch of its own: the
        // recorder is pure bookkeeping over data the reducer already produced,
        // so if it can throw at all, the replay is wrong and we want to see it
        // in a test rather than ship a silently empty archive.
        this.replay.observe(before, result.state, result.events)
        // Not when the same action also ENDED the game: on "dosta" a pair can
        // go out on its declarations alone (README §1.7), and arming the
        // display window then made `schedule()` park the GAME_OVER
        // finalisation (stats, live activity, room back to LOBBY) behind an
        // 8 s timer that a room emptying out in the meantime would cancel for
        // good. The client's own event queue still plays the reveal first.
        const revealed = result.state.phase === "GAME_OVER"
            ? undefined
            : result.events.find((event) => event.type === "DECLARATIONS_REVEALED")
        if (revealed) {
            // "Nitko nema zvanja" needs a glance, not the full read of a
            // list (2026-10-08, owner: the pause read as a hang).
            const ms = revealed.scoringTeam === null
                ? Math.min(this.t.declarationsMs, this.t.declarationsNoneMs)
                : this.t.declarationsMs
            this.declarationsUntil = Date.now() + ms
        }
        this.lastAutoPlayed = autoPlayed
        this.schedule()
        // Events BEFORE the state on purpose: the events describe the
        // transition and the state is its result, so a client that reacts to
        // `game.state` (e.g. "phase is GAME_OVER, show the dialog") can rely
        // on every event of that transition having already arrived. The UI's
        // event queue is order-agnostic; the ordering matters for anything
        // that treats the state as the "done" signal.
        this.broadcastEvents(result.events)
        this.broadcastState()
    }

    /* ───────────────────────── broadcasting ───────────────────────── */

    private broadcastEvents(events: GameEvent[]): void {
        if (events.length === 0) return
        this.room.broadcast({ t: "game.events", events })
    }

    private stateMessage(seat: Seat | null, cache: Map<Seat | null, PlayerView>): ServerMessage {
        let view = cache.get(seat)
        if (!view) {
            view = viewFor(this.state, seat)
            if (this.declarationsUntil > Date.now()) view = { ...view, legalMoves: [] }
            cache.set(seat, view)
        }
        return {
            t: "game.state",
            declarationsPending: this.declarationsUntil > Date.now(),
            declaringUntil: this.state.phase === "DECLARING" ? this.declaringUntil : null,
            view,
            turnDeadline: this.turnDeadline,
            turnDurationMs: this.turnDurationMs,
            autoPlayed: this.lastAutoPlayed,
        }
    }

    broadcastState(): void {
        const cache = new Map<Seat | null, PlayerView>()
        for (const conn of this.room.conns) {
            const uid = conn.user?.uid ?? null
            const seat = uid ? this.room.seatOfUid(uid) : null
            conn.send(this.stateMessage(seat, cache))
        }
        // Rides on the same broadcast every client already gets, so the lock
        // screen can never show a state the table has not seen (README §3).
        this.room.liveActivity?.onGameState(this.room, this.liveSnapshot())
    }

    /** What the Live Activity fan-out reads: the state and the running deadline. */
    liveSnapshot(): LiveActivitySnapshot {
        return { state: this.state, turnDeadline: this.turnDeadline }
    }

    /** Used on join / reconnect so a late arrival is immediately in sync. */
    sendStateTo(conn: Connection): void {
        const uid = conn.user?.uid ?? null
        const seat = uid ? this.room.seatOfUid(uid) : null
        conn.send(this.stateMessage(seat, new Map<Seat | null, PlayerView>()))
    }

    /* ───────────────────────── scheduling ───────────────────────── */

    private currentSeat(): Seat | null {
        const st = this.state
        if (st.phase === "BIDDING") return st.bidding.turn
        if (st.phase === "PLAYING") return st.trick.turn
        return null
    }

    /**
     * Only an actual bot slot is bot-controlled. A disconnected human is NOT:
     * their seat is on hold, so the ordinary turn deadline runs and the bot
     * steps in exactly once, at expiry, through `actForSeat` (`autoPlayed`).
     * Returning true here — as this used to — meant a bot started playing for
     * anyone the instant their socket blinked.
     */
    private isBotControlled(seat: Seat): boolean {
        const slot = this.room.slotAt(seat)
        // An empty seat is played by the bot, and in a demo room that is a real
        // state: a human's hold expired and the chair waits, empty rather than
        // "Bot Ana", for the director to seat somebody (`room.vacatedSlot`).
        if (!slot) return true
        // A fake person's CARDS are the bot's — only their clock is their own
        // (`delayFor`). DEMO-LOBBY.md §2.1.
        return slot.kind === "BOT" || slot.kind === "DEMO"
    }

    /**
     * How long the seat "thinks" before the server plays for it.
     *
     * A bot gets the room's configured band. A fake person gets their own
     * tempo: mostly quick, `slowChance` of the time slow — four seats with the
     * same rhythm is a tell (DEMO-LOBBY.md §3). Capped below the turn deadline
     * so the move always lands well before the ring the client is drawing for
     * that seat would run out (see `schedule`).
     */
    private delayFor(seat: Seat): number {
        const slot = this.room.slotAt(seat)
        if (slot?.kind !== "DEMO") return thinkDelay(this.t.botThinkMinMs, this.t.botThinkMaxMs)
        const drawn = this.demoThinkMs(seat, slot.identity.tempo)
        return Math.max(0, Math.min(drawn, DEMO_TEMPO_CEILING_MS, this.t.turnTimeoutMs - DEMO_TEMPO_HEADROOM_MS))
    }

    /**
     * A fake person's think time depends on WHAT they are looking at, the way
     * a real player's does (2026-10-30, owner: "da igraju prirodnije i
     * ponekad brže"). The identity's `DemoTempo` is still the baseline; the
     * situation bends it:
     *
     *   • one legal card, or the last card in hand — it plays itself:
     *     `DEMO_SNAP_MS`, no thinking to show;
     *   • two legal cards — a glance, the fast band shrunk;
     *   • following a trick with real options — a human often throws at
     *     once when the card is obvious (`DEMO_SNAP_CHANCE` of the time),
     *     otherwise the usual fast/slow draw;
     *   • leading a trick — the one moment a plan is being made, a touch
     *     longer than the baseline;
     *   • bidding — "dalje" comes quickly more often than a call does.
     *
     * On top of that each seat carries a `rhythm` that drifts a little every
     * move, so one person plays a brisk stretch and then slows down instead
     * of every move being an independent coin — four independent coins is
     * its own tell (DEMO-LOBBY.md §3). Ordinary `BOT` seats never come here:
     * their flow stays the configured band on purpose.
     */
    private demoThinkMs(seat: Seat, tempo: DemoTempo): number {
        const st = this.state
        const rhythm = this.driftRhythm(seat)
        const scale = (ms: number) => Math.round(ms * rhythm)
        const draw = (band: readonly [number, number], k = 1) =>
            scale(thinkDelay(Math.round(band[0] * k), Math.round(band[1] * k)))
        const snap = () => scale(thinkDelay(DEMO_SNAP_MS[0], DEMO_SNAP_MS[1]))

        if (st.phase === "PLAYING") {
            const legal = legalMoves(st, seat)
            const inHand = st.hands[seat]?.length ?? 0
            if (legal.length <= 1 || inHand <= 1) return snap()
            if (legal.length === 2) return draw(tempo.fastMs, 0.6)
            const leading = st.trick.cards.length === 0
            if (!leading && Math.random() < DEMO_SNAP_CHANCE) return snap()
            if (Math.random() < tempo.slowChance) return draw(tempo.slowMs)
            return draw(tempo.fastMs, leading ? 1.15 : 1)
        }
        if (st.phase === "BIDDING") {
            if (Math.random() < DEMO_SNAP_CHANCE) return draw(tempo.fastMs, 0.5)
            if (Math.random() < tempo.slowChance) return draw(tempo.slowMs)
            return draw(tempo.fastMs)
        }
        const band = Math.random() < tempo.slowChance ? tempo.slowMs : tempo.fastMs
        return draw(band)
    }

    /** Per-seat tempo drift, a random walk pinned to [0.75, 1.3] (see
     *  `demoThinkMs`). Reset with the room, never with the deal. */
    private readonly rhythm = new Map<Seat, number>()
    private driftRhythm(seat: Seat): number {
        const prev = this.rhythm.get(seat) ?? 1
        const next = Math.max(0.75, Math.min(1.3, prev + (Math.random() - 0.5) * 0.18))
        this.rhythm.set(seat, next)
        return next
    }

    private clearTimers(): void {
        if (this.turnTimer) clearTimeout(this.turnTimer)
        if (this.botTimer) clearTimeout(this.botTimer)
        if (this.dealDoneTimer) clearTimeout(this.dealDoneTimer)
        if (this.declaringTimer) clearTimeout(this.declaringTimer)
        this.turnTimer = null
        this.botTimer = null
        this.dealDoneTimer = null
        this.declaringTimer = null
    }

    private schedule(): void {
        this.clearTimers()
        if (this.disposed) return
        const st = this.state
        // The window's deadline belongs to the window: forgotten the moment
        // the phase is anything else, so the next deal opens a fresh one.
        if (st.phase !== "DECLARING") this.declaringUntil = null

        if (st.phase === "DECLARING") {
            this.turnDeadline = null
            this.turnDurationMs = null
            this.scheduledSeat = null
            this.scheduledAsBot = null
            // Armed ONCE per window. `schedule()` runs again after every
            // `game.declare` (it is an ordinary `apply`), and re-arming from
            // `declaringMs` there would let a seat that keeps toggling hold
            // the whole table — so the timer is always for whatever is LEFT.
            if (this.declaringUntil === null) this.declaringUntil = Date.now() + this.t.declaringMs
            this.declaringTimer = unref(
                setTimeout(() => {
                    this.declaringTimer = null
                    // Not a move made for anybody: the window simply closed.
                    this.autoApply({ type: "FINISH_DECLARING" }, false)
                }, Math.max(0, this.declaringUntil - Date.now())),
            )
            return
        }

        if (this.declarationsUntil > Date.now()) {
            this.turnDeadline = null
            this.turnDurationMs = null
            this.scheduledSeat = null
            this.scheduledAsBot = null
            this.botTimer = unref(setTimeout(() => {
                this.declarationsUntil = 0
                this.schedule()
                this.broadcastState()
            }, this.declarationsUntil - Date.now()))
            return
        }

        if (st.phase === "GAME_OVER") {
            this.turnDeadline = null
            this.turnDurationMs = null
            this.scheduledSeat = null
            this.scheduledAsBot = null
            // `apply()` only reaches this branch once per game (the engine's
            // `reduce()` sets GAME_OVER exactly once, and once here neither
            // `apply()` nor `onPresenceChanged()` calls `schedule()` again —
            // see their guards), so this is exactly-once, not per-broadcast.
            this.analyticsTerminalReported = true
            reportGameCompleted(this.analyticsRunId, this.room, st, this.startedAt, this.autoPlayedActions)
            reportGameResult(this.room, st, this.analyticsRunId, this.replay.build(this.room, st), this.leavers)
            this.room.liveActivity?.endAll(this.room, this.liveSnapshot())
            this.room.onGameOver(st.winner)
            return
        }

        if (st.phase === "DEAL_DONE") {
            this.turnDeadline = null
            this.turnDurationMs = null
            this.scheduledSeat = null
            this.scheduledAsBot = null
            // The FALLBACK, not the pace (2026-09-20). Nobody has to press
            // anything — the summary is a receipt, not a decision — but the
            // clients say when they are done with it (`game.nextDeal`, one
            // ack per connected human seat) and the table moves the moment
            // the last of them has. This timer is what happens when an ack
            // never comes: an old client, a tab in the background, a seat
            // whose socket is limping. Each client dismisses its own summary
            // dialog BEFORE acking, so the next deal never lands behind an
            // open modal.
            this.dealDoneTimer = unref(
                setTimeout(() => {
                    this.dealDoneTimer = null
                    this.autoApply({ type: "NEXT_DEAL" })
                }, this.t.dealDoneAutoMs),
            )
            return
        }

        const seat = this.currentSeat()
        if (seat === null) return
        const asBot = this.isBotControlled(seat)
        this.scheduledSeat = seat
        this.scheduledAsBot = asBot

        if (asBot) {
            const delay = this.delayFor(seat)
            // WHAT THE TABLE SEES vs. WHEN THE CARD FALLS. The client draws a
            // turn ring from these two fields for every `kind: "PLAYER"` seat
            // and suppresses it only for a bot — so a fake person, who IS a
            // player on the wire, must carry the ordinary human deadline or the
            // table would show a 2-second ring draining on every one of their
            // moves. The internal timer below is the tempo one; nothing else
            // reads `turnDeadline` to decide behaviour (the turn-timeout
            // auto-play is `turnTimer`, which this branch never arms).
            const human = this.room.slotAt(seat)?.kind === "DEMO"
            this.turnDeadline = Date.now() + (human ? this.t.turnTimeoutMs : delay)
            this.turnDurationMs = human ? this.t.turnTimeoutMs : delay
            this.botTimer = unref(
                setTimeout(() => {
                    this.botTimer = null
                    this.actForSeat(seat)
                }, delay),
            )
        } else {
            this.turnDeadline = Date.now() + this.t.turnTimeoutMs
            this.turnDurationMs = this.t.turnTimeoutMs
            this.turnTimer = unref(
                setTimeout(() => {
                    this.turnTimer = null
                    log.info("turn.timeout", { room: this.room.id, seat })
                    this.actForSeat(seat)
                }, this.t.turnTimeoutMs),
            )
        }
    }

    /** A seat connected or disconnected — re-evaluate who is on the clock. */
    onPresenceChanged(): void {
        if (this.disposed) return
        const st = this.state
        if (st.phase === "DEAL_DONE") {
            // Somebody we were waiting on may have just dropped: the deal is
            // held by the seats that are HERE, so re-count before re-arming.
            if (this.advanceIfAllAcked()) return
            this.schedule()
            return
        }
        // Presence changes nothing about the opt-out window: it is one clock
        // for the whole table, and a seat that comes or goes keeps whatever
        // answer it has (the default being "declare").
        if (st.phase === "DECLARING") return
        const seat = this.currentSeat()
        const asBot = seat === null ? null : this.isBotControlled(seat)
        if (seat === this.scheduledSeat && asBot === this.scheduledAsBot) return
        this.schedule()
    }

    /* ───────────────────────── bot turns ───────────────────────── */

    /** Apply an action the server decided on (bot move, timeout, auto next deal). */
    private autoApply(action: GameAction, autoPlayed = true): void {
        if (this.disposed) return
        try {
            this.apply(action, autoPlayed)
        } catch (e) {
            log.error("auto.action.failed", { room: this.room.id, action: action.type, err: e })
            // Never leave the table stuck on a broken timer.
            this.schedule()
        }
    }

    private actForSeat(seat: Seat): void {
        if (this.disposed) return
        const st = this.state
        if (this.currentSeat() !== seat) return
        const slot = this.room.slotAt(seat)
        // Acting for a human (timeout or disconnect) is what `autoPlayed` marks.
        const autoPlayed = slot?.kind === "PLAYER"
        const bot = this.bot
        // `recallTricks` — the bot's memory, not the room's review setting
        // (README §1.8). A bot is stateless between moves, so without the
        // seat-attributed history it could not remember who discarded what two
        // tricks ago; those cards fell face up in front of everyone, so it is
        // recall, not hidden information. This also holds when the bot acts
        // FOR a human (timeout or disconnect, the `autoPlayed` flag): the
        // person it stands in for would have remembered the same public play.
        // Nothing else widens — the view that reaches a BROWSER is built in
        // `stateMessage`, and that one keeps the `trickReview` rule.
        const view = viewFor(st, seat, { recallTricks: true })

        try {
            if (st.phase === "BIDDING") {
                const legal = legalBids(st, seat)
                let choice: Suit | "PASS"
                try {
                    // A human who let the clock run out said nothing, and at
                    // a bela table nothing means "dalje" — the bot must not
                    // name a trump on their behalf (2026-09-20, user
                    // request). Only the forced call ("mus", no pass
                    // allowed) still needs the bot to pick a suit.
                    choice = autoPlayed && legal.canPass ? "PASS" : chooseBid(bot, view, legal)
                } catch (e) {
                    log.warn("bot.bid.threw", { room: this.room.id, seat, err: e })
                    choice = legal.canPass ? "PASS" : (legal.suits[0] ?? "HERC")
                }
                if (choice === "PASS" && !legal.canPass) choice = legal.suits[0] ?? "HERC"
                if (choice !== "PASS" && !legal.suits.includes(choice)) {
                    choice = legal.suits[0] ?? (legal.canPass ? "PASS" : "HERC")
                }
                this.autoApply(
                    choice === "PASS"
                        ? { type: "PASS", seat }
                        : { type: "BID", seat, trump: choice },
                    autoPlayed,
                )
                return
            }

            if (st.phase === "PLAYING") {
                const legal = legalMoves(st, seat)
                const fallback = legal[0]
                if (fallback === undefined) {
                    log.error("bot.play.noLegalMoves", { room: this.room.id, seat })
                    return
                }
                let card: Card
                try {
                    card = chooseCard(bot, view, legal)
                } catch (e) {
                    log.warn("bot.play.threw", { room: this.room.id, seat, err: e })
                    card = fallback
                }
                if (!legal.includes(card)) card = fallback
                // No `bela` flag, deliberately: nobody answered "Zovi belu?"
                // — the clock ran out, the seat is away, or it is a bot — and
                // no answer ANNOUNCES (README §1.4). Twenty points is a gain
                // on the large majority of deals, so silence must not cost
                // the player them. The bot follows the same rule.
                this.autoApply({ type: "PLAY", seat, card }, autoPlayed)
            }
        } catch (e) {
            log.error("bot.turn.failed", { room: this.room.id, seat, err: e })
            this.schedule()
        }
    }

    dispose(): void {
        this.disposed = true
        this.clearTimers()
    }

    abandon(reason: string): void {
        if (this.analyticsTerminalReported || this.state.phase === "GAME_OVER") return
        this.analyticsTerminalReported = true
        reportGameAbandoned(
            this.analyticsRunId,
            this.room,
            this.state,
            this.startedAt,
            this.autoPlayedActions,
            reason,
        )
    }
}

function toProtocolError(e: unknown): ProtocolError {
    if (e instanceof ProtocolError) return e
    if (e instanceof EngineError) return new ProtocolError(codeFromEngine(e.code), e.message)
    if (typeof e === "object" && e !== null) {
        const maybe = e as { name?: unknown; code?: unknown; message?: unknown }
        if (maybe.name === "EngineError" && typeof maybe.code === "string") {
            const message = typeof maybe.message === "string" ? maybe.message : undefined
            return new ProtocolError(codeFromEngine(maybe.code), message)
        }
    }
    log.error("game.unexpected", { err: e })
    return new ProtocolError("BAD_REQUEST", "Neispravan potez.")
}
