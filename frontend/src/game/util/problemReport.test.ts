import { describe, it, expect } from "vitest"
import { buildProblemReport, REPORT_MESSAGE_MAX, type ProblemReportInput } from "./problemReport"

const base: ProblemReportInput = {
    description: "Karta se ne baca.",
    subject: "Prijava problema",
    nickname: "Ivo",
    userId: "uid-123",
    room: null,
    offlineTable: false,
    site: "Bela Turniri",
    platform: "web",
    language: "hr",
    screenWidth: 390,
    screenHeight: 844,
    userAgent: "Mozilla/5.0 Test",
    time: "2026-12-12T10:00:00.000Z",
}

describe("buildProblemReport", () => {
    it("works without a room and omits the app version when there is none", () => {
        const { message } = buildProblemReport(base)
        expect(message.startsWith("Karta se ne baca.")).toBe(true)
        expect(message).toContain("Nickname: Ivo")
        expect(message).toContain("User id: uid-123")
        expect(message).toContain("Room: none")
        expect(message).toContain("Offline table: no")
        expect(message).toContain("Screen: 390x844")
        expect(message).toContain("Time: 2026-12-12T10:00:00.000Z")
        expect(message).not.toContain("App version")
    })

    it("lists every room line for a full room", () => {
        const { message } = buildProblemReport({
            ...base,
            appVersion: "1.2.3",
            offlineTable: true,
            room: {
                id: "r1", name: "medeni-fakultet", private: true, targetScore: 1001,
                gameEndRule: "dosta", noDeclarations: true, status: "PLAYING",
            },
        })
        expect(message).toContain("Room: medeni-fakultet (r1)")
        expect(message).toContain("Private: yes")
        expect(message).toContain("Target score: 1001")
        expect(message).toContain("Game end rule: dosta")
        expect(message).toContain("Declarations: off")
        expect(message).toContain("Status: PLAYING")
        expect(message).toContain("Offline table: yes")
        expect(message).toContain("App version: 1.2.3")
    })

    it("truncates an over-long description but keeps the whole diagnostics", () => {
        const { message } = buildProblemReport({ ...base, description: "x".repeat(10000) })
        expect(message.length).toBeLessThanOrEqual(REPORT_MESSAGE_MAX)
        expect(message).toContain("Time: 2026-12-12T10:00:00.000Z")
        expect(message).toContain("Nickname: Ivo")
    })

    it("never carries an e-mail address", () => {
        // The input type has no e-mail field; this guards against it creeping back in.
        const input = { ...base, email: "secret@example.com" } as ProblemReportInput
        const { subject, message } = buildProblemReport(input)
        expect(message).not.toContain("secret@example.com")
        expect(subject).not.toContain("secret@example.com")
        expect(message).not.toMatch(/e-?mail/i)
    })
})
