import { describe, expect, it } from "vitest"
import { actionRedirectFor, parseActionLink, type ActionHere } from "./actionLink"

const AUTH_DOMAIN = "bela-turniri.firebaseapp.com"

/** `authDomain: null` stands for "not configured" (undefined in the app). */
function redirect(search: string, hostname = "bela-turniri.com", authDomain: string | null = AUTH_DOMAIN) {
    const here: ActionHere = {
        origin: `https://${hostname}`,
        hostname,
        authDomain: authDomain ?? undefined,
        search,
    }
    return actionRedirectFor(parseActionLink(search), here)
}

describe("parseActionLink", () => {
    it("reads mode, oobCode and continueUrl", () => {
        const link = parseActionLink(
            "?mode=resetPassword&oobCode=abc123&apiKey=k&lang=hr&continueUrl=https%3A%2F%2Fbela.games%2Fprijava",
        )
        expect(link).toEqual({
            mode: "resetPassword",
            oobCode: "abc123",
            continueUrl: "https://bela.games/prijava",
        })
    })

    it("returns nulls for missing or empty params", () => {
        expect(parseActionLink("")).toEqual({ mode: null, oobCode: null, continueUrl: null })
        expect(parseActionLink("?mode=&oobCode=")).toEqual({ mode: null, oobCode: null, continueUrl: null })
    })

    it("accepts a query without the leading question mark", () => {
        expect(parseActionLink("mode=verifyEmail&oobCode=x").mode).toBe("verifyEmail")
    })
})

describe("actionRedirectFor: other modes go to Firebase's handler", () => {
    it.each(["verifyEmail", "recoverEmail", "verifyAndChangeEmail", "somethingNew"])("%s", (mode) => {
        const search = `?mode=${mode}&oobCode=c1&apiKey=k&lang=hr`
        expect(redirect(search)).toBe(`https://${AUTH_DOMAIN}/__/auth/action${search}`)
    })

    it("forwards a code without a mode", () => {
        expect(redirect("?oobCode=c1&apiKey=k")).toBe(`https://${AUTH_DOMAIN}/__/auth/action?oobCode=c1&apiKey=k`)
    })

    it("stays (invalid) when neither mode nor code is present", () => {
        expect(redirect("")).toBeNull()
        expect(redirect("?apiKey=k")).toBeNull()
    })

    it("stays when authDomain is missing", () => {
        expect(redirect("?mode=verifyEmail&oobCode=c1", "bela-turniri.com", null)).toBeNull()
        expect(redirect("?mode=verifyEmail&oobCode=c1", "bela-turniri.com", "")).toBeNull()
    })
})

describe("actionRedirectFor: resetPassword", () => {
    const base = "?mode=resetPassword&oobCode=c1&apiKey=k&lang=hr"
    const withContinue = (url: string) => `${base}&continueUrl=${encodeURIComponent(url)}`

    it("stays without a continueUrl", () => {
        expect(redirect(base)).toBeNull()
    })

    it("stays when continueUrl is this site", () => {
        expect(redirect(withContinue("https://bela-turniri.com/prijava"))).toBeNull()
    })

    it("hops to a games host named by continueUrl, keeping the query", () => {
        const search = withContinue("https://bela.games/prijava")
        expect(redirect(search)).toBe(`https://bela.games/racun/akcija${search}`)
    })

    it("accepts belot.games and the www. variant", () => {
        const s1 = withContinue("https://belot.games/")
        expect(redirect(s1)).toBe(`https://belot.games/racun/akcija${s1}`)
        const s2 = withContinue("https://www.bela.games/")
        expect(redirect(s2)).toBe(`https://www.bela.games/racun/akcija${s2}`)
    })

    it("stays when already on that games host", () => {
        expect(redirect(withContinue("https://bela.games/prijava"), "bela.games")).toBeNull()
        expect(redirect(withContinue("https://BELA.games/prijava"), "bela.games")).toBeNull()
    })

    it("never follows a host outside the allowlist", () => {
        expect(redirect(withContinue("https://evil.example/racun"))).toBeNull()
        expect(redirect(withContinue("https://bela.games.evil.example/"))).toBeNull()
        expect(redirect(withContinue("https://evilbela.games/"))).toBeNull()
        expect(redirect(withContinue("https://user@evil.example/?h=bela.games"))).toBeNull()
    })

    it("never follows a non-https or malformed continueUrl", () => {
        expect(redirect(withContinue("http://bela.games/"))).toBeNull()
        expect(redirect(withContinue("javascript:alert(1)//bela.games"))).toBeNull()
        expect(redirect(withContinue("//bela.games/"))).toBeNull()
        expect(redirect(withContinue("not a url"))).toBeNull()
    })

    it("does not forward resetPassword to Firebase even without authDomain", () => {
        expect(redirect(base, "bela-turniri.com", null)).toBeNull()
    })
})
