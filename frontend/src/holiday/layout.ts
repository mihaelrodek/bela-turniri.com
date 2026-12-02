import type { Holiday } from "./holidayGreeting"

/* ──────────────────────────────────────────────────────────────────────────
   Where everything goes on the greeting scene — pure, so it is unit-tested
   for the screens nobody looked at (`layout.test.ts`: 360×640, 390×844,
   844×390, 768×1024, 1440×900, with and without notches).

   Two compositions:
     stack  portrait phones, tablets, desktops. The text block (title, body,
            "Zatvori") sits at the bottom of the safe area; the art — the
            tree, or the New Year's numerals — fills the space above it.
            The tree is at most 45 % of the screen height.
     side   short landscape (wider than tall and under 560 px high): the art
            takes the left 42 % of the safe area, the text the rest,
            vertically centred.

   Text heights are ESTIMATES (average glyph width × characters), padded so
   the real text is no taller. The DOM anchors the text block from below
   (stack) or centres it (side), so an estimate that is slightly off moves
   text into the reserved gap, never into the button.
   ────────────────────────────────────────────────────────────────────── */

export interface Rect {
    x: number
    y: number
    w: number
    h: number
}

export interface Insets {
    top: number
    right: number
    bottom: number
    left: number
}

export interface TextLengths {
    titleChars: number
    bodyChars: number
}

export interface HolidayLayout {
    mode: "stack" | "side"
    /** The viewport minus safe-area insets and the gutter. */
    safe: Rect
    /** The tree's box (christmas) or the year numerals' box (newYear). */
    art: Rect
    /** Where the tree stands: the crest of the nearest hill, css px. */
    ground: number
    /** The text block: title, body and button. */
    column: Rect
    title: Rect
    body: Rect
    button: Rect
    titleSize: number
    bodySize: number
    /** Font size of the New Year numerals; 0 for Christmas. */
    yearSize: number
}

export const BUTTON_H = 48
const BUTTON_MAX_W = 280
const COLUMN_MAX_W = 560
const GAP_TITLE_BODY = 12
const GAP_BODY_BUTTON = 24
const GAP_ART_TEXT = 24
/** Tree width : height. */
export const TREE_ASPECT = 0.72
/** Width of one numeral of the heading font, in em (generous). */
export const DIGIT_EM = 0.62
/** Average glyph widths in em, rounded up on purpose. */
const TITLE_EM = 0.56
const BODY_EM = 0.52
const TITLE_LH = 1.12
const BODY_LH = 1.5

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

function textHeight(chars: number, size: number, width: number, em: number, lh: number): number {
    // A zero-width column (window measured at 0 px) must not turn into
    // Infinity lines and NaN rectangles — canvas gradients throw on those.
    const lines = Math.max(1, Math.ceil((chars * em * size) / Math.max(1, width)))
    return lines * size * lh
}

export function isSideLayout(w: number, h: number): boolean {
    return w > h && h < 560
}

export function computeLayout(holiday: Holiday, w: number, h: number, insets: Insets, text: TextLengths): HolidayLayout {
    const gutter = Math.min(w, h) < 500 ? 16 : 32
    const safe: Rect = {
        x: insets.left + gutter,
        y: insets.top + gutter,
        w: Math.max(0, w - insets.left - insets.right - gutter * 2),
        h: Math.max(0, h - insets.top - insets.bottom - gutter * 2),
    }
    const safeBottom = safe.y + safe.h
    const bodySize = w < 768 ? 17 : 19
    const side = isSideLayout(w, h)

    if (!side) {
        const colW = Math.min(safe.w, COLUMN_MAX_W)
        const colX = safe.x + (safe.w - colW) / 2
        const titleSize = Math.round(clamp(w * 0.07, 34, 56))
        const titleH = textHeight(text.titleChars, titleSize, colW, TITLE_EM, TITLE_LH)
        const bodyH = textHeight(text.bodyChars, bodySize, colW, BODY_EM, BODY_LH)
        const bw = Math.min(colW, BUTTON_MAX_W)
        const button: Rect = { x: colX + (colW - bw) / 2, y: safeBottom - BUTTON_H, w: bw, h: BUTTON_H }
        const body: Rect = { x: colX, y: button.y - GAP_BODY_BUTTON - bodyH, w: colW, h: bodyH }
        const title: Rect = { x: colX, y: body.y - GAP_TITLE_BODY - titleH, w: colW, h: titleH }
        const column: Rect = { x: colX, y: title.y, w: colW, h: safeBottom - title.y }
        const regionTop = safe.y
        const regionH = Math.max(0, title.y - GAP_ART_TEXT - regionTop)
        const cx = safe.x + safe.w / 2

        if (holiday === "christmas") {
            let treeH = Math.min(h * 0.45, regionH)
            let treeW = treeH * TREE_ASPECT
            if (treeW > safe.w) {
                treeW = safe.w
                treeH = treeW / TREE_ASPECT
            }
            const art: Rect = { x: cx - treeW / 2, y: regionTop + regionH - treeH, w: treeW, h: treeH }
            return { mode: "stack", safe, art, ground: art.y + art.h, column, title, body, button, titleSize, bodySize, yearSize: 0 }
        }
        const yearSize = Math.floor(Math.min(clamp(w * 0.24, 96, 180), regionH * 0.9, colW / (4 * DIGIT_EM)))
        const artW = 4 * DIGIT_EM * yearSize
        const artH = yearSize
        const art: Rect = { x: cx - artW / 2, y: regionTop + (regionH - artH) * 0.6, w: artW, h: artH }
        return { mode: "stack", safe, art, ground: h, column, title, body, button, titleSize, bodySize, yearSize }
    }

    // side
    const artColW = safe.w * 0.42
    const colX = safe.x + artColW + GAP_ART_TEXT
    const colW = Math.min(safe.w - artColW - GAP_ART_TEXT, COLUMN_MAX_W)
    let titleSize = Math.round(clamp(h * 0.09, 34, 48))
    const bodyH = textHeight(text.bodyChars, bodySize, colW, BODY_EM, BODY_LH)
    const blockH = (size: number) => textHeight(text.titleChars, size, colW, TITLE_EM, TITLE_LH) + GAP_TITLE_BODY + bodyH + GAP_BODY_BUTTON + BUTTON_H
    // Shrink the title (not below 26 px) until the block fits the height.
    while (titleSize > 26 && blockH(titleSize) > safe.h) titleSize -= 2
    const titleH = textHeight(text.titleChars, titleSize, colW, TITLE_EM, TITLE_LH)
    const total = blockH(titleSize)
    const top = safe.y + Math.max(0, (safe.h - total) / 2)
    const title: Rect = { x: colX, y: top, w: colW, h: titleH }
    const body: Rect = { x: colX, y: title.y + titleH + GAP_TITLE_BODY, w: colW, h: bodyH }
    const bw = Math.min(colW, BUTTON_MAX_W)
    const button: Rect = { x: colX + (colW - bw) / 2, y: body.y + bodyH + GAP_BODY_BUTTON, w: bw, h: BUTTON_H }
    const column: Rect = { x: colX, y: top, w: colW, h: total }
    const regionCx = safe.x + artColW / 2

    if (holiday === "christmas") {
        let treeH = Math.min(safe.h, h * 0.9)
        let treeW = treeH * TREE_ASPECT
        if (treeW > artColW) {
            treeW = artColW
            treeH = treeW / TREE_ASPECT
        }
        const art: Rect = { x: regionCx - treeW / 2, y: safeBottom - treeH, w: treeW, h: treeH }
        return { mode: "side", safe, art, ground: safeBottom, column, title, body, button, titleSize, bodySize, yearSize: 0 }
    }
    const yearSize = Math.floor(Math.min(180, safe.h * 0.85, artColW / (4 * DIGIT_EM)))
    const artW = 4 * DIGIT_EM * yearSize
    const art: Rect = { x: regionCx - artW / 2, y: safe.y + (safe.h - yearSize) / 2, w: artW, h: yearSize }
    return { mode: "side", safe, art, ground: h, column, title, body, button, titleSize, bodySize, yearSize }
}

/* ── Christmas extras: the moon and the text scrim ─────────────────────── */

export interface Circle {
    x: number
    y: number
    r: number
}

/**
 * Where the moon hangs: beside the tree on the side with room (stack), else
 * in the upper-left corner of the tree's box, where the narrow top of the
 * tree leaves open sky. Never over the text (tested).
 */
export function moonFor(lay: HolidayLayout, w: number, h: number): Circle {
    const r = clamp(Math.min(w, h) * 0.06, 18, 56)
    if (lay.mode === "stack") {
        const room = lay.safe.x + lay.safe.w - (lay.art.x + lay.art.w)
        if (room >= r * 2.6) {
            return { x: lay.art.x + lay.art.w + room / 2, y: lay.art.y + Math.max(r * 1.3, lay.art.h * 0.22), r }
        }
    }
    return { x: lay.art.x + r * 1.2, y: lay.art.y + r * 1.3, r }
}

export interface Scrim {
    /** "y": darkens downwards (stack); "x": darkens rightwards (side). */
    axis: "x" | "y"
    /** Where the gradient starts (transparent) and where it reaches full strength. */
    from: number
    full: number
    /** The zone at full strength — every piece of text lies inside it (tested). */
    rect: Rect
}

export const SCRIM_FADE = 48

/**
 * The dark gradient under the text, so cream type stays readable on the
 * pale snow: below the tree (stack) or right of it (side).
 */
export function scrimFor(lay: HolidayLayout, w: number, h: number): Scrim {
    if (lay.mode === "stack") {
        const full = lay.title.y - 16
        return { axis: "y", from: full - SCRIM_FADE, full, rect: { x: 0, y: full, w, h: h - full } }
    }
    const full = lay.column.x - 16
    return { axis: "x", from: full - SCRIM_FADE, full, rect: { x: full, y: 0, w: w - full, h } }
}
