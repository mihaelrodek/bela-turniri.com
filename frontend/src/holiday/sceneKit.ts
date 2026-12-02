/* ──────────────────────────────────────────────────────────────────────────
   Shared pieces of the two greeting scenes: the palette (read from the
   theme's CSS variables), pre-rendered sprites (every glow is a sprite —
   no `shadowBlur`, no CSS filter), easing, a seeded random for the fixed
   decorations, and the night sky.

   Everything here runs at setup / resize time, never per frame.
   ────────────────────────────────────────────────────────────────────── */

import type { HolidayLayout } from "./layout"

/* ── timeline and scene contract (the tables live in scenes.ts) ─────────── */

export interface Cue {
    id: string
    start: number
    dur: number
}

/** A cue by id. Throws on a typo, so a renamed cue fails loudly in the tests. */
export function cue(timeline: readonly Cue[], id: string): Cue {
    const c = timeline.find((x) => x.id === id)
    if (!c) throw new Error(`holiday timeline: no cue "${id}"`)
    return c
}

/** 0 → 1 across a cue, clamped. */
export function progress(c: Cue, t: number): number {
    const p = (t - c.start) / c.dur
    return p < 0 ? 0 : p > 1 ? 1 : p
}

export interface Scene {
    /** Re-lay everything for a viewport of w × h css px. */
    resize(ctx: CanvasRenderingContext2D, w: number, h: number, dpr: number, layout: HolidayLayout): void
    /** Advance by `dt` seconds to timeline time `t` and paint. */
    frame(ctx: CanvasRenderingContext2D, dt: number, t: number): void
    /** Reduced motion: paint the finished scene once, with no particles. */
    still(ctx: CanvasRenderingContext2D): void
    /** Called whenever a late asset (a card face) becomes drawable, so a
     *  reduced-motion still can be repainted. Optional. */
    onAssetReady?(cb: () => void): void
}

export interface RGB {
    r: number
    g: number
    b: number
}

export interface Palette {
    /** brand.950 … brand.300 — the felt greens, darkest first. */
    night: RGB
    deep: RGB
    moss: RGB
    pine: RGB
    felt: RGB
    fresh: RGB
    leaf: RGB
    mint: RGB
    /** gray.50 — the card-face cream. */
    cream: RGB
    /** suit.bell — bright gold. */
    bell: RGB
    /** suit.acorn — deep gold / wood. */
    acorn: RGB
    /** suit.heart — the theme's warm red (hearts). */
    red: RGB
    /** teal.300 — the one cool tone the theme has (the dark `ok`). */
    cool: RGB
}

function parseHex(v: string): RGB | null {
    const m = /^#([0-9a-f]{6})$/i.exec(v.trim())
    if (!m) return null
    const n = parseInt(m[1], 16)
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

/**
 * The palette, from the theme's own CSS variables (`system.ts` tokens). The
 * fallbacks mirror those token values and only matter if a variable cannot
 * be read; the red deliberately falls back to the acorn gold, never to a
 * red of its own.
 */
export function readPalette(): Palette {
    let style: CSSStyleDeclaration | null = null
    try {
        style = getComputedStyle(document.documentElement)
    } catch {
        style = null
    }
    const read = (name: string, fallback: RGB): RGB => {
        const v = style?.getPropertyValue(`--chakra-colors-${name}`) ?? ""
        return parseHex(v) ?? fallback
    }
    const acorn = read("suit-acorn", { r: 184, g: 130, b: 63 })
    const mint = read("brand-300", { r: 138, g: 207, b: 160 })
    return {
        night: read("brand-950", { r: 14, g: 31, b: 22 }),
        deep: read("brand-900", { r: 24, g: 43, b: 33 }),
        moss: read("brand-800", { r: 38, g: 66, b: 51 }),
        pine: read("brand-700", { r: 38, g: 82, b: 56 }),
        felt: read("brand-600", { r: 46, g: 99, b: 67 }),
        fresh: read("brand-500", { r: 47, g: 143, b: 82 }),
        leaf: read("brand-400", { r: 121, g: 192, b: 143 }),
        mint,
        cream: read("gray-50", { r: 250, g: 246, b: 238 }),
        bell: read("suit-bell", { r: 242, g: 193, b: 78 }),
        acorn,
        red: read("suit-heart", acorn),
        cool: read("teal-300", mint),
    }
}

export function mix(a: RGB, b: RGB, t: number): RGB {
    return { r: Math.round(a.r + (b.r - a.r) * t), g: Math.round(a.g + (b.g - a.g) * t), b: Math.round(a.b + (b.b - a.b) * t) }
}

export function rgba(c: RGB, a = 1): string {
    return `rgba(${c.r},${c.g},${c.b},${a})`
}

export const BLACK: RGB = { r: 0, g: 0, b: 0 }

/* ── easing ─────────────────────────────────────────────────────────────── */

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
export const easeOutCubic = (p: number) => 1 - (1 - p) ** 3
export const easeInOutSine = (p: number) => -(Math.cos(Math.PI * p) - 1) / 2
/** Spring-like overshoot (≈ 10 % past the end), settles at exactly 1. */
export function easeOutBack(p: number): number {
    const c1 = 1.70158
    const c3 = c1 + 1
    return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2
}

/** Deterministic random (mulberry32) for decorations that must not jump on resize. */
export function seeded(seed: number): () => number {
    let a = seed >>> 0
    return () => {
        a = (a + 0x6d2b79f5) >>> 0
        let t = a
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

/* ── sprites ────────────────────────────────────────────────────────────── */

export function offscreen(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
    const el = document.createElement("canvas")
    el.width = Math.max(1, Math.ceil(w))
    el.height = Math.max(1, Math.ceil(h))
    const ctx = el.getContext("2d")
    return ctx ? [el, ctx] : null
}

/** A soft round glow: full colour in the middle, gone at the rim. */
export function glowSprite(c: RGB, size = 64, core = 0.18): HTMLCanvasElement | null {
    const o = offscreen(size, size)
    if (!o) return null
    const [el, ctx] = o
    const r = size / 2
    const g = ctx.createRadialGradient(r, r, 0, r, r, r)
    g.addColorStop(0, rgba(c, 1))
    g.addColorStop(core, rgba(c, 0.7))
    g.addColorStop(0.5, rgba(c, 0.2))
    g.addColorStop(1, rgba(c, 0))
    ctx.fillStyle = g
    ctx.fillRect(0, 0, size, size)
    return el
}

/** A four-point glint: two thin crossed spikes over a small soft core. */
export function glintSprite(c: RGB, size = 64): HTMLCanvasElement | null {
    const o = offscreen(size, size)
    if (!o) return null
    const [el, ctx] = o
    const r = size / 2
    for (const horizontal of [true, false]) {
        const g = horizontal ? ctx.createLinearGradient(0, r, size, r) : ctx.createLinearGradient(r, 0, r, size)
        g.addColorStop(0, rgba(c, 0))
        g.addColorStop(0.5, rgba(c, 1))
        g.addColorStop(1, rgba(c, 0))
        ctx.fillStyle = g
        if (horizontal) ctx.fillRect(0, r - 1, size, 2)
        else ctx.fillRect(r - 1, 0, 2, size)
    }
    const core = ctx.createRadialGradient(r, r, 0, r, r, r * 0.3)
    core.addColorStop(0, rgba(c, 1))
    core.addColorStop(1, rgba(c, 0))
    ctx.fillStyle = core
    ctx.fillRect(0, 0, size, size)
    return el
}

/** A horizontal streak, bright at the right end — a shooting star's tail. */
export function streakSprite(c: RGB, len = 160, thick = 6): HTMLCanvasElement | null {
    const o = offscreen(len, thick)
    if (!o) return null
    const [el, ctx] = o
    const g = ctx.createLinearGradient(0, 0, len, 0)
    g.addColorStop(0, rgba(c, 0))
    g.addColorStop(0.85, rgba(c, 0.7))
    g.addColorStop(1, rgba(c, 1))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(0, thick / 2)
    ctx.lineTo(len, 0)
    ctx.lineTo(len, thick)
    ctx.closePath()
    ctx.fill()
    return el
}

/* ── sky ────────────────────────────────────────────────────────────────── */

export interface Sky {
    /** The gradient, first thing every frame (fades in with `alpha`). */
    back(ctx: CanvasRenderingContext2D, alpha: number): void
    /** The vignette, last thing every frame, over hills and particles too. */
    vignette(ctx: CanvasRenderingContext2D): void
}

/**
 * Night sky: near-black green at the top, a warmer deep green at the
 * horizon (`horizonY`), and a soft vignette. Gradients are built once per
 * resize and only filled per frame.
 */
export function makeSky(ctx: CanvasRenderingContext2D, pal: Palette, w: number, h: number, horizonY: number): Sky {
    const top = mix(pal.night, BLACK, 0.45)
    const mid = mix(pal.night, pal.deep, 0.5)
    const horizon = mix(pal.moss, pal.acorn, 0.12)
    const sky = ctx.createLinearGradient(0, 0, 0, h)
    const hy = Math.min(0.95, Math.max(0.3, horizonY / h))
    sky.addColorStop(0, rgba(top))
    sky.addColorStop(hy * 0.55, rgba(mid))
    sky.addColorStop(hy, rgba(horizon))
    sky.addColorStop(1, rgba(mix(pal.deep, BLACK, 0.2)))
    const cx = w / 2
    const cy = h * 0.45
    const vignette = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.35, cx, cy, Math.hypot(w, h) * 0.62)
    vignette.addColorStop(0, "rgba(0,0,0,0)")
    vignette.addColorStop(1, "rgba(0,0,0,0.5)")
    return {
        back(c, alpha) {
            c.globalAlpha = alpha
            c.fillStyle = sky
            c.fillRect(0, 0, w, h)
            c.globalAlpha = 1
        },
        vignette(c) {
            c.fillStyle = vignette
            c.fillRect(0, 0, w, h)
        },
    }
}
