/* Scene 6 — joining a private room: Marko made a private room; Ana taps it
   in the lobby and the code dialog is up with the code half typed on its
   own digit keys. The captured client is ANA's. */
import { newContext, boot, waitFor, sleep } from "../cdp.mjs"
import { createRoom } from "./room.mjs"

export async function prepare(c, { platform, device, browser, locale = "hr" }) {
    const roomUrl = await createRoom(c, { privateRoom: true })
    // "🔒 Šifra za ulaz: 1234" in the room header.
    await waitFor(c, `/(?:Šifra za ulaz|Entry code|Koda za vstop): \\d{4}/.test(document.body.innerText)`, { label: "room code" })
    const code = await c.ev(`document.body.innerText.match(/(?:Šifra za ulaz|Entry code|Koda za vstop): (\\d{4})/)[1]`)
    const roomName = await c.ev(`location.pathname`).then(() => c.ev(`(() => { const h = [...document.querySelectorAll('h1,h2,h3')].map(e => e.textContent.trim()).find(t => /^[a-z]+-[a-z]+$/.test(t)); return h ?? "" })()`))
    const ana = await newContext(browser)
    await boot(ana, { platform, device, name: "Ana", avatar: "cura", locale })
    await waitFor(ana, `document.body.innerText.includes(${JSON.stringify(roomName)})`, { label: "private room listed", timeout: 15000 })
    // Tap the room card (the whole card is the button).
    await ana.ev(`(() => { const b = [...document.querySelectorAll('button,[role=button],a')].find(b => b.textContent.trim().startsWith(${JSON.stringify(roomName)})); b.scrollIntoView({ block: "center" }); b.click(); return 1 })()`)
    await sleep(400)
    // Leftover rooms from earlier runs can push the card around; if no dialog
    // came up, tap it once more.
    if (!(await ana.ev(`!!document.querySelector('[role=dialog] button[aria-label="1"]')`))) {
        await ana.ev(`(() => { const b = [...document.querySelectorAll('button,[role=button],a')].find(b => b.textContent.trim().startsWith(${JSON.stringify(roomName)})); b?.click(); return 1 })()`)
    }
    // The dialog's digit keys carry aria-label = the digit.
    await waitFor(ana, `document.querySelector('[role=dialog] button[aria-label="1"]')`, { label: "code dialog" })
    await sleep(500)
    // Two of the four digits on the dialog's own keypad.
    for (const d of code.slice(0, 2)) {
        await ana.ev(`(() => { const k = [...document.querySelectorAll('[role=dialog] button')].find(b => b.getAttribute('aria-label') === ${JSON.stringify(d)} || b.textContent.trim() === ${JSON.stringify(d)}); k.click(); return 1 })()`)
        await sleep(250)
    }
    await sleep(500)
    // Ana's page is already in the target language; the host ran in Croatian.
    return { guests: [ana], capture: ana, localized: true }
}
