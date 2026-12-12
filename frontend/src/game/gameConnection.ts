import { DEFAULTS, PROTOCOL_VERSION } from "@bela/protocol"
import type {
    ActiveSeatInfo,
    BlockedPlayer,
    ClientMessage,
    PlayerView,
    Reaction,
    ReportReason,
    RoomState,
    RoomSummary,
    Seat,
    ServerMessage,
    UserInfo,
} from "@bela/protocol"
import { wsOrigin } from "../platform"
import { readStickyRoomId, writeStickyRoomId } from "./activeRoomKey"
import { readGuest } from "./hooks/guestIdentity"
import type {
    GameConnectionStatus,
    GameError,
    GameTransport,
    GameTransportHandlers,
    QueuedGameEvent,
} from "./types"

/* ──────────────────────────────────────────────────────────────────────────
   gameConnection — the ONE game socket, hoisted out of React.

   WHY A MODULE SINGLETON (and not an app-level provider):

   Room membership has to outlive the `/igra/*` pages. The user can leave the
   table, keep their seat, and wander off to /turniri — and the app-wide
   "active room" widget still has to show that room and let them walk back in.
   With the socket owned by `useGameSocket` inside a page, unmounting the page
   killed the connection, the server saw a disconnect, and the seat started
   burning its hold for no reason.

   A provider mounted in `main.tsx` would also survive, but it would open a
   WebSocket for EVERY visitor of the site — including everyone who never
   touches the game — and it would drag the game chunk into the app's critical
   bundle. This module instead:

     • is imported only from `src/game/**`, so it stays inside the game chunk;
     • opens nothing until something ACTIVELY retains it (a game page, or the
       widget when a sticky room membership exists);
     • closes itself again `IDLE_CLOSE_MS` after the last active retainer goes.

   React reads it through `useSyncExternalStore` in `hooks/useGameSocket.ts`,
   so there is exactly one state, one reconnect ladder and one outbox no
   matter how many components are looking.

   Public URL is /ws/game; the Vite dev proxy and Caddy both forward it to the
   Node game server on 8285. The origin in front of that path comes from
   ../platform: the current page on the web, the real host in a native shell.
   ────────────────────────────────────────────────────────────────────── */

/** 1 s, 2 s, 4 s, 8 s, then a 15 s ceiling — README §3's reconnect budget. */
const RECONNECT_BASE_MS = 1_000
const RECONNECT_MAX_MS = 15_000
/** ±30 % so a server restart doesn't bring every table back in one thundering herd. */
const RECONNECT_JITTER = 0.3
/** Application-level keepalive; the server heartbeats at 25 s (README §4). */
const PING_MS = 20_000
/** No frame of ANY kind within this of a ping → the socket is dead. Needed
 *  because a suspended app's TCP socket can look open for minutes after the
 *  OS let it go (2026-10-29, owner: back from the background the table
 *  said the trump was not called and showed no talon until "some time"
 *  passed — until then nothing here ever noticed a silent socket). */
const PONG_TIMEOUT_MS = 8_000
/** The wake-up probe's patience: the player is looking at the table. Long
 *  enough for a cold mobile radio plus a slow round trip (a ~3 s pong on a
 *  healthy socket used to be torn down on every return from background). */
const WAKE_PONG_MS = 3_500
/** A silent wake probe gets one more ping before the socket is given up,
 *  and any frame since the FIRST ping still counts — so a dead socket is
 *  dropped at most WAKE_PONG_MS + WAKE_RETRY_PONG_MS (7 s) after waking. */
const WAKE_PONG_RETRIES = 1
const WAKE_RETRY_PONG_MS = 3_500
/** A pong deadline that fires this much later than it was set for did not
 *  run on time — the page was frozen/suspended (or the tab throttled) in
 *  between, so a pong may still sit in the event queue behind it. Such a
 *  timer never drops the socket; it starts a fresh probe instead. Wall
 *  clock on purpose: `performance.now()` does not advance during system
 *  sleep on every platform, `Date.now()` does. */
const STALE_TIMER_SLACK_MS = 1_500
/** Grace before an unretained socket is dropped — one page swap must not close it. */
const IDLE_CLOSE_MS = 3_000

/** Ring buffers — a long game must not grow unbounded React state. */
const MAX_EVENTS = 200
/** Reactions are on screen briefly; a handful is all the table can ever show. */
const MAX_REACTIONS = 12

/** One `chat.reaction` frame, with a local id so the bubble that renders it
 *  can be keyed and expired independently of the frames around it. */
export interface SeatReaction {
    id: number
    from: UserInfo
    /** null when a spectator reacted — there is no seat to float it over. */
    seat: Seat | null
    reaction: Reaction
    /** Server timestamp; the speech bubble expires from here. */
    at: number
}

export interface GameSocketState {
    status: GameConnectionStatus
    me: UserInfo | null
    rooms: RoomSummary[]
    room: RoomState | null
    yourSeat: Seat | null
    view: PlayerView | null
    turnDeadline: number | null
    turnDurationMs: number | null
    declarationsPending: boolean
    /** Epoch ms when the `DECLARING` opt-out window closes (README §1.4);
     *  null in every other phase. */
    declaringUntil: number | null
    autoPlayed: boolean
    events: QueuedGameEvent[]
    reactions: SeatReaction[]
    error: GameError | null
    /** Server's answer to "do I hold a seat anywhere?" (`game.active`). */
    activeSeat: ActiveSeatInfo | null
    /**
     * The in-game name as the SERVER last confirmed it, and the instant it may
     * next be changed — both from `profile.name`, both null until the player
     * actually changes it in this session.
     *
     * `me.name` is not the same thing: it is whatever the seat is wearing,
     * which may be the account name or the guest's typed one. This pair exists
     * so the settings sheet can say "spremljeno" and, on a refusal, "tek
     * <datum>" without inventing either.
     */
    gameName: string | null
    gameNameNextChangeAt: number | null
    /**
     * Epoch ms our seat stops being held while the socket is DOWN, or null.
     *
     * Derived, not received: the hold starts precisely because the server can
     * no longer talk to us, so nothing can tell us its deadline. We take the
     * moment the socket closed plus the documented `reconnectGraceMs` — the
     * same number the server used — which is what `ReconnectBanner` counts
     * down. It is cleared only after the room state confirms that the seat
     * has actually been restored.
     */
    holdUntil: number | null
    /** Room we keep membership in while away from the game pages; null = none. */
    stickyRoomId: string | null
    /** The user hid the floating widget for this room; membership is untouched. */
    widgetDismissed: boolean
    /** Monotonic id source for `events`. */
    seq: number
    /** Monotonic id source for `reactions`. */
    reactionSeq: number
    /**
     * Players I have blocked (`player.blocks`, README §3 "Prijava i
     * blokiranje"). Their uploaded photo is scrubbed from every room state
     * on arrival, so no renderer has to remember to check.
     */
    blockedPlayers: BlockedPlayer[]
}

const initialState: GameSocketState = {
    status: "closed",
    me: null,
    rooms: [],
    room: null,
    yourSeat: null,
    view: null,
    turnDeadline: null,
    turnDurationMs: null,
    declarationsPending: false,
    declaringUntil: null,
    autoPlayed: false,
    events: [],
    reactions: [],
    error: null,
    activeSeat: null,
    gameName: null,
    gameNameNextChangeAt: null,
    holdUntil: null,
    stickyRoomId: typeof window === "undefined" ? null : readStickyRoomId(),
    widgetDismissed: false,
    seq: 0,
    reactionSeq: 0,
    blockedPlayers: [],
}

let state: GameSocketState = initialState
const listeners = new Set<() => void>()

function emit(): void {
    for (const listener of listeners) listener()
}

function set(next: GameSocketState): void {
    if (next === state) return
    state = next
    emit()
}

export function subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => {
        listeners.delete(listener)
    }
}

export function getSnapshot(): GameSocketState {
    return state
}

/* ───────────────────────── sticky membership ───────────────────────── */

function setSticky(roomId: string | null): void {
    if (state.stickyRoomId === roomId) return
    writeStickyRoomId(roomId)
    set({ ...state, stickyRoomId: roomId, ...(roomId === null ? { widgetDismissed: false } : {}) })
    sync()
}

/** Hide the floating widget without giving up the seat. */
export function dismissWidget(): void {
    if (state.widgetDismissed) return
    set({ ...state, widgetDismissed: true })
}

/**
 * "Izađi iz sobe": while present in a running game this starts the two-minute
 * hold. Calling it once more from an already-held state abandons the seat;
 * that second action is intentionally not offered in the playing-game lobby.
 */
/** `forfeit`: give the seat up for good (a confirmed exit from a running
 *  table) instead of starting the server's two-minute hold. */
export function leaveRoom(options: { forfeit?: boolean } = {}): void {
    // Keep the current retainer from immediately rejoining this very same
    // room while React is navigating from the table back to the lobby. Once
    // `room.left` arrives, `applyDesired` below is allowed to join it again.
    leavingRoomId = state.room?.id ?? state.stickyRoomId ?? state.activeSeat?.roomId
    leavingRetainers = leavingRoomId === undefined
        ? null
        : new Set([...retainers].filter((retainer) => retainer.active && retainer.roomId === leavingRoomId))
    lastLeftRoomId = leavingRoomId
    if (state.room || state.stickyRoomId || state.activeSeat) {
        send(options.forfeit ? { t: "room.leave", forfeit: true } : { t: "room.leave" })
    }
    setSticky(null)
    // Leaving a lobby is final. Clear this tab immediately instead of keeping
    // a stale finished-game view or an "active game" card visible until the
    // round-trip `room.left` / `game.active` frames arrive.
    set({
        ...state,
        room: null,
        yourSeat: null,
        view: null,
        turnDeadline: null,
        turnDurationMs: null,
        declarationsPending: false,
        declaringUntil: null,
        autoPlayed: false,
        events: [],
        reactions: [],
        activeSeat: null,
    })
}

/* ───────────────────────── frame handling ───────────────────────── */

/**
 * A blocked player's uploaded photo is user-generated content the blocker
 * asked not to see: drop `avatarUrl` (the seat falls back to their drawn face
 * or initials). Name and seat stay — the table still has to be playable.
 */
function scrubBlocked(room: RoomState, blocked: BlockedPlayer[]): RoomState {
    if (blocked.length === 0) return room
    const hidden = new Set(blocked.map((b) => b.uid))
    const scrub = (user: UserInfo): UserInfo =>
        hidden.has(user.uid) && user.avatarUrl ? { ...user, avatarUrl: null } : user
    return {
        ...room,
        seats: room.seats.map((seat) =>
            seat.occupant?.kind === "PLAYER"
                ? { ...seat, occupant: { ...seat.occupant, user: scrub(seat.occupant.user) } }
                : seat) as RoomState["seats"],
        spectators: room.spectators.map(scrub),
    }
}

function applyMessage(prev: GameSocketState, msg: ServerMessage): GameSocketState {
    switch (msg.t) {
        case "player.blocks":
            return {
                ...prev,
                blockedPlayers: msg.blocked,
                room: prev.room ? scrubBlocked(prev.room, msg.blocked) : prev.room,
            }
        case "player.reported":
            return prev
        case "hello.ok":
            // Authentication succeeded, but a reconnecting table is not
            // restored until `room.joined` / `room.state` confirms the seat.
            // Keep the hold countdown alive through that round trip.
            return { ...prev, me: msg.user, error: null }
        case "pong":
            return prev
        case "error": {
            // A `room.join` this tab fired at itself while steering back to
            // wherever `applyDesired` last pointed — never the player's own
            // action — can lose the race against the server deleting that
            // exact room because we ourselves just left it (last human out).
            // That is not a failure to report: the user asked to leave, and
            // leaving IS why the room is gone. A genuinely stale shared link
            // to some other vanished room still surfaces normally.
            // `player.*` refusals belong to the dialog that asked (see
            // `moderationRequest` below), which words its own toast — the
            // page-level error toast would say it a second time.
            if (msg.ref === "player.report" || msg.ref === "player.block" || msg.ref === "player.unblock") return prev
            const isStaleSelfRejoin = msg.code === "ROOM_NOT_FOUND" &&
                msg.ref === "room.join" &&
                lastLeftRoomId !== undefined &&
                joinedRoomId === lastLeftRoomId
            return {
                ...prev,
                error: isStaleSelfRejoin ? prev.error : { code: msg.code, message: msg.message, ref: msg.ref },
                // A direct link can outlive its room. Do not keep rendering a
                // cached table while the room page handles the terminal error
                // and returns to the lobby.
                ...(msg.code === "ROOM_NOT_FOUND"
                    ? { room: null, yourSeat: null, view: null, turnDeadline: null, turnDurationMs: null }
                    : {}),
            }
        }
        case "lobby.rooms":
            return { ...prev, rooms: msg.rooms }
        case "game.active":
            return { ...prev, activeSeat: msg.seat }
        case "profile.name":
            // Apply the confirmed name to every local copy immediately. The
            // server also follows with `room.state`, but making the visible
            // seat depend on that second frame left the old name on screen
            // until a refresh whenever that broadcast was delayed or missed.
            // The later authoritative state still replaces this optimistic
            // copy in the usual way.
            {
                const uid = prev.me?.uid
                const room = prev.room && uid
                    ? {
                        ...prev.room,
                        seats: prev.room.seats.map((seat) => {
                            const occupant = seat.occupant
                            return occupant?.kind === "PLAYER" && occupant.user.uid === uid
                                ? { ...seat, occupant: { ...occupant, user: { ...occupant.user, name: msg.name } } }
                                : seat
                        }) as RoomState["seats"],
                        spectators: prev.room.spectators.map((user) =>
                            user.uid === uid ? { ...user, name: msg.name } : user),
                    }
                    : prev.room
                return {
                ...prev,
                gameName: msg.name,
                gameNameNextChangeAt: msg.nextChangeAt > 0 ? msg.nextChangeAt : null,
                me: prev.me ? { ...prev.me, name: msg.name } : prev.me,
                room,
                error: null,
                }
            }
        case "profile.avatar":
            // Same shape as the rename above: the table catches up through the
            // room's own `room.state`, and `me` is the one copy no other frame
            // will correct.
            return {
                ...prev,
                me: prev.me ? { ...prev.me, avatarPreset: msg.preset } : prev.me,
                error: null,
            }
        case "room.joined":
        case "room.state": {
            // A room can finish while this tab is elsewhere. When the player
            // enters another lobby afterwards, its `room.joined` is not a
            // continuation of that old table: discard old GAME_OVER state,
            // queued animations and reactions before rendering the newcomer.
            const enteringDifferentRoom = prev.room?.id !== msg.room.id
            return {
                ...prev,
                room: scrubBlocked(msg.room, prev.blockedPlayers),
                yourSeat: msg.yourSeat,
                holdUntil: null,
                ...(enteringDifferentRoom
                    ? {
                        view: null,
                        turnDeadline: null,
                        turnDurationMs: null,
                        declarationsPending: false,
                        declaringUntil: null,
                        autoPlayed: false,
                        events: [],
                        reactions: [],
                    }
                    : {}),
                // A rematch must not replay the previous game's final animations.
                ...(prev.room?.status === "LOBBY" && msg.room.status === "PLAYING" ? { events: [] } : {}),
            }
        }
        case "room.left":
            // No game-local visual state may survive a hop: a later join is a
            // fresh room unless the server explicitly sends a state for the
            // same one.
            return {
                ...prev,
                room: null,
                yourSeat: null,
                view: null,
                turnDeadline: null,
                turnDurationMs: null,
                declarationsPending: false,
                declaringUntil: null,
                autoPlayed: false,
                events: [],
                reactions: [],
                activeSeat: null,
            }
        case "game.state":
            return {
                ...prev,
                view: msg.view,
                turnDeadline: msg.turnDeadline,
                turnDurationMs: msg.turnDurationMs,
                autoPlayed: msg.autoPlayed,
                declarationsPending: msg.declarationsPending === true,
                declaringUntil: typeof msg.declaringUntil === "number" ? msg.declaringUntil : null,
            }
        case "game.events": {
            if (msg.events.length === 0) return prev
            const queued = msg.events.map((event, i) => ({ id: prev.seq + i, event }))
            const events = [...prev.events, ...queued]
            return {
                ...prev,
                seq: prev.seq + msg.events.length,
                events: events.length > MAX_EVENTS ? events.slice(-MAX_EVENTS) : events,
            }
        }
        case "chat.reaction": {
            // Append rather than replace-by-seat: two reactions from the same
            // seat in quick succession are two bubbles, and the id is what lets
            // the second one restart the timer.
            const next = [
                ...prev.reactions,
                { id: prev.reactionSeq, from: msg.from, seat: msg.seat, reaction: msg.reaction, at: msg.at },
            ]
            return {
                ...prev,
                reactionSeq: prev.reactionSeq + 1,
                reactions: next.length > MAX_REACTIONS ? next.slice(-MAX_REACTIONS) : next,
            }
        }
    }
    return prev
}

/** Membership bookkeeping that has to happen after the state has settled. */
function reconcileSticky(msg: ServerMessage): void {
    if (msg.t === "room.joined" || msg.t === "room.state") {
        // Only a SEAT is worth keeping around for. A spectator drive-by must
        // not pin an open socket to the whole app. The in-browser mock has no
        // server behind it, so a widget outliving `/igra?mock=1` would only
        // flail at a real /ws/game that isn't there.
        if (msg.yourSeat !== null && !connectedMock) setSticky(msg.room.id)
        else if (state.stickyRoomId === msg.room.id) setSticky(null)
        return
    }
    if (msg.t === "room.left") {
        setSticky(null)
        return
    }
    if (msg.t === "error" && msg.code === "ROOM_NOT_FOUND") {
        // The room we were holding on to is gone — stop trying to walk into it.
        setSticky(null)
    }
}

/* ───────────────────────── retainers ───────────────────────── */

export interface Retainer {
    /** Room this consumer wants to be joined to. */
    roomId?: string
    /** Subscribe to `lobby.rooms` (the lobby page does; a table does not). */
    lobby?: boolean
    /** Dev-only: talk to `mock/mockGameServer.ts` instead of the network. */
    mock?: boolean
    /** false = observe the store only; never opens a socket by itself. */
    active: boolean
    /** This consumer IS the table page for `roomId` — not the app-wide widget
     *  that merely follows the sticky room. See `leaveIdleRoomAfter`. */
    table?: boolean
}

const retainers = new Set<Retainer>()

export function retain(r: Retainer): () => void {
    retainers.add(r)
    sync()
    return () => {
        retainers.delete(r)
        if (r.table && r.roomId !== undefined) leaveIdleRoomAfter(r.roomId)
        sync()
    }
}

/**
 * Walking off the table page of a room that is NOT playing is leaving it
 * (2026-09-20, user report). A seat is kept across navigation for one reason
 * only — a game in progress the player must be able to come back to. A lobby,
 * and above all the lobby a FINISHED game falls back into, is not that: the
 * seat stayed taken, the games list kept offering "Vrati se u igru" for a
 * game that was over, and the room still showed the player's avatar.
 *
 * Deferred by one task, and cancelled when a table retainer for the same room
 * is back by then: StrictMode's mount → unmount → mount, and any remount of
 * the page, must not walk the player out. A reload never gets here at all —
 * a dying document runs no effect cleanups.
 *
 * Closing a flip phone never gets here either (2026-11-11): App.tsx keeps the
 * shell mounted under `CoverGlance`, so the table page and its retainer stay.
 * A table page that DOES unmount while the outer screen is on (the room went
 * away and the page navigated itself) is a real departure, judged as above.
 */
function leaveIdleRoomAfter(roomId: string): void {
    setTimeout(() => {
        if (leavingRoomId !== undefined) return
        if (state.room?.id !== roomId || state.room.status === "PLAYING") return
        for (const r of retainers) {
            if (r.active && r.table && r.roomId === roomId) return
        }
        leaveRoom()
    }, 0)
}

/** Re-read a retainer that changed in place (options are mutated, not swapped). */
export function refresh(): void {
    sync()
}

interface Desired {
    active: boolean
    roomId: string | undefined
    lobby: boolean
    mock: boolean
}

function desired(): Desired {
    let active = false
    let roomId: string | undefined
    let lobby = false
    let mock = false
    for (const r of retainers) {
        if (!r.active) continue
        active = true
        if (r.roomId !== undefined && roomId === undefined) roomId = r.roomId
        if (r.lobby) lobby = true
        if (r.mock) mock = true
    }
    return { active, roomId, lobby, mock }
}

/* ───────────────────────── auth ───────────────────────── */

type TokenSource = () => Promise<string | undefined>

let authUid: string | null = null
let getToken: TokenSource = async () => undefined

/** The hook pushes the signed-in identity down; a change rebuilds the socket. */
export function setAuth(uid: string | null, source: TokenSource): void {
    getToken = source
    if (authUid === uid) return
    authUid = uid
    if (transport) teardown()
    sync()
}

/* ───────────────────────── the connection ───────────────────────── */

let transport: GameTransport | null = null
let helloOk = false
let outbox: ClientMessage[] = []
let joinedRoomId: string | undefined
/** A requested leave still waiting for the server's ordered `room.left`. */
let leavingRoomId: string | undefined
/** Retainers that belonged to the table at the moment its leave was sent. */
let leavingRetainers: Set<Retainer> | null = null
/**
 * The room this tab most recently, explicitly left — kept around (not just
 * for the round trip above) so a `ROOM_NOT_FOUND` that comes back from an
 * auto-rejoin of THAT room can be told apart from a genuinely unknown one
 * (a stale shared link). See `leaveRoom` and the `"error"` case below.
 */
let lastLeftRoomId: string | undefined
let lobbySubscribed = false
let connectedUid: string | null = null
let connectedMock = false
let attempt = 0
let reconnectTimer: ReturnType<typeof setTimeout> | null = null
let pingTimer: ReturnType<typeof setInterval> | null = null
let idleTimer: ReturnType<typeof setTimeout> | null = null
/** When the last frame of any kind arrived — a pong, a state, anything. */
let lastFrameAt = 0
let pongTimer: ReturnType<typeof setTimeout> | null = null

/** The one liveness probe in flight — the keepalive's or the wake-up's,
 *  never both, so the two cannot re-arm over each other. */
interface PongProbe {
    /** Any inbound frame at or after this proves the socket alive. */
    sentAt: number
    /** Pings still to try before the socket is given up. */
    retries: number
    retryMs: number
    /** Started by `wake` (or by a stale deadline standing in for it). */
    wake: boolean
    /** Started by a stale deadline: this probe IS the second chance, so its
     *  own deadlines are judged on whether anything arrived since `sentAt`,
     *  never on whether the timer ran on time. */
    stale: boolean
}
let probe: PongProbe | null = null

function clearPongDeadline(): void {
    if (pongTimer !== null) {
        clearTimeout(pongTimer)
        pongTimer = null
    }
    probe = null
}

/** After a ping: if nothing at all comes back in `ms` (and `retries` more
 *  pings of `retryMs` each), the socket is dead — drop it and connect again
 *  at once (no back-off: this is a first failure as far as the ladder is
 *  concerned). Any inbound frame ends the probe (`onMessage`). */
function armPongDeadline(
    ms: number,
    retries = 0,
    retryMs = ms,
    wake = false,
    stale = false,
): void {
    clearPongDeadline()
    probe = { sentAt: Date.now(), retries, retryMs, wake, stale }
    schedulePongCheck(ms)
}

function schedulePongCheck(ms: number): void {
    const armedAt = Date.now()
    pongTimer = setTimeout(() => {
        pongTimer = null
        const p = probe
        if (p === null) return
        if (transport === null || lastFrameAt >= p.sentAt) {
            probe = null
            return
        }
        // Armed before a freeze: this timer is only now catching up, and a
        // pong that arrived meanwhile may still be queued behind it. Do not
        // judge the socket on that — ask it again, with a fresh deadline
        // that the queued frames get to drain into.
        //
        // Only once per probe chain (2026-11-11, review): under intensive
        // timer throttling (hidden tab, backgrounded WebView — timers about
        // once a minute) EVERY deadline fires late, so re-probing on each
        // late fire re-armed forever and a dead socket was pinged without
        // end until a visibilitychange happened to rescue it. A probe that
        // a stale deadline started is already the second chance: by the
        // time its own (late) deadline runs, any queued pong has long been
        // drained into `lastFrameAt`, so silence since its ping is real —
        // spend its retry, then drop, however late the timer ran.
        if (!p.stale && Date.now() - armedAt > ms + STALE_TIMER_SLACK_MS) {
            startWakeProbe(true)
            return
        }
        if (p.retries > 0) {
            p.retries -= 1
            transport.send({ t: "ping" })
            schedulePongCheck(p.retryMs)
            return
        }
        probe = null
        dropSocket()
    }, ms)
}

/** The wake-up probe: a ping now, a short deadline, one retry. `stale`
 *  marks one started by a late deadline (see `schedulePongCheck`); a real
 *  wake (`wake()`) always starts an unmarked one. */
function startWakeProbe(stale = false): void {
    if (transport === null || !helloOk) {
        clearPongDeadline()
        return
    }
    transport.send({ t: "ping" })
    armPongDeadline(WAKE_PONG_MS, WAKE_PONG_RETRIES, WAKE_RETRY_PONG_MS, true, stale)
}

/** The socket is known dead (pong deadline) — close it, run the ordinary
 *  closed bookkeeping and reconnect NOW. Its own late `onclose` is ignored
 *  by the identity guard in `connect`. */
function dropSocket(): void {
    const t = transport
    if (t === null) return
    transport = null
    t.close()
    handleClosed()
    clearReconnect()
    attempt = 0
    void connect()
}

/** Something woke us — the tab became visible, the app came to the
 *  foreground, the network came back (2026-10-29, owner). Find out NOW
 *  whether the socket survived instead of waiting up to a keepalive period:
 *  probe an open socket with a short-patience ping; cut a pending back-off
 *  short. A socket still greeting is left to its own handshake. */
export function wake(): void {
    if (typeof window === "undefined" || !desired().active) return
    if (transport !== null) {
        if (!helloOk) return
        // visibilitychange, pageshow and online often arrive together: one
        // fresh wake probe already in flight answers all of them. Anything
        // else pending (a keepalive deadline, a wake probe from before a
        // freeze) is replaced — its timer cannot be trusted across a freeze.
        if (probe !== null && probe.wake && Date.now() - probe.sentAt < WAKE_PONG_MS) return
        startWakeProbe()
        return
    }
    if (reconnectTimer !== null) {
        clearReconnect()
        attempt = 0
        void connect()
    }
}

if (typeof document !== "undefined" && typeof window !== "undefined") {
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") wake()
    })
    window.addEventListener("online", wake)
    window.addEventListener("pageshow", wake)
}

function setStatus(status: GameConnectionStatus): void {
    if (state.status === status) return
    set({ ...state, status })
}

function clearReconnect(): void {
    if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer)
        reconnectTimer = null
    }
}

function teardown(): void {
    clearReconnect()
    clearPongDeadline()
    if (pingTimer !== null) {
        clearInterval(pingTimer)
        pingTimer = null
    }
    helloOk = false
    joinedRoomId = undefined
    leavingRoomId = undefined
    leavingRetainers = null
    lobbySubscribed = false
    const t = transport
    transport = null
    t?.close()
    setStatus("closed")
}

function scheduleReconnect(): void {
    if (reconnectTimer !== null) return
    if (!desired().active) return
    const base = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** Math.min(attempt, 4))
    const delay = Math.round(base * (1 + (Math.random() * 2 - 1) * RECONNECT_JITTER))
    attempt += 1
    reconnectTimer = setTimeout(() => {
        reconnectTimer = null
        void connect()
    }, delay)
}

function socketUrl(): string {
    return `${wsOrigin}/ws/game`
}

/** Is the real game server answering right now? One throwaway socket, closed
 *  the moment it opens. The lobby asks this while it is on the offline table
 *  (2026-12-12), where the connection itself is local and cannot tell. */
export function probeGameServer(timeoutMs = 4000): Promise<boolean> {
    return new Promise((resolve) => {
        let done = false
        let socket: WebSocket | null = null
        const finish = (ok: boolean) => {
            if (done) return
            done = true
            clearTimeout(timer)
            try { socket?.close() } catch { /* already gone */ }
            resolve(ok)
        }
        const timer = setTimeout(() => finish(false), timeoutMs)
        try {
            socket = new WebSocket(socketUrl())
            socket.onopen = () => finish(true)
            socket.onerror = () => finish(false)
            socket.onclose = () => finish(false)
        } catch {
            finish(false)
        }
    })
}

/** The production transport: a plain WebSocket that parses frames for us. */
function createWebSocketTransport(handlers: GameTransportHandlers): GameTransport {
    const socket = new WebSocket(socketUrl())
    socket.onopen = () => handlers.onOpen()
    socket.onmessage = (ev) => {
        try {
            handlers.onMessage(JSON.parse(String(ev.data)) as ServerMessage)
        } catch {
            /* a malformed frame is dropped — never blank the table over one */
        }
    }
    socket.onclose = () => handlers.onClose()
    socket.onerror = () => {
        // Let onclose drive the reconnect: a socket that errors always closes,
        // and handling both would double-schedule the retry.
        try {
            socket.close()
        } catch {
            /* noop */
        }
    }
    return {
        send: (msg) => {
            if (socket.readyState !== WebSocket.OPEN) return
            socket.send(JSON.stringify(msg))
        },
        close: () => {
            try {
                socket.close()
            } catch {
                /* noop */
            }
        },
    }
}

/** `hello` carries a fresh Firebase ID token; the server verifies it against
 *  securetoken.google.com (README §3). A token we cannot mint is sent as
 *  `undefined` rather than not sent at all, so a dev server running with
 *  GAME_DEV_ALLOW_ANON still greets us. */
async function greet(mine: GameTransport): Promise<void> {
    let token: string | undefined
    // A local table (offline / dev mock) verifies nothing, and with no network
    // a token refresh can hang for a long time before it fails.
    if (!connectedMock) {
        try {
            token = await getToken()
        } catch {
            token = undefined
        }
    }
    if (transport !== mine) return
    const guest = authUid ? null : readGuest()
    // The stored record calls the face `avatar`; the wire calls it
    // `avatarPreset`. Mapped here rather than renamed on either side: the
    // storage key is the browser's own and the frame is the protocol's, and
    // the guest object is spread onto the wire so an unmapped extra field
    // would just travel as noise.
    mine.send({
        t: "hello",
        v: PROTOCOL_VERSION,
        token,
        ...(guest
            ? { guest: { name: guest.name, secret: guest.secret, ...(guest.avatar ? { avatarPreset: guest.avatar } : {}) } }
            : {}),
    })
}

/** Everything that must happen (again) after every successful greet. */
function afterHello(): void {
    helloOk = true
    attempt = 0
    // A `room.leave` sent on the PREVIOUS connection whose `room.left` (or
    // error) never made it back — the socket dropped in between — is
    // resolved here instead: this fresh greet supersedes it. `finishLeave`
    // is a no-op when nothing was left pending, and otherwise applies the
    // same "did a NEW retainer reopen it" check a normal ack would.
    finishLeave()
    applyDesired()
    // A lobby-only connection is ready as soon as hello succeeds. A table
    // stays "connecting" until the server confirms the room rejoin, so the
    // cached table can never look interactive between auth and restoration.
    if (desired().roomId === undefined) setStatus("open")
    const pending = outbox
    outbox = []
    for (const msg of pending) transport?.send(msg)
}

/** Bring the live connection in line with what the mounted consumers want. */
function applyDesired(): void {
    if (!helloOk || !transport) return
    const d = desired()
    if (d.lobby && !lobbySubscribed) {
        lobbySubscribed = true
        transport.send({ t: "lobby.subscribe" })
    } else if (!d.lobby && lobbySubscribed) {
        lobbySubscribed = false
        transport.send({ t: "lobby.unsubscribe" })
    }
    // Never auto-LEAVE: walking off the game pages keeps the seat on purpose
    // (that is the whole point of the widget). Leaving is always explicit.
    // Conversely, do not auto-JOIN while that explicit leave is still in
    // flight: a table component remains mounted for one render while the
    // router swaps it for the lobby.
    if (leavingRoomId !== undefined) return
    if (d.roomId !== undefined && joinedRoomId !== d.roomId) {
        joinedRoomId = d.roomId
        transport.send({ t: "room.join", roomId: d.roomId })
    }
}

/** Finish a requested leave without allowing the departing table to rejoin. */
function finishLeave(): void {
    const leftRoomId = leavingRoomId
    const retainersAtLeave = leavingRetainers
    // `joinedRoomId` only records an outbound request. Keeping it after a
    // leave makes a later visit to the SAME room look already joined, leaving
    // the screen on its spinner until an unrelated reconnect resets it.
    joinedRoomId = undefined
    leavingRoomId = undefined
    leavingRetainers = null

    if (leftRoomId === undefined) return
    if (desired().roomId !== leftRoomId) {
        // Headed for a DIFFERENT room (or none): that join was parked behind
        // this leave by `applyDesired`'s guard, so release it now.
        applyDesired()
        return
    }
    // The exiting GameRoom's retainer can still exist when the socket frame
    // arrives. Only a new retainer proves that the player opened this room
    // again while the leave was in flight.
    const reopened = [...retainers].some(
        (retainer) => retainer.active && retainer.roomId === leftRoomId && !retainersAtLeave?.has(retainer),
    )
    if (reopened) applyDesired()
}

/** `?mock=1` in dev is the scripted fake; every other local transport is the
 *  offline table. Both ride the retainers' one `mock` flag. */
function devMockRequested(): boolean {
    return new URLSearchParams(window.location.search).get("mock") === "1"
}

/** Who this device last was on the real server, for the offline table: a
 *  signed-in player has no name on the wire, and offline there is nobody to
 *  ask. Guests are skipped — their identity is already stored locally. */
function rememberMe(user: UserInfo): void {
    if (user.guest) return
    try {
        localStorage.setItem("bela:game:lastMe:v1", JSON.stringify({
            uid: user.uid,
            name: user.name,
            avatarPreset: user.avatarPreset ?? null,
        }))
    } catch {
        // Storage blocked: the offline table falls back to a plain name.
    }
}

async function connect(): Promise<void> {
    const d = desired()
    if (!d.active || transport !== null) return
    connectedUid = authUid
    connectedMock = d.mock
    setStatus("connecting")
    helloOk = false
    joinedRoomId = undefined
    lobbySubscribed = false

    // Frames and the close of a socket this module has already let go of
    // (`dropSocket`) must not touch the one that replaced it.
    let mine: GameTransport | null = null
    const handlers: GameTransportHandlers = {
        onOpen: () => {
            if (mine !== null && transport !== mine) return
            const current = transport
            if (current) void greet(current)
        },
        onMessage: (msg) => {
            if (mine !== null && transport !== mine) return
            lastFrameAt = Date.now()
            // Any frame, not only a pong, proves the socket alive.
            if (probe !== null) clearPongDeadline()
            if (msg.t === "hello.ok") {
                if (!connectedMock) rememberMe(msg.user)
                afterHello()
            }
            settleModeration(msg)
            set(applyMessage(state, msg))
            reconcileSticky(msg)
            if (msg.t === "room.left" || (msg.t === "error" && msg.ref === "room.leave")) finishLeave()
            // Holding a room again — whichever one — retires the bookkeeping
            // for whatever we last explicitly left; it is no longer relevant
            // to any future `ROOM_NOT_FOUND`.
            if (msg.t === "room.joined" || msg.t === "room.state") lastLeftRoomId = undefined
            const d = desired()
            if ((msg.t === "room.joined" || msg.t === "room.state") && msg.room.id === d.roomId) {
                setStatus("open")
            } else if (msg.t === "lobby.rooms" && d.roomId === undefined) {
                setStatus("open")
            } else if (msg.t === "error" && state.status === "connecting") {
                // Let the page handle a rejected join instead of leaving its
                // spinner in a permanent connecting state.
                setStatus("open")
            }
        },
        onClose: () => {
            if (mine !== null && transport !== mine) return
            handleClosed()
        },
    }

    try {
        if (d.mock && import.meta.env.DEV && devMockRequested()) {
            const { createMockTransport } = await import("./mock/mockGameServer")
            if (!desired().active) return
            transport = createMockTransport(handlers)
        } else if (d.mock) {
            // A local table with no network behind it (`?offline=1`,
            // 2026-12-12): the real engine and bots, in this tab.
            const { createOfflineTransport } = await import("./offline/offlineGameServer")
            if (!desired().active) return
            transport = createOfflineTransport(handlers)
        } else {
            transport = createWebSocketTransport(handlers)
        }
        mine = transport
    } catch {
        setStatus("closed")
        scheduleReconnect()
        return
    }

    if (pingTimer === null) {
        pingTimer = setInterval(() => {
            // A probe already in flight (a wake probe, or the previous
            // keepalive still waiting) is left to finish rather than
            // re-armed with a later `sentAt` and a different patience.
            if (helloOk && transport !== null && probe === null) {
                transport.send({ t: "ping" })
                armPongDeadline(PONG_TIMEOUT_MS)
            }
        }, PING_MS)
    }
}

/** What losing the socket means for this module's state — shared by the
 *  transport's own close and `dropSocket`. */
function handleClosed(): void {
    helloOk = false
    joinedRoomId = undefined
    // `leavingRoomId`/`leavingRetainers` deliberately survive the drop:
    // they record an explicit `room.leave` this tab is still owed an
    // ordered `room.left` for. Wiping them here used to let a
    // reconnect's own `applyDesired` immediately re-`room.join` the
    // very room we just asked to leave — the server had already
    // deleted it (last human out), so the rejoin came back
    // `ROOM_NOT_FOUND` and surfaced as a spurious red toast on an
    // intentional exit. `afterHello` resolves the leave properly
    // (via `finishLeave`) once the new connection is greeted.
    lobbySubscribed = false
    transport = null
    clearPongDeadline()
    failPendingModeration()
    // Losing the socket while seated is exactly what starts the
    // server's seat hold, so start the client's countdown from here.
    if (state.yourSeat !== null && state.holdUntil === null) {
        set({ ...state, holdUntil: Date.now() + DEFAULTS.reconnectGraceMs })
    }
    setStatus("closed")
    scheduleReconnect()
}

/** The one place that decides whether a socket should exist right now. */
function sync(): void {
    if (typeof window === "undefined" || !("WebSocket" in window)) return
    const d = desired()

    if (!d.active) {
        if (transport === null && reconnectTimer === null) return
        if (idleTimer === null) {
            idleTimer = setTimeout(() => {
                idleTimer = null
                if (desired().active) return
                teardown()
            }, IDLE_CLOSE_MS)
        }
        return
    }

    if (idleTimer !== null) {
        clearTimeout(idleTimer)
        idleTimer = null
    }

    // Identity or transport kind changed under us — rebuild rather than patch.
    if (transport !== null && (connectedUid !== authUid || connectedMock !== d.mock)) {
        teardown()
    } else if (transport === null && reconnectTimer !== null && connectedMock !== d.mock) {
        // The transport KIND changed while the old one was between attempts
        // (2026-12-12): the lobby going offline after the server stopped
        // answering used to sit out the dead socket's reconnect backoff before
        // the local table was even tried. A different transport owes the old
        // one's schedule nothing.
        clearReconnect()
        attempt = 0
    }

    if (transport === null && reconnectTimer === null) {
        void connect()
        return
    }
    applyDesired()
}

/* ───────────────────────── outgoing ───────────────────────── */

/** Queue until greeted, then straight down the wire. */
export function send(msg: ClientMessage): void {
    if (helloOk && transport) {
        transport.send(msg)
        return
    }
    outbox.push(msg)
    // A queued message implies intent to be connected; if we idled out, come back.
    sync()
}

/* ───────────────────────── report / block ───────────────────────── */

type ModerationKind = "player.report" | "player.block" | "player.unblock"

interface PendingModeration {
    kind: ModerationKind
    /** The player the request is about. */
    uid: string
    resolve: () => void
    reject: (error: GameError) => void
    timer: ReturnType<typeof setTimeout>
}

/** Oldest first: the server answers one socket's frames in order. */
const pendingModeration: PendingModeration[] = []
const MODERATION_TIMEOUT_MS = 10_000

function takePending(match: (kind: ModerationKind) => boolean): PendingModeration | undefined {
    const i = pendingModeration.findIndex((p) => match(p.kind))
    if (i < 0) return undefined
    const [p] = pendingModeration.splice(i, 1)
    clearTimeout(p.timer)
    return p
}

function settleModeration(msg: ServerMessage): void {
    if (msg.t === "player.reported") {
        takePending((k) => k === "player.report")?.resolve()
    } else if (msg.t === "player.blocks") {
        // The server also sends this frame unasked (after every `hello`, and
        // when another tab changes the list), so it only answers a request
        // whose player is now on the side of the list that was asked for.
        const blocked = new Set(msg.blocked.map((b) => b.uid))
        for (const p of [...pendingModeration]) {
            const done = p.kind === "player.block" ? blocked.has(p.uid)
                : p.kind === "player.unblock" ? !blocked.has(p.uid)
                : false
            if (!done) continue
            pendingModeration.splice(pendingModeration.indexOf(p), 1)
            clearTimeout(p.timer)
            p.resolve()
        }
    } else if (msg.t === "error" && (msg.ref === "player.report" || msg.ref === "player.block" || msg.ref === "player.unblock")) {
        const ref = msg.ref
        takePending((k) => k === ref)?.reject({ code: msg.code, message: msg.message, ref })
    }
}

/**
 * The socket is gone, so no answer to a pending request can arrive on it:
 * fail them now instead of letting the next connection's greeting be taken
 * for one. Frames still waiting in the outbox go too — a request the player
 * was told failed must not be applied after the reconnect.
 */
function failPendingModeration(): void {
    outbox = outbox.filter((m) => m.t !== "player.report" && m.t !== "player.block" && m.t !== "player.unblock")
    for (const p of pendingModeration.splice(0)) {
        clearTimeout(p.timer)
        p.reject({ code: "BAD_REQUEST", message: "timeout", ref: p.kind } satisfies GameError)
    }
}

/** Send one `player.*` frame and wait for its answer (or its `error`). */
function moderationRequest(msg: Extract<ClientMessage, { t: ModerationKind }>): Promise<void> {
    return new Promise((resolve, reject) => {
        const entry: PendingModeration = {
            kind: msg.t,
            uid: msg.uid,
            resolve,
            reject,
            timer: setTimeout(() => {
                const i = pendingModeration.indexOf(entry)
                if (i >= 0) pendingModeration.splice(i, 1)
                reject({ code: "BAD_REQUEST", message: "timeout", ref: msg.t } satisfies GameError)
            }, MODERATION_TIMEOUT_MS),
        }
        pendingModeration.push(entry)
        send(msg)
    })
}

/** "Prijavi igrača" — rejects with a `GameError` (`ALREADY_REPORTED`, `RATE_LIMITED`, …). */
export function reportPlayer(uid: string, reason: ReportReason, message?: string): Promise<void> {
    return moderationRequest(message ? { t: "player.report", uid, reason, message } : { t: "player.report", uid, reason })
}

/** "Blokiraj igrača" — resolves once the server confirms with a fresh `player.blocks`. */
export function blockPlayer(uid: string): Promise<void> {
    return moderationRequest({ t: "player.block", uid })
}

export function unblockPlayer(uid: string): Promise<void> {
    return moderationRequest({ t: "player.unblock", uid })
}

export function clearError(): void {
    if (!state.error) return
    set({ ...state, error: null })
}
