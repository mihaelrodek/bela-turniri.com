/* Chrome DevTools Protocol helpers for the store-screenshot pipeline.
   Zero dependencies: Node 22's built-in WebSocket + fetch talk to a headless
   Chrome started by `chrome.mjs`. Every scene runs in its own browser
   context (own localStorage, own guest identity), so several guests can sit
   in one room at the same time. */
import { writeFileSync } from "node:fs"

export const PORT = 9333
export const ORIGIN = "http://bela.games:5185"
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function attach(wsUrl) {
    const ws = new WebSocket(wsUrl)
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
    let id = 0
    const pending = new Map()
    const listeners = []
    ws.onmessage = (m) => {
        const d = JSON.parse(m.data)
        if (d.id) pending.get(d.id)?.(d)
        else listeners.forEach((l) => l(d))
    }
    const send = (method, params = {}) => new Promise((res, rej) => {
        const i = ++id
        pending.set(i, (d) => { pending.delete(i); d.error ? rej(new Error(`${method}: ${d.error.message}`)) : res(d.result) })
        ws.send(JSON.stringify({ id: i, method, params }))
    })
    const ev = async (expression) => {
        const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })
        if (r.exceptionDetails) throw new Error(`${r.exceptionDetails.text} ${r.exceptionDetails.exception?.description ?? ""}`)
        return r.result?.value
    }
    const shot = async (file, clip) => {
        const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false, ...(clip ? { clip: { ...clip, scale: 1 } } : {}) })
        writeFileSync(file, Buffer.from(r.data, "base64"))
    }
    return { ws, send, ev, shot, on: (l) => listeners.push(l), close: () => ws.close() }
}

/** The browser-level connection (targets, contexts). */
export async function browser() {
    const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()
    return attach(v.webSocketDebuggerUrl)
}

/** A fresh isolated context with one page. */
export async function newContext(b) {
    const { browserContextId } = await b.send("Target.createBrowserContext")
    const { targetId } = await b.send("Target.createTarget", { url: "about:blank", browserContextId })
    const c = await attach(`ws://127.0.0.1:${PORT}/devtools/page/${targetId}`)
    c.targetId = targetId
    c.browserContextId = browserContextId
    c.dispose = async () => { c.close(); await b.send("Target.disposeBrowserContext", { browserContextId }).catch(() => {}) }
    return c
}

/* Capacitor decides "native" from the bridge objects the shells inject
   (`getPlatformId` in @capacitor/core), so faking the bridge before any
   script runs makes the web build render like the app: bottom tab bar, no
   web header, native sheets. Plugin calls go nowhere, which the app
   tolerates (every native call is fire-and-forget or guarded). */
export const NATIVE = {
    ios: "window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };",
    android: "window.androidBridge = { postMessage() {} };",
    web: "",
}

/** Phone / tablet viewport presets (CSS px, device pixel ratio). */
export const DEVICES = {
    // iPhone 16 Pro Max class — 6.9" store size is 1320×2868 = 440×956 @3
    "ios-phone": { w: 440, h: 956, dpr: 3, mobile: true, safeTop: 62, safeBottom: 34 },
    // iPad 13" — 2064×2752 = 1032×1376 @2
    "ios-tablet": { w: 1032, h: 1376, dpr: 2, mobile: true, safeTop: 24, safeBottom: 20, tablet: true },
    // Pixel-class phone, 20:9 — framed into Play's 1080×1920 later
    "android-phone": { w: 412, h: 915, dpr: 3, mobile: true, safeTop: 36, safeBottom: 24 },
    // 10" Android tablet, landscape table
    "android-tablet": { w: 1280, h: 800, dpr: 2, mobile: true, safeTop: 24, safeBottom: 0, tablet: true },
}

export async function viewport(c, d, { dark = false } = {}) {
    await c.send("Emulation.setDeviceMetricsOverride", { width: d.w, height: d.h, deviceScaleFactor: d.dpr, mobile: d.mobile })
    await c.send("Emulation.setTouchEmulationEnabled", { enabled: true })
    await c.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: dark ? "dark" : "light" }] })
}

/** localStorage seed: a guest with a fixed name + avatar, Croatian UI, quiet
 *  game prefs, cookie banner answered. `extra` is appended JS. */
/** Every context is its own guest: the server keys guests on the secret, and
 *  one secret in two rooms is "already seated" in the second. */
const randomSecret = () => [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("")

export const seedScript = ({ name, secret, avatar = null, locale = "hr", dark = false, deck = "vektorske", tablet = false, extra = "" }) => `
localStorage.setItem("bela.guest", JSON.stringify({ name: ${JSON.stringify(name)}, secret: ${JSON.stringify(secret ?? randomSecret())}${avatar ? `, avatar: ${JSON.stringify(avatar)}` : ""} }));
localStorage.setItem("bela:locale", ${JSON.stringify(locale)});
localStorage.setItem("bela:cookie-consent", "declined");
localStorage.setItem("bela:color-mode", ${JSON.stringify(dark ? "dark" : "light")});
localStorage.setItem("bela:game:prefs:v1", JSON.stringify({ deck: ${JSON.stringify(deck)}, sound: false, alwaysReady: true, reduceMotion: true, keepAwake: false }));
localStorage.setItem("bela:tablet", ${tablet ? '"1"' : '"0"'});
${extra}; 1`

/** Boot a page as one guest: platform fake, viewport, seed, navigate, dismiss
 *  the first-run prompts. */
export async function boot(c, { platform = "ios", device = DEVICES["ios-phone"], url = `${ORIGIN}/`, dark = false, ...seed }) {
    await c.send("Page.enable")
    await c.send("Runtime.enable")
    if (NATIVE[platform]) await c.send("Page.addScriptToEvaluateOnNewDocument", { source: NATIVE[platform] })
    // Safe-area insets the way the shells report them, so the layout leaves
    // room for the status bar / home indicator the frame draws later.
    await c.send("Page.addScriptToEvaluateOnNewDocument", { source: `document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = ":root{--safe-area-inset-top:${device.safeTop}px;--safe-area-inset-bottom:${device.safeBottom}px} html{background:var(--chakra-colors-bg)}"; document.head.appendChild(s) })` })
    await viewport(c, device, { dark })
    await c.send("Page.navigate", { url: `${ORIGIN}/__seed` })
    await sleep(900)
    await c.ev(seedScript({ dark, tablet: !!device.tablet, ...seed }))
    await c.send("Page.navigate", { url })
    await sleep(3500)
    await dismiss(c)
}

/** Close the "Znaš li kartati belu?" prompt and the cookie banner, if up. */
export const dismiss = async (c) => {
    await c.ev(`[...document.querySelectorAll('button')].filter(b => /^(Znam, idemo igrati|Odbijam|Možda kasnije|I know, let's play|Decline|Vem, igrajmo|Znam, idemo da igramo)$/.test(b.textContent.trim())).forEach(b => b.click()); 1`)
    await sleep(600)
}

/** Click the first button/link whose text matches `re` (a RegExp source). */
export const click = async (c, re, { last = false } = {}) => {
    const r = await c.ev(`(() => { const all = [...document.querySelectorAll('button,a,[role=button],[role=tab],[role=radio]')].filter(b => ${re}.test(b.textContent.trim())); const b = ${last ? "all[all.length - 1]" : "all[0]"}; if (!b) return "NOT FOUND"; b.click(); return "ok" })()`)
    if (r !== "ok") throw new Error(`click ${re}: ${r}`)
    await sleep(350)
}
export const buttons = (c) => c.ev(`JSON.stringify([...document.querySelectorAll('button,a,[role=button]')].map(b => b.textContent.trim().slice(0, 40)).filter(Boolean))`)
export const text = (c, n = 800) => c.ev(`document.body.innerText.slice(0, ${n})`)

/** Wait until `expr` is truthy (polls every 150 ms). */
export async function waitFor(c, expr, { timeout = 10000, label = expr } = {}) {
    const t0 = Date.now()
    while (Date.now() - t0 < timeout) {
        if (await c.ev(`!!(${expr})`)) return
        await sleep(150)
    }
    throw new Error(`timeout waiting for ${label}`)
}

/** Type into the focused element through real key events (React-safe). */
export async function type(c, str) {
    for (const ch of str) {
        await c.send("Input.dispatchKeyEvent", { type: "keyDown", text: ch, key: ch })
        await c.send("Input.dispatchKeyEvent", { type: "keyUp", key: ch })
        await sleep(40)
    }
}

/** Tap at CSS coordinates (touch, like a finger). */
export async function tap(c, x, y) {
    await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] })
    await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
    await sleep(300)
}

/** Hide every caret/focus ring and freeze CSS animations before a capture. */
export const settle = async (c) => {
    await c.ev(`(() => { const s = document.createElement("style"); s.id = "__shot"; s.textContent = "*,*::before,*::after{animation-play-state:paused!important;caret-color:transparent!important} *:focus-visible{outline:none!important;box-shadow:none!important}"; document.head.appendChild(s); document.activeElement?.blur?.(); document.documentElement.style.background = getComputedStyle(document.body).backgroundColor; return 1 })()`)
    await sleep(400)
}
