/**
 * "Prijavi problem" — builds the subject and message sent through the public
 * contact endpoint (`POST /contact`, see api/contact.ts).
 *
 * Pure on purpose: no DOM, no storage, no clock. The sheet gathers every value
 * (screen size, user agent, time, identity …) and passes it in, which is what
 * makes this testable under vitest's node environment.
 *
 * The diagnostics block is English-only ON PURPOSE: it is read by the
 * maintainers, not by the player, and a stable `Label: value` shape is easy to
 * grep and to compare across reports in any of the four app languages.
 *
 * Privacy: the block never takes the e-mail address, a token, an invite code
 * or a room password. The input type has no field for them, so they cannot
 * leak by accident. `email` travels in its own contact field.
 */

/** Mirrors `ContactRequest` on the backend (`@Size`). */
export const REPORT_MESSAGE_MAX = 4000
export const REPORT_SUBJECT_MAX = 200
export const REPORT_NAME_MAX = 120

const SEPARATOR = "\n\n----- Diagnostics -----\n"
const USER_AGENT_MAX = 300

export interface ProblemReportRoom {
    id: string
    name: string
    private: boolean
    targetScore: number
    gameEndRule: string
    noDeclarations: boolean
    /** `RoomStatus` — LOBBY or PLAYING. */
    status: string
}

export interface ProblemReportInput {
    /** What the player typed. */
    description: string
    /** Already translated; truncated here to the endpoint's limit. */
    subject: string
    nickname: string
    /** Firebase uid, the guest id, or "guest" when nothing better is known. */
    userId: string
    room?: ProblemReportRoom | null
    /** The table runs in the app with no network (`?offline=1`). */
    offlineTable: boolean
    site: string
    platform: string
    /** Omitted line when there is no source for it. */
    appVersion?: string | null
    language: string
    screenWidth: number
    screenHeight: number
    userAgent: string
    /** ISO-8601, supplied by the caller. */
    time: string
}

function yesNo(value: boolean): string {
    return value ? "yes" : "no"
}

/** One line per value: a stray line break in a name or user agent must not forge a second label. */
function oneLine(value: string): string {
    return value.replace(/\s+/g, " ").trim()
}

export function buildDiagnostics(input: ProblemReportInput): string {
    const lines: string[] = []
    lines.push(`Nickname: ${oneLine(input.nickname) || "-"}`)
    lines.push(`User id: ${oneLine(input.userId) || "guest"}`)
    if (input.room) {
        const r = input.room
        lines.push(`Room: ${oneLine(r.name)} (${oneLine(r.id)})`)
        lines.push(`Private: ${yesNo(r.private)}`)
        lines.push(`Target score: ${r.targetScore}`)
        lines.push(`Game end rule: ${r.gameEndRule}`)
        lines.push(`Declarations: ${r.noDeclarations ? "off" : "on"}`)
        lines.push(`Status: ${r.status}`)
    } else {
        lines.push("Room: none")
    }
    lines.push(`Offline table: ${yesNo(input.offlineTable)}`)
    lines.push(`Site: ${oneLine(input.site)}`)
    lines.push(`Platform: ${input.platform}`)
    if (input.appVersion) lines.push(`App version: ${oneLine(input.appVersion)}`)
    lines.push(`Language: ${input.language}`)
    lines.push(`Screen: ${input.screenWidth}x${input.screenHeight}`)
    lines.push(`User agent: ${oneLine(input.userAgent).slice(0, USER_AGENT_MAX)}`)
    lines.push(`Time: ${input.time}`)
    return lines.join("\n")
}

/**
 * Description, separator, diagnostics — all within the endpoint's 4000
 * characters. The description is what gets cut when it is too long; the
 * diagnostics never are.
 */
export function buildProblemReport(input: ProblemReportInput): { subject: string; message: string } {
    const diagnostics = buildDiagnostics(input)
    const room = Math.max(0, REPORT_MESSAGE_MAX - SEPARATOR.length - diagnostics.length)
    const description = input.description.trim().slice(0, room)
    return {
        subject: input.subject.trim().slice(0, REPORT_SUBJECT_MAX),
        message: description + SEPARATOR + diagnostics,
    }
}
