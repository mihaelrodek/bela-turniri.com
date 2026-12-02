import { moonFor, scrimFor, type HolidayLayout } from "./layout"
import {
    BLACK,
    clamp01,
    easeOutCubic,
    glintSprite,
    glowSprite,
    mix,
    offscreen,
    progress,
    rgba,
    seeded,
    type Cue,
    type Palette,
    type RGB,
} from "./sceneKit"

/* ──────────────────────────────────────────────────────────────────────────
   Everything behind the Christmas tree (2026-12-02, second background — the
   owner's verdict on the first: "an almost black, empty frame"; the hills
   were pale outline arcs over the same dark fill and read as wireframe).

     sky       a night gradient WITH colour: deep blue-green at the top, a
               lighter, slightly warm glow at the horizon (the village and the
               snow throwing light back); many stars near the top, thinning
               towards the horizon; a large soft moon with a halo, beside the
               tree (`moonFor`, never over the text); a few thin moonlit
               clouds drifting slowly across.
     snow      three FILLED snowfields — no strokes anywhere. Each is a
               vertical gradient (moonlit top, blue shadow below) plus a
               sideways one (lighter towards the moon, bluer away from it).
               Farther layers are hazier and bluer (atmospheric perspective).
               The nearest is a gentle field with soft drifts, not a mound.
     forest    fir silhouettes in three depths: a hazy row on the far hill,
               two rows with snow on their tiers on the middle hill, and a
               few big snowy firs at the edges of the foreground.
     village   on the middle hill, either side of the tree: 8–11 houses with
               snow on the roofs (wood, plaster and a couple of warm red
               walls), the church with its tower and gold cross; windows
               light up one by one with a warm spill on the snow in front,
               and smoke drifts up from the chimneys.
     scrim     a soft dark gradient under the text (`scrimFor`) so cream type
               stays readable on the pale snow.

   All geometry is built on resize (Path2D, gradients, typed arrays); the
   per-frame work is fills, sprite stamps and arithmetic. Smoke, clouds and
   window lighting are pure functions of the timeline time — no state.
   ────────────────────────────────────────────────────────────────────── */

export interface LandCues {
    sky: Cue
    stars: Cue
    moon: Cue
    clouds: Cue
    hills: Cue
    forest: Cue
    windows: Cue
    smoke: Cue
}

export interface Land {
    /** Sky → moon → clouds → far and middle snowfields with forest, village
     *  and smoke. `between` runs after the middle layer (far/mid snowfall). */
    back(ctx: CanvasRenderingContext2D, t: number, moving: boolean, between: () => void): void
    /** The near snowfield, its firs and drifts, then the text scrim. */
    front(ctx: CanvasRenderingContext2D, t: number): void
    vignette(ctx: CanvasRenderingContext2D): void
}

interface Layer {
    fill: Path2D
    shade: CanvasGradient
    side: CanvasGradient
    travel: number
    delay: number
}

const STAR_PHONE = 110
const STAR_DESKTOP = 240

export function buildLand(
    ctx: CanvasRenderingContext2D,
    pal: Palette,
    C: LandCues,
    lay: HolidayLayout,
    w: number,
    h: number,
    dpr: number,
): Land {
    const phone = w < 768
    const k = Math.max(0.65, Math.min(1.15, h / 900)) * (phone ? 1 : 1.1)
    const rnd = seeded(1225)
    const ground = lay.ground
    const treeCx = lay.art.x + lay.art.w / 2
    const moon = moonFor(lay, w, h)
    const moonLeft = moon.x < w / 2

    /* ── colours ── */
    const cool = pal.cool
    const skyTop = mix(mix(pal.night, cool, 0.18), BLACK, 0.35)
    const skyMid = mix(pal.deep, cool, 0.22)
    const skyLow = mix(pal.pine, cool, 0.28)
    const horizon = mix(mix(pal.felt, pal.cream, 0.4), pal.bell, 0.16)
    const snowLit = mix(pal.cream, cool, 0.1)
    const snowShade = mix(mix(pal.cream, cool, 0.5), pal.deep, 0.38)
    const haze = mix(skyLow, horizon, 0.5)

    /* ── sky ── */
    const farBase = ground - h * 0.16
    const hy = Math.min(0.92, Math.max(0.25, farBase / h))
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h)
    skyGrad.addColorStop(0, rgba(skyTop))
    skyGrad.addColorStop(hy * 0.45, rgba(skyMid))
    skyGrad.addColorStop(hy * 0.85, rgba(skyLow))
    skyGrad.addColorStop(hy, rgba(horizon))
    skyGrad.addColorStop(1, rgba(horizon))
    const vignette = ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.4, w / 2, h * 0.45, Math.hypot(w, h) * 0.62)
    vignette.addColorStop(0, "rgba(0,0,0,0)")
    vignette.addColorStop(1, "rgba(0,0,0,0.38)")

    /* ── stars ── */
    const starDot = glowSprite(mix(pal.bell, pal.cream, 0.55), 16, 0.35)
    const starGlint = glintSprite(mix(pal.bell, pal.cream, 0.5), 48)
    const sN = phone ? STAR_PHONE : STAR_DESKTOP
    const sx = new Float32Array(sN)
    const sy = new Float32Array(sN)
    const sr = new Float32Array(sN)
    const sa = new Float32Array(sN)
    const sph = new Float32Array(sN)
    const ssp = new Float32Array(sN)
    const sAt = new Float32Array(sN)
    const sGlint = new Uint8Array(sN)
    for (let i = 0; i < sN; i++) {
        const y = farBase * 0.95 * Math.random() ** 1.7
        sx[i] = Math.random() * w
        sy[i] = y
        sr[i] = 0.5 + Math.random() ** 3 * 1.9
        sa[i] = Math.pow(1 - y / farBase, 1.2)
        sph[i] = Math.random() * Math.PI * 2
        ssp[i] = 1 + Math.random() * 2.4
        sAt[i] = C.stars.start + Math.random() * C.stars.dur
        sGlint[i] = Math.random() < 0.06 ? 1 : 0
    }

    /* ── moon and clouds ── */
    const moonDisc = makeMoonSprite(pal)
    const moonHalo = glowSprite(mix(pal.cream, cool, 0.3), 128, 0.08)
    const cloud = makeCloudSprite(mix(pal.cream, cool, 0.35))
    const cN = phone ? 3 : 5
    const cX = new Float32Array(cN)
    const cY = new Float32Array(cN)
    const cW = new Float32Array(cN)
    const cV = new Float32Array(cN)
    const cA = new Float32Array(cN)
    for (let i = 0; i < cN; i++) {
        cW[i] = w * (0.35 + Math.random() * 0.3)
        cX[i] = Math.random() * (w + cW[i])
        cY[i] = farBase * (0.22 + (i / Math.max(1, cN - 1)) * 0.5) + (Math.random() - 0.5) * 20
        cV[i] = 3 + Math.random() * 6
        cA[i] = 0.16 + Math.random() * 0.12
    }

    /* ── snowfields ── */
    const crest = (base: number, amp: number, f1: number, f2: number, ph: number, mound: number) => (x: number) => {
        const d = (x - treeCx) / Math.max(1, w)
        return base + amp * Math.sin(x * f1 + ph) + amp * 0.5 * Math.sin(x * f2 + ph * 1.7) + mound * d * d
    }
    const farY = crest(farBase, h * 0.022, 0.006, 0.017, 1.3, 0)
    const midY = crest(ground - h * 0.075, h * 0.016, 0.009, 0.021, 4.1, h * 0.03)
    const nearY = crest(ground + h * 0.004, h * 0.008, 0.011, 0.027, 2.2, h * 0.12)
    const farTop = mix(mix(snowLit, haze, 0.55), cool, 0.08)
    const midTop = mix(snowLit, horizon, 0.22)

    const layer = (y: (x: number) => number, top: RGB, bottom: RGB, travel: number, delay: number): Layer => {
        const fill = new Path2D()
        fill.moveTo(-4, h + 2)
        let minY = h
        for (let x = -4; x <= w + 16; x += 12) {
            const cy = y(x)
            minY = Math.min(minY, cy)
            fill.lineTo(x, cy)
        }
        fill.lineTo(w + 16, h + 2)
        fill.closePath()
        const shade = ctx.createLinearGradient(0, minY, 0, h)
        shade.addColorStop(0, rgba(top))
        shade.addColorStop(Math.min(1, ((h - minY) * 0.45) / Math.max(1, h - minY)), rgba(mix(top, bottom, 0.55)))
        shade.addColorStop(1, rgba(bottom))
        // Lighter towards the moon, a bluer shadow away from it.
        const side = ctx.createLinearGradient(moonLeft ? 0 : w, 0, moonLeft ? w : 0, 0)
        side.addColorStop(0, rgba(pal.cream, 0.16))
        side.addColorStop(0.5, rgba(pal.cream, 0))
        side.addColorStop(1, rgba(mix(pal.deep, cool, 0.3), 0.24))
        return { fill, shade, side, travel, delay }
    }
    const far = layer(farY, farTop, mix(farTop, skyLow, 0.3), 0.6, 0)
    const mid = layer(midY, midTop, mix(midTop, snowShade, 0.45), 0.8, 0.08)
    const near = layer(nearY, snowLit, snowShade, 1, 0.16)

    /* ── forests ── */
    const fir = (p: Path2D, snow: Path2D | null, x: number, base: number, height: number, width: number) => {
        for (let t = 0; t < 3; t++) {
            const bottom = base - t * height * 0.26
            const top = bottom - height * 0.48
            const half = width * 0.5 * (1 - t * 0.22)
            p.moveTo(x, top)
            p.lineTo(x - half, bottom)
            p.quadraticCurveTo(x, bottom - height * 0.05, x + half, bottom)
            p.closePath()
            if (snow) {
                const sb = top + height * 0.2
                snow.moveTo(x, top)
                snow.lineTo(x - half * 0.42, sb)
                snow.quadraticCurveTo(x, sb - height * 0.04, x + half * 0.42, sb)
                snow.closePath()
            }
        }
    }
    const farForest = new Path2D()
    for (let x = -6; x < w + 6; x += (5 + rnd() * 6) * k) {
        if (Math.sin(x * 0.021 + 0.7) < -0.35) continue
        fir(farForest, null, x, farY(x) + 3 * k, (9 + rnd() * 9) * k, (6 + rnd() * 3) * k)
    }

    /* ── village (on the middle hill) ── */
    const ranges: [number, number][] = lay.mode === "stack"
        ? [[Math.max(0, lay.safe.x - 8), lay.art.x - 4], [lay.art.x + lay.art.w + 4, Math.min(w, lay.safe.x + lay.safe.w + 8)]]
        : [[0, lay.art.x - 4], [lay.art.x + lay.art.w + 4, lay.column.x + lay.column.w * 0.6]]
    const usable = ranges.map(([a, b]) => Math.max(0, b - a))
    const totalW = usable[0] + usable[1]
    const wanted = phone ? 8 : 11
    const churchIn = usable[0] >= usable[1] ? 0 : 1
    const walls = [new Path2D(), new Path2D(), new Path2D()] // wood, plaster, warm red
    const roofs = new Path2D()
    const eaves = new Path2D()
    const dark = new Path2D() // chimneys, the tower's spire
    const cross = new Path2D()
    const win: number[] = [] // x, y, w, h, spill y, spill w
    const chimneys: number[] = []
    const houseSpans: [number, number][] = []
    const house = (x: number, baseY: number, hw: number, hh: number, roof: number, kind: number, chimney: boolean) => {
        walls[kind].rect(x, baseY - hh, hw, hh + 4 * k)
        roofs.moveTo(x - 3 * k, baseY - hh + 1)
        roofs.lineTo(x + hw / 2, baseY - hh - roof)
        roofs.lineTo(x + hw + 3 * k, baseY - hh + 1)
        roofs.quadraticCurveTo(x + hw / 2, baseY - hh + 3 * k, x - 3 * k, baseY - hh + 1)
        roofs.closePath()
        eaves.rect(x, baseY - hh + 1.5 * k, hw, 1.3 * k)
        if (chimney) {
            const chx = x + hw * 0.7
            dark.rect(chx, baseY - hh - roof * 0.75, 3.2 * k, roof * 0.55)
            chimneys.push(chx + 1.6 * k, baseY - hh - roof * 0.75)
        }
        const n = hw > 21 * k ? 2 : 1
        for (let j = 0; j < n; j++) {
            const wx = x + hw * (n === 2 ? 0.2 + j * 0.44 : 0.38)
            win.push(wx, baseY - hh * 0.62, 4 * k, 4.6 * k, baseY + 2 * k, hw * 0.9)
        }
        houseSpans.push([x - 4 * k, x + hw + 4 * k])
    }
    if (totalW > 0) {
        for (let r = 0; r < 2; r++) {
            const a = ranges[r][0]
            if (usable[r] < 24 * k) continue
            const church = r === churchIn && usable[r] >= 48 * k
            // At least ~20k px per house; the church takes two of those slots.
            const room = Math.floor(usable[r] / (20 * k)) - (church ? 2 : 0)
            const count = Math.max(church ? 0 : 1, Math.min(Math.round((wanted * usable[r]) / totalW), room))
            const slots = count + (church ? 2 : 0)
            const step = usable[r] / slots
            const churchSlot = church ? Math.floor(slots / 2) - 1 : -1
            let slot = 0
            while (slot < slots) {
                const sx0 = a + step * slot
                if (slot === churchSlot) {
                    const cw = Math.min(step * 2 * 0.85, 34 * k)
                    const x = sx0 + (step * 2 - cw) / 2
                    const baseY = midY(x + cw / 2) + 4 * k
                    const bh = 22 * k
                    walls[1].rect(x, baseY - bh, cw * 0.66, bh + 4 * k)
                    roofs.moveTo(x - 3 * k, baseY - bh + 1)
                    roofs.lineTo(x + cw * 0.33, baseY - bh - 12 * k)
                    roofs.lineTo(x + cw * 0.66 + 3 * k, baseY - bh + 1)
                    roofs.closePath()
                    const tx = x + cw * 0.62
                    const tw = cw * 0.34
                    const th = 50 * k
                    walls[1].rect(tx, baseY - th, tw, th + 4 * k)
                    dark.moveTo(tx - 1.5 * k, baseY - th)
                    dark.lineTo(tx + tw / 2, baseY - th - 20 * k)
                    dark.lineTo(tx + tw + 1.5 * k, baseY - th)
                    dark.closePath()
                    roofs.moveTo(tx + tw / 2, baseY - th - 20 * k)
                    roofs.lineTo(tx - 1.5 * k, baseY - th)
                    roofs.lineTo(tx + tw * 0.2, baseY - th)
                    roofs.closePath()
                    const crx = tx + tw / 2
                    const cry = baseY - th - 20 * k
                    cross.rect(crx - 0.8 * k, cry - 9 * k, 1.6 * k, 9 * k)
                    cross.rect(crx - 3 * k, cry - 6.5 * k, 6 * k, 1.6 * k)
                    win.push(x + cw * 0.2, baseY - bh * 0.72, 4.4 * k, 8 * k, baseY + 2 * k, cw * 0.7)
                    win.push(crx - 2 * k, baseY - th * 0.68, 4 * k, 6 * k, baseY + 2 * k, tw * 1.4)
                    houseSpans.push([x - 4 * k, x + cw + 4 * k])
                    slot += 2
                    continue
                }
                const hw = Math.min((18 + rnd() * 10) * k, step * 0.88)
                const x = sx0 + (step - hw) / 2 + (rnd() - 0.5) * step * 0.08
                const baseY = midY(x + hw / 2) + 4 * k
                const kind = rnd() < 0.2 ? 2 : rnd() < 0.5 ? 1 : 0
                house(x, baseY, hw, (12 + rnd() * 5) * k, (9 + rnd() * 4) * k, kind, rnd() < 0.6)
                slot++
            }
        }
    }
    const wallCss = [
        rgba(mix(pal.acorn, pal.night, 0.52)),
        rgba(mix(mix(pal.cream, pal.acorn, 0.45), pal.night, 0.38)),
        rgba(mix(pal.red, pal.night, 0.5)),
    ]
    const roofCss = rgba(mix(snowLit, horizon, 0.12))
    const eaveCss = rgba(pal.night, 0.55)
    const darkCss = rgba(mix(pal.night, BLACK, 0.2))
    const crossCss = rgba(pal.bell)

    // Middle-hill forest: two rows, snow on every tier, clear of the houses.
    const midForest = new Path2D()
    const midSnow = new Path2D()
    for (let row = 0; row < 2; row++) {
        for (let x = -8; x < w + 8; x += (9 + rnd() * 9) * k) {
            if (Math.sin(x * 0.013 + row * 2.1) < -0.15) continue
            if (houseSpans.some(([a, b]) => x > a - 6 * k && x < b + 6 * k)) continue
            const height = (16 + rnd() * 14) * k * (row ? 1.1 : 0.85)
            fir(midForest, midSnow, x, midY(x) + (row ? 7 : 2) * k, height, height * 0.62)
        }
    }
    const farForestCss = rgba(mix(farTop, pal.deep, 0.5))
    const midForestCss = rgba(mix(mix(pal.pine, cool, 0.2), pal.night, 0.3))
    const firSnowCss = rgba(snowLit, 0.9)

    // Foreground firs at the edges, big and snowy (stack only: in the side
    // layout the right edge belongs to the text).
    const nearForest = new Path2D()
    const nearSnow = new Path2D()
    if (lay.mode === "stack") {
        const tall = lay.art.h * 0.36
        const zones: [number, number][] = [[-tall * 0.2, lay.art.x - tall * 0.3], [lay.art.x + lay.art.w + tall * 0.3, w + tall * 0.2]]
        for (const [a, b] of zones) {
            if (b - a < tall * 0.4) continue
            const n = Math.min(3, Math.max(1, Math.floor((b - a) / (tall * 0.55))))
            for (let i = 0; i < n; i++) {
                const x = a + ((i + 0.5) / n) * (b - a)
                const height = tall * (0.7 + rnd() * 0.3)
                fir(nearForest, nearSnow, x, nearY(x) + 4, height, height * 0.6)
            }
        }
    }
    const nearForestCss = rgba(mix(pal.pine, pal.night, 0.25))

    // Soft drifts on the near field: moonlit ridges and blue hollows.
    const ridge = glowSprite(snowLit, 64, 0.3)
    const hollow = glowSprite(mix(snowShade, pal.deep, 0.3), 64, 0.3)
    const dN = phone ? 6 : 10
    const dX = new Float32Array(dN)
    const dY = new Float32Array(dN)
    const dW = new Float32Array(dN)
    const dH = new Float32Array(dN)
    const dRidge = new Uint8Array(dN)
    for (let i = 0; i < dN; i++) {
        const x = ((i + rnd() * 0.8) / dN) * w
        dRidge[i] = i % 2 ? 0 : 1
        dW[i] = w * (0.25 + rnd() * 0.25)
        dH[i] = h * (0.02 + rnd() * 0.02)
        dX[i] = x
        dY[i] = nearY(x) + h * (0.02 + rnd() * 0.14)
    }

    /* ── windows, light spill, smoke ── */
    const wN = win.length / 6
    const wAt = new Float32Array(wN)
    const order = Array.from({ length: wN }, (_, i) => i).sort(() => rnd() - 0.5)
    for (let i = 0; i < wN; i++) wAt[order[i]] = C.windows.start + (i / Math.max(1, wN - 1)) * C.windows.dur
    const warm = glowSprite(pal.bell, 64, 0.2)
    const winCss = rgba(mix(pal.bell, pal.cream, 0.25))
    const winWarmCss = rgba(mix(pal.bell, pal.red, 0.35))
    const smoke = glowSprite(mix(pal.cream, cool, 0.3), 32, 0.3)
    const chN = Math.min(4, chimneys.length / 2)
    const PUFFS = 5
    const PUFF_LIFE = 3.6

    /* ── scrim ── */
    const scrim = scrimFor(lay, w, h)
    const scrimGrad = scrim.axis === "y"
        ? ctx.createLinearGradient(0, scrim.from, 0, scrim.full)
        : ctx.createLinearGradient(scrim.from, 0, scrim.full, 0)
    const scrimDark = mix(pal.night, BLACK, 0.2)
    scrimGrad.addColorStop(0, rgba(scrimDark, 0))
    scrimGrad.addColorStop(1, rgba(scrimDark, 0.78))
    const scrimSolid = rgba(scrimDark, 0.78)

    const slide = (t: number, L: Layer) => {
        const hp = progress(C.hills, t)
        const p = easeOutCubic(clamp01((hp * C.hills.dur - L.delay) / Math.max(0.01, C.hills.dur - L.delay)))
        return { p, off: (1 - p) * h * 0.45 * L.travel }
    }
    const paint = (c: CanvasRenderingContext2D, L: Layer) => {
        c.fillStyle = L.shade
        c.fill(L.fill)
        c.fillStyle = L.side
        c.fill(L.fill)
    }

    return {
        back(c, t, moving, between) {
            c.clearRect(0, 0, w, h)
            c.globalAlpha = easeOutCubic(progress(C.sky, t))
            c.fillStyle = skyGrad
            c.fillRect(0, 0, w, h)

            // Stars.
            for (let i = 0; i < sN; i++) {
                const appear = clamp01((t - sAt[i]) / 0.35)
                if (appear <= 0) continue
                const tw = moving ? 0.6 + 0.4 * Math.sin(t * ssp[i] + sph[i]) : 0.85
                c.globalAlpha = appear * tw * sa[i]
                const r = sr[i]
                if (sGlint[i] && starGlint) c.drawImage(starGlint, sx[i] - r * 7, sy[i] - r * 7, r * 14, r * 14)
                else if (starDot) c.drawImage(starDot, sx[i] - r * 2.2, sy[i] - r * 2.2, r * 4.4, r * 4.4)
            }

            // Moon: rises a little and brightens.
            const mp = easeOutCubic(progress(C.moon, t))
            if (mp > 0) {
                const my = moon.y + (1 - mp) * moon.r * 0.6
                if (moonHalo) {
                    const hs = moon.r * 7
                    c.globalAlpha = 0.38 * mp
                    c.drawImage(moonHalo, moon.x - hs / 2, my - hs / 2, hs, hs)
                    const hs2 = moon.r * 3
                    c.globalAlpha = 0.5 * mp
                    c.drawImage(moonHalo, moon.x - hs2 / 2, my - hs2 / 2, hs2, hs2)
                }
                if (moonDisc) {
                    c.globalAlpha = mp
                    c.drawImage(moonDisc, moon.x - moon.r, my - moon.r, moon.r * 2, moon.r * 2)
                }
            }

            // Clouds.
            const cp = progress(C.clouds, t)
            if (cloud && cp > 0) {
                for (let i = 0; i < cN; i++) {
                    const span = w + cW[i]
                    const x = ((((cX[i] + (moving ? cV[i] * t : 0)) % span) + span) % span) - cW[i]
                    c.globalAlpha = cA[i] * cp
                    c.drawImage(cloud, x, cY[i] - cW[i] * 0.09, cW[i], cW[i] * 0.18)
                }
            }
            c.globalAlpha = 1

            const fp = easeOutCubic(progress(C.forest, t))

            // Far snowfield + its hazy forest.
            let s = slide(t, far)
            if (s.p > 0) {
                c.setTransform(dpr, 0, 0, dpr, 0, s.off * dpr)
                paint(c, far)
                if (fp > 0) {
                    c.globalAlpha = fp
                    c.fillStyle = farForestCss
                    c.fill(farForest)
                    c.globalAlpha = 1
                }
                c.setTransform(dpr, 0, 0, dpr, 0, 0)
            }

            // Middle snowfield: forest, village, windows, spill, smoke.
            s = slide(t, mid)
            if (s.p > 0) {
                c.setTransform(dpr, 0, 0, dpr, 0, s.off * dpr)
                paint(c, mid)
                if (fp > 0) {
                    c.globalAlpha = fp
                    c.fillStyle = midForestCss
                    c.fill(midForest)
                    c.fillStyle = firSnowCss
                    c.fill(midSnow)
                    c.globalAlpha = 1
                }
                for (let i = 0; i < 3; i++) {
                    c.fillStyle = wallCss[i]
                    c.fill(walls[i])
                }
                c.fillStyle = darkCss
                c.fill(dark)
                c.fillStyle = roofCss
                c.fill(roofs)
                c.fillStyle = eaveCss
                c.fill(eaves)
                c.fillStyle = crossCss
                c.fill(cross)
                for (let j = 0; j < wN; j++) {
                    const lit = clamp01((t - wAt[j]) / 0.25)
                    if (lit <= 0) continue
                    const o = j * 6
                    const flick = moving ? 0.88 + 0.12 * Math.sin(t * 3 + j * 1.7) : 0.95
                    if (warm) {
                        // Spill on the snow in front, then the glow round the pane.
                        const sw = win[o + 5]
                        c.globalAlpha = lit * 0.5
                        c.drawImage(warm, win[o] + win[o + 2] / 2 - sw / 2, win[o + 4] - 5 * k, sw, 10 * k)
                        const gs = win[o + 2] * 5
                        c.globalAlpha = lit * 0.45
                        c.drawImage(warm, win[o] + win[o + 2] / 2 - gs / 2, win[o + 1] + win[o + 3] / 2 - gs / 2, gs, gs)
                    }
                    c.globalAlpha = lit * flick
                    c.fillStyle = j % 4 === 3 ? winWarmCss : winCss
                    c.fillRect(win[o], win[o + 1], win[o + 2], win[o + 3])
                }
                c.globalAlpha = 1
                // Smoke: puffs as a pure function of time.
                const st = t - C.smoke.start
                if (smoke && st > 0 && moving) {
                    const fade = easeOutCubic(progress(C.smoke, t))
                    for (let ch = 0; ch < chN; ch++) {
                        const cx = chimneys[ch * 2]
                        const cy = chimneys[ch * 2 + 1]
                        for (let i = 0; i < PUFFS; i++) {
                            const born = (i * PUFF_LIFE) / PUFFS + ch * 0.37
                            if (st < born) continue
                            const age = (st - born) % PUFF_LIFE
                            const q = age / PUFF_LIFE
                            const size = (5 + age * 5) * k
                            c.globalAlpha = 0.2 * (1 - q) * Math.min(1, age * 2) * fade
                            c.drawImage(smoke, cx + age * 6 * k + Math.sin(age * 1.3 + i) * 3 * k - size / 2, cy - age * 11 * k - size / 2, size, size)
                        }
                    }
                    c.globalAlpha = 1
                }
                c.setTransform(dpr, 0, 0, dpr, 0, 0)
            }
            between()
        },
        front(c, t) {
            const s = slide(t, near)
            if (s.p > 0) {
                c.setTransform(dpr, 0, 0, dpr, 0, s.off * dpr)
                paint(c, near)
                for (let i = 0; i < dN; i++) {
                    const spr = dRidge[i] ? ridge : hollow
                    if (!spr) continue
                    c.globalAlpha = dRidge[i] ? 0.35 : 0.3
                    c.drawImage(spr, dX[i] - dW[i] / 2, dY[i] - dH[i] / 2, dW[i], dH[i])
                }
                c.globalAlpha = 1
                c.fillStyle = nearForestCss
                c.fill(nearForest)
                c.fillStyle = firSnowCss
                c.fill(nearSnow)
                c.setTransform(dpr, 0, 0, dpr, 0, 0)
            }
            // The scrim under the text: a gradient, then solid to the edge.
            c.fillStyle = scrimGrad
            if (scrim.axis === "y") c.fillRect(0, scrim.from, w, scrim.full - scrim.from)
            else c.fillRect(scrim.from, 0, scrim.full - scrim.from, h)
            c.fillStyle = scrimSolid
            c.fillRect(scrim.rect.x, scrim.rect.y, scrim.rect.w, scrim.rect.h)
        },
        vignette(c) {
            c.fillStyle = vignette
            c.fillRect(0, 0, w, h)
        },
    }
}

/** The moon: a cream disc, lit from the upper left, with faint maria. */
function makeMoonSprite(pal: Palette): HTMLCanvasElement | null {
    const size = 160
    const o = offscreen(size, size)
    if (!o) return null
    const [el, g] = o
    const c = size / 2
    const r = c - 2
    g.beginPath()
    g.arc(c, c, r, 0, Math.PI * 2)
    g.closePath()
    const body = g.createRadialGradient(c - r * 0.3, c - r * 0.3, r * 0.1, c, c, r)
    body.addColorStop(0, rgba(pal.cream))
    body.addColorStop(0.7, rgba(mix(pal.cream, pal.bell, 0.12)))
    body.addColorStop(1, rgba(mix(pal.cream, pal.bell, 0.28)))
    g.fillStyle = body
    g.fill()
    g.save()
    g.clip()
    g.fillStyle = rgba(mix(pal.cream, pal.cool, 0.5), 0.22)
    for (const [mx, my, rx, ry] of [[0.62, 0.38, 0.22, 0.16], [0.42, 0.6, 0.18, 0.13], [0.7, 0.66, 0.12, 0.1], [0.34, 0.32, 0.1, 0.08]] as const) {
        g.beginPath()
        g.ellipse(size * mx, size * my, size * rx, size * ry, 0.4, 0, Math.PI * 2)
        g.fill()
    }
    g.restore()
    return el
}

/** A thin, soft cloud: overlapping flattened glows. */
function makeCloudSprite(c: RGB): HTMLCanvasElement | null {
    const W = 320
    const H = 64
    const o = offscreen(W, H)
    if (!o) return null
    const [el, g] = o
    const puffs = [[0.2, 0.55, 0.16], [0.35, 0.45, 0.2], [0.5, 0.5, 0.24], [0.66, 0.48, 0.19], [0.8, 0.56, 0.14], [0.42, 0.62, 0.15], [0.6, 0.62, 0.15]] as const
    for (const [px, py, pr] of puffs) {
        const R = W * pr
        g.save()
        g.translate(W * px, H * py)
        g.scale(1, (H * 0.42) / R)
        const grad = g.createRadialGradient(0, 0, 0, 0, 0, R)
        grad.addColorStop(0, rgba(c, 0.55))
        grad.addColorStop(1, rgba(c, 0))
        g.fillStyle = grad
        g.fillRect(-R, -R, R * 2, R * 2)
        g.restore()
    }
    return el
}
