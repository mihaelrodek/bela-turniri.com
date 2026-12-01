/* ──────────────────────────────────────────────────────────────────────────
   What a new player chose in the first-run flow (`GuestOnboarding`) while
   they go off to sign in (2026-10-28, owner: name and face first, account
   last). Google/Apple come back in the same page, e-mail registration goes
   through /registracija; either way the choices must survive the trip, so
   they wait here and `GameIdentityGate` applies them once a user appears.

   sessionStorage, not localStorage: an abandoned sign-in should not dress up
   an account someone creates days later. Every access is wrapped, because
   storage can throw (private mode, blocked site data); the worst case is a
   signed-in player with their Google name and no preset face, the same as
   signing in from the login page.
   ────────────────────────────────────────────────────────────────────── */

const KEY = "bela:onboarding:pending"

export interface PendingOnboarding {
    name: string
    avatar: string
    learn: "knows" | "learn" | null
}

export function savePendingOnboarding(value: PendingOnboarding): void {
    try { sessionStorage.setItem(KEY, JSON.stringify(value)) } catch { /* best-effort */ }
}

export function readPendingOnboarding(): PendingOnboarding | null {
    try {
        const raw = sessionStorage.getItem(KEY)
        if (!raw) return null
        const value = JSON.parse(raw) as Partial<PendingOnboarding>
        if (typeof value.name !== "string" || typeof value.avatar !== "string") return null
        const learn = value.learn === "knows" || value.learn === "learn" ? value.learn : null
        return { name: value.name, avatar: value.avatar, learn }
    } catch {
        return null
    }
}

export function clearPendingOnboarding(): void {
    try { sessionStorage.removeItem(KEY) } catch { /* best-effort */ }
}
