/* ──────────────────────────────────────────────────────────────────────────
   One error type for everything a client can trigger. It always carries a
   protocol `ErrorCode` and a Croatian message; `ws.ts` turns it into an
   `error` frame and the connection stays open.
   ────────────────────────────────────────────────────────────────────── */

import type { ErrorCode } from "@bela/protocol"

/** Default Croatian text per code — used when a call site has nothing better to say. */
export const DEFAULT_MESSAGES: Record<ErrorCode, string> = {
    UNAUTHENTICATED: "Niste prijavljeni.",
    ROOM_NOT_FOUND: "Soba ne postoji.",
    ROOM_FULL: "Soba je puna.",
    WIN_RATE_TOO_LOW: "Nemate dovoljan postotak pobjeda za ulaz u ovu sobu.",
    ROOM_CODE_REQUIRED: "Za ulaz u privatnu sobu potrebna je šifra.",
    SPECTATORS_DISABLED: "Gledatelji nisu omogućeni za ovu igru.",
    SEAT_TAKEN: "Sjedalo je zauzeto.",
    NOT_HOST: "Samo domaćin može to učiniti.",
    NOT_IN_ROOM: "Niste u sobi.",
    NOT_YOUR_TURN: "Niste na potezu.",
    ILLEGAL_MOVE: "Nedopušten potez.",
    RATE_LIMITED: "Prebrzo šaljete poruke.",
    BAD_REQUEST: "Neispravan zahtjev.",
    ALREADY_STARTED: "Igra je već započela.",
    NOT_ENOUGH_PLAYERS: "Nema dovoljno igrača.",
    ALREADY_IN_GAME: "Već imate sjedalo u drugoj sobi. Vratite se u nju ili je napustite.",
    NAME_RATE_LIMITED: "Ime za igru možeš promijeniti jednom u sedam dana.",
    BLOCKED: "Ne možeš ući u ovu sobu.",
    ALREADY_REPORTED: "Već si prijavio ovog igrača.",
}

export class ProtocolError extends Error {
    readonly code: ErrorCode

    constructor(code: ErrorCode, message?: string) {
        super(message ?? DEFAULT_MESSAGES[code])
        this.code = code
        this.name = "ProtocolError"
    }
}

export function isProtocolError(e: unknown): e is ProtocolError {
    return e instanceof ProtocolError
}

/** Engine error codes → protocol error codes (README §3). */
export function codeFromEngine(code: string): ErrorCode {
    switch (code) {
        case "NOT_YOUR_TURN":
            return "NOT_YOUR_TURN"
        case "ILLEGAL_MOVE":
            return "ILLEGAL_MOVE"
        default:
            return "BAD_REQUEST"
    }
}
