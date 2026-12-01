/* Scene 7 — the lessons: chapter "Osnove", first slide "Stol i cilj" with
   the mini table (partner, opponents, dealer). One tap from the overview. */
import { click, waitFor, sleep } from "../cdp.mjs"

export async function prepare(c) {
    await click(c, /Osnove|Basics|Osnove/)
    await waitFor(c, `/OSNOVE|BASICS/.test(document.body.innerText)`, { label: "chapter open" })
    await sleep(800)
    return {}
}
