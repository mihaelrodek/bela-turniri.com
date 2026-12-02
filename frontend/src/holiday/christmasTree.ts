import type { HolidayLayout } from "./layout"
import { BLACK, mix, offscreen, rgba, seeded, type Cue, type Palette } from "./sceneKit"

/* ──────────────────────────────────────────────────────────────────────────
   The Christmas tree, painted ONCE per resize into an offscreen bitmap that
   the scene reveals from the trunk up: five layered boughs (lighter edge
   round a darker inner shade, scalloped bottoms, needle strokes, snow caps
   on the scallops and soft snow clumps at the bough tips), a wood trunk,
   garland wires and round ornaments. The bulbs, ornament glints and the
   star are drawn live by the scene from the positions returned here.

   2026-12-02 fix (owner's screenshot): the first version also stroked a
   "sliver of snow along the upper-left slope" of every tier — a cream
   quadratic whose control point sat almost on its chord, so it rendered as
   two or three long, thick, straight white diagonals from the star down the
   left side. Gone; nothing on the tree is a long line any more.
   ────────────────────────────────────────────────────────────────────── */

export interface TreeArt {
    bitmap: HTMLCanvasElement
    /** Bitmap pixels per css px. */
    scale: number
    /** Bulbs, relative to the art box, in switch-on order (bottom garland first). */
    bulbs: { n: number; x: Float32Array; y: Float32Array; at: Float32Array; ph: Float32Array; col: Uint8Array; r: number }
    /** Ornament highlight points, relative to the art box. */
    ornaments: { n: number; x: Float32Array; y: Float32Array; ph: Float32Array; r: number }
    /** The tree-top star, in viewport css px. */
    star: { x: number; y: number; r: number }
}

export function buildTree(pal: Palette, lay: HolidayLayout, dpr: number, lights: Cue, bulbColours: number): TreeArt | null {
    const tw = lay.art.w
    const th = lay.art.h
    const scale = Math.min(dpr, 2)
    const o = offscreen(tw * scale, th * scale)
    if (!o) return null
    const [bitmap, g] = o
    g.scale(scale, scale)
    const rnd = seeded(2512)
    const cx = tw / 2
    const trunkH = th * 0.08
    const footY = th - trunkH * 0.55
    const apex = th * 0.1
    const fh = footY - apex
    const halfAt = (y: number) => (tw * 0.5) * Math.max(0, (y - apex) / fh)

    // Trunk.
    g.fillStyle = rgba(mix(pal.acorn, pal.night, 0.5))
    g.fillRect(cx - tw * 0.05, th - trunkH, tw * 0.1, trunkH)

    // Boughs, bottom tier first so each upper tier overlaps the one below.
    const TIERS = 5
    const edge = rgba(mix(pal.fresh, pal.felt, 0.35))
    const inner = rgba(mix(pal.moss, pal.night, 0.35))
    const needle = rgba(pal.leaf, 0.32)
    const snow = rgba(pal.cream, 0.9)
    for (let i = 0; i < TIERS; i++) {
        const bottom = footY - i * fh * 0.17
        const top = i === TIERS - 1 ? apex : bottom - fh * 0.36
        const half = Math.min(halfAt(bottom), tw * 0.5) * (1 - i * 0.04)
        const droop = fh * 0.035
        const scallops = 6 - Math.floor(i / 2)
        const bough = (sx: number, lift: number) => {
            const p = new Path2D()
            const hw = half * sx
            const b = bottom - lift
            p.moveTo(cx, top)
            p.quadraticCurveTo(cx - hw * 0.3, (top + b) / 2 + droop, cx - hw, b)
            for (let j = 0; j < scallops; j++) {
                const x0 = cx - hw + (j * 2 * hw) / scallops
                const x1 = cx - hw + ((j + 1) * 2 * hw) / scallops
                p.quadraticCurveTo((x0 + x1) / 2, b + droop, x1, b)
            }
            p.quadraticCurveTo(cx + hw * 0.3, (top + b) / 2 + droop, cx, top)
            p.closePath()
            return p
        }
        g.fillStyle = edge
        g.fill(bough(1, 0))
        g.fillStyle = inner
        g.fill(bough(0.74, droop * 1.6))
        // Needles: short light strokes along the lower edge.
        g.strokeStyle = needle
        g.lineWidth = 1
        g.beginPath()
        for (let n = 0; n < 26; n++) {
            const x = cx - half * 0.92 + rnd() * half * 1.84
            const y = bottom - rnd() * droop * 2.4
            g.moveTo(x, y)
            g.lineTo(x + (rnd() - 0.5) * 5, y - 4 - rnd() * 4)
        }
        g.stroke()
        // Snow caps resting on the scallops: short arcs, each its own subpath.
        g.strokeStyle = snow
        g.lineCap = "round"
        g.lineWidth = Math.max(2, tw * 0.014)
        g.beginPath()
        for (let j = 0; j < scallops; j++) {
            if (rnd() < 0.3) continue
            const x0 = cx - half + (j * 2 * half) / scallops
            const x1 = cx - half + ((j + 1) * 2 * half) / scallops
            g.moveTo(x0 + (x1 - x0) * 0.12, bottom - droop * 0.9)
            g.quadraticCurveTo((x0 + x1) / 2, bottom - droop * 0.2, x0 + (x1 - x0) * 0.88, bottom - droop * 0.9)
        }
        g.stroke()
        // Soft clumps of snow on the two bough tips (filled, not stroked).
        g.fillStyle = snow
        for (const side of [-1, 1]) {
            g.beginPath()
            g.ellipse(cx + side * half * 0.9, bottom - droop * 0.55, tw * 0.035, tw * 0.012, side * -0.25, 0, Math.PI * 2)
            g.fill()
        }
    }

    // Garlands: the wires (bulbs are drawn live), from the bottom up.
    const GARLANDS = 4
    const pts: number[] = []
    g.strokeStyle = rgba(mix(pal.night, BLACK, 0.3), 0.75)
    g.lineWidth = 1.2
    for (let k = 0; k < GARLANDS; k++) {
        const yMid = footY - fh * (0.1 + k * 0.205)
        const slant = fh * 0.05 * (k % 2 ? 1 : -1)
        const y0 = yMid - slant
        const y1 = yMid + slant
        const x0 = cx - halfAt(y0) * 0.84
        const x1 = cx + halfAt(y1) * 0.84
        const ctlX = (x0 + x1) / 2
        const ctlY = (y0 + y1) / 2 + fh * 0.12
        g.beginPath()
        g.moveTo(x0, y0)
        g.quadraticCurveTo(ctlX, ctlY, x1, y1)
        g.stroke()
        const n = Math.max(5, Math.round((x1 - x0) / (tw * 0.085)))
        for (let i = 0; i <= n; i++) {
            const s = i / n
            const u = 1 - s
            pts.push(u * u * x0 + 2 * u * s * ctlX + s * s * x1, u * u * y0 + 2 * u * s * ctlY + s * s * y1)
        }
    }
    const bN = pts.length / 2
    const bulbs = {
        n: bN,
        x: new Float32Array(bN),
        y: new Float32Array(bN),
        at: new Float32Array(bN),
        ph: new Float32Array(bN),
        col: new Uint8Array(bN),
        r: Math.max(2, tw * 0.016),
    }
    for (let i = 0; i < bN; i++) {
        bulbs.x[i] = pts[i * 2]
        bulbs.y[i] = pts[i * 2 + 1]
        bulbs.at[i] = lights.start + (i / Math.max(1, bN - 1)) * lights.dur
        bulbs.ph[i] = rnd() * Math.PI * 2
        bulbs.col[i] = i % bulbColours
    }

    // Ornaments: round baubles, mostly warm red and gold.
    const want = Math.round(9 + tw / 40)
    const orn: number[] = []
    const oR = Math.max(3, tw * 0.03)
    const ornColors = [pal.red, pal.bell, pal.red, pal.cream, pal.cool, pal.bell]
    for (let tries = 0; orn.length / 2 < want && tries < 400; tries++) {
        const y = apex + fh * (0.18 + rnd() * 0.78)
        const x = cx + (rnd() * 2 - 1) * halfAt(y) * 0.72
        let clear = true
        for (let j = 0; j < orn.length; j += 2) {
            if (Math.hypot(orn[j] - x, orn[j + 1] - y) < oR * 3.2) {
                clear = false
                break
            }
        }
        if (clear) orn.push(x, y)
    }
    const oN = orn.length / 2
    const ornaments = { n: oN, x: new Float32Array(oN), y: new Float32Array(oN), ph: new Float32Array(oN), r: oR }
    for (let i = 0; i < oN; i++) {
        const x = orn[i * 2]
        const y = orn[i * 2 + 1]
        ornaments.x[i] = x - oR * 0.35
        ornaments.y[i] = y - oR * 0.35
        ornaments.ph[i] = rnd() * 9
        const c = ornColors[i % ornColors.length]
        g.fillStyle = rgba(pal.acorn)
        g.fillRect(x - oR * 0.25, y - oR * 1.25, oR * 0.5, oR * 0.4)
        g.fillStyle = rgba(c)
        g.beginPath()
        g.arc(x, y, oR, 0, Math.PI * 2)
        g.fill()
        g.fillStyle = rgba(mix(c, pal.night, 0.45), 0.55)
        g.beginPath()
        g.arc(x + oR * 0.25, y + oR * 0.25, oR * 0.75, 0, Math.PI * 2)
        g.fill()
        g.fillStyle = rgba(pal.cream, 0.85)
        g.beginPath()
        g.arc(x - oR * 0.35, y - oR * 0.35, oR * 0.26, 0, Math.PI * 2)
        g.fill()
    }

    const starR = tw * 0.085
    return {
        bitmap,
        scale,
        bulbs,
        ornaments,
        star: { x: lay.art.x + cx, y: lay.art.y + apex - starR * 0.45, r: starR },
    }
}

/** The tree-top star: gold five-point star with a cream heart. */
export function makeStarSprite(pal: Palette): HTMLCanvasElement | null {
    const size = 128
    const o = offscreen(size, size)
    if (!o) return null
    const [el, g] = o
    const c = size / 2
    const star = (R: number, r: number) => {
        g.beginPath()
        for (let i = 0; i < 10; i++) {
            const rad = i % 2 ? r : R
            const a = -Math.PI / 2 + (i * Math.PI) / 5
            if (i === 0) g.moveTo(c + Math.cos(a) * rad, c + Math.sin(a) * rad)
            else g.lineTo(c + Math.cos(a) * rad, c + Math.sin(a) * rad)
        }
        g.closePath()
    }
    star(c * 0.86, c * 0.36)
    g.fillStyle = rgba(pal.acorn)
    g.fill()
    star(c * 0.74, c * 0.3)
    g.fillStyle = rgba(pal.bell)
    g.fill()
    star(c * 0.4, c * 0.17)
    g.fillStyle = rgba(mix(pal.bell, pal.cream, 0.7))
    g.fill()
    return el
}

/** Long soft rays round the star: eight narrow wedges fading outwards. */
export function makeRaysSprite(pal: Palette): HTMLCanvasElement | null {
    const size = 256
    const o = offscreen(size, size)
    if (!o) return null
    const [el, g] = o
    const c = size / 2
    const grad = g.createRadialGradient(c, c, 0, c, c, c)
    grad.addColorStop(0, rgba(pal.bell, 0.9))
    grad.addColorStop(0.35, rgba(pal.bell, 0.35))
    grad.addColorStop(1, rgba(pal.bell, 0))
    g.fillStyle = grad
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const len = i % 2 ? c * 0.7 : c
        const wdt = i % 2 ? 0.05 : 0.075
        g.beginPath()
        g.moveTo(c, c)
        g.lineTo(c + Math.cos(a - wdt) * len, c + Math.sin(a - wdt) * len)
        g.lineTo(c + Math.cos(a + wdt) * len, c + Math.sin(a + wdt) * len)
        g.closePath()
        g.fill()
    }
    return el
}
