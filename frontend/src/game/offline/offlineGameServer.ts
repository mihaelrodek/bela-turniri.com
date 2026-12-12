import { DEFAULTS, DEFAULT_AVATAR_PRESETS, LIMITS } from "@bela/protocol"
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
import { createBot } from "@bela/bots"
import { EngineError, isQuickGame, legalBids, legalMoves, newGame, reduce, viewFor } from "@bela/engine"
import type { GameAction, GameState, PlayerView, Seat, Suit } from "@bela/engine"
import { isAvatarId } from "../../components/avatars/avatarArt"
import { t } from "../../i18n"
import type { GameTransport, GameTransportHandlers } from "../types"

/* ──────────────────────────────────────────────────────────────────────────
   Offline bela — one person against three bots, with no network at all
   (2026-12-12, owner: "želim da se baš može full offline igrati").

   A `GameTransport` like the WebSocket one, so the lobby, the waiting room
   and the table are the REAL screens: they send the same `@bela/protocol`
   frames and get the same ones back. Behind it is not a copy of the rules
   (that is what the dev-only `mock/mockGameServer.ts` is) but the real thing:

     • the deal, the legal moves, the declarations and the score are the
       engine's own `newGame` / `reduce` / `viewFor`;
     • the three other seats are `@bela/bots`' heuristic bot — the same one
       the server seats — deciding from its own redacted view;
     • the pacing mirrors `game/packages/server/src/gameRoom.ts`: events
       before the state, the `DECLARING` opt-out window, the pause while the
       declarations are shown, the bot's think delay, the deal-done ack.

   WHAT IS DIFFERENT, on purpose:
     • exactly one room, and it is never listed to anybody — there is nobody;
     • no turn clock for the person: nobody is waiting, and a phone call must
       not cost a card. A bot's think delay still draws its ring;
     • nothing is reported: no stats, no karma, no replay, no Live Activity;
     • the game is SAVED to this device after every move, so closing the app
       in the middle of a deal is not the end of it.
   ────────────────────────────────────────────────────────────────────── */

const STORAGE_KEY = "bela:offlineGame:v1"
/** The last account this device greeted the real server as — written by
 *  `gameConnection.ts` (`rememberMe`, same literal), read here so a signed-in
 *  player keeps their name and face with no network to ask. */
const LAST_ME_KEY = "bela:game:lastMe:v1"

/** Server `config.ts`: how long the declarations stay on the felt. */
const DECLARATIONS_MS = 5_000
const DECLARATIONS_NONE_MS = 2_000
/** Server `dealDoneAutoMs`: the fallback when the summary is never acked. */
const DEAL_DONE_AUTO_MS = 5_000
/** A local call is instant; a beat keeps frames off the caller's own stack. */
const LOCAL_MS = 15

const BOT_NAMES: readonly string[] = [
    "Bot Ivo", "Bot Ana", "Bot Mate", "Bot Jana", "Bot Luka", "Bot Ema",
    "Bot Filip", "Bot Petra", "Bot Tin", "Bot Nina", "Bot Karlo", "Bot Sara",
    "Bot Toni", "Bot Dora", "Bot Marko", "Bot Lea", "Bot Ivan", "Bot Mia",
]

type Timer = ReturnType<typeof setTimeout>

/* ───────────────────────── the one table ─────────────────────────
   Module scope, like the mock's: the lobby page and the room page each get
   their own transport, and the table has to be there for both. */

let room: RoomState | null = null
let game: GameState | null = null
/** Until when the revealed declarations hold the table (not saved). */
let declarationsUntil = 0
/** When the `DECLARING` window closes; null outside it. */
let declaringUntil: number | null = null
let turnDeadline: number | null = null
let turnDurationMs: number | null = null
let gameTimer: Timer | null = null
/** What the table needs from the connection that is watching it. */
interface Sink {
    emit: (msg: ServerMessage) => void
    pushRoom: () => void
    pushLobby: () => void
    pushState: () => void
}
/** The connection that currently owns the table's output, if any. */
let sink: Sink | null = null
let restored = false

const bot = createBot()

function pick<T>(list: readonly T[], fallback: T): T {
    return list[Math.floor(Math.random() * list.length)] ?? fallback
}

function save(): void {
    try {
        if (room === null) localStorage.removeItem(STORAGE_KEY)
        else localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, room, game }))
    } catch {
        // Storage full or blocked: the game simply does not survive a restart.
    }
}

function restore(): void {
    if (restored) return
    restored = true
    try {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (!raw) return
        const data = JSON.parse(raw) as { v?: number; room?: RoomState; game?: GameState | null }
        if (data.v !== 1 || !data.room) return
        // A state the current engine cannot read (an update changed its
        // shape) is dropped rather than shown broken.
        if (data.game) viewFor(data.game, 0)
        room = data.room
        game = data.game ?? null
    } catch {
        room = null
        game = null
        try { localStorage.removeItem(STORAGE_KEY) } catch { /* nothing to do */ }
    }
}

function countSeats(r: RoomState): void {
    r.seatsTaken = r.seats.filter((s) => s.occupant !== null).length
    r.humans = r.seats.filter((s) => s.occupant?.kind === "PLAYER").length
    r.occupants = r.seats.map((s) => {
        const o = s.occupant
        if (!o) return null
        if (o.kind === "BOT") return { kind: "BOT", name: o.name }
        return { kind: "PLAYER", name: o.user.name, connected: o.connected, avatarPreset: o.user.avatarPreset ?? null }
    }) as RoomState["occupants"]
    r.joinable = false
}

function summary(r: RoomState): RoomSummary {
    countSeats(r)
    return {
        id: r.id,
        name: r.name,
        code: "",
        status: r.status,
        targetScore: r.targetScore,
        gameEndRule: r.gameEndRule,
        noDeclarations: r.noDeclarations,
        private: r.private,
        allowSpectators: r.allowSpectators,
        minWinRatePercent: r.minWinRatePercent,
        seatsTaken: r.seatsTaken,
        humans: r.humans,
        occupants: r.occupants,
        joinable: r.joinable,
        createdAt: r.createdAt,
    }
}

function botSeat(r: RoomState, seat: Seat): SeatInfo {
    const used = r.seats.flatMap((s) => (s.occupant?.kind === "BOT" ? [s.occupant.name] : []))
    const free = BOT_NAMES.filter((name) => !used.includes(name))
    return {
        seat,
        occupant: {
            kind: "BOT",
            name: pick(free.length > 0 ? free : BOT_NAMES, "Bot Ivo"),
            avatarPreset: pick(DEFAULT_AVATAR_PRESETS, "kralj"),
        },
    }
}

function humanSeat(r: RoomState): Seat | null {
    return r.seats.find((s) => s.occupant?.kind === "PLAYER")?.seat ?? null
}

function currentSeat(state: GameState): Seat | null {
    if (state.phase === "BIDDING") return state.bidding.turn
    if (state.phase === "PLAYING") return state.trick.turn
    return null
}

function clearGameTimer(): void {
    if (gameTimer !== null) clearTimeout(gameTimer)
    gameTimer = null
}

/** Who moves next and when — `GameRoom.schedule`, for a table of one person.
 *  Nothing runs while no connection is listening: the table waits. */
function schedule(): void {
    clearGameTimer()
    turnDeadline = null
    turnDurationMs = null
    const state = game
    if (state === null || room === null || sink === null) return
    if (state.phase !== "DECLARING") declaringUntil = null

    if (state.phase === "DECLARING") {
        // Armed once per window: an answer must not restart the clock.
        if (declaringUntil === null) declaringUntil = Date.now() + DEFAULTS.declaringMs
        gameTimer = setTimeout(() => {
            gameTimer = null
            autoApply({ type: "FINISH_DECLARING" })
        }, Math.max(0, declaringUntil - Date.now()))
        return
    }

    if (declarationsUntil > Date.now()) {
        gameTimer = setTimeout(() => {
            gameTimer = null
            declarationsUntil = 0
            schedule()
            sink?.pushState()
        }, declarationsUntil - Date.now())
        return
    }

    if (state.phase === "GAME_OVER") return

    if (state.phase === "DEAL_DONE") {
        gameTimer = setTimeout(() => {
            gameTimer = null
            autoApply({ type: "NEXT_DEAL" })
        }, DEAL_DONE_AUTO_MS)
        return
    }

    const seat = currentSeat(state)
    if (seat === null) return
    // The person's own turn has no clock here (see the header).
    if (room.seats[seat].occupant?.kind !== "BOT") return
    const delay = DEFAULTS.botThinkMinMs
        + Math.floor(Math.random() * (DEFAULTS.botThinkMaxMs - DEFAULTS.botThinkMinMs + 1))
    turnDeadline = Date.now() + delay
    turnDurationMs = delay
    gameTimer = setTimeout(() => {
        gameTimer = null
        botMove(seat)
    }, delay)
}

/** One engine step, then what the server does around it: the declarations
 *  pause, the next timer, events BEFORE the state, the room back to LOBBY
 *  when the game is over. Throws the engine's own `EngineError`. */
function apply(action: GameAction): void {
    if (game === null || room === null) return
    const result = reduce(game, action)
    game = result.state
    const over = result.state.phase === "GAME_OVER"
    const revealed = over ? undefined : result.events.find((event) => event.type === "DECLARATIONS_REVEALED")
    if (revealed) {
        declarationsUntil = Date.now() + (revealed.scoringTeam === null ? DECLARATIONS_NONE_MS : DECLARATIONS_MS)
    }
    if (over && room.status === "PLAYING") {
        room.status = "LOBBY"
        declarationsUntil = 0
        sink?.pushRoom()
        sink?.pushLobby()
    }
    schedule()
    save()
    if (result.events.length > 0) sink?.emit({ t: "game.events", events: result.events })
    sink?.pushState()
}

/** A step the table decided on. Never leaves the game stuck on a timer. */
function autoApply(action: GameAction): void {
    try {
        apply(action)
    } catch {
        schedule()
    }
}

function botMove(seat: Seat): void {
    const state = game
    if (state === null || currentSeat(state) !== seat) return
    // `recallTricks`: the bot's memory of public play, as on the server.
    const view = viewFor(state, seat, { recallTricks: true })
    if (state.phase === "BIDDING") {
        const legal = legalBids(state, seat)
        let choice: Suit | "PASS"
        try {
            choice = bot.chooseBid(view, legal, Math.random)
        } catch {
            choice = legal.canPass ? "PASS" : (legal.suits[0] ?? "HERC")
        }
        if (choice === "PASS" && !legal.canPass) choice = legal.suits[0] ?? "HERC"
        if (choice !== "PASS" && !legal.suits.includes(choice)) choice = legal.suits[0] ?? "HERC"
        autoApply(choice === "PASS" ? { type: "PASS", seat } : { type: "BID", seat, trump: choice })
        return
    }
    if (state.phase === "PLAYING") {
        const legal = legalMoves(state, seat)
        const fallback = legal[0]
        if (fallback === undefined) return
        let card = fallback
        try {
            const chosen = bot.chooseCard(view, legal, Math.random)
            if (legal.includes(chosen)) card = chosen
        } catch {
            // The first legal card: a bot that throws must not stop the table.
        }
        autoApply({ type: "PLAY", seat, card })
    }
}

function engineCode(e: unknown): ErrorCode {
    if (e instanceof EngineError) {
        if (e.code === "NOT_YOUR_TURN") return "NOT_YOUR_TURN"
        if (e.code === "ILLEGAL_MOVE") return "ILLEGAL_MOVE"
    }
    return "BAD_REQUEST"
}

/* ───────────────────────── one connection ───────────────────────── */

class OfflineServer {
    private readonly handlers: GameTransportHandlers
    private readonly timers = new Set<Timer>()
    private disposed = false
    private me: UserInfo
    /** True once this connection holds the table (joined or created it). */
    private inRoom = false
    private readonly out: Sink = {
        emit: (msg) => this.emit(msg),
        pushRoom: () => this.pushRoom(),
        pushLobby: () => this.pushLobby(),
        pushState: () => this.pushState(),
    }

    constructor(handlers: GameTransportHandlers) {
        this.handlers = handlers
        this.me = { uid: "offline:me", name: t("game.mock.youName"), avatarUrl: null }
        restore()
        this.later(() => this.handlers.onOpen(), LOCAL_MS)
    }

    dispose(): void {
        this.disposed = true
        for (const id of this.timers) clearTimeout(id)
        this.timers.clear()
        if (sink === this.out) {
            // Nobody is watching: the table stops where it is until the next
            // connection joins it again.
            sink = null
            clearGameTimer()
        }
        this.handlers.onClose()
    }

    private later(fn: () => void, ms: number): void {
        const id = setTimeout(() => {
            this.timers.delete(id)
            if (!this.disposed) fn()
        }, ms)
        this.timers.add(id)
    }

    emit(msg: ServerMessage): void {
        this.later(() => this.handlers.onMessage(msg), LOCAL_MS)
    }

    private error(code: ErrorCode, ref?: ClientMessageType): void {
        this.emit({ t: "error", code, message: code, ref })
    }

    pushLobby(): void {
        this.emit({ t: "lobby.rooms", rooms: room === null ? [] : [summary(room)] })
        // "Imaš aktivnu igru": the saved table is offered back in the lobby,
        // also after the app was closed in the middle of a deal.
        const seat = room === null ? null : humanSeat(room)
        this.emit({
            t: "game.active",
            seat: room === null || seat === null ? null : {
                roomId: room.id,
                roomName: room.name,
                code: "",
                status: room.status,
                targetScore: room.targetScore,
                seat,
                present: this.inRoom,
                holdUntil: null,
            },
        })
    }

    pushRoom(joined = false): void {
        if (room === null) return
        countSeats(room)
        this.emit({
            t: joined ? "room.joined" : "room.state",
            room: { ...room, seats: room.seats.map((s) => ({ ...s })) as RoomState["seats"], code: "" },
            yourSeat: humanSeat(room),
        })
    }

    pushState(): void {
        if (game === null || room === null) return
        const pending = declarationsUntil > Date.now()
        let view: PlayerView = viewFor(game, humanSeat(room))
        if (pending) view = { ...view, legalMoves: [] }
        this.emit({
            t: "game.state",
            declarationsPending: pending,
            declaringUntil: game.phase === "DECLARING" ? declaringUntil : null,
            view,
            turnDeadline,
            turnDurationMs,
            autoPlayed: false,
        })
    }

    /** The identity this device plays as: the guest it set up, or the account
     *  it last greeted the real server as. */
    private identify(msg: Extract<ClientMessage, { t: "hello" }>): void {
        if (msg.guest) {
            this.me = {
                uid: `offline:guest:${msg.guest.secret.slice(0, 12)}`,
                name: msg.guest.name,
                avatarUrl: null,
                guest: true,
                ...(isAvatarId(msg.guest.avatarPreset) ? { avatarPreset: msg.guest.avatarPreset } : {}),
            }
            return
        }
        try {
            const raw = localStorage.getItem(LAST_ME_KEY)
            const known = raw ? JSON.parse(raw) as Partial<UserInfo> : null
            if (known && typeof known.uid === "string" && typeof known.name === "string") {
                this.me = {
                    uid: known.uid,
                    name: known.name,
                    // An uploaded photo cannot load without a network.
                    avatarUrl: null,
                    ...(isAvatarId(known.avatarPreset) ? { avatarPreset: known.avatarPreset } : {}),
                }
            }
        } catch {
            // The default "Ti" identity stays.
        }
    }

    /** Whoever sits in the person's seat is this device's player now. */
    private claimSeat(): void {
        if (room === null) return
        for (const slot of room.seats) {
            if (slot.occupant?.kind === "PLAYER") slot.occupant = { ...slot.occupant, user: this.me, connected: true }
        }
        room.hostUid = this.me.uid
    }

    private takeTable(): void {
        sink = this.out
        this.inRoom = true
        this.claimSeat()
        this.pushRoom(true)
        this.pushLobby()
        if (game !== null) {
            schedule()
            this.pushState()
        }
    }

    private act(action: GameAction, ref: ClientMessageType): void {
        if (game === null || !this.inRoom) return
        try {
            apply(action)
        } catch (e) {
            this.error(engineCode(e), ref)
        }
    }

    handle(msg: ClientMessage): void {
        if (this.disposed) return
        const seat = room === null ? null : humanSeat(room)
        switch (msg.t) {
            case "hello":
                this.identify(msg)
                this.emit({ t: "hello.ok", user: this.me, v: msg.v })
                return
            case "ping":
                this.emit({ t: "pong" })
                return
            case "lobby.subscribe":
                this.pushLobby()
                return
            case "room.create": {
                clearGameTimer()
                const quick = isQuickGame(msg.targetScore)
                const noDeclarations = quick || msg.noDeclarations === true
                const fresh: RoomState = {
                    id: `offline-${Date.now().toString(36)}`,
                    name: msg.name?.trim().slice(0, LIMITS.roomNameMax) || t("game.offline.roomName"),
                    code: "",
                    hostUid: this.me.uid,
                    status: "LOBBY",
                    targetScore: msg.targetScore,
                    gameEndRule: quick ? "prolaz" : (msg.gameEndRule ?? "prolaz"),
                    private: true,
                    allowSpectators: false,
                    minWinRatePercent: 0,
                    noDeclarations,
                    allowBela: quick || !noDeclarations || msg.allowBela !== false,
                    trickReview: msg.trickReview ?? "off",
                    seatsTaken: 0,
                    humans: 0,
                    occupants: [null, null, null, null],
                    joinable: false,
                    createdAt: Date.now(),
                    seats: [0, 1, 2, 3].map((s) => ({ seat: s as Seat, occupant: null })) as RoomState["seats"],
                    spectators: [],
                    turnTimeoutMs: DEFAULTS.turnTimeoutMs,
                }
                // The table is ready to start: me and three bots.
                fresh.seats[0] = { seat: 0, occupant: { kind: "PLAYER", user: this.me, ready: true, connected: true } }
                for (const s of [1, 2, 3] as Seat[]) fresh.seats[s] = botSeat(fresh, s)
                room = fresh
                game = null
                declarationsUntil = 0
                declaringUntil = null
                save()
                this.takeTable()
                return
            }
            case "room.join":
                if (room === null || room.id !== msg.roomId) {
                    this.error("ROOM_NOT_FOUND", msg.t)
                    return
                }
                this.takeTable()
                return
            case "room.joinByCode":
                this.error("ROOM_NOT_FOUND", msg.t)
                return
            case "room.leave":
                // Leaving the only table there is ends it.
                clearGameTimer()
                room = null
                game = null
                declarationsUntil = 0
                declaringUntil = null
                this.inRoom = false
                save()
                this.emit({ t: "room.left" })
                this.pushLobby()
                return
            case "room.stand":
                this.error("SPECTATORS_DISABLED", msg.t)
                return
            case "room.sit": {
                if (room === null || seat === null || room.status !== "LOBBY") return
                const mine = room.seats[seat]
                const theirs = room.seats[msg.seat]
                // A swap with whoever is there: the table always stays full.
                room.seats[msg.seat] = { seat: msg.seat, occupant: mine.occupant }
                room.seats[seat] = { seat, occupant: theirs.occupant }
                save()
                this.pushRoom()
                return
            }
            case "room.addBot":
                if (room === null || room.status !== "LOBBY") return
                if (room.seats[msg.seat].occupant) { this.error("SEAT_TAKEN", msg.t); return }
                room.seats[msg.seat] = botSeat(room, msg.seat)
                save()
                this.pushRoom()
                return
            case "room.removeBot":
                if (room === null || room.status !== "LOBBY") return
                if (room.seats[msg.seat].occupant?.kind !== "BOT") return
                room.seats[msg.seat] = { seat: msg.seat, occupant: null }
                save()
                this.pushRoom()
                return
            case "room.setPrivate":
                this.pushRoom()
                return
            case "room.setOptions": {
                if (room === null) return
                if (room.status === "PLAYING") { this.error("ALREADY_STARTED", msg.t); return }
                if (msg.targetScore !== undefined) room.targetScore = msg.targetScore
                if (msg.gameEndRule !== undefined) room.gameEndRule = msg.gameEndRule
                if (msg.noDeclarations !== undefined) room.noDeclarations = msg.noDeclarations
                if (msg.allowBela !== undefined) room.allowBela = msg.allowBela
                if (msg.trickReview !== undefined) room.trickReview = msg.trickReview
                // Re-resolved from the pair, like the server's `setOptions`.
                if (isQuickGame(room.targetScore)) {
                    room.gameEndRule = "prolaz"
                    room.noDeclarations = true
                    room.allowBela = true
                } else if (!room.noDeclarations) room.allowBela = true
                save()
                this.pushRoom()
                this.pushLobby()
                return
            }
            case "room.ready": {
                if (room === null || seat === null) return
                const occupant = room.seats[seat].occupant
                if (occupant?.kind === "PLAYER") room.seats[seat] = { seat, occupant: { ...occupant, ready: msg.ready } }
                this.pushRoom()
                return
            }
            case "room.start": {
                if (room === null || seat === null || !this.inRoom) { this.error("BAD_REQUEST", msg.t); return }
                if (room.status === "PLAYING") { this.error("ALREADY_STARTED", msg.t); return }
                // There is nobody else to wait for: empty seats get a bot.
                for (const slot of room.seats) {
                    if (slot.occupant === null) room.seats[slot.seat] = botSeat(room, slot.seat)
                }
                room.status = "PLAYING"
                declarationsUntil = 0
                declaringUntil = null
                game = newGame({
                    targetScore: room.targetScore,
                    gameEndRule: room.gameEndRule,
                    seed: `offline-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`,
                    noDeclarations: room.noDeclarations,
                    allowBela: room.allowBela,
                    trickReview: room.trickReview,
                })
                save()
                schedule()
                this.pushRoom()
                this.pushLobby()
                this.pushState()
                return
            }
            case "game.bid":
                if (seat !== null) this.act({ type: "BID", seat, trump: msg.trump }, msg.t)
                return
            case "game.pass":
                if (seat !== null) this.act({ type: "PASS", seat }, msg.t)
                return
            case "game.play":
                if (seat === null) return
                if (declarationsUntil > Date.now()) { this.error("BAD_REQUEST", msg.t); return }
                this.act({ type: "PLAY", seat, card: msg.card, bela: msg.bela }, msg.t)
                return
            case "game.declare":
                if (seat !== null) this.act({ type: "DECLARE", seat, declare: msg.declare }, msg.t)
                return
            case "game.nextDeal":
                // The only person at the table has read the receipt.
                if (game?.phase === "DEAL_DONE" && this.inRoom) autoApply({ type: "NEXT_DEAL" })
                return
            case "chat.react":
                this.emit({ t: "chat.reaction", from: this.me, seat, reaction: msg.reaction, at: Date.now() })
                return
            case "profile.setName": {
                // For this table only: the account's name is the backend's.
                const name = typeof msg.name === "string" ? msg.name.trim() : ""
                if (name.length === 0 || name.length > LIMITS.playerNameMax) { this.error("BAD_REQUEST", msg.t); return }
                this.me = { ...this.me, name }
                this.claimSeat()
                save()
                this.emit({ t: "profile.name", name, nextChangeAt: Date.now() })
                if (this.inRoom) this.pushRoom()
                return
            }
            case "profile.setAvatar":
                if (!isAvatarId(msg.preset)) { this.error("BAD_REQUEST", msg.t); return }
                this.me = { ...this.me, avatarPreset: msg.preset }
                this.claimSeat()
                save()
                this.emit({ t: "profile.avatar", preset: msg.preset })
                if (this.inRoom) this.pushRoom()
                return
            default:
                // Lobby unsubscribe, Live Activity tokens, reports and blocks:
                // nothing to do with nobody else here.
                return
        }
    }
}

/** The transport `gameConnection` swaps in for an offline table. */
export function createOfflineTransport(handlers: GameTransportHandlers): GameTransport {
    const server = new OfflineServer(handlers)
    return {
        send: (msg) => server.handle(msg),
        close: () => server.dispose(),
    }
}
