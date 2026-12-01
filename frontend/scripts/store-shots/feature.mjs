#!/usr/bin/env node
/* Google Play feature graphic (1024 × 500) per listing language — the brief
   in docs/store/aso/google-play.md §6.1: name + one-line promise on the felt,
   a fan of classic Hungarian cards with the trump jack and nine up front,
   nothing important in the outer 10 % / bottom 15 % (Play overlays its
   play button and gradient there).

     node scripts/store-shots/feature.mjs            → store-shots/out/feature/<lang>.png */
import { readFileSync, mkdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { startChrome, stopChrome } from "./chrome.mjs"
import { browser, newContext } from "./cdp.mjs"
import { renderHtml } from "./compose.mjs"

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, "..", "..", "store-shots")
const CARDS = join(HERE, "..", "..", "src", "game", "cards", "madjarice", "assets", "klasicne")
const OUT = { w: 1024, h: 500 }

const TEXT = {
    hr: { title: "Belot Games", sub: "Bela online s prijateljima" },
    en: { title: "Belot Games", sub: "Play Bela with friends" },
    de: { title: "Belot Games", sub: "Bela mit Freunden spielen" },
    sl: { title: "Belot Games", sub: "Bela online s prijatelji" },
    sr: { title: "Belot Games", sub: "Belot online sa drugarima" },
}
// Back to front: the fan ends on the trump nine and jack (the two that win).
const FAN = ["AHERC", "KKARA", "10PIK", "9TREF", "JTREF"]

const require = (await import("node:module")).createRequire(import.meta.url)
const font = (pkg, file) => readFileSync(require.resolve(`${pkg}/files/${file}`)).toString("base64")
const card = (id) => `data:image/webp;base64,${readFileSync(join(CARDS, `${id}.webp`)).toString("base64")}`

function html({ title, sub }) {
    const cards = FAN.map((id, i) => {
        const n = FAN.length
        const angle = -26 + i * (52 / (n - 1))
        return `<img class="card" src="${card(id)}" style="transform:translate(-50%,0) rotate(${angle}deg);z-index:${i}">`
    }).join("")
    return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:"Bricolage";font-weight:200 800;src:url(data:font/woff2;base64,${font("@fontsource-variable/bricolage-grotesque", "bricolage-grotesque-latin-ext-wght-normal.woff2")}) format("woff2")}
@font-face{font-family:"Bricolage";font-weight:200 800;unicode-range:U+0000-00FF;src:url(data:font/woff2;base64,${font("@fontsource-variable/bricolage-grotesque", "bricolage-grotesque-latin-wght-normal.woff2")}) format("woff2")}
@font-face{font-family:"Instrument";font-weight:400 700;src:url(data:font/woff2;base64,${font("@fontsource-variable/instrument-sans", "instrument-sans-latin-ext-wght-normal.woff2")}) format("woff2")}
@font-face{font-family:"Instrument";font-weight:400 700;unicode-range:U+0000-00FF;src:url(data:font/woff2;base64,${font("@fontsource-variable/instrument-sans", "instrument-sans-latin-wght-normal.woff2")}) format("woff2")}
html,body{margin:0;width:${OUT.w}px;height:${OUT.h}px;overflow:hidden}
body{position:relative;color:#f6f1e6;font-family:"Instrument",sans-serif;background:
 radial-gradient(70% 90% at 78% 50%, rgba(255,255,255,.10), transparent 60%),
 radial-gradient(120% 80% at 50% 110%, rgba(0,0,0,.30), transparent 60%),#1f4d33}
.text{position:absolute;left:104px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;gap:10px;width:440px}
h1{margin:0;font-family:"Bricolage";font-weight:800;font-size:72px;line-height:1;letter-spacing:-0.02em}
p{margin:0;font-size:30px;font-weight:500;opacity:.92;letter-spacing:-0.005em}
.fan{position:absolute;left:770px;top:150px;width:0;height:0}
.card{position:absolute;left:0;top:0;width:150px;height:auto;transform-origin:50% 120%;border-radius:9px;box-shadow:0 10px 24px rgba(0,0,0,.35)}
</style></head><body>
<div class="text"><h1>${title}</h1><p>${sub}</p></div>
<div class="fan">${cards}</div>
</body></html>`
}

const chrome = await startChrome(join(ROOT, ".chrome-profile"))
const b = await browser()
try {
    const c = await newContext(b)
    await c.send("Page.enable")
    mkdirSync(join(ROOT, "out", "feature"), { recursive: true })
    for (const [lang, t] of Object.entries(TEXT)) {
        const file = join(ROOT, "out", "feature", `${lang}.png`)
        await renderHtml(c, html(t), OUT, file)
        console.log("wrote", file.replace(ROOT + "/", ""))
    }
    await c.dispose()
} finally {
    b.close()
    stopChrome(chrome)
}
