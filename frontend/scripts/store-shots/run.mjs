#!/usr/bin/env node
/* Store screenshots for Belot Games — capture + frame.

     node scripts/store-shots/run.mjs [--platform ios|android] [--lang hr,en,…]
                                      [--scene room,table,…] [--only-compose]

   Needs the dev stack up: `npm run dev` (5185), the game server (8285) and
   the backend (8085). Starts its own headless Chrome on 9333.

   Output: store-shots/raw/<platform>/<ui-locale>/<scene>.png (app capture)
           store-shots/out/<platform>/<lang>/<n>-<scene>.png (store-ready)
   Manual captures (lock screen / notification / profile from a real
   device) go to store-shots/manual/<platform>/<scene>.png and are framed
   like the rest. See README.md. */
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { startChrome, stopChrome } from "./chrome.mjs"
import { browser, newContext, boot, settle, dismiss, DEVICES, ORIGIN, sleep } from "./cdp.mjs"
import { composeHtml, renderHtml, OUTPUTS } from "./compose.mjs"
import { CAPTIONS, ANDROID_CAPTIONS, LANGS, ORDER } from "./captions.mjs"

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, "..", "..", "store-shots")
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v = true] = a.replace(/^--/, "").split("="); return [k, v] }))
const platforms = String(args.platform ?? "ios,android").split(",")
const langs = String(args.lang ?? Object.keys(LANGS).join(",")).split(",")
const scenes = String(args.scene ?? ORDER.join(",")).split(",")

/** Scene → { url, host guest, prepare } (prepare modules under ./scenes). */
/* `relocale`: the scene is driven in Croatian (its scripts click Croatian
   labels) and the page is switched to the target language with a reload
   right before the capture — the room/table state lives on the server and
   the blok in localStorage, so both survive it. The other scenes boot in
   the target language directly. */
const SCENES = {
    room:    { url: "/",            name: "Marko", avatar: "kralj", relocale: true },
    table:   { url: "/",            name: "Marko", avatar: "kralj", deck: "klasicne", relocale: true },
    blok:    { url: "/blok",        name: "Marko", avatar: "kralj", relocale: true },
    bots:    { url: "/",            name: "Marko", avatar: "kralj", relocale: true },
    live:    { manual: true },
    code:    { url: "/",            name: "Marko", avatar: "kralj", relocale: true },
    learn:   { url: "/igra/ucenje", name: "Marko", avatar: "kralj" },
    profile: { manual: true },
}

async function capture(b, platform, ui, sceneId) {
    const def = SCENES[sceneId]
    const device = DEVICES[`${platform}-phone`]
    const file = join(ROOT, "raw", platform, ui, `${sceneId}.png`)
    mkdirSync(dirname(file), { recursive: true })
    const mod = await import(`./scenes/${sceneId}.mjs`)
    const c = await newContext(b)
    const extras = []
    try {
        await boot(c, { platform, device, url: ORIGIN + def.url, name: def.name, avatar: def.avatar, deck: def.deck, locale: def.relocale ? "hr" : ui })
        const r = (await mod.prepare(c, { platform, device, browser: b, locale: ui })) ?? {}
        extras.push(...(r.guests ?? []))
        const target = r.capture ?? c
        if (def.relocale && ui !== "hr" && !r.localized) {
            await target.ev(`localStorage.setItem("bela:locale", ${JSON.stringify(ui)}); 1`)
            // The blok scene emulates offline; the reload needs the network.
            await target.send("Network.enable").catch(() => {})
            await target.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }).catch(() => {})
            await target.send("Page.reload")
            await sleep(3500)
            await dismiss(target)
        }
        await settle(target)
        await target.shot(file)
        console.log("  captured", file.replace(ROOT + "/", ""))
    } finally {
        for (const g of extras) await g.dispose().catch(() => {})
        await c.dispose().catch(() => {})
    }
    return file
}

async function compose(c, platform, lang, sceneId, rawFile) {
    const n = ORDER.indexOf(sceneId) + 1
    const caption = (platform === "android" && ANDROID_CAPTIONS[sceneId]?.[lang]) || CAPTIONS[sceneId][lang]
    const png = readFileSync(rawFile)
    const outs = platform === "ios" ? ["ios-phone", "ios-phone-65"] : ["android-phone"]
    for (const key of outs) {
        const out = OUTPUTS[key]
        const device = DEVICES[out.device]
        const dir = join(ROOT, "out", key, lang)
        mkdirSync(dir, { recursive: true })
        const file = join(dir, `${String(n).padStart(2, "0")}-${sceneId}.png`)
        await renderHtml(c, composeHtml({ png, caption, platform, out, device }), out, file)
        console.log("  wrote", file.replace(ROOT + "/", ""))
    }
}

const chrome = await startChrome(join(ROOT, ".chrome-profile"))
const b = await browser()
try {
    for (const platform of platforms) {
        const uis = [...new Set(langs.map((l) => LANGS[l].ui))]
        const rawFiles = {}
        for (const sceneId of scenes) {
            const def = SCENES[sceneId]
            if (!def) throw new Error("unknown scene " + sceneId)
            for (const ui of uis) {
                const manual = join(ROOT, "manual", platform, `${sceneId}.png`)
                const manualUi = join(ROOT, "manual", platform, `${sceneId}.${ui}.png`)
                const raw = join(ROOT, "raw", platform, ui, `${sceneId}.png`)
                if (def.manual) {
                    const f = existsSync(manualUi) ? manualUi : existsSync(manual) ? manual : null
                    if (!f) { console.log(`  skip ${platform}/${ui}/${sceneId}: no manual capture (store-shots/manual/${platform}/${sceneId}.png)`); continue }
                    rawFiles[`${ui}/${sceneId}`] = f
                    continue
                }
                if (args["only-compose"]) { if (existsSync(raw)) rawFiles[`${ui}/${sceneId}`] = raw; continue }
                console.log(`capture ${platform} ${ui} ${sceneId}`)
                try { rawFiles[`${ui}/${sceneId}`] = await capture(b, platform, ui, sceneId) }
                catch (e) { console.error(`  FAILED ${platform}/${ui}/${sceneId}: ${e.message}`) }
            }
        }
        const c = await newContext(b)
        await c.send("Page.enable")
        for (const lang of langs) {
            const ui = LANGS[lang].ui
            for (const sceneId of scenes) {
                const raw = rawFiles[`${ui}/${sceneId}`]
                if (!raw) continue
                await compose(c, platform, lang, sceneId, raw)
            }
        }
        await c.dispose()
    }
} finally {
    b.close()
    stopChrome(chrome)
}
