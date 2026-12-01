/* ──────────────────────────────────────────────────────────────────────────
   "Prijavi" and "Blokiraj" at the card table (README §3 "Prijava i
   blokiranje", App Store guideline 1.2, 2026-10-12).

   Two halves:

     • `ModerationClient` — the backend channel. Reports and blocks are stored
       by the main app (`/internal/game-moderation/*`, same `X-Internal-Token`
       as the profile and results channels), so a block made on the web
       profile page and one made at the table are the same row. The game
       server files on the player's behalf because most players are guests
       with no bearer token the REST API could check.

     • `BlockGraph` — the in-memory copy this process enforces from. It holds
       only edges touching players who said `hello` since the process started
       (each `hello` replaces that player's edges with the backend's truth),
       so it stays tiny and needs no eviction worth the complexity.

   Rules this module holds itself to, same as profiles.ts:
     • a read NEVER blocks a login — `relations` resolves to null on any
       failure and the player simply starts with no known blocks;
     • a write is a user action and is owed an answer — every outcome,
       including the backend being down, comes back as a result.
   ────────────────────────────────────────────────────────────────────── */

import type { BlockedPlayer, ReportReason } from "@bela/protocol"
import type { Config } from "./config.js"
import { log } from "./log.js"

export interface BlockRelations {
    /** Players this uid has blocked. */
    blocked: BlockedPlayer[]
    /** Uids that have blocked this uid — enforced, never shown. */
    blockedBy: string[]
}

export type ModerationError =
    | "ALREADY_REPORTED"
    | "RATE_LIMITED"
    | "CANNOT_REPORT_SELF"
    | "NOT_FOUND"
    | "BAD_REQUEST"
    | "UNAVAILABLE"

export type ModerationResult<T> = { ok: true; value: T } | { ok: false; error: ModerationError }

export interface ModerationClient {
    /** Both directions of `uid`'s blocks, or null when unknown/unavailable. Never rejects. */
    relations(uid: string): Promise<BlockRelations | null>
    report(reporterUid: string, targetUid: string, reason: ReportReason, message?: string): Promise<ModerationResult<null>>
    block(blockerUid: string, blockedUid: string): Promise<ModerationResult<BlockRelations>>
    unblock(blockerUid: string, blockedUid: string): Promise<ModerationResult<BlockRelations>>
}

const REQUEST_TIMEOUT_MS = 3_000

function parseRelations(body: unknown): BlockRelations | null {
    if (typeof body !== "object" || body === null) return null
    const raw = body as { blocked?: unknown; blockedBy?: unknown }
    if (!Array.isArray(raw.blocked) || !Array.isArray(raw.blockedBy)) return null
    const blocked: BlockedPlayer[] = []
    for (const row of raw.blocked) {
        const r = row as { uid?: unknown; name?: unknown } | null
        if (r && typeof r.uid === "string" && r.uid.length > 0) {
            blocked.push({ uid: r.uid, name: typeof r.name === "string" ? r.name : "" })
        }
    }
    const blockedBy = raw.blockedBy.filter((u): u is string => typeof u === "string" && u.length > 0)
    return { blocked, blockedBy }
}

/** The backend's bare-string error body ("ALREADY_REPORTED") or `{code}` envelope. */
async function errorCode(res: Response): Promise<string> {
    const text = await res.text().catch(() => "")
    try {
        const parsed = JSON.parse(text) as unknown
        if (typeof parsed === "string") return parsed
        const code = (parsed as { code?: unknown } | null)?.code
        if (typeof code === "string") return code
    } catch {
        /* not JSON */
    }
    return text.trim()
}

function mapFailure(status: number, code: string): ModerationError {
    if (status === 409 && code === "ALREADY_REPORTED") return "ALREADY_REPORTED"
    if (status === 429) return "RATE_LIMITED"
    if (status === 400 && (code === "CANNOT_REPORT_SELF" || code === "CANNOT_BLOCK_SELF")) return "CANNOT_REPORT_SELF"
    if (status === 404) return "NOT_FOUND"
    if (status === 400) return "BAD_REQUEST"
    return "UNAVAILABLE"
}

export function createModerationClient(cfg: Config): ModerationClient {
    const base = () => cfg.backendInternalUrl.replace(/\/+$/, "") + "/internal/game-moderation"
    const enabled = (uid: string) => cfg.gameResultsToken !== null && !uid.startsWith("dev:")
    const headers = (): Record<string, string> => ({
        "X-Internal-Token": cfg.gameResultsToken ?? "",
        "Content-Type": "application/json",
    })

    async function writeBlock(method: "PUT" | "DELETE", blocker: string, blocked: string): Promise<ModerationResult<BlockRelations>> {
        if (!enabled(blocker)) return { ok: false, error: "UNAVAILABLE" }
        const url = `${base()}/blocks/${encodeURIComponent(blocker)}/${encodeURIComponent(blocked)}`
        try {
            const res = await fetch(url, { method, headers: headers(), signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
            if (!res.ok) {
                const code = await errorCode(res)
                log.warn("moderation.block.status", { blocker, status: res.status, code })
                return { ok: false, error: mapFailure(res.status, code) }
            }
            const rel = parseRelations(await res.json())
            return rel ? { ok: true, value: rel } : { ok: false, error: "UNAVAILABLE" }
        } catch (e) {
            log.warn("moderation.block.failed", { blocker, err: String(e) })
            return { ok: false, error: "UNAVAILABLE" }
        }
    }

    return {
        async relations(uid) {
            if (!enabled(uid)) return null
            try {
                const res = await fetch(`${base()}/blocks/${encodeURIComponent(uid)}`, {
                    headers: headers(),
                    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
                })
                if (!res.ok) {
                    log.warn("moderation.relations.status", { uid, status: res.status })
                    return null
                }
                return parseRelations(await res.json())
            } catch (e) {
                log.warn("moderation.relations.failed", { uid, err: String(e) })
                return null
            }
        },

        async report(reporterUid, targetUid, reason, message) {
            if (!enabled(reporterUid)) return { ok: false, error: "UNAVAILABLE" }
            try {
                const res = await fetch(`${base()}/reports`, {
                    method: "POST",
                    headers: headers(),
                    body: JSON.stringify({ reporterUid, targetUid, reason, message: message || undefined }),
                    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
                })
                if (res.ok) return { ok: true, value: null }
                const code = await errorCode(res)
                log.warn("moderation.report.status", { reporterUid, status: res.status, code })
                return { ok: false, error: mapFailure(res.status, code) }
            } catch (e) {
                log.warn("moderation.report.failed", { reporterUid, err: String(e) })
                return { ok: false, error: "UNAVAILABLE" }
            }
        },

        block: (blocker, blocked) => writeBlock("PUT", blocker, blocked),
        unblock: (blocker, blocked) => writeBlock("DELETE", blocker, blocked),
    }
}

/** For tests and local dev without a backend: nothing is ever known or stored. */
export const NO_MODERATION: ModerationClient = {
    relations: async () => null,
    report: async () => ({ ok: false, error: "UNAVAILABLE" }),
    block: async () => ({ ok: false, error: "UNAVAILABLE" }),
    unblock: async () => ({ ok: false, error: "UNAVAILABLE" }),
}

/**
 * Who has blocked whom, as far as this process knows. Directed edges
 * blocker → blocked; every enforcement question is asked "either way",
 * because a block keeps two people apart, not just one away from the other.
 */
export class BlockGraph {
    private readonly out = new Map<string, Set<string>>()

    /** Replace everything known about `uid` with the backend's answer. */
    apply(uid: string, rel: BlockRelations): void {
        this.out.set(uid, new Set(rel.blocked.map((b) => b.uid)))
        // Incoming edges: drop the stale ones, then add the current set.
        const blockedBy = new Set(rel.blockedBy)
        for (const [blocker, targets] of this.out) {
            if (blocker === uid) continue
            if (targets.has(uid) && !blockedBy.has(blocker)) targets.delete(uid)
        }
        for (const blocker of blockedBy) {
            let targets = this.out.get(blocker)
            if (!targets) {
                targets = new Set()
                this.out.set(blocker, targets)
            }
            targets.add(uid)
        }
    }

    has(blocker: string, blocked: string): boolean {
        return this.out.get(blocker)?.has(blocked) === true
    }

    eitherWay(a: string, b: string): boolean {
        if (a === b) return false
        return this.has(a, b) || this.has(b, a)
    }

    /** True when `uid` and anyone in `others` are blocked either way. */
    conflictsWith(uid: string, others: Iterable<string>): boolean {
        for (const other of others) if (this.eitherWay(uid, other)) return true
        return false
    }
}
