/* ──────────────────────────────────────────────────────────────────────────
   HTTP + WebSocket server wiring.

   `createServer()` is what both `index.ts` and the tests use, so tests can
   bind an ephemeral port (`port: 0`) and shrink every timing to milliseconds
   instead of touching 8285.

   Public WS path is `/ws/game` (Caddy in prod, the Vite proxy in dev forward it
   unchanged); a bare `/` is accepted too so a plain `ws://host:8285` works.
   ────────────────────────────────────────────────────────────────────── */

import { createServer as createHttpServer } from "node:http"
import type { IncomingMessage, Server as HttpServer, ServerResponse } from "node:http"
import type { AddressInfo } from "node:net"
import type { Duplex } from "node:stream"
import { WebSocketServer } from "ws"
import { LIMITS } from "@bela/protocol"
import { createAuthenticator } from "./auth.js"
import { createProfileLookup } from "./profiles.js"
import { createModerationClient } from "./moderation.js"
import type { ModerationClient } from "./moderation.js"
import type { ProfileLookup } from "./profiles.js"
import type { Authenticator } from "./auth.js"
import { loadConfig, resolveTimings } from "./config.js"
import type { Config, EnvLike, RateLimits, Timings } from "./config.js"
import type { DemoDirectorHandle, StartDemoDirector } from "./demo/directorApi.js"
import type { DemoDirectorConfig } from "./demo/types.js"
import { createLiveActivityNotifier, LiveActivityHub } from "./liveActivity.js"
import type { LiveActivityNotifier } from "./liveActivity.js"
import { Lobby } from "./lobby.js"
import { log, setLogLevel } from "./log.js"
import { flushGameResults } from "./statsReporter.js"
import { Hub } from "./ws.js"

/** Paths accepted for the websocket upgrade. */
const WS_PATHS: ReadonlySet<string> = new Set(["/ws/game", "/ws/game/", "/", ""])

/** Max frame size — every legitimate client frame is tiny (a move, a room
 *  name, a Live Activity token); this is generous headroom, not a budget. */
const MAX_PAYLOAD = 32 * 1024
/** Last-chance delivery of queued game results on shutdown (`close`). */
const SHUTDOWN_FLUSH_MS = 3_000

export interface ServerOptions {
    /** Overrides `GAME_PORT`; use 0 for an ephemeral port. */
    port?: number
    host?: string
    /** Environment to read config from (defaults to `process.env`). */
    env?: EnvLike
    config?: Partial<Config>
    timings?: Partial<Timings>
    rateLimits?: Partial<RateLimits>
    /** Injectable for tests; defaults to the Firebase JWKS verifier. */
    authenticator?: Authenticator
    /** Injectable for tests; defaults to the backend-backed profile channel. */
    profiles?: ProfileLookup
    /** Injectable for tests; defaults to `POST /internal/live-activity` on the backend. */
    liveActivity?: LiveActivityNotifier
    /** Injectable for tests; defaults to `/internal/game-moderation/*` on the backend. */
    moderation?: ModerationClient
}

export interface GameServer {
    readonly httpServer: HttpServer
    readonly wss: WebSocketServer
    readonly config: Config
    readonly timings: Timings
    readonly lobby: Lobby
    readonly hub: Hub
    readonly liveActivity: LiveActivityHub
    port(): number
    url(): string
    roomCount(): number
    close(): Promise<void>
}

function resolveRates(overrides: Partial<RateLimits> = {}): RateLimits {
    return {
        messagesPerSecond: LIMITS.messagesPerSecond,
        ...overrides,
    }
}

/**
 * The director is loaded with a LITERAL dynamic import, on purpose.
 *
 * The server ships as ONE bundled file (`esbuild --bundle`, see package.json).
 * A bundler only follows an import whose path it can read: the first version
 * imported through a string variable to keep the type checker quiet while the
 * module did not exist yet, esbuild left it out of `dist/index.js`, and in
 * production the import failed and no fake player ever appeared — while every
 * test, which runs the sources, passed (found 2026-09-21). With the literal the
 * module is inside the bundle but still evaluated lazily, so a server started
 * without the flag never runs a line of it.
 */
const DIRECTOR_MODULE = "./demo/director.js"

/**
 * Load and start the demo director. Returns null — and the server runs on as
 * an ordinary, empty-lobby server — if anything at all goes wrong.
 */
async function startDemoLobby(lobby: Lobby, config: DemoDirectorConfig): Promise<DemoDirectorHandle | null> {
    log.warn("demo.lobby.enabled", {
        msg: "DEMO LOBBY ENABLED — fake players are visible to everyone; disable before launch and before any store submission",
    })
    try {
        const mod: { startDemoDirector?: StartDemoDirector } = await import("./demo/director.js")
        const start = mod.startDemoDirector
        if (typeof start !== "function") {
            log.error("demo.director.missing", { module: DIRECTOR_MODULE })
            return null
        }
        return start({
            lobby,
            config,
            clock: {
                now: () => Date.now(),
                setTimeout: (fn: () => void, ms: number) => {
                    const timer = setTimeout(fn, ms)
                    // Same courtesy every other timer in this process extends:
                    // a pending demo tick must not keep the process alive.
                    if (typeof timer.unref === "function") timer.unref()
                    return timer
                },
                clearTimeout: (handle: unknown) => {
                    clearTimeout(handle as ReturnType<typeof setTimeout>)
                },
            },
            rng: () => Math.random(),
        })
    } catch (err) {
        log.error("demo.director.loadFailed", { err })
        return null
    }
}

function originAllowed(cfg: Config, origin: string | undefined): boolean {
    if (!cfg.corsOrigins || cfg.corsOrigins.length === 0) return true
    // Non-browser clients (and same-origin proxies) send no Origin at all.
    if (!origin) return true
    return cfg.corsOrigins.includes(origin)
}

function pathnameOf(url: string | undefined): string {
    if (!url) return "/"
    const q = url.indexOf("?")
    return q === -1 ? url : url.slice(0, q)
}

export async function createServer(options: ServerOptions = {}): Promise<GameServer> {
    const configOverrides: Partial<Config> = { ...options.config }
    if (options.port !== undefined) configOverrides.port = options.port
    if (options.host !== undefined) configOverrides.host = options.host

    const cfg = loadConfig(options.env ?? process.env, configOverrides)
    setLogLevel(cfg.logLevel)

    const timings = resolveTimings(options.timings)
    const rates = resolveRates(options.rateLimits)
    const liveActivity = new LiveActivityHub(options.liveActivity ?? createLiveActivityNotifier(cfg))
    const lobby = new Lobby(timings, liveActivity)
    // One lookup for both directions: the authenticator reads profiles through
    // it on every hello, and the hub writes the in-game name through it — so a
    // write invalidates the very cache the next read consults.
    const profiles = options.profiles ?? createProfileLookup(cfg)
    const auth = options.authenticator ?? createAuthenticator(cfg, profiles)
    const moderation = options.moderation ?? createModerationClient(cfg)
    const hub = new Hub({ cfg, timings, rates, auth, lobby, profiles, liveActivity, moderation })

    const httpServer = createHttpServer((req: IncomingMessage, res: ServerResponse) => {
        const path = pathnameOf(req.url)
        if (req.method === "GET" && (path === "/health" || path === "/healthz")) {
            const body = JSON.stringify({ ok: true, rooms: lobby.size() })
            res.writeHead(200, {
                "content-type": "application/json; charset=utf-8",
                "cache-control": "no-store",
            })
            res.end(body)
            return
        }
        // Public, unauthenticated, no websocket: the nav "Igraj" live-room
        // pull polls this directly (Caddy proxies `/api/game-stats.json` to
        // it, see the root Caddyfile). `no-store` because Caddy already adds
        // its own short `max-age` for browsers/edge caches to absorb bursts —
        // this process should never itself think a stale count is fine.
        if (req.method === "GET" && path === "/stats") {
            const body = JSON.stringify(lobby.stats())
            res.writeHead(200, {
                "content-type": "application/json; charset=utf-8",
                "cache-control": "no-store",
            })
            res.end(body)
            return
        }
        res.writeHead(404, { "content-type": "application/json; charset=utf-8" })
        res.end(JSON.stringify({ ok: false, error: "not_found" }))
    })

    const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_PAYLOAD })

    httpServer.on("upgrade", (req: IncomingMessage, socket: Duplex, head: Buffer) => {
        const path = pathnameOf(req.url)
        if (!WS_PATHS.has(path)) {
            socket.write("HTTP/1.1 404 Not Found\r\n\r\n")
            socket.destroy()
            return
        }
        const origin = req.headers.origin
        if (!originAllowed(cfg, typeof origin === "string" ? origin : undefined)) {
            log.warn("ws.origin.rejected", { origin })
            socket.write("HTTP/1.1 403 Forbidden\r\n\r\n")
            socket.destroy()
            return
        }
        wss.handleUpgrade(req, socket, head, (ws) => {
            hub.handleConnection(ws)
        })
    })

    await new Promise<void>((resolve, reject) => {
        const onError = (err: Error): void => {
            httpServer.off("listening", onListening)
            reject(err)
        }
        const onListening = (): void => {
            httpServer.off("error", onError)
            resolve()
        }
        httpServer.once("error", onError)
        httpServer.once("listening", onListening)
        httpServer.listen(cfg.port, cfg.host)
    })

    const port = (): number => {
        const addr = httpServer.address()
        if (addr && typeof addr === "object") return (addr as AddressInfo).port
        return cfg.port
    }

    // After `listen`, so a director that starts opening rooms finds a server
    // that can already serve them.
    const demoDirector = cfg.demo ? await startDemoLobby(lobby, cfg.demo) : null

    let closed = false
    const close = async (): Promise<void> => {
        if (closed) return
        closed = true
        // 2026-12-02: a game result still waiting for a retry gets one last
        // try before the process exits (README §8.4 "Dostava"). Started first
        // and awaited last, so a socket close that drags on cannot eat its
        // window; short on purpose — well inside Docker's 10 s stop grace —
        // and a no-op when nothing is pending.
        const flushing = flushGameResults(SHUTDOWN_FLUSH_MS)
        // Before the lobby: the director must stop pointing at rooms that are
        // about to be disposed.
        demoDirector?.stop()
        hub.close()
        lobby.dispose()
        liveActivity.dispose()
        await new Promise<void>((resolve) => {
            wss.close(() => resolve())
        })
        await new Promise<void>((resolve) => {
            httpServer.close(() => resolve())
        })
        await flushing
    }

    return {
        httpServer,
        wss,
        config: cfg,
        timings,
        lobby,
        hub,
        liveActivity,
        port,
        url: () => `ws://127.0.0.1:${port()}/ws/game`,
        roomCount: () => lobby.size(),
        close,
    }
}
