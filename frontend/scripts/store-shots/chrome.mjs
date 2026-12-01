/* Start / stop the headless Chrome the pipeline drives. The app is opened AS
   bela.games (games-site mode is keyed on the hostname), which Chrome's host
   resolver maps to the local Vite dev server; `vite.config.ts` allows that
   host. Requires `npm run dev` (5185), the game server (8285) and the
   backend (8085) to be running. */
import { spawn, execSync } from "node:child_process"
import { mkdirSync } from "node:fs"
import { PORT, sleep } from "./cdp.mjs"

const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

/** Returns the child process, or null when a Chrome already answers on the
 *  port (then it is reused and left running). */
export async function startChrome(profileDir) {
    try { await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); return null } catch { /* not running */ }
    mkdirSync(profileDir, { recursive: true })
    const child = spawn(CHROME, [
        "--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profileDir}`,
        "--no-first-run", "--hide-scrollbars", "--disable-gpu", "--force-device-scale-factor=1",
        "--host-resolver-rules=MAP bela.games [::1], MAP belot.games [::1]",
        "--autoplay-policy=no-user-gesture-required", "about:blank",
    ], { stdio: "ignore", detached: false })
    for (let i = 0; i < 50; i++) {
        try { await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); return child } catch { await sleep(200) }
    }
    throw new Error("Chrome did not come up on " + PORT)
}

export function stopChrome(child) {
    if (!child) return
    try { child.kill("SIGTERM") } catch {}
    try { execSync(`pkill -f "remote-debugging-port=${PORT}"`, { stdio: "ignore" }) } catch {}
}
