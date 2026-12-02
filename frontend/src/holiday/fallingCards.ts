import type { Rank, Suit } from "@bela/engine"
import { cardImage } from "../game/cards/madjarice/imageAssets"
import { DEFAULT_DECK } from "../game/util/cards"
import { offscreen } from "./sceneKit"

/* ──────────────────────────────────────────────────────────────────────────
   Real mađarice tumbling through the New Year confetti (2026-12-02, owner:
   the game's own cards instead of drawn card backs).

   FACES — the default deck's artwork (`DEFAULT_DECK`, "moderne" today),
   looked up through the game's own registry (`cardImage`), so a new default
   deck is picked up here too. `imageAssets.ts` only holds URL strings (Vite
   `?url` globs): importing it adds a few dozen short strings to this lazy
   chunk, never the WebP bytes. Ten recognisable faces across the four
   suits: the four aces, two kings, two unters (J), a queen and a nine.

   LOADING — each face is a plain `Image`, decoded off the main thread with
   `img.decode()` where it exists (onload otherwise), then drawn ONCE into a
   small offscreen bitmap at the largest size it is shown at × dpr. Until a
   face has decoded — or if it fails — that card is simply not drawn: no
   placeholder. `onReady` fires per decoded face so a reduced-motion still
   can be repainted.

   MOTION — 6–8 cards on a phone, 10–14 on a desktop, each with its own
   depth: far ones smaller, slower and drawn behind the confetti; near ones
   larger and in front. They drift, sway, turn, and flip about the vertical
   axis (scale X through zero; the face shows on both sides), and are
   recycled at the top when they leave the bottom. They start with the
   steady fall, not with the cannons. A soft drop shadow is a pre-rendered
   rounded-rect sprite (no `shadowBlur`).
   ────────────────────────────────────────────────────────────────────── */

const FACES: readonly (readonly [Rank, Suit])[] = [
    ["A", "HERC"], ["A", "KARA"], ["A", "PIK"], ["A", "TREF"],
    ["K", "HERC"], ["K", "TREF"], ["J", "PIK"], ["J", "KARA"],
    ["Q", "HERC"], ["9", "TREF"],
]

/** Height : width of the mađarice artwork (363 × 585). */
const CARD_RATIO = 585 / 363

export interface FallingCards {
    resize(w: number, h: number, dpr: number): void
    /** Start the fall (the timeline's "drift" cue). */
    start(): void
    step(dt: number): void
    /** Draw the cards whose depth is in [from, to). */
    draw(ctx: CanvasRenderingContext2D, dpr: number, from: number, to: number): void
    /** Reduced motion: a few cards frozen in the upper corners. */
    still(ctx: CanvasRenderingContext2D, dpr: number): void
    onReady(cb: () => void): void
}

export function fallingCards(): FallingCards {
    const n = FACES.length
    const images: (HTMLImageElement | null)[] = new Array(n).fill(null)
    const bitmaps: (HTMLCanvasElement | null)[] = new Array(n).fill(null)
    let ready: (() => void) | null = null
    let bakedW = 0
    let bakedDpr = 1

    const bake = (i: number) => {
        const img = images[i]
        if (!img || bakedW <= 0) return
        const o = offscreen(bakedW * bakedDpr, bakedW * CARD_RATIO * bakedDpr)
        if (!o) return
        const [el, g] = o
        g.imageSmoothingEnabled = true
        g.imageSmoothingQuality = "high"
        g.drawImage(img, 0, 0, el.width, el.height)
        bitmaps[i] = el
    }

    FACES.forEach(([rank, suit], i) => {
        const url = cardImage(DEFAULT_DECK, rank, suit)
        if (!url || typeof Image === "undefined") return
        const img = new Image()
        img.decoding = "async"
        img.src = url
        const loaded: Promise<unknown> = typeof img.decode === "function"
            ? img.decode()
            : new Promise((resolve, reject) => {
                img.onload = resolve
                img.onerror = reject
            })
        loaded.then(
            () => {
                images[i] = img
                bake(i)
                ready?.()
            },
            () => {
                // A face that fails to load is simply never drawn.
            },
        )
    })

    const shadow = makeShadowSprite()

    let w = 0
    let h = 0
    let maxW = 80
    let count = 0
    let active = false
    let order = new Uint8Array(0) // indices sorted by depth, far first
    let x = new Float32Array(0)
    let y = new Float32Array(0)
    let vy = new Float32Array(0)
    let depth = new Float32Array(0)
    let rot = new Float32Array(0)
    let vr = new Float32Array(0)
    let flip = new Float32Array(0)
    let vf = new Float32Array(0)
    let sway = new Float32Array(0)
    let swayPh = new Float32Array(0)
    let swaySp = new Float32Array(0)
    let face = new Uint8Array(0)
    let nextFace = 0
    let clock = 0

    const sizeOf = (i: number) => maxW * (0.5 + 0.5 * depth[i])

    const respawn = (i: number, spread: number) => {
        const cw = sizeOf(i)
        x[i] = Math.random() * w
        y[i] = -cw * CARD_RATIO - Math.random() * spread
        face[i] = nextFace++ % n
    }

    const paint = (ctx: CanvasRenderingContext2D, dpr: number, i: number, sx: number) => {
        const bmp = bitmaps[face[i]]
        if (!bmp) return
        const cw = sizeOf(i)
        const ch = cw * CARD_RATIO
        const cos = Math.cos(rot[i])
        const sin = Math.sin(rot[i])
        if (shadow) {
            const off = 3 + 6 * depth[i]
            ctx.setTransform(cos * sx * dpr, sin * sx * dpr, -sin * dpr, cos * dpr, (x[i] + off) * dpr, (y[i] + off * 1.4) * dpr)
            ctx.globalAlpha = 0.45
            ctx.drawImage(shadow, -cw * 0.62, -ch * 0.6, cw * 1.24, ch * 1.2)
        }
        ctx.setTransform(cos * sx * dpr, sin * sx * dpr, -sin * dpr, cos * dpr, x[i] * dpr, y[i] * dpr)
        ctx.globalAlpha = 1
        ctx.drawImage(bmp, -cw / 2, -ch / 2, cw, ch)
    }

    return {
        resize(nw, nh, dpr) {
            w = nw
            h = nh
            const phone = w < 768
            maxW = phone ? 62 : 88
            if (bakedW !== maxW || bakedDpr !== dpr) {
                bakedW = maxW
                bakedDpr = Math.min(dpr, 2)
                for (let i = 0; i < n; i++) bake(i)
            }
            if (count === 0) {
                count = phone ? 7 : 12
                x = new Float32Array(count)
                y = new Float32Array(count)
                vy = new Float32Array(count)
                depth = new Float32Array(count)
                rot = new Float32Array(count)
                vr = new Float32Array(count)
                flip = new Float32Array(count)
                vf = new Float32Array(count)
                sway = new Float32Array(count)
                swayPh = new Float32Array(count)
                swaySp = new Float32Array(count)
                face = new Uint8Array(count)
                for (let i = 0; i < count; i++) {
                    depth[i] = count > 1 ? i / (count - 1) : 1
                    rot[i] = (Math.random() - 0.5) * 1.2
                    vr[i] = (0.3 + Math.random() * 0.7) * (Math.random() < 0.5 ? -1 : 1)
                    flip[i] = Math.random() * Math.PI * 2
                    vf[i] = 0.8 + Math.random() * 1.4
                    sway[i] = 18 + Math.random() * 26
                    swayPh[i] = Math.random() * Math.PI * 2
                    swaySp[i] = 0.5 + Math.random() * 0.6
                    face[i] = i % n
                }
                nextFace = count
                order = new Uint8Array(count)
                for (let i = 0; i < count; i++) order[i] = i // depth already rises with i
            }
            for (let i = 0; i < count; i++) {
                vy[i] = (32 + 58 * depth[i]) * (h / 800)
                if (!active) respawn(i, h)
            }
        },
        start() {
            if (active) return
            active = true
            for (let i = 0; i < count; i++) respawn(i, h * 0.9)
        },
        step(dt) {
            if (!active) return
            clock += dt
            for (let i = 0; i < count; i++) {
                y[i] += vy[i] * dt
                x[i] += Math.cos(clock * swaySp[i] + swayPh[i]) * sway[i] * dt
                rot[i] += vr[i] * dt * 0.4
                flip[i] += vf[i] * dt
                if (y[i] > h + sizeOf(i) * CARD_RATIO) respawn(i, h * 0.2)
            }
        },
        draw(ctx, dpr, from, to) {
            if (!active) return
            for (let k = 0; k < count; k++) {
                const i = order[k]
                if (depth[i] < from || depth[i] >= to) continue
                const c = Math.cos(flip[i])
                paint(ctx, dpr, i, Math.max(0.06, Math.abs(c)))
            }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx.globalAlpha = 1
        },
        still(ctx, dpr) {
            const spots = [[0.1, 0.14, -0.35], [0.9, 0.18, 0.3], [0.07, 0.42, 0.2], [0.93, 0.4, -0.25]] as const
            const keep = { x: x[0], y: y[0], rot: rot[0], depth: depth[0], face: face[0] }
            for (let s = 0; s < spots.length && count > 0; s++) {
                x[0] = w * spots[s][0]
                y[0] = h * spots[s][1]
                rot[0] = spots[s][2]
                depth[0] = 0.75
                face[0] = s % n
                paint(ctx, dpr, 0, 1)
            }
            if (count > 0) {
                x[0] = keep.x
                y[0] = keep.y
                rot[0] = keep.rot
                depth[0] = keep.depth
                face[0] = keep.face
            }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx.globalAlpha = 1
        },
        onReady(cb) {
            ready = cb
        },
    }
}

/** A soft rounded-rect shadow: stacked translucent rounded rects. */
function makeShadowSprite(): HTMLCanvasElement | null {
    const W = 80
    const H = 120
    const o = offscreen(W, H)
    if (!o) return null
    const [el, g] = o
    g.fillStyle = "rgba(0,0,0,0.07)"
    for (let i = 0; i < 9; i++) {
        const inset = 1 + i * 1.6
        const r = Math.max(2, 10 - i * 0.6)
        const x0 = inset
        const y0 = inset
        const x1 = W - inset
        const y1 = H - inset
        g.beginPath()
        g.moveTo(x0 + r, y0)
        g.arcTo(x1, y0, x1, y1, r)
        g.arcTo(x1, y1, x0, y1, r)
        g.arcTo(x0, y1, x0, y0, r)
        g.arcTo(x0, y0, x1, y0, r)
        g.closePath()
        g.fill()
    }
    return el
}
