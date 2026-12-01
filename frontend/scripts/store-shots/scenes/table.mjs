/* Scene: a deal in progress on the playing table.

   The host page `c` (already booted as a guest on the lobby) creates a room,
   three more guests join it in their own browser contexts (own localStorage =
   own guest identity), everybody sits, the host starts the game, and all four
   clients are auto-played — random but legal — until the HOST's screen shows a
   good store frame: trump called (badge up), 1–3 cards on the felt, a hand of
   5–8 cards and it is the host's turn, so his legal cards are live buttons.

   The game state is read from React's fiber tree (the `PlayerView` prop of
   the table components), never from pixels: phase, turn, legal moves and the
   trick come straight from the server's view, so an illegal tap is never made.

   Caveat for the caller: the server's turn clock (15 s) keeps running after
   `prepare` resolves — capture promptly, or a bot plays the host's card. */
import { DEVICES, newContext, boot, click, waitFor, sleep } from "../cdp.mjs"

const GUESTS = [
    { name: "Ana", avatar: "cura" },
    { name: "Ivan", avatar: "momak" },
    { name: "Josip", avatar: "gazda" },
]

/** The classic Hungarian-pattern deck (tomasdrus set) — the store look. */
export const DECK = "klasicne"

const START_RE = /^(Pokreni igru|Počni igru)$/

/** Bring a tab to the front. Headless Chrome stops painting (and running
 *  animations, whose end events the table waits on) in a background tab, so
 *  every tab is activated right before it is driven or captured. */
export const activate = (b, c) => b.send("Target.activateTarget", { targetId: c.targetId }).catch(() => {})

/* `PlayerView` for this client, found by walking the React fiber tree from the
   root container to the first component that takes a `view` prop with a
   phase and a hand. Returns null until the table is mounted. */
const VIEW_JS = `(() => {
    const root = document.getElementById("root") ?? document.body.firstElementChild
    const key = root && Object.keys(root).find((k) => k.startsWith("__reactContainer$"))
    const stack = key ? [root[key]] : []
    const isView = (v) => v && typeof v === "object" && typeof v.phase === "string" && Array.isArray(v.hand) && v.trick
    let guard = 0
    while (stack.length && guard++ < 200000) {
        const f = stack.pop()
        if (!f) continue
        const p = f.memoizedProps
        if (p && typeof p === "object") {
            const v = isView(p.view) ? p.view : isView(p) ? p : null
            if (v) return JSON.stringify({
                seat: v.seat, phase: v.phase, turn: v.turn, hand: v.hand, legalMoves: v.legalMoves,
                legalBids: v.legalBids, trump: v.bidding?.trump ?? null, trick: v.trick.cards.map((e) => e.card),
                score: v.score, dealNo: v.dealNo,
            })
        }
        if (f.child) stack.push(f.child)
        if (f.sibling) stack.push(f.sibling)
    }
    return null
})()`

export const readView = async (c) => {
    const s = await c.ev(VIEW_JS).catch(() => null)
    return s ? JSON.parse(s) : null
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]

/** Answer whatever is on screen for this client. Returns what it did. */
async function act(c, view, { stopFor = false, belaProbability = 1 } = {}) {
    // A missed-turn dialog (the clock ran out on us) just needs closing.
    const closed = await c.ev(`(() => { const d = [...document.querySelectorAll('[role=dialog],[role=alertdialog]')].find((d) => /Propustio|propušten|Missed|zamudil/i.test(d.textContent)); const b = d && [...d.querySelectorAll('button')].pop(); if (b) { b.click(); return 1 } return 0 })()`)
    if (closed) return "closed-missed-turn"
    if (!view || view.seat === null) return "no-view"
    const myTurn = view.turn === view.seat

    if (view.phase === "BIDDING" && myTurn && view.legalBids) {
        const { suits, canPass } = view.legalBids
        // Pass half the time while passing is allowed; otherwise call.
        if (canPass && suits.length && Math.random() < 0.5 || !suits.length) {
            await click(c, /^(Dalje|Pass|Naprej)$/)
            return "pass"
        }
        const n = await c.ev(`(() => { const bs = [...document.querySelectorAll('.fold-control-strip button[aria-label]')].filter((b) => !b.disabled); if (!bs.length) return 0; bs[Math.floor(Math.random() * bs.length)].click(); return bs.length })()`)
        return n ? "bid" : "bid-unavailable"
    }

    if (view.phase === "PLAYING" && myTurn && view.legalMoves.length) {
        if (stopFor) return "stop"
        const card = pick(view.legalMoves)
        const ok = await c.ev(`(() => { const b = document.querySelector('[data-card="${card}"] button:not([aria-disabled])'); if (!b) return 0; b.click(); return 1 })()`)
        if (!ok) return "card-unavailable"
        await sleep(250)
        // "Zovi belu?" — client-side, rides on the play itself.
        const answered = await c.ev(`(() => { const d = document.querySelector('[role=dialog][aria-label*="belu"],[role=dialog][aria-label*="bela"],[role=dialog][aria-label*="Bela"]'); if (!d) return 0; const bs = [...d.querySelectorAll('button')]; (${Math.random() < belaProbability} ? bs[bs.length - 1] : bs[0])?.click(); return 1 })()`)
        return answered ? "play+bela" : "play"
    }

    if (view.phase === "DEAL_DONE") {
        const r = await c.ev(`(() => { const b = [...document.querySelectorAll('button')].find((b) => /^(Sljedeća podjela|Next deal|Naslednje deljenje)$/.test(b.textContent.trim()) && !b.disabled); if (!b) return 0; b.click(); return 1 })()`)
        return r ? "next-deal" : "wait"
    }
    return "wait"
}

/** Does the host's screen look like the frame we want? */
function isGoodFrame(v, { minHand = 5, maxHand = 7 } = {}) {
    return v && v.phase === "PLAYING" && v.trump && v.turn === v.seat && v.legalMoves.length > 0
        && v.trick.length >= 1 && v.trick.length <= 3 && v.hand.length >= minHand && v.hand.length <= maxHand
}

/**
 * @param c   host page, booted on the lobby
 * @returns  { guests, roomUrl, view } — dispose `guests` when done
 */
export async function prepare(c, { platform = "ios", device = DEVICES["ios-phone"], browser: b, timeoutMs = 150000, log = null } = {}) {
    const t0 = Date.now()
    // 1. Create the room: "Nova igra" opens the dialog, its last "Nova igra" creates.
    await click(c, /^Nova igra$/)
    await waitFor(c, `[...document.querySelectorAll('button')].filter((x) => /^Nova igra/.test(x.textContent.trim())).length >= 2`, { label: "create dialog" })
    await click(c, /^Nova igra/, { last: true })
    await waitFor(c, `location.pathname.startsWith('/igra/soba/')`, { label: "room url", timeout: 15000 })
    const roomUrl = await c.ev(`location.href`)

    // 2. Three guests join by URL; the server seats them on arrival and
    //    `alwaysReady` marks them ready. Each shows up by name on the host.
    const guests = []
    for (const g of GUESTS) {
        const gc = await newContext(b)
        guests.push(gc)
        await activate(b, gc)
        await boot(gc, { platform, device, url: roomUrl, name: g.name, avatar: g.avatar, deck: DECK })
        await waitFor(gc, `document.body.innerText.includes(${JSON.stringify(g.name)})`, { label: `${g.name} seated`, timeout: 15000 })
    }

    // 3. The host starts once the button unlocks.
    await activate(b, c)
    await waitFor(c, `[...document.querySelectorAll('button')].some((x) => ${START_RE}.test(x.textContent.trim()) && !x.disabled)`, { label: "start enabled", timeout: 20000 })
    await click(c, START_RE)
    await waitFor(c, `document.querySelector('[data-hand-slot]')`, { label: "table mounted", timeout: 20000 })

    // 4. Auto-play every client until the host's frame is right.
    const all = [c, ...guests]
    let host = null
    const fallbackHand = 5
    while (Date.now() - t0 < timeoutMs) {
        await activate(b, c)
        host = await readView(c)
        if (isGoodFrame(host)) break
        // No "mid-trick on my turn" frame by the time the hand is short: take
        // the host's lead instead rather than run the deal down to nothing.
        if (host && host.phase === "PLAYING" && host.trump && host.turn === host.seat && host.legalMoves.length && host.hand.length <= fallbackHand) break
        for (const client of all) {
            await activate(b, client)
            const v = await readView(client)
            const r = await act(client, v, { stopFor: client === c && isGoodFrame(v) })
            if (log) log(`${client === c ? "host" : GUESTS[guests.indexOf(client)].name}: ${v ? `${v.phase} turn=${v.turn} seat=${v.seat} hand=${v.hand.length} trick=${v.trick.length}` : "no view"} -> ${r}`)
            if (r !== "wait" && r !== "no-view") await sleep(350)
        }
        await sleep(200)
    }
    // Leave the host in front: the caller captures it next.
    await activate(b, c)
    await sleep(300)
    host = await readView(c)
    return { guests, roomUrl, view: host, elapsedMs: Date.now() - t0 }
}
