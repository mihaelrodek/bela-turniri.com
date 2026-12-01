/* Scene: the Blok scorepad mid-game (caption "Blok radi i bez interneta").

   Drives the real entry sheet (`src/blok/components/EntryForm.tsx` via
   `RoundEntrySheet`) deal by deal — the storage schema is the engine's, not
   ours to fake — then flips the page offline. The page must already be
   booted at `/blok` (`boot(c, { url: ORIGIN + "/blok" })`). Side names are
   the defaults, "MI" / "VI".

   Every control is found by its accessible name or face text, inside the
   open `[role=dialog]`, so the scene does not depend on layout or order:
   - "Dodaj podjelu za MI|VI"   the page's two add buttons (caller = side)
   - side card                   `button[aria-pressed]` without aria-label
                                 whose text starts with the side name
   - "Zvanja 20|50|100|150|200"  declaration chips (for the ACTIVE side)
   - "Štiglja", "Herc|Kara|Pik|Tref", digits, "Spremi" by face text. */
import { settle, sleep, waitFor } from "../cdp.mjs"

/** Croatian default side names (`blok.side.us` / `blok.side.them`). */
const SIDE = { us: "MI", them: "VI" }

/* A realistic evening: 8 deals, both sides calling, one zvanje per side
   now and then, one fall (deal 4: VI calls 72, MI answers with 90 + bela
   → PAD), one štiglja (deal 5), a 100 late on. Running total ends 939 : 657
   on a game to 1001 — still open, "za van" visible on the MI column. */
const DEALS = [
    { caller: "us", points: 95, decl: { us: [20] }, trump: "Herc" },
    { caller: "them", points: 88, trump: "Pik" },
    { caller: "us", points: 70, decl: { us: [50] }, trump: "Kara" },
    { caller: "them", points: 72, decl: { us: [20] }, trump: "Tref" },
    { caller: "us", stiglja: true, trump: "Tref" },
    { caller: "them", points: 101, decl: { them: [20] }, trump: "Herc" },
    { caller: "us", points: 83, trump: "Pik" },
    { caller: "them", points: 110, decl: { them: [100] }, trump: "Kara" },
]

const DIALOG = `document.querySelector('[role=dialog]')`

/** Click the first enabled, visible dialog button matching `pred` (JS source
 *  over `b`, the button). */
async function pressInDialog(c, pred, what) {
    const r = await c.ev(`(() => {
        const d = ${DIALOG}; if (!d) return "NO DIALOG"
        const b = [...d.querySelectorAll('button')].find(b => !b.disabled && b.offsetParent !== null && (${pred}))
        if (!b) return "NOT FOUND"; b.click(); return "ok" })()`)
    if (r !== "ok") throw new Error(`blok scene: ${what}: ${r}`)
    await sleep(120)
}

const byFace = (face) => `b.textContent.trim() === ${JSON.stringify(face)}`
const byAria = (label) => `b.getAttribute('aria-label') === ${JSON.stringify(label)}`
const sideCard = (name) => `!b.hasAttribute('aria-label') && b.hasAttribute('aria-pressed') && b.textContent.trim().startsWith(${JSON.stringify(name)})`

async function enterDeal(c, deal) {
    // The page's add button for the caller — the one in the current layout
    // (the phone and fold layouts each render a pair; only one is visible).
    const opened = await c.ev(`(() => {
        const b = [...document.querySelectorAll('button[aria-label]')].find(b => b.getAttribute('aria-label') === ${JSON.stringify(`Dodaj podjelu za ${SIDE[deal.caller]}`)} && b.offsetParent !== null)
        if (!b) return "NOT FOUND"; b.click(); return "ok" })()`)
    if (opened !== "ok") throw new Error(`blok scene: add button for ${deal.caller}: ${opened}`)
    await waitFor(c, DIALOG, { label: "entry sheet open" })
    // The sheet slides in; its buttons answer only once the form is mounted.
    await waitFor(c, `${DIALOG}.querySelector('button')`, { label: "entry form mounted" })
    await sleep(250)

    if (deal.stiglja) {
        await pressInDialog(c, byFace("Štiglja"), "štiglja")
    } else {
        for (const digit of String(deal.points)) await pressInDialog(c, byFace(digit), `digit ${digit}`)
    }
    // Declarations go on the ACTIVE side's card; the caller's card is active
    // after opening, so the other side is activated first. Tapping a card
    // only re-seeds the pad with that side's points, the split stays.
    for (const side of ["us", "them"]) {
        const values = deal.decl?.[side] ?? []
        if (values.length === 0) continue
        await pressInDialog(c, sideCard(SIDE[side]), `side card ${side}`)
        for (const v of values) await pressInDialog(c, byAria(`Zvanja ${v}`), `zvanje ${v}`)
    }
    if (deal.trump) await pressInDialog(c, byFace(deal.trump), `trump ${deal.trump}`)

    await waitFor(c, `[...${DIALOG}.querySelectorAll('button')].some(b => b.textContent.trim() === "Spremi" && !b.disabled)`, { label: "Spremi enabled" })
    await pressInDialog(c, byFace("Spremi"), "save")
    await waitFor(c, `!${DIALOG}`, { label: "entry sheet closed" })
    await sleep(150)
}

/** `platform` / `device` are accepted for the scene contract; the flow is
 *  the same on every phone (the tablet keeps the form inline, untested). */
export async function prepare(c, _opts = {}) {
    await waitFor(c, `document.querySelector('button[aria-label="Dodaj podjelu za MI"]')`, { label: "blok page" })
    for (const deal of DEALS) await enterDeal(c, deal)

    // Latest deals and the running totals in view: the list scrolls with the
    // page on a phone and inside its own column on a tablet, so push both.
    await c.ev(`(() => {
        window.scrollTo(0, document.documentElement.scrollHeight)
        for (const el of document.querySelectorAll('*')) {
            const s = getComputedStyle(el)
            if ((s.overflowY === 'auto' || s.overflowY === 'scroll') && el.scrollHeight > el.clientHeight) el.scrollTop = el.scrollHeight
        }
        return 1 })()`)
    await sleep(300)

    // "Blok radi i bez interneta": the page goes offline for the capture.
    // The scorepad itself is localStorage-only, so nothing on it changes;
    // the shell's own network state (navigator.onLine) flips for anything
    // that listens.
    await c.send("Network.enable")
    await c.send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
    await sleep(1200)
    // No toast left over from the last save or from the network drop.
    await waitFor(c, `!document.querySelector('[role=status] [data-state="open"], [data-part="toast"]:not([data-state="closed"])')`, { timeout: 6000, label: "no toast" }).catch(() => {})
    await settle(c)
}
