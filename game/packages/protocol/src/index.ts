/* ──────────────────────────────────────────────────────────────────────────
   @bela/protocol — wire messages between the game client and @bela/server.

   THIS FILE IS THE CONTRACT (see game/README.md §3). JSON text frames, each
   `{ t: "<type>", ...payload }`. The server never sends another seat's cards:
   game state travels only as `PlayerView` (engine `viewFor`).

   No `enum` / namespaces — the frontend compiles this with `erasableSyntaxOnly`.
   ────────────────────────────────────────────────────────────────────── */

import type {
    Card,
    GameEvent,
    GameEndRule,
    PlayerView,
    Seat,
    Suit,
    TargetScore,
    TrickReview,
} from "@bela/engine"

export type {
    Card,
    GameEvent,
    GameEndRule,
    PlayerView,
    Seat,
    Suit,
    TargetScore,
    TrickReview,
    WonTrick,
} from "@bela/engine"

export const PROTOCOL_VERSION = 1

export {
    hasUsableContent,
    isOffensiveName,
    sanitizePlayerNameInput,
    stripControlChars,
    validatePlayerName,
} from "./nameModeration.js"
export type { PlayerNameRejectReason, PlayerNameValidation } from "./nameModeration.js"

export const REACTIONS = ["👏", "🍀", "😱", "🤬", "⏰", "🤝"] as const
export type Reaction = (typeof REACTIONS)[number]

/** Allowed minimum overall win percentages when a room is created. */
export const WIN_RATE_REQUIREMENTS = [0, 35, 50, 60, 70, 80] as const
export type WinRateRequirement = (typeof WIN_RATE_REQUIREMENTS)[number]

/** "Gledanje štihova", in the order the create dialog offers it. The values
 *  and their meaning are the engine's (`TrickReview`); the list is repeated
 *  here so nothing has to import the engine's RUNTIME just to render three
 *  chips. */
/**
 * The pickable avatar faces, MIRRORED from
 * `frontend/src/components/avatars/avatarArt.ts` (which owns the drawings).
 *
 * **APPEND-ONLY.** Never reorder, rename or remove an entry. Two things read
 * this list positionally: a guest with no pick is given a face by hashing
 * their uid into an index (`avatarPresetForUid` in the server), so a
 * reordered list re-faces every guest at once; and a stored `avatarPreset`
 * that is no longer in the list silently degrades to initials.
 *
 * It lives in the protocol rather than in the server because THREE parties
 * need the same 16 names: the server (validating `profile.setAvatar` and the
 * guest's `hello`), the browser mock server, and the client. The art itself
 * stays on the frontend — this is only the vocabulary.
 */
export const AVATAR_PRESETS = [
    "kralj", "baba", "decko", "dida", "baka", "gazda", "konobar", "cura",
    "momak", "kibic", "gospon", "sudac", "teta", "profa", "mornar", "seka",
    // Holiday set (2026-12-02) — pickable, never handed out at random.
    "djedmraz", "krampus", "nikola", "snjesko", "vilenjak", "sob",
] as const
export type AvatarPreset = (typeof AVATAR_PRESETS)[number]

/**
 * The pool for faces nobody picked: bots, demo players, a guest without a
 * choice. It is the ORIGINAL sixteen and stays that size — `avatarPresetForUid`
 * hashes into it by index, so growing it would re-face every guest, and the
 * holiday characters are picked on purpose, not dealt.
 */
export const DEFAULT_AVATAR_PRESETS: readonly AvatarPreset[] = AVATAR_PRESETS.slice(0, 16)

export const TRICK_REVIEWS: readonly TrickReview[] = ["off", "leaderPair", "all"]
export const DEFAULT_TRICK_REVIEW: TrickReview = "off"
export const GAME_END_RULES: readonly GameEndRule[] = ["prolaz", "dosta"]
export const DEFAULT_GAME_END_RULE: GameEndRule = "prolaz"

/**
 * "Brza 163" — the quick discipline (2026-09-20). MIRRORED from the engine
 * (`QUICK_TARGET`/`QUICK_MAX_DEALS`/`isQuickGame` in `@bela/engine`), which
 * owns the rule; repeated here for the same reason `TRICK_REVIEWS` is, so a
 * client need not pull the engine's RUNTIME in to label a chip or render
 * "dijeljenje 2/3". Keep the two in step — the engine is the source of truth.
 */
export const QUICK_TARGET = 163
export const QUICK_MAX_DEALS = 3
/** Every playable target, in the order the create dialog offers them. */
export const TARGET_SCORES: readonly TargetScore[] = [163, 501, 701, 1001]

/** Whether this target score is the "Brza 163" quick discipline. */
export function isQuickGame(targetScore: TargetScore | number | null | undefined): boolean {
    return targetScore === QUICK_TARGET
}

export const LIMITS = {
    roomNameMax: 40,
    /**
     * The longest a player's display name may be — 16 characters
     * (2026-09-09, user request), punctuation and spaces included.
     *
     * It is a table constraint rather than a form one: four names have to fit
     * around a drawn table on a phone, and a name that arrives from a Firebase
     * token or an old guest record has to obey it just as a typed one does.
     * Enforced on the server (`connection.ts`), mirrored by `maxLength` on the
     * inputs so the cap is visible while typing rather than after sending.
     */
    playerNameMax: 16,
    /** Minimum gap between two reactions from the same user. */
    reactionCooldownMs: 3000,
    /** Client messages per second per connection before RATE_LIMITED. */
    messagesPerSecond: 10,
    /**
     * Longest Live Activity token (`liveActivity.tokens`) the server stores.
     * APNs tokens are 32 bytes (64 hex chars) today; 512 leaves room for a
     * format change without letting a client park kilobytes per uid in the
     * server's memory for twelve hours.
     */
    liveActivityTokenMax: 512,
    /** Longest free-text note on a `player.report` (mirrors the backend DTO). */
    reportMessageMax: 1000,
    /** Longest uid a `player.report`/`player.block` may name (`guest:` + 64 hex is 70). */
    uidMax: 128,
} as const

/**
 * Why a player was reported (`player.report`, 2026-10-12, App Store 1.2).
 * The same four codes as the app's `POST /reports` — the backend stores them
 * verbatim, so this list is append-only.
 */
export const REPORT_REASONS = ["SPAM", "OFFENSIVE", "PERSONAL_DATA", "OTHER"] as const
export type ReportReason = (typeof REPORT_REASONS)[number]

/** One player this user has blocked, as `player.blocks` lists them. */
export interface BlockedPlayer {
    uid: string
    /** Their table name (or account name, or "Gost") when the block was read. */
    name: string
}

export const DEFAULTS = {
    targetScore: 1001 as TargetScore,
    /** Vrijeme za jedan potez prije nego bot odigra umjesto igrača. 15 s:
     *  30 s je za stolom bilo predugo — tri odsutna poteza zaustave partiju
     *  na pola minute po potezu. */
    turnTimeoutMs: 15_000,
    /** The `DECLARING` window (README §1.4, §3.1): how long every seat has,
     *  after trump is called, to opt out of announcing its declarations.
     *  The player gets `declarePromptMs` (4 s — a look at the eight cards
     *  and one tap); the rest is the client's own replay of the bid
     *  (BID 0.8 s + TRUMP_SET 1.6 s + the talon landing), which the prompt
     *  waits for so it never asks about cards that are not on screen yet. */
    declaringMs: 6_500,
    /** How long of `declaringMs` the question is actually on screen — the
     *  length of the prompt's countdown bar. */
    declarePromptMs: 4_000,
    /** Seat hold after an explicit `room.leave` or a dropped socket, README §3
     *  "Timeri". Two minutes: long enough to walk back in from the lobby or
     *  survive a tunnel, short enough that a table is never stuck on a ghost. */
    reconnectGraceMs: 120_000,
    /** A human-like pause between bot bids and card plays. Long enough that
     * the player can read the table before the bot changes it again, without
     * an unnecessary extra half-second on every move. */
    botThinkMinMs: 1300,
    botThinkMaxMs: 2300,
} as const

/* ───────────────────────── shared models ───────────────────────── */

export interface UserInfo {
    guest?: boolean
    uid: string
    name: string
    avatarUrl: string | null
    /**
     * Picked face (`AVATAR_PRESETS`), or null when the player has none.
     *
     * It sits NEXT TO `avatarUrl`, not instead of it. A client displays a
     * valid preset first because choosing a character intentionally leaves an
     * older uploaded photo stored; the photo becomes visible again when the
     * preset is cleared. A guest with no account always has a preset (the
     * server assigns one from their uid).
     */
    avatarPreset?: string | null
    /** Persisted record supplied only to members of the room. */
    gameStats?: PlayerGameStats | null
    /**
     * Reliability ("karma") on a 0..`KARMA_MAX` scale, supplied only to
     * members of the room, like `gameStats`.
     *
     * Optional on purpose: bots, dev users and an older server all simply
     * omit it, and a client that has nothing to show shows nothing rather
     * than inventing a number.
     */
    karma?: number | null
    /**
     * What the karma number is made of (2026-09-21), for the popup beside it.
     * Same audience and same optionality as `karma`.
     */
    reliability?: PlayerReliability | null
}

/**
 * Full karma. Karma is `KARMA_MAX` minus the games abandoned in the last
 * `windowDays` days (floor 0): every abandonment weighs on the number for
 * exactly that long and then drops off by itself. Nothing is earned back by
 * playing (backend `GameReliabilityService`, 2026-09-21 redesign).
 */
export const KARMA_MAX = 10

/** The facts behind a karma value. All counts are whole, non-negative. */
export interface PlayerReliability {
    /** Games abandoned inside the rolling window — what karma is cut by. */
    recentAbandons: number
    /** Eligible games FINISHED inside the same window, for context. */
    recentGames: number
    /** Games abandoned since the account exists. Never resets. */
    totalAbandons: number
    /** Length of the rolling window in days (30). */
    windowDays: number
}

export interface GameStatRecord {
    games: number
    wins: number
    losses: number
    winRate: number
}

export interface PlayerGameStats {
    global: GameStatRecord
    /** "163" is the quick discipline, counted in its own bucket (2026-09-20). */
    byTargetScore: Partial<Record<"163" | "501" | "701" | "1001", GameStatRecord>>
}

export type RoomStatus = "LOBBY" | "PLAYING" | "FINISHED"

export interface SeatInfo {
    seat: Seat
    /** null = empty seat */
    occupant:
        | {
              kind: "PLAYER"
              user: UserInfo
              ready: boolean
              connected: boolean
              /** While `connected` is false: epoch ms when the seat hold expires
               *  and a bot takes over for good. Absent/null = no hold running. */
              holdUntil?: number | null
          }
        | { kind: "BOT"; name: string; avatarPreset?: AvatarPreset }
        | null
}

/**
 * One seat as the LOBBY LIST sees it (README §3 "Lobby").
 *
 * `lobby.rooms` goes to EVERY subscriber, including people who are not in the
 * room and never will be, so this carries only public presentation data: a
 * display name, connection state and the id of an app-provided avatar. It has
 * no uid, uploaded avatar URL or ready flag. `SeatInfo` (inside `RoomState`)
 * is the richer, members-only view.
 */
export type RoomOccupant =
    | { kind: "PLAYER"; name: string; connected: boolean; avatarPreset?: string | null }
    | { kind: "BOT"; name: string; avatarPreset?: AvatarPreset }
    | null

export interface RoomSummary {
    id: string
    /** Auto-generated "dvije-riječi" name (server), e.g. "medeni-fakultet". */
    name: string
    /** 4-digit join code for members of a private room; redacted elsewhere. */
    code: string
    status: RoomStatus
    targetScore: TargetScore
    gameEndRule: GameEndRule
    /** Whether declaration scoring is disabled for this room. */
    noDeclarations: boolean
    private: boolean
    /** Whether people without a seat may join once the game is in progress. */
    allowSpectators: boolean
    /** Minimum overall win percentage for a newcomer; 0 disables the gate. */
    minWinRatePercent: WinRateRequirement
    seatsTaken: number
    /** Seats occupied by humans (bots not counted). */
    humans: number
    /** Who is at the table, in seat order — public presentation data only. */
    occupants: [RoomOccupant, RoomOccupant, RoomOccupant, RoomOccupant]
    /**
     * Whether capacity permits a newcomer: false when there is no free seat
     * and spectating is off. Personal gates such as the private-room code and
     * `minWinRatePercent` are checked separately for the joining user.
     */
    joinable: boolean
    createdAt: number
    /**
     * When the game now on this table started (epoch ms); null/absent while
     * the room is still gathering players. The lobby lists running games
     * oldest first by it (2026-09-21).
     */
    startedAt?: number | null
}

export interface RoomState extends RoomSummary {
    /** Members-only: the lobby summary carries no uid at all. */
    hostUid: string
    allowBela: boolean
    /** Who may review completed tricks (README §1.8). Chosen when the room is
     *  created, applies to the whole room, and is shown to everyone in it —
     *  so it belongs on the room, not on a per-player preference. */
    trickReview: TrickReview
    seats: [SeatInfo, SeatInfo, SeatInfo, SeatInfo]
    /** Users in the room but not seated (spectators / waiting). */
    spectators: UserInfo[]
    turnTimeoutMs: number
}

/**
 * A seat somewhere that still belongs to this connection's user, whether they
 * are sitting at that table right now or the room is only holding it for them.
 * Carried by `game.active` (README §3 "Aktivno sjedalo") so the lobby — and the
 * app-wide "active room" widget — can offer a way back in without the client
 * having to remember which room it was.
 */
export interface ActiveSeatInfo {
    roomId: string
    roomName: string
    /** Join code when the room is private (you are a member); "" for public rooms. */
    code: string
    status: RoomStatus
    targetScore: TargetScore
    seat: Seat
    /** True while you are attached to that room with a live connection. */
    present: boolean
    /** Epoch ms when the hold expires and a bot takes the seat for good; null while present. */
    holdUntil: number | null
}

export type ErrorCode =
    | "UNAUTHENTICATED"
    | "ROOM_NOT_FOUND"
    | "ROOM_FULL"
    | "WIN_RATE_TOO_LOW"
    | "ROOM_CODE_REQUIRED"
    | "SPECTATORS_DISABLED"
    | "SEAT_TAKEN"
    | "NOT_HOST"
    | "NOT_IN_ROOM"
    | "NOT_YOUR_TURN"
    | "ILLEGAL_MOVE"
    | "RATE_LIMITED"
    | "BAD_REQUEST"
    | "ALREADY_STARTED"
    | "NOT_ENOUGH_PLAYERS"
    /** You already hold a seat in another room. One game at a time: go back to
     *  it, or leave it, before opening or joining another (README §3.2). */
    | "ALREADY_IN_GAME"
    /** The in-game name may only be changed once a week; `nextChangeAt` on the
     *  `profile.name` reply says when. */
    | "NAME_RATE_LIMITED"
    /** You and someone at that table have blocked one another (either way),
     *  so you cannot sit there (README §3 "Prijava i blokiranje"). */
    | "BLOCKED"
    /** You already have an open report on that player; an admin has to
     *  resolve it before you can file another. */
    | "ALREADY_REPORTED"

/* ───────────────────────── client → server ───────────────────────── */

export type ClientMessage =
    /**
     * `guest.avatarPreset` is the face the guest picked on the identity screen
     * before they had an account to hang it on — it travels with the greeting
     * because there is nowhere else to put it: a guest has no profile row, and
     * the browser's `bela.guest` record is the only place it is stored. Absent
     * or unrecognised, the server assigns one from the guest's uid, so a seat
     * is never faceless (README §3 "Auth").
     */
    | { t: "hello"; v: number; token?: string; devName?: string; guest?: { name: string; secret: string; avatarPreset?: string } }
    | { t: "ping" }
    | { t: "lobby.subscribe" }
    | { t: "lobby.unsubscribe" }
    /** `name` optional — the server generates a two-word Croatian name when absent/blank. */
    | { t: "room.create"; name?: string; targetScore: TargetScore; gameEndRule?: GameEndRule; private: boolean; allowSpectators?: boolean; noDeclarations?: boolean; allowBela?: boolean; trickReview?: TrickReview; minWinRatePercent?: WinRateRequirement }
    | { t: "room.setPrivate"; private: boolean }
    /**
     * Change the room's own settings while it is still in the LOBBY — host
     * only, refused once a game is running (2026-09-09, user request: the
     * settings sheet shows "postavke ove igre" first, and they must be
     * editable until the deal starts).
     *
     * Every field is OPTIONAL and absent means "leave it alone", so the client
     * can send one switch without restating the other five. `private` is
     * deliberately NOT here: it already has `room.setPrivate` and its own
     * control on the room screen, and two ways to write one flag is how the
     * two get out of step.
     */
    | {
        t: "room.setOptions"
        targetScore?: TargetScore
        gameEndRule?: GameEndRule
        allowSpectators?: boolean
        noDeclarations?: boolean
        allowBela?: boolean
        trickReview?: TrickReview
    }
    /**
     * Set this player's IN-GAME name ("ime za igru") — 2026-09-09, user
     * request. Separate from the account's display name, and the only way any
     * player changes what is written above their seat.
     *
     * It goes over this socket rather than to the app's REST API because a
     * GUEST has no account and no bearer token: their identity exists only
     * here, as the uid the server derives from the secret their browser keeps.
     * One path for both kinds of player is also the only way the once-a-week
     * limit can mean anything — see `NAME_RATE_LIMITED`.
     */
    | { t: "profile.setName"; name: string }
    /**
     * Pick the face this player wears at the table. `preset` must be one of
     * `AVATAR_PRESETS`; anything else is `BAD_REQUEST` rather than silently
     * ignored, so a client cannot think it changed a face that never changed.
     *
     * Same reason as `profile.setName` for riding this socket: a guest has no
     * bearer token and no account, and their face has to reach the seats they
     * are sitting on right now.
     */
    | { t: "profile.setAvatar"; preset: string }
    | { t: "room.join"; roomId: string }
    | { t: "room.joinByCode"; code: string }
    /** `forfeit` (2026-09-29): an explicit, confirmed exit from a RUNNING
     *  table gives the seat up at once — no two-minute hold. Without it the
     *  seat is held as before (a plain navigation away, an older client). */
    | { t: "room.leave"; forfeit?: boolean }
    | { t: "room.sit"; seat: Seat }
    | { t: "room.stand" }
    | { t: "room.addBot"; seat: Seat }
    | { t: "room.removeBot"; seat: Seat }
    | { t: "room.ready"; ready: boolean }
    | { t: "room.start" }
    | { t: "game.bid"; trump: Suit }
    | { t: "game.pass" }
    /**
     * `bela` is the player's answer to "Zovi belu?" (README §1.4, §3), asked
     * by the CLIENT before the move is sent — there is no separate round trip
     * and no phase the server waits on. Omit it (or send `true`) to announce;
     * send `false` to decline for the whole deal.
     *
     * The client is not the authority: the engine derives the bela from the
     * hand and the flag can only suppress it, so a `false` with nothing to
     * decline — and a `true` from a seat that does not hold K+Q of trump —
     * changes nothing at all.
     */
    | { t: "game.play"; card: Card; bela?: boolean }
    /**
     * The seat's answer in the `DECLARING` window (README §1.4, §3.1
     * `declaringMs`): `false` = do NOT announce my declarations this deal,
     * `true` = announce them (the default, so a client that never sends this
     * declares). Repeatable until the window closes; the last answer counts.
     * Outside `DECLARING` it is `BAD_PHASE`.
     */
    | { t: "game.declare"; declare: boolean }
    | { t: "game.nextDeal" }
    | { t: "chat.react"; reaction: Reaction }
    /**
     * iOS only (README §3 "Live Activity"): the tokens ActivityKit handed the
     * app for the game's Live Activity. `activityToken` addresses the running
     * activity, `pushToStartToken` lets the server start one. Either may be
     * absent; each present one must be a non-empty string of at most
     * `LIMITS.liveActivityTokenMax`. Android sends nothing — its FCM device
     * token already lives in the backend's `push_devices`.
     */
    | { t: "liveActivity.tokens"; activityToken?: string; pushToStartToken?: string }
    /**
     * "Prijavi igrača" (README §3 "Prijava i blokiranje", App Store 1.2).
     * `uid` must be someone in your current room. The server files it with
     * the backend on your behalf — guests included — and answers
     * `player.reported`, or an `error` with `ref: "player.report"`
     * (`ALREADY_REPORTED`, `RATE_LIMITED`, `BAD_REQUEST`).
     */
    | { t: "player.report"; uid: string; reason: ReportReason; message?: string }
    /** "Blokiraj": `uid` must be someone in your current room. Answered by `player.blocks`. */
    | { t: "player.block"; uid: string }
    /** Undo a block — any uid from your `player.blocks` list. Answered by `player.blocks`. */
    | { t: "player.unblock"; uid: string }

export type ClientMessageType = ClientMessage["t"]

/* ───────────────────────── server → client ───────────────────────── */

export type ServerMessage =
    | { t: "hello.ok"; user: UserInfo; v: number }
    | { t: "pong" }
    | { t: "error"; code: ErrorCode; message: string; ref?: ClientMessageType }
    /**
     * The player's in-game name after a `profile.setName`, and when it may
     * next be changed (epoch ms). Sent to the one connection that asked; the
     * new name reaches everybody else through the room state, because that is
     * where a seat's name is read from.
     */
    | { t: "profile.name"; name: string; nextChangeAt: number }
    /**
     * The player's face after a `profile.setAvatar`, confirmed to the one
     * connection that asked; everybody else sees it through the room state,
     * exactly as with a rename.
     *
     * A SEPARATE frame rather than a field on `profile.name`: that message
     * exists to carry the once-a-week name clock (`nextChangeAt`), the avatar
     * has no such rule, and reusing it would force a made-up timestamp that
     * the client's reducer reads as "the name just changed". One message, one
     * meaning.
     */
    | { t: "profile.avatar"; preset: string }
    | { t: "lobby.rooms"; rooms: RoomSummary[] }
    | { t: "room.joined"; room: RoomState; yourSeat: Seat | null }
    | { t: "room.state"; room: RoomState; yourSeat: Seat | null }
    | { t: "room.left" }
    /** Which room (if any) still holds a seat for this user, and for how long.
     *  Sent right after `hello.ok`, on every `lobby.rooms` fan-out, and after
     *  a join/leave. `seat: null` means "you hold no seat anywhere". */
    | { t: "game.active"; seat: ActiveSeatInfo | null }
    | {
          t: "game.state"
          declarationsPending?: boolean
          /**
           * Epoch ms when the `DECLARING` window closes, while the view's
           * phase is `DECLARING`; null otherwise. Absolute, like
           * `turnDeadline`, so the prompt's countdown survives a throttled
           * tab. Its length is `DEFAULTS.declaringMs`.
           */
          declaringUntil?: number | null
          view: PlayerView
          /** Epoch ms when the current turn times out, or null. */
          turnDeadline: number | null
          /** Full duration of the current turn, including a bot's think pause. */
          turnDurationMs: number | null
          /** True when the last action was made by the bot on behalf of a (timed-out / disconnected) human. */
          autoPlayed: boolean
      }
    | { t: "game.events"; events: GameEvent[] }
    /** Quick reaction shown as text above the sender's seat/avatar. */
    | { t: "chat.reaction"; from: UserInfo; seat: Seat | null; reaction: Reaction; at: number }
    /** Your `player.report` about `uid` was filed. */
    | { t: "player.reported"; uid: string }
    /**
     * The players YOU have blocked — sent after `hello` (once the backend
     * answers) and after every `player.block` / `player.unblock`. The client
     * hides their uploaded photo; the server already withholds their
     * reactions, hides rooms they sit in and refuses to seat you together.
     */
    | { t: "player.blocks"; blocked: BlockedPlayer[] }

export type ServerMessageType = ServerMessage["t"]

/* ───────────────────────── Live Activity ───────────────────────── */

/**
 * The ContentState of the iOS Live Activity / Android Live Update
 * (README §3 "Live Activity"). THREE implementations share it — this server,
 * the backend that relays it through FCM, and the native widgets that render
 * it — so every field is always present and the shape never changes silently.
 *
 * It is built PER RECIPIENT: `scoreUs`/`scoreThem`, `yourTurn` and `winner`
 * are relative to the seat of the person whose lock screen shows it.
 */
export interface LiveActivityState {
    roomId: string
    phase: "bidding" | "playing" | "dealDone" | "gameOver"
    /** Total game score of the recipient's own team. */
    scoreUs: number
    scoreThem: number
    /** Room target, e.g. 1001. */
    target: number
    yourTurn: boolean
    turnSeat: Seat | null
    /** Epoch ms the current turn times out. */
    turnDeadline: number | null
    trump: Suit | null
    /** Set only when `phase` is "gameOver" (and even then null when the game was abandoned). */
    winner: "us" | "them" | null
}

/* ───────────────────────── tiny runtime guards ───────────────────────── */

const CLIENT_TYPES: ReadonlySet<string> = new Set<ClientMessageType>([
    "hello", "ping", "lobby.subscribe", "lobby.unsubscribe",
    "room.create", "room.join", "room.leave", "room.sit", "room.stand",
    "room.addBot", "room.removeBot", "room.ready", "room.start",
    "game.bid", "game.pass", "game.play", "game.declare", "game.nextDeal",
    "room.joinByCode", "chat.react", "room.setPrivate", "room.setOptions",
    "profile.setName", "profile.setAvatar", "liveActivity.tokens",
    "player.report", "player.block", "player.unblock",
])

/** Structural check that a parsed JSON value is *shaped* like a ClientMessage (type field only). */
export function isClientMessage(x: unknown): x is ClientMessage {
    return typeof x === "object" && x !== null && typeof (x as { t?: unknown }).t === "string"
        && CLIENT_TYPES.has((x as { t: string }).t)
}

export function isSeat(x: unknown): x is Seat {
    return x === 0 || x === 1 || x === 2 || x === 3
}

export function isTargetScore(x: unknown): x is TargetScore {
    return x === 163 || x === 501 || x === 701 || x === 1001
}

export function isReaction(x: unknown): x is Reaction {
    return typeof x === "string" && (REACTIONS as readonly string[]).includes(x)
}

export function isAvatarPreset(x: unknown): x is AvatarPreset {
    return typeof x === "string" && (AVATAR_PRESETS as readonly string[]).includes(x)
}

/** A present Live Activity token: non-empty, at most `LIMITS.liveActivityTokenMax`. */
export function isLiveActivityToken(x: unknown): x is string {
    return typeof x === "string" && x.length > 0 && x.length <= LIMITS.liveActivityTokenMax
}

export function isReportReason(x: unknown): x is ReportReason {
    return typeof x === "string" && (REPORT_REASONS as readonly string[]).includes(x)
}

/** A uid a client may name in `player.*`: a non-empty string of at most `LIMITS.uidMax`. */
export function isPlayerUid(x: unknown): x is string {
    return typeof x === "string" && x.length > 0 && x.length <= LIMITS.uidMax
}

export function isTrickReview(x: unknown): x is TrickReview {
    return typeof x === "string" && (TRICK_REVIEWS as readonly string[]).includes(x)
}
