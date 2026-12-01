/* ──────────────────────────────────────────────────────────────────────────
   Connection lifecycle and message dispatch (README §3, §4).

   Rules enforced here:
     • every frame is JSON and must pass `isClientMessage`; anything else is a
       single `error BAD_REQUEST` and the connection stays open
     • a token-bucket rate limit per connection (`LIMITS.messagesPerSecond`)
       → `error RATE_LIMITED`
     • `hello` must come first, everything else before it is `UNAUTHENTICATED`
     • `ping` → `pong`; on top of that the server pings every 25 s and
       terminates a socket that misses two pongs
   ────────────────────────────────────────────────────────────────────── */

import type { RawData, WebSocket } from "ws"
import {
    isAvatarPreset,
    isClientMessage,
    isLiveActivityToken,
    isOffensiveName,
    isPlayerUid,
    isReaction,
    isReportReason,
    isSeat,
    isTargetScore,
    isTrickReview,
    LIMITS,
    PROTOCOL_VERSION,
    WIN_RATE_REQUIREMENTS,
} from "@bela/protocol"
import type {
    ClientMessage,
    ClientMessageType,
    ErrorCode,
    ServerMessage,
    UserInfo,
} from "@bela/protocol"
import type { Authenticator } from "./auth.js"
import type { Config, RateLimits, Timings } from "./config.js"
import { handleReaction } from "./reactions.js"
import { DEFAULT_MESSAGES, isProtocolError, ProtocolError } from "./errors.js"
import { newConnId } from "./ids.js"
import type { LiveActivityHub } from "./liveActivity.js"
import type { ProfileLookup } from "./profiles.js"
import type { Lobby } from "./lobby.js"
import { BlockGraph, NO_MODERATION } from "./moderation.js"
import type { BlockRelations, ModerationClient, ModerationError } from "./moderation.js"
import { log } from "./log.js"
import type { Room } from "./room.js"

/** What rooms, the lobby and the game see of a socket. */
export interface Connection {
    readonly id: string
    user: UserInfo | null
    roomId: string | null
    lobbySubscribed: boolean
    send(msg: ServerMessage): void
    error(code: ErrorCode, message?: string, ref?: ClientMessageType): void
    close(): void
}

/* ───────────────────────── token bucket ───────────────────────── */

interface Bucket {
    tokens: number
    capacity: number
    perSecond: number
    last: number
}

function makeBucket(perSecond: number): Bucket {
    const capacity = Math.max(1, perSecond)
    return { tokens: capacity, capacity, perSecond: Math.max(1, perSecond), last: Date.now() }
}

function take(b: Bucket, now: number): boolean {
    const elapsed = Math.max(0, now - b.last)
    b.last = now
    b.tokens = Math.min(b.capacity, b.tokens + (elapsed / 1000) * b.perSecond)
    if (b.tokens < 1) return false
    b.tokens -= 1
    return true
}

/* ───────────────────────── connection ───────────────────────── */

/** How long a connection waits before re-reading its blocks after a failed read. */
const BLOCKS_RETRY_MS = 10_000

class Conn implements Connection {
    readonly id: string
    user: UserInfo | null
    roomId: string | null
    lobbySubscribed: boolean
    missedPongs: number
    /** This player's blocks were read from the backend on this connection. */
    blocksLoaded: boolean
    /** The read in flight, so a join can wait for it instead of starting another. */
    blocksLoading: Promise<void> | null
    /** After a failed read: no new attempt before this instant (epoch ms). */
    blocksRetryAt: number

    private readonly socket: WebSocket
    private readonly messages: Bucket
    private lastReactionAt: number | null
    private closed: boolean

    constructor(socket: WebSocket, rates: RateLimits) {
        this.id = newConnId()
        this.socket = socket
        this.user = null
        this.roomId = null
        this.lobbySubscribed = false
        this.missedPongs = 0
        this.blocksLoaded = false
        this.blocksLoading = null
        this.blocksRetryAt = 0
        this.messages = makeBucket(rates.messagesPerSecond)
        this.lastReactionAt = null
        this.closed = false
    }

    takeMessage(now: number): boolean {
        return take(this.messages, now)
    }

    /** `LIMITS.reactionCooldownMs` between two reactions from the same connection. */
    takeReaction(now: number): boolean {
        if (this.lastReactionAt !== null && now - this.lastReactionAt < LIMITS.reactionCooldownMs) {
            return false
        }
        this.lastReactionAt = now
        return true
    }

    send(msg: ServerMessage): void {
        if (this.closed) return
        // 1 === WebSocket.OPEN
        if (this.socket.readyState !== 1) return
        try {
            this.socket.send(JSON.stringify(msg))
        } catch (e) {
            log.warn("ws.send.failed", { conn: this.id, err: e })
        }
    }

    error(code: ErrorCode, message?: string, ref?: ClientMessageType): void {
        const frame: ServerMessage =
            ref === undefined
                ? { t: "error", code, message: message ?? DEFAULT_MESSAGES[code] }
                : { t: "error", code, message: message ?? DEFAULT_MESSAGES[code], ref }
        this.send(frame)
    }

    ping(): void {
        if (this.closed) return
        try {
            this.socket.ping()
        } catch {
            /* the close handler will clean up */
        }
    }

    terminate(): void {
        this.closed = true
        try {
            this.socket.terminate()
        } catch {
            /* already gone */
        }
    }

    close(): void {
        this.closed = true
        try {
            this.socket.close(1000, "server closing")
        } catch {
            /* already gone */
        }
    }

    markClosed(): void {
        this.closed = true
    }

    isClosed(): boolean {
        return this.closed
    }
}

/* ───────────────────────── hub ───────────────────────── */

export interface HubDeps {
    cfg: Config
    timings: Timings
    rates: RateLimits
    auth: Authenticator
    lobby: Lobby
    /** Where the in-game name is read and written — see `profile.setName`. */
    profiles: ProfileLookup
    /** Lock-screen fan-out; `liveActivity.tokens` lands in its token store. */
    liveActivity: LiveActivityHub
    /** Reports and blocks (README §3 "Prijava i blokiranje"); absent = nothing
     *  is stored and no block is ever known, which is what tests get. */
    moderation?: ModerationClient
}

export class Hub {
    private readonly deps: HubDeps
    private readonly conns: Set<Conn>
    private heartbeat: ReturnType<typeof setInterval> | null
    private readonly moderation: ModerationClient
    /** Who has blocked whom, for everyone who said `hello` (moderation.ts). */
    readonly blocks: BlockGraph
    /** Finished block/unblock writes per uid — lets a slower read notice it is stale. */
    private readonly blockWrites: Map<string, number>

    constructor(deps: HubDeps) {
        this.deps = deps
        this.conns = new Set()
        this.heartbeat = null
        this.moderation = deps.moderation ?? NO_MODERATION
        this.blocks = new BlockGraph()
        this.blockWrites = new Map()
        // A table where somebody and the viewer have blocked one another is
        // not listed for that viewer (their own table excepted, in lobby.ts).
        deps.lobby.setRoomVisibilityFilter((uid, room) => this.blocks.conflictsWith(uid, room.memberUids()))
        this.startHeartbeat()
    }

    connectionCount(): number {
        return this.conns.size
    }

    handleConnection(socket: WebSocket): void {
        const conn = new Conn(socket, this.deps.rates)
        this.conns.add(conn)
        log.debug("ws.open", { conn: conn.id })

        socket.on("message", (data: RawData, isBinary: boolean) => {
            void this.onMessage(conn, data, isBinary)
        })
        socket.on("pong", () => {
            conn.missedPongs = 0
        })
        socket.on("error", (err: Error) => {
            log.debug("ws.error", { conn: conn.id, err })
        })
        socket.on("close", () => {
            this.onClose(conn)
        })
    }

    private onClose(conn: Conn): void {
        if (!this.conns.delete(conn)) return
        conn.markClosed()
        this.deps.lobby.unsubscribe(conn)
        const room = this.roomOf(conn)
        room?.onDisconnect(conn)
        log.debug("ws.close", { conn: conn.id, uid: conn.user?.uid ?? null })
    }

    private roomOf(conn: Conn): Room | undefined {
        return conn.roomId ? this.deps.lobby.get(conn.roomId) : undefined
    }

    private requireRoom(conn: Conn): Room {
        const room = this.roomOf(conn)
        if (!room) throw new ProtocolError("NOT_IN_ROOM")
        return room
    }

    private async onMessage(conn: Conn, data: RawData, isBinary: boolean): Promise<void> {
        if (conn.isClosed()) return
        if (isBinary) {
            conn.error("BAD_REQUEST", "Očekuje se tekstualni JSON okvir.")
            return
        }
        if (!conn.takeMessage(Date.now())) {
            conn.error("RATE_LIMITED")
            return
        }

        let parsed: unknown
        try {
            parsed = JSON.parse(data.toString()) as unknown
        } catch {
            conn.error("BAD_REQUEST", "Neispravan JSON.")
            return
        }
        if (!isClientMessage(parsed)) {
            conn.error("BAD_REQUEST", "Nepoznata poruka.")
            return
        }
        const msg: ClientMessage = parsed

        if (msg.t === "ping") {
            conn.send({ t: "pong" })
            return
        }
        if (msg.t === "hello") {
            await this.onHello(conn, msg)
            return
        }
        if (!conn.user) {
            conn.error("UNAUTHENTICATED", "Prvo pošaljite hello.", msg.t)
            return
        }
        try {
            // AWAITED, not fire-and-forget: `dispatch` became async for
            // `profile.setName`, which calls the backend, and a ProtocolError
            // thrown after that await would sail straight past this catch and
            // become an unhandled rejection instead of an `error` frame.
            await this.dispatch(conn, msg)
        } catch (e) {
            if (isProtocolError(e)) {
                conn.error(e.code, e.message, msg.t)
                return
            }
            log.error("dispatch.failed", { conn: conn.id, t: msg.t, err: e })
            conn.error("BAD_REQUEST", "Zahtjev se nije mogao obraditi.", msg.t)
        }
    }

    private async onHello(
        conn: Conn,
        msg: Extract<ClientMessage, { t: "hello" }>,
    ): Promise<void> {
        if (conn.user) {
            conn.error("BAD_REQUEST", "Već ste prijavljeni.", "hello")
            return
        }
        let user: UserInfo
        try {
            user = await this.deps.auth.authenticate({ token: msg.token, devName: msg.devName, guest: msg.guest })
        } catch (e) {
            if (isProtocolError(e)) conn.error(e.code, e.message, "hello")
            else conn.error("UNAUTHENTICATED", DEFAULT_MESSAGES.UNAUTHENTICATED, "hello")
            return
        }
        if (conn.isClosed() || !this.conns.has(conn)) return
        conn.user = user
        conn.send({ t: "hello.ok", user, v: PROTOCOL_VERSION })
        log.info("hello", { conn: conn.id, uid: user.uid })

        // Reconnect: a room is still holding this uid's seat.
        //
        // We only walk them straight back in when the hold exists because their
        // SOCKET died — that is a genuine reconnect. After an explicit
        // `room.leave` the hold is still theirs, but re-attaching here would
        // cancel it and pin the seat forever while they sit in the lobby; they
        // get `game.active` instead and come back through the lobby's button
        // (`room.join`). See `HoldReason` in room.ts.
        const room = this.deps.lobby.findRoomForUid(user.uid)
        const hold = room?.holdFor(user.uid) ?? null
        if (room && (room.hasConnFor(user.uid) || hold === null || hold.reason === "disconnect")) {
            try {
                room.attach(conn)
                conn.send(room.joinedMessageFor(conn))
                room.broadcastState()
                room.game?.sendStateTo(conn)
                log.info("room.reconnect", { room: room.id, uid: user.uid })
            } catch (e) {
                log.warn("room.reconnect.failed", { room: room.id, uid: user.uid, err: e })
            }
        }
        this.deps.lobby.sendActiveSeat(conn)
        // After the greeting, never before it: "a read never blocks a login".
        // A JOIN does wait for it (`ensureBlocks`), or a block would not hold
        // for the first seconds of a connection — or at all after a restart.
        void this.ensureBlocks(conn, user.uid)
    }

    /**
     * Resolves once this connection's blocks are known, or the read failed.
     * Awaited before a newcomer is let into a room. A failed read is tried
     * again on the next join (not more often than `BLOCKS_RETRY_MS`); if the
     * backend stays down the join goes ahead — a read never locks anyone out.
     */
    private ensureBlocks(conn: Conn, uid: string): Promise<void> {
        if (conn.blocksLoaded) return Promise.resolve()
        if (conn.blocksLoading) return conn.blocksLoading
        if (Date.now() < conn.blocksRetryAt) return Promise.resolve()
        const loading = this.loadBlocks(conn, uid)
            .catch((e: unknown) => log.warn("moderation.load.failed", { uid, err: String(e) }))
            .finally(() => {
                conn.blocksLoading = null
                if (!conn.blocksLoaded) conn.blocksRetryAt = Date.now() + BLOCKS_RETRY_MS
            })
        conn.blocksLoading = loading
        return loading
    }

    /** Read `uid`'s blocks both ways, fold them into the graph, tell the client. */
    private async loadBlocks(conn: Conn, uid: string): Promise<void> {
        const writesBefore = this.blockWrites.get(uid) ?? 0
        const rel = await this.moderation.relations(uid)
        if (!rel) return
        conn.blocksLoaded = true
        // A `player.block` / `player.unblock` of this player finished while
        // the read was in flight: its answer is newer and is already in the
        // graph and on the client, so this one must not overwrite it.
        if ((this.blockWrites.get(uid) ?? 0) !== writesBefore) return
        this.applyBlocks(uid, rel)
        if (!conn.isClosed()) conn.send({ t: "player.blocks", blocked: rel.blocked })
    }

    private applyBlocks(uid: string, rel: BlockRelations): void {
        this.blocks.apply(uid, rel)
        // Somebody's lobby list may have just lost (or regained) a table.
        this.deps.lobby.changed()
    }

    /**
     * A block keeps two people apart: refuse a NEWCOMER at a table where
     * anyone and they have blocked one another. A player walking back to a
     * seat they already hold is let through — the block does not evict them.
     * Deliberately vague ("Ne možeš ući u ovu sobu"): naming who would tell
     * the blocked person they were blocked.
     */
    private assertNotBlockedFrom(room: Room, conn: Conn): void {
        const uid = conn.user?.uid
        if (!uid || room.seatOfUid(uid) !== null || room.hasConnFor(uid)) return
        if (this.blocks.conflictsWith(uid, room.memberUids())) throw new ProtocolError("BLOCKED")
    }

    /** `player.*` may only name someone you are actually at a table with. */
    private requireRoomMate(conn: Conn, uid: string): void {
        const room = this.roomOf(conn)
        if (!room || !room.memberUids().has(uid)) {
            throw new ProtocolError("BAD_REQUEST", "Taj igrač nije u tvojoj sobi.")
        }
    }

    private moderationFailure(error: ModerationError): ProtocolError {
        switch (error) {
            case "ALREADY_REPORTED":
                return new ProtocolError("ALREADY_REPORTED")
            case "RATE_LIMITED":
                return new ProtocolError("RATE_LIMITED", "Previše prijava, pokušaj kasnije.")
            case "CANNOT_REPORT_SELF":
                return new ProtocolError("BAD_REQUEST", "Ne možeš prijaviti ni blokirati sebe.")
            case "NOT_FOUND":
                return new ProtocolError("BAD_REQUEST", "Igrač nije pronađen.")
            case "BAD_REQUEST":
                return new ProtocolError("BAD_REQUEST")
            case "UNAVAILABLE":
                return new ProtocolError("BAD_REQUEST", "Trenutačno nije moguće. Pokušaj kasnije.")
        }
    }

    private async dispatch(conn: Conn, msg: ClientMessage): Promise<void> {
        switch (msg.t) {
            case "hello":
            case "ping":
                return // handled earlier

            case "lobby.subscribe":
                this.deps.lobby.subscribe(conn)
                return

            case "lobby.unsubscribe":
                this.deps.lobby.unsubscribe(conn)
                return

            case "room.create": {
                if ((msg.noDeclarations !== undefined && typeof msg.noDeclarations !== "boolean") ||
                    (msg.allowBela !== undefined && typeof msg.allowBela !== "boolean") ||
                    (msg.allowSpectators !== undefined && typeof msg.allowSpectators !== "boolean")) {
                    throw new ProtocolError("BAD_REQUEST", "Neispravne postavke zvanja.")
                }
                if (msg.name !== undefined && typeof msg.name !== "string") {
                    throw new ProtocolError("BAD_REQUEST", "Naziv sobe mora biti tekst.")
                }
                if (!isTargetScore(msg.targetScore)) {
                    throw new ProtocolError("BAD_REQUEST", "Neispravan cilj (163, 501, 701 ili 1001).")
                }
                if (msg.gameEndRule !== undefined && msg.gameEndRule !== "prolaz" && msg.gameEndRule !== "dosta") {
                    throw new ProtocolError("BAD_REQUEST", "Neispravno pravilo završetka igre.")
                }
                if (msg.trickReview !== undefined && !isTrickReview(msg.trickReview)) {
                    throw new ProtocolError("BAD_REQUEST", "Neispravna postavka gledanja štihova.")
                }
                if (msg.minWinRatePercent !== undefined &&
                    !WIN_RATE_REQUIREMENTS.includes(msg.minWinRatePercent as typeof WIN_RATE_REQUIREMENTS[number])) {
                    throw new ProtocolError("BAD_REQUEST", "Neispravan minimalni postotak pobjeda.")
                }
                // One game at a time: refuse BEFORE leaving the current room,
                // or leaving a lobby room would free the seat and let the
                // check pass on the way out.
                this.requireSingleSeat(conn, null)
                this.leaveCurrentRoom(conn)
                const room = this.deps.lobby.create(conn, {
                    name: msg.name,
                    targetScore: msg.targetScore,
                    gameEndRule: msg.gameEndRule,
                    private: msg.private === true,
                    allowSpectators: msg.allowSpectators === true,
                    noDeclarations: msg.noDeclarations === true,
                    allowBela: msg.allowBela !== false,
                    trickReview: msg.trickReview,
                    minWinRatePercent: msg.minWinRatePercent,
                })
                conn.send(room.joinedMessageFor(conn))
                this.afterEnteringRoom(conn, room)
                return
            }

            case "room.join": {
                if (typeof msg.roomId !== "string" || msg.roomId.length === 0) {
                    throw new ProtocolError("BAD_REQUEST", "Nedostaje oznaka sobe.")
                }
                // Before anything is read from the room: it may change while we wait.
                if (conn.user) await this.ensureBlocks(conn, conn.user.uid)
                if (conn.isClosed()) return
                const room = this.deps.lobby.require(msg.roomId)
                room.assertCanJoin(conn, false)
                this.assertNotBlockedFrom(room, conn)
                this.requireSingleSeat(conn, room.id)
                if (conn.roomId !== room.id) this.leaveCurrentRoom(conn)
                const wasSeated = this.heldSeatIn(room, conn)
                room.attach(conn)
                conn.send(room.joinedMessageFor(conn))
                room.broadcastState()
                if (room.status === "PLAYING" || wasSeated) room.game?.sendStateTo(conn)
                this.afterEnteringRoom(conn, room)
                return
            }

            case "room.joinByCode": {
                if (typeof msg.code !== "string" || msg.code.length === 0) {
                    throw new ProtocolError("BAD_REQUEST", "Nedostaje šifra sobe.")
                }
                // Before anything is read from the room: it may change while we wait.
                if (conn.user) await this.ensureBlocks(conn, conn.user.uid)
                if (conn.isClosed()) return
                const room = this.deps.lobby.findByCode(msg.code)
                room.assertCanJoin(conn, true)
                this.assertNotBlockedFrom(room, conn)
                this.requireSingleSeat(conn, room.id)
                if (conn.roomId !== room.id) this.leaveCurrentRoom(conn)
                const wasSeated = this.heldSeatIn(room, conn)
                room.attach(conn)
                conn.send(room.joinedMessageFor(conn))
                room.broadcastState()
                if (room.status === "PLAYING" || wasSeated) room.game?.sendStateTo(conn)
                this.afterEnteringRoom(conn, room)
                return
            }

            case "room.leave": {
                const room = this.roomOf(conn)
                if (room) {
                    const uid = conn.user?.uid
                    room.leave(conn)
                    // The player confirmed "leave" at the table: no hold to
                    // wait out and no second "Napusti" in the lobby — the seat
                    // goes now, exactly like the lobby's own forfeit below.
                    if (msg.forfeit === true && uid) room.abandonSeat(uid)
                } else {
                    // Not in the room any more, but a seat may still be held
                    // for us there — this is the lobby's "napusti igru", which
                    // forfeits the hold instead of waiting it out.
                    const uid = conn.user?.uid
                    const holding = uid ? this.deps.lobby.findRoomForUid(uid) : undefined
                    if (!uid || !holding) throw new ProtocolError("NOT_IN_ROOM")
                    holding.abandonSeat(uid)
                    conn.send({ t: "room.left" })
                }
                this.deps.lobby.sendActiveSeat(conn)
                return
            }

            case "room.sit": {
                if (!isSeat(msg.seat)) throw new ProtocolError("BAD_REQUEST", "Neispravno sjedalo.")
                this.requireRoom(conn).sit(conn, msg.seat)
                return
            }

            case "room.stand":
                this.requireRoom(conn).stand(conn)
                return

            case "room.addBot": {
                if (!isSeat(msg.seat)) throw new ProtocolError("BAD_REQUEST", "Neispravno sjedalo.")
                this.requireRoom(conn).addBot(conn, msg.seat)
                return
            }

            case "room.removeBot": {
                if (!isSeat(msg.seat)) throw new ProtocolError("BAD_REQUEST", "Neispravno sjedalo.")
                this.requireRoom(conn).removeBot(conn, msg.seat)
                return
            }

            case "profile.setName": {
                /* The in-game name, for a signed-in player and a guest alike
                   (protocol `profile.setName`). It lands here rather than on
                   the app's REST API because a guest has no bearer token —
                   their identity exists only as the uid this server derived
                   from their browser's secret, and that same uid is what the
                   once-a-week limit is measured against.

                   The rule itself lives in the backend, which owns the clock
                   and the row; this only carries the answer back. */
                if (typeof msg.name !== "string") throw new ProtocolError("BAD_REQUEST")
                const trimmed = msg.name.trim()
                if (trimmed.length === 0 || trimmed.length > LIMITS.playerNameMax) {
                    throw new ProtocolError("BAD_REQUEST", "Ime za igru mora imati 1 do 16 znakova.")
                }
                // Checked BEFORE the backend round trip, same as the length
                // above: a name the protocol cannot carry costs the once-a-
                // week rule nothing (moderation task, 2026-09-20). The client
                // validates the same way before it ever sends this — see
                // `GameSettingsSheet.tsx` — so this is the authoritative
                // backstop, not the primary defence.
                if (isOffensiveName(trimmed)) {
                    throw new ProtocolError("BAD_REQUEST", "Ime sadrži neprikladan sadržaj. Odaberi drugo ime.")
                }
                if (!conn.user) throw new ProtocolError("UNAUTHENTICATED")

                const result = await this.deps.profiles.setGameName(conn.user.uid, trimmed)
                if (!result.ok) {
                    if (result.error === "RATE_LIMITED") {
                        // Send the standing name back with the instant it may
                        // next change BEFORE the refusal: the error frame has
                        // nowhere to carry a timestamp, and a client that only
                        // hears "no" cannot tell the player when to come back.
                        // The name is unchanged on purpose — it is what the
                        // seat is still wearing.
                        if (result.nextChangeAt !== undefined) {
                            conn.send({ t: "profile.name", name: conn.user.name, nextChangeAt: result.nextChangeAt })
                        }
                        throw new ProtocolError("NAME_RATE_LIMITED")
                    }
                    if (result.error === "BAD_REQUEST") throw new ProtocolError("BAD_REQUEST")
                    throw new ProtocolError("BAD_REQUEST", "Ime trenutačno nije moguće promijeniti.")
                }

                // The name lives on this connection's `UserInfo`, which is what
                // seats are rendered from — so every other connection sees it
                // through the room's own state rather than a message of its own.
                conn.user = { ...conn.user, name: result.name }
                conn.send({ t: "profile.name", name: result.name, nextChangeAt: result.nextChangeAt })
                const room = this.roomOf(conn)
                if (room) {
                    room.renameOccupant(conn.user.uid, result.name)
                    room.broadcastState()
                    this.deps.lobby.changed()
                }
                return
            }

            case "profile.setAvatar": {
                /* The picked face (protocol `profile.setAvatar`). Same socket
                   as `profile.setName` and for the same reason — a guest has
                   no bearer token — but with one important difference:

                   THIS IS CONNECTION-LOCAL, EVEN FOR A SIGNED-IN PLAYER. The
                   backend's internal channel exposes a write for the in-game
                   name (`PUT /internal/profiles/{uid}/game-name`) and nothing
                   for the avatar, and inventing an endpoint here is not this
                   server's call. So the pick reaches the table immediately and
                   survives for as long as the socket does; on the next `hello`
                   a signed-in player falls back to whatever their profile row
                   says (they change that on the profile screen, which does
                   have a REST write). A guest keeps theirs because their
                   browser stores it and sends it with every greeting.
                   FOLLOW-UP: an internal avatar write would close this. */
                if (!isAvatarPreset(msg.preset)) {
                    throw new ProtocolError("BAD_REQUEST", "Nepoznat avatar.")
                }
                if (!conn.user) throw new ProtocolError("UNAUTHENTICATED")
                const preset = msg.preset

                conn.user = { ...conn.user, avatarPreset: preset }
                conn.send({ t: "profile.avatar", preset })
                const avatarRoom = this.roomOf(conn)
                if (avatarRoom) {
                    avatarRoom.restyleOccupant(conn.user.uid, preset)
                    avatarRoom.broadcastState()
                    // The lobby row also renders this public app-provided face.
                    this.deps.lobby.changed()
                }
                return
            }

            case "liveActivity.tokens": {
                /* iOS hands us its ActivityKit tokens (README §3 "Live
                   Activity"). Stored per uid, not per connection: the whole
                   point is to reach the player once this socket is gone.
                   A present field that is not a sane token is refused rather
                   than dropped, so the app cannot believe it registered. */
                const { activityToken, pushToStartToken } = msg
                if ((activityToken !== undefined && !isLiveActivityToken(activityToken)) ||
                    (pushToStartToken !== undefined && !isLiveActivityToken(pushToStartToken)) ||
                    (activityToken === undefined && pushToStartToken === undefined)) {
                    throw new ProtocolError("BAD_REQUEST", "Neispravan Live Activity token.")
                }
                if (!conn.user) throw new ProtocolError("UNAUTHENTICATED")
                this.deps.liveActivity.tokens.set(conn.user.uid, { activityToken, pushToStartToken })
                return
            }

            case "room.setPrivate":
                if (typeof msg.private !== "boolean") throw new ProtocolError("BAD_REQUEST")
                this.requireRoom(conn).setPrivate(conn, msg.private)
                return

            case "room.setOptions": {
                // Same shape checks as `room.create`, with one difference: here
                // EVERY field may be absent and absent means "leave it alone".
                // A present-but-wrong value is still refused rather than
                // coerced — a silently ignored `targetScore` would leave the
                // host's switch showing a setting the room never took.
                if ((msg.noDeclarations !== undefined && typeof msg.noDeclarations !== "boolean") ||
                    (msg.allowBela !== undefined && typeof msg.allowBela !== "boolean") ||
                    (msg.allowSpectators !== undefined && typeof msg.allowSpectators !== "boolean")) {
                    throw new ProtocolError("BAD_REQUEST", "Neispravne postavke zvanja.")
                }
                if (msg.targetScore !== undefined && !isTargetScore(msg.targetScore)) {
                    throw new ProtocolError("BAD_REQUEST", "Neispravan cilj (163, 501, 701 ili 1001).")
                }
                if (msg.gameEndRule !== undefined && msg.gameEndRule !== "prolaz" && msg.gameEndRule !== "dosta") {
                    throw new ProtocolError("BAD_REQUEST", "Neispravno pravilo završetka igre.")
                }
                if (msg.trickReview !== undefined && !isTrickReview(msg.trickReview)) {
                    throw new ProtocolError("BAD_REQUEST", "Neispravna postavka gledanja štihova.")
                }
                this.requireRoom(conn).setOptions(conn, {
                    targetScore: msg.targetScore,
                    gameEndRule: msg.gameEndRule,
                    allowSpectators: msg.allowSpectators,
                    noDeclarations: msg.noDeclarations,
                    allowBela: msg.allowBela,
                    trickReview: msg.trickReview,
                })
                return
            }

            case "room.ready":
                this.requireRoom(conn).setReady(conn, msg.ready === true)
                return

            case "room.start":
                this.requireRoom(conn).start(conn)
                return

            case "game.bid": {
                const game = this.requireGame(conn)
                if (!isSuit(msg.trump)) throw new ProtocolError("BAD_REQUEST", "Neispravan adut.")
                game.bid(conn, msg.trump)
                return
            }

            case "game.pass":
                this.requireGame(conn).pass(conn)
                return

            case "game.play": {
                const game = this.requireGame(conn)
                if (typeof msg.card !== "string" || msg.card.length === 0) {
                    throw new ProtocolError("BAD_REQUEST", "Neispravna karta.")
                }
                // "Zovi belu?" travels as a flag on the move itself (README
                // §1.4). Only its SHAPE is checked here; whether the seat
                // really holds K+Q of trump is the engine's business, and a
                // flag it cannot back is simply ignored there.
                if (msg.bela !== undefined && typeof msg.bela !== "boolean") {
                    throw new ProtocolError("BAD_REQUEST", "Neispravna oznaka bele.")
                }
                game.play(conn, msg.card, msg.bela)
                return
            }

            case "game.declare": {
                // Shape only (README §1.4 "Prozor za zvanja"); whether the
                // window is open is the engine's answer (`BAD_PHASE`).
                if (typeof msg.declare !== "boolean") {
                    throw new ProtocolError("BAD_REQUEST", "Neispravan odgovor o zvanjima.")
                }
                this.requireGame(conn).declare(conn, msg.declare)
                return
            }

            case "game.nextDeal":
                this.requireGame(conn).nextDeal(conn)
                return

            case "chat.react": {
                const room = this.requireRoom(conn)
                if (!isReaction(msg.reaction)) {
                    throw new ProtocolError("BAD_REQUEST", "Neispravna reakcija.")
                }
                // Spectators watch; they do not talk over the table
                // (2026-09-20, user request). Enforced here and not only by
                // hiding the bar, because a client is not a rule.
                const uid = conn.user?.uid
                if (uid === undefined || room.seatOfUid(uid) === null) {
                    throw new ProtocolError("BAD_REQUEST", "Gledatelji ne mogu slati reakcije.")
                }
                if (!conn.takeReaction(Date.now())) {
                    throw new ProtocolError("RATE_LIMITED", "Prebrzo šaljete reakcije.")
                }
                handleReaction(room, conn, msg.reaction, (to, from) => this.blocks.eitherWay(to, from))
                return
            }

            case "player.report": {
                /* "Prijavi igrača" (README §3 "Prijava i blokiranje"). Shape
                   first, then "is this somebody at your table", then the
                   backend, which owns the rules (self, one open report per
                   target, 10 an hour). */
                if (!isPlayerUid(msg.uid) || !isReportReason(msg.reason) ||
                    (msg.message !== undefined && (typeof msg.message !== "string" || msg.message.length > LIMITS.reportMessageMax))) {
                    throw new ProtocolError("BAD_REQUEST", "Neispravna prijava.")
                }
                if (!conn.user) throw new ProtocolError("UNAUTHENTICATED")
                if (msg.uid === conn.user.uid) throw new ProtocolError("BAD_REQUEST", "Ne možeš prijaviti sebe.")
                this.requireRoomMate(conn, msg.uid)
                const result = await this.moderation.report(conn.user.uid, msg.uid, msg.reason, msg.message?.trim() || undefined)
                if (!result.ok) throw this.moderationFailure(result.error)
                log.info("player.reported", { uid: conn.user.uid, target: msg.uid, reason: msg.reason })
                conn.send({ t: "player.reported", uid: msg.uid })
                return
            }

            case "player.block":
            case "player.unblock": {
                if (!isPlayerUid(msg.uid)) throw new ProtocolError("BAD_REQUEST")
                if (!conn.user) throw new ProtocolError("UNAUTHENTICATED")
                const me = conn.user.uid
                if (msg.uid === me) throw new ProtocolError("BAD_REQUEST", "Ne možeš blokirati sebe.")
                // Blocking needs a face you have seen; unblocking works from
                // the list in the settings sheet, wherever that player is.
                if (msg.t === "player.block") this.requireRoomMate(conn, msg.uid)
                const result = msg.t === "player.block"
                    ? await this.moderation.block(me, msg.uid)
                    : await this.moderation.unblock(me, msg.uid)
                if (!result.ok) throw this.moderationFailure(result.error)
                // Any `relations` read still in flight for me is now stale.
                this.blockWrites.set(me, (this.blockWrites.get(me) ?? 0) + 1)
                this.applyBlocks(me, result.value)
                // Every tab of this player hides the same photos.
                for (const c of this.conns) {
                    if (c.user?.uid === me) c.send({ t: "player.blocks", blocked: result.value.blocked })
                }
                return
            }
        }
    }

    private requireGame(conn: Conn): NonNullable<Room["game"]> {
        const room = this.requireRoom(conn)
        const game = room.game
        if (!game) throw new ProtocolError("BAD_REQUEST", "Igra još nije započela.")
        return game
    }

    /**
     * Did this user already hold a seat here BEFORE this join? A finished
     * game's last state is theirs to see only then (they sat through it, or
     * the game ended while they were on another page). Somebody entering the
     * room afresh — including a player who left and walked back in — gets the
     * lobby, not the previous game's score and result dialog (2026-09-20,
     * user report). A room that is PLAYING always syncs, spectators included.
     */
    private heldSeatIn(room: Room, conn: Conn): boolean {
        const uid = conn.user?.uid
        return uid !== undefined && room.seatOfUid(uid) !== null
    }

    private leaveCurrentRoom(conn: Conn): void {
        const room = this.roomOf(conn)
        if (room) room.leave(conn)
    }

    /**
     * ONE GAME AT A TIME (README §3.2). A seat somewhere else is a refusal,
     * not something to quietly throw away — the client disables these actions
     * from `game.active`, and this is the authority behind that.
     *
     * `enteringRoomId` is the room being entered (null when creating one):
     * your own seat in it never blocks you, so walking back into your own
     * table keeps working exactly as before.
     */
    private requireSingleSeat(conn: Conn, enteringRoomId: string | null): void {
        const uid = conn.user?.uid
        if (!uid) return
        this.deps.lobby.requireNoSeatElsewhere(uid, enteringRoomId)
    }

    private afterEnteringRoom(conn: Conn, _room: Room): void {
        this.deps.lobby.sendActiveSeat(conn)
    }

    /* ───────────────────────── heartbeat ───────────────────────── */

    private startHeartbeat(): void {
        const timer = setInterval(() => {
            for (const conn of this.conns) {
                if (conn.missedPongs >= this.deps.timings.heartbeatMisses) {
                    log.info("ws.heartbeat.timeout", { conn: conn.id })
                    conn.terminate()
                    continue
                }
                conn.missedPongs += 1
                conn.ping()
            }
        }, this.deps.timings.heartbeatMs)
        if (typeof timer.unref === "function") timer.unref()
        this.heartbeat = timer
    }

    close(): void {
        if (this.heartbeat) clearInterval(this.heartbeat)
        this.heartbeat = null
        for (const conn of this.conns) conn.close()
        this.conns.clear()
    }
}

const SUIT_SET: ReadonlySet<string> = new Set(["HERC", "KARA", "PIK", "TREF"])

function isSuit(x: unknown): x is "HERC" | "KARA" | "PIK" | "TREF" {
    return typeof x === "string" && SUIT_SET.has(x)
}
