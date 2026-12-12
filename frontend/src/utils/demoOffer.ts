/* The one-time "want to go through the demo first?" question an organiser
   gets on first opening Parovi or first pressing "Startaj turnir"
   (2026-12-12, owner). Per device; once answered — either way — or once the
   Demo tab has been opened, it is never asked again. A storage failure
   (private mode) means "already asked": never nag on every visit. */
const KEY = "bela:demoOffer:v1"

export function demoOfferPending(): boolean {
    try {
        return window.localStorage.getItem(KEY) == null
    } catch {
        return false
    }
}

export function markDemoOfferDone(): void {
    try {
        window.localStorage.setItem(KEY, "1")
    } catch {
        /* nothing to remember it in */
    }
}
