/* Scene 4 — "Fali četvrti? Dodaj bota": Marko, Ana and Ivan at the table,
   the fourth chair just filled with a bot. */
import { boot, newContext, click, waitFor, sleep } from "../cdp.mjs"
import { createRoom, joinAs, GUESTS } from "./room.mjs"

export async function prepare(c, { platform, device, browser }) {
    const roomUrl = await createRoom(c)
    const guests = []
    for (const g of GUESTS.slice(0, 2)) guests.push(await joinAs(browser, g, roomUrl, { platform, device }))
    await waitFor(c, `document.body.innerText.includes("Ivan")`, { label: "Ivan seated" })
    await sleep(600)
    await click(c, /^Dodaj bota/)
    await waitFor(c, `/Bot /.test(document.body.innerText)`, { label: "bot seated" })
    await sleep(1200)
    return { guests }
}
