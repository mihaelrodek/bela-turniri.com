/* Frame one raw app capture into a store screenshot: brand background,
   caption, device frame with status bar. Rendered by the same headless
   Chrome (an HTML template at the exact output size), so the caption uses
   the app's own fonts and nothing needs an image library. */
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { sleep } from "./cdp.mjs"

const require = createRequire(import.meta.url)
const fontFile = (pkg, file) => readFileSync(require.resolve(`${pkg}/files/${file}`)).toString("base64")
const FONTS = `
@font-face { font-family: "Bricolage"; font-weight: 200 800; font-stretch: 75% 100%;
  src: url(data:font/woff2;base64,${fontFile("@fontsource-variable/bricolage-grotesque", "bricolage-grotesque-latin-ext-wght-normal.woff2")}) format("woff2"); }
@font-face { font-family: "Bricolage"; font-weight: 200 800; font-stretch: 75% 100%; unicode-range: U+0000-00FF;
  src: url(data:font/woff2;base64,${fontFile("@fontsource-variable/bricolage-grotesque", "bricolage-grotesque-latin-wght-normal.woff2")}) format("woff2"); }
@font-face { font-family: "Instrument"; font-weight: 400 700;
  src: url(data:font/woff2;base64,${fontFile("@fontsource-variable/instrument-sans", "instrument-sans-latin-ext-wght-normal.woff2")}) format("woff2"); }
@font-face { font-family: "Instrument"; font-weight: 400 700; unicode-range: U+0000-00FF;
  src: url(data:font/woff2;base64,${fontFile("@fontsource-variable/instrument-sans", "instrument-sans-latin-wght-normal.woff2")}) format("woff2"); }`

/** Output sizes per store (px). `frameW` is the phone's share of the width. */
export const OUTPUTS = {
    "ios-phone":     { w: 1320, h: 2868, device: "ios-phone" },       // iPhone 6.9"
    "ios-phone-65":  { w: 1284, h: 2778, device: "ios-phone" },       // iPhone 6.5" (same capture)
    "ios-tablet":    { w: 2064, h: 2752, device: "ios-tablet" },      // iPad 13"
    "android-phone": { w: 1080, h: 1920, device: "android-phone" },   // Play phone 9:16
    "android-tablet":{ w: 2560, h: 1600, device: "android-tablet" },  // Play 10" landscape
}

const BRAND = { felt: "#1f4d33", feltDark: "#14321f", ink: "#f6f1e6", gold: "#d7b55a" }

/** iOS status bar (9:41, Apple's marketing time) drawn over the capture. */
function iosStatusBar(top, side, scale) {
    return `
    <div class="sb ios" style="height:${top}px;padding:0 ${side}px">
      <span class="time">9:41</span>
      <span class="icons">
        <svg viewBox="0 0 20 12" width="${20 * scale}" height="${12 * scale}"><g fill="currentColor"><rect x="0" y="8" width="3" height="4" rx=".8"/><rect x="5" y="5.5" width="3" height="6.5" rx=".8"/><rect x="10" y="3" width="3" height="9" rx=".8"/><rect x="15" y="0" width="3" height="12" rx=".8"/></g></svg>
        <svg viewBox="0 0 16 12" width="${16 * scale}" height="${12 * scale}"><path fill="currentColor" d="M8 9.6a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2Zm0-3.4c1.6 0 3.1.6 4.2 1.7l-1.3 1.3A4.1 4.1 0 0 0 8 8.1c-1.1 0-2.1.4-2.9 1.1L3.8 7.9A5.9 5.9 0 0 1 8 6.2Zm0-3.4c2.5 0 4.9 1 6.7 2.7l-1.3 1.3A7.6 7.6 0 0 0 8 4.6a7.6 7.6 0 0 0-5.4 2.2L1.3 5.5A9.5 9.5 0 0 1 8 2.8Z"/></svg>
        <svg viewBox="0 0 28 13" width="${28 * scale}" height="${13 * scale}"><rect x=".5" y=".5" width="24" height="12" rx="3.5" fill="none" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="21" height="9" rx="2" fill="currentColor"/><path d="M26 4.5v4a2 2 0 0 0 0-4Z" fill="currentColor" opacity=".4"/></svg>
      </span>
    </div>`
}

/** Android status bar: time left, icons right. */
function androidStatusBar(top, side, scale) {
    return `
    <div class="sb android" style="height:${top}px;padding:0 ${side}px">
      <span class="time">12:30</span>
      <span class="icons">
        <svg viewBox="0 0 16 12" width="${16 * scale}" height="${12 * scale}"><path fill="currentColor" d="M8 9.6a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2Zm0-3.4c1.6 0 3.1.6 4.2 1.7l-1.3 1.3A4.1 4.1 0 0 0 8 8.1c-1.1 0-2.1.4-2.9 1.1L3.8 7.9A5.9 5.9 0 0 1 8 6.2Zm0-3.4c2.5 0 4.9 1 6.7 2.7l-1.3 1.3A7.6 7.6 0 0 0 8 4.6a7.6 7.6 0 0 0-5.4 2.2L1.3 5.5A9.5 9.5 0 0 1 8 2.8Z"/></svg>
        <svg viewBox="0 0 14 12" width="${14 * scale}" height="${12 * scale}"><path fill="currentColor" d="M0 12 14 0v12Z"/></svg>
        <svg viewBox="0 0 8 14" width="${8 * scale}" height="${14 * scale}"><rect x="2.5" y="0" width="3" height="1.5" fill="currentColor"/><rect x="0" y="1.5" width="8" height="12.5" rx="1" fill="currentColor"/></svg>
      </span>
    </div>`
}

/**
 * @param {object} o
 * @param {Buffer} o.png       raw capture (device pixels, DPR as captured)
 * @param {string} o.caption
 * @param {"ios"|"android"} o.platform
 * @param {{w:number,h:number}} o.out   output size
 * @param {{w:number,h:number,dpr:number,safeTop:number,safeBottom:number,tablet?:boolean}} o.device
 * @param {string} [o.theme]  "light" | "dark" status bar ink
 */
export function composeHtml({ png, caption, platform, out, device, theme = "light", raw = false }) {
    const tablet = !!device.tablet
    const landscape = device.w > device.h
    // Phone takes ~84 % of the width; the frame's CSS px are scaled from the
    // device's CSS px so the status-bar text matches the app's text size.
    const capFont = Math.round(out.w * (tablet ? 0.052 : 0.072))
    const capTop = Math.round(out.h * (tablet ? 0.06 : 0.065))
    const capBlock = Math.round(capFont * 1.12 * 2 + capTop)      // two lines + top gap
    const frameTop = capBlock + Math.round(out.h * 0.035)
    // The whole screen stays visible: the phone is as wide as the width
    // allows (84 %) unless that would push its screen below the canvas —
    // a 20:9 phone in Play's 9:16 canvas — in which case it shrinks until
    // the screen's bottom edge sits on the canvas edge (only the bottom
    // bezel is cropped). The hand of cards is at the bottom of every table
    // shot, so cropping is not an option.
    const BEZEL = tablet ? 14 : 7
    const maxShare = tablet ? 0.88 : 0.84
    const scale = Math.min(out.w * maxShare / device.w, (out.h - frameTop - BEZEL) / (device.h + BEZEL))
    const frameW = Math.round(device.w * scale)
    const bezel = Math.round(BEZEL * scale)
    const radius = Math.round((platform === "ios" ? (tablet ? 36 : 58) : (tablet ? 28 : 44)) * scale)
    const screenW = frameW - 2 * bezel
    const screenH = Math.round(device.h * scale)
    const island = platform === "ios" && !tablet
    const ink = theme === "dark" ? "#f5f0e8" : "#1a1a1a"
    const statusBar = platform === "ios" ? iosStatusBar(device.safeTop * scale, 36 * scale, scale) : androidStatusBar(device.safeTop * scale, 22 * scale, scale)
    const img = `data:image/png;base64,${png.toString("base64")}`
    return `<!doctype html><html><head><meta charset="utf-8"><style>
${FONTS}
html,body{margin:0;width:${out.w}px;height:${out.h}px;overflow:hidden}
body{background:
  radial-gradient(120% 70% at 50% 0%, rgba(255,255,255,.10), transparent 60%),
  radial-gradient(90% 60% at 50% 100%, rgba(0,0,0,.28), transparent 70%),
  ${BRAND.felt};position:relative;font-family:"Instrument",system-ui,sans-serif;color:${BRAND.ink}}
.suits{position:absolute;inset:0;opacity:.035;background-image:url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220' viewBox='0 0 220 220'><g fill='#fff'><path d='M55 36c-9-16-30-13-30 4 0 12 14 20 30 36 16-16 30-24 30-36 0-17-21-20-30-4Z'/><path d='M165 44c0 14-12 20-22 20l8 12h-12l6-12c-12 0-22-8-22-20 0-14 20-18 21-34 1 16 21 20 21 34Z' transform='translate(0 110)'/><path d='M165 36c-10-16-30-12-30 4 0 10 10 18 30 36 20-18 30-26 30-36 0-16-20-20-30-4Z' transform='translate(-110 110) rotate(180 165 56)'/><circle cx='55' cy='150' r='4'/></g></svg>`)}")}
.cap{position:absolute;left:6%;right:6%;top:${capTop}px;text-align:center;font-family:"Bricolage","Instrument",sans-serif;font-weight:700;font-size:${capFont}px;line-height:1.12;letter-spacing:-0.015em;text-wrap:balance;text-shadow:0 2px 18px rgba(0,0,0,.25)}
.phone{position:absolute;left:50%;top:${frameTop}px;transform:translateX(-50%);width:${frameW}px;height:${screenH + 2 * bezel}px;background:#111;border-radius:${radius}px;box-shadow:0 ${40 * scale}px ${90 * scale}px rgba(0,0,0,.5)}
.screen{position:absolute;left:${bezel}px;top:${bezel}px;width:${screenW}px;height:${screenH}px;border-radius:${radius - bezel}px;overflow:hidden;background:#000}
.screen img{display:block;width:${screenW}px;height:${Math.round(device.h * screenW / device.w)}px}
.sb{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;justify-content:space-between;color:${ink};font-weight:600;font-size:${Math.round(16 * scale)}px}
.sb .icons{display:flex;gap:${6 * scale}px;align-items:center}
.sb.ios{padding-top:${Math.round(10 * scale)}px;box-sizing:border-box}
.sb.ios .time{font-weight:600;letter-spacing:-.01em;margin-left:${12 * scale}px}
.sb.ios .icons{margin-right:${8 * scale}px}
.sb.android{font-weight:500;font-size:${Math.round(14 * scale)}px}
.island{position:absolute;left:50%;top:${Math.round(11 * scale)}px;transform:translateX(-50%);width:${Math.round(125 * scale)}px;height:${Math.round(37 * scale)}px;border-radius:999px;background:#000}
.hole{position:absolute;left:50%;top:${Math.round(14 * scale)}px;transform:translateX(-50%);width:${Math.round(12 * scale)}px;height:${Math.round(12 * scale)}px;border-radius:50%;background:#000}
.home{position:absolute;left:50%;bottom:${Math.round(8 * scale)}px;transform:translateX(-50%);width:${Math.round(140 * scale)}px;height:${Math.round(5 * scale)}px;border-radius:999px;background:${ink};opacity:.9}
</style></head><body>
<div class="suits"></div>
${raw ? "" : `<div class="cap">${caption.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</div>`}
<div class="phone"><div class="screen"><img src="${img}">${statusBar}${island ? '<div class="island"></div>' : (platform === "android" && !tablet ? '<div class="hole"></div>' : "")}${!landscape ? '<div class="home"></div>' : ""}</div></div>
</body></html>`
}

/** Render `html` at `out` size with page client `c` and save to `file`. */
export async function renderHtml(c, html, out, file) {
    await c.send("Emulation.setDeviceMetricsOverride", { width: out.w, height: out.h, deviceScaleFactor: 1, mobile: false })
    await c.send("Page.navigate", { url: "about:blank" })
    await sleep(100)
    const { frameTree } = await c.send("Page.getFrameTree")
    await c.send("Page.setDocumentContent", { frameId: frameTree.frame.id, html })
    await c.ev("document.fonts.ready.then(() => 1)")
    await sleep(250)
    await c.shot(file, { x: 0, y: 0, width: out.w, height: out.h })
}
