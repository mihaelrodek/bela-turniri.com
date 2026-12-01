/* Scene 1 — the room before the game: Marko hosts, Ana, Ivan and Josip sit
   down, everyone ready, room link/code visible. Four real guests in four
   browser contexts, no bots. */
import { browser as _b, newContext, boot, click, waitFor, sleep, ORIGIN, text } from "../cdp.mjs"

export const GUESTS = [
    { name: "Ana", avatar: "cura" },
    { name: "Ivan", avatar: "momak" },
    { name: "Josip", avatar: "gazda" },
]

/** Host creates a room from the lobby; returns its URL. */
export async function createRoom(c, { privateRoom = false } = {}) {
    await click(c, /^Nova igra/)
    await sleep(500)
    if (privateRoom) {
        await click(c, /^Dodatne opcije/)
        await sleep(300)
        // "Privatna igra" row: its "Da" radio
        await c.ev(`(() => { const row = [...document.querySelectorAll('*')].find(e => e.childElementCount && /^Privatna igra/.test(e.textContent.trim()) && e.querySelector('button,[role=radio],label')); const da = [...row.querySelectorAll('button,[role=radio],label')].find(b => b.textContent.trim() === "Da"); da.click(); return 1 })()`)
        await sleep(300)
    }
    await click(c, /^Nova igra$/, { last: true })
    await waitFor(c, `location.pathname.startsWith("/igra/soba/")`, { label: "room url" })
    await sleep(1500)
    return await c.ev("location.href")
}

/** Open the room as another guest in a fresh context and sit down. */
export async function joinAs(b, { name, avatar }, roomUrl, opts) {
    const g = await newContext(b)
    await boot(g, { ...opts, name, avatar, url: roomUrl })
    await waitFor(g, `document.body.innerText.includes(${JSON.stringify(name)})`, { label: `${name} seated` })
    return g
}

export async function prepare(c, { platform, device, browser }) {
    const roomUrl = await createRoom(c)
    const guests = []
    for (const g of GUESTS) guests.push(await joinAs(browser, g, roomUrl, { platform, device }))
    // Host's view: all four names present.
    await waitFor(c, GUESTS.map((g) => `document.body.innerText.includes(${JSON.stringify(g.name)})`).join(" && "), { label: "all seated" })
    await sleep(1200)
    return { guests }
}
