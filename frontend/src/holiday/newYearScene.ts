import { fallingCards } from "./fallingCards"
import {
    BLACK,
    cue,
    easeOutCubic,
    glowSprite,
    makeSky,
    mix,
    offscreen,
    progress,
    rgba,
    seeded,
    type Cue,
    type Palette,
    type RGB,
    type Scene,
    type Sky,
} from "./sceneKit"

/* ──────────────────────────────────────────────────────────────────────────
   New Year's night (timing in `scenes.ts` → NEW_YEAR_TIMELINE).

   Back to front: night sky · the soft flash each explosion throws on it ·
   fireworks — a rocket climbs with a fading trail, slows, and bursts into
   one of four kinds: PEONY (a full sphere), RING (a tilted circle), WILLOW
   (gold, slow, long drooping trails) or CRACKLE (a sphere whose sparks end
   in a flicker); at most four alive · a town silhouette with a few lit
   windows · confetti: two cannons fire from the bottom corners towards the
   middle (velocity, gravity, air drag, then a fluttering fall), then a
   light steady fall from the top; rectangles, ribbons and dots · the
   game's own mađarice tumbling among them (`fallingCards.ts`), far ones
   behind the confetti and near ones in front.

   The year numerals themselves are DOM text (heading font) driven by
   `HolidayOverlay` from the same timeline.

   Performance: all particles live in typed arrays sized on resize (pools,
   reused — nothing allocated per frame); the silhouette and each card face
   are offscreen bitmaps; glows are sprites; sparks are drawn as one path
   per burst.
   ────────────────────────────────────────────────────────────────────── */

const SHELLS = 4
const TRAIL = 10

interface BurstKind {
    /** Share of the per-shell particle budget. */
    count: number
    speed: number
    drag: number
    grav: number
    life: number
    /** Streak length, as seconds of velocity. */
    trail: number
}

const PEONY = 0
const RING = 1
const WILLOW = 2
const CRACKLE = 3
const KINDS: readonly BurstKind[] = [
    { count: 1, speed: 200, drag: 1.5, grav: 80, life: 1.6, trail: 0.05 },
    { count: 0.7, speed: 185, drag: 1.3, grav: 60, life: 1.4, trail: 0.045 },
    { count: 1, speed: 125, drag: 0.9, grav: 42, life: 2.6, trail: 0.2 },
    { count: 0.85, speed: 175, drag: 1.6, grav: 80, life: 1.5, trail: 0.04 },
]

export function newYearScene(pal: Palette, tl: readonly Cue[]): Scene {
    const C = {
        sky: cue(tl, "sky"),
        skyline: cue(tl, "skyline"),
        cannons: cue(tl, "cannons"),
        rockets: cue(tl, "rockets"),
        drift: cue(tl, "drift"),
        calm: cue(tl, "calm"),
    }

    const SPARK: RGB[] = [pal.bell, pal.cream, pal.leaf, pal.fresh, pal.red, pal.cool]
    const sparkCss = SPARK.map((c) => rgba(c))
    const sparkGlow = SPARK.map((c) => glowSprite(c, 64, 0.1))
    const headGlow = glowSprite(mix(pal.bell, pal.cream, 0.6), 32, 0.3)
    const creamCss = rgba(pal.cream)
    const trailCss = rgba(mix(pal.bell, pal.cream, 0.4))
    const CONFETTI: RGB[] = [pal.bell, pal.acorn, pal.cream, pal.leaf, pal.fresh, pal.red, pal.cool]
    const confettiCss = CONFETTI.map((c) => rgba(c))
    const cards = fallingCards()
    /** Cards at least this deep fall in FRONT of the confetti. */
    const NEAR_CARDS = 0.6
    /** Reduced motion: the frozen bursts are built once per resize. */
    let stillBuilt = false

    let w = 0
    let h = 0
    let dpr = 1
    let phone = false
    let sky: Sky | null = null
    let skyline: HTMLCanvasElement | null = null
    let skylineScale = 1
    let skylineH = 0
    let sc = 1

    // Shells (rocket → burst).
    let pMax = 0
    const sState = new Uint8Array(SHELLS) // 0 idle, 1 rocket, 2 burst
    const sX = new Float32Array(SHELLS)
    const sY = new Float32Array(SHELLS)
    const sVx = new Float32Array(SHELLS)
    const sVy = new Float32Array(SHELLS)
    const sAge = new Float32Array(SHELLS)
    const sKind = new Uint8Array(SHELLS)
    const sCol = new Uint8Array(SHELLS)
    const sN = new Uint16Array(SHELLS)
    const sFlash = new Float32Array(SHELLS)
    const trX = new Float32Array(SHELLS * TRAIL)
    const trY = new Float32Array(SHELLS * TRAIL)
    const trHead = new Uint8Array(SHELLS)
    const trN = new Uint8Array(SHELLS)
    let px = new Float32Array(0)
    let py = new Float32Array(0)
    let pvx = new Float32Array(0)
    let pvy = new Float32Array(0)
    let nextRocket = 0
    /** Timeline time of the last frame, so a resize mid-show does not replay the cannons. */
    let lastT = -1

    // Confetti.
    let cN = 0
    let steadyN = 0
    let cannonN = 0
    let qx = new Float32Array(0)
    let qy = new Float32Array(0)
    let qvx = new Float32Array(0)
    let qvy = new Float32Array(0)
    let qrot = new Float32Array(0)
    let qvr = new Float32Array(0)
    let qflip = new Float32Array(0)
    let qvf = new Float32Array(0)
    let qsz = new Float32Array(0)
    let qfall = new Float32Array(0)
    let qsway = new Float32Array(0)
    let qshape = new Uint8Array(0)
    let qcol = new Uint8Array(0)
    let qact = new Uint8Array(0)
    let qkind = new Uint8Array(0) // 0 steady, 1 cannon
    let fired = false
    let drifting = false

    const rand = (a: number, b: number) => a + Math.random() * (b - a)

    function buildSkyline() {
        skylineH = Math.max(70, Math.min(160, h * 0.17))
        skylineScale = Math.min(dpr, 1.5)
        const o = offscreen(w * skylineScale, skylineH * skylineScale)
        if (!o) {
            skyline = null
            return
        }
        const [el, g] = o
        skyline = el
        g.scale(skylineScale, skylineScale)
        const rnd = seeded(2027)
        const k = Math.max(0.6, Math.min(1.2, h / 900))
        const sh = skylineH
        const silhouette = rgba(mix(pal.night, BLACK, 0.35))
        g.fillStyle = silhouette
        // A low hill the town sits on.
        g.beginPath()
        g.moveTo(0, sh)
        for (let x = 0; x <= w + 12; x += 12) g.lineTo(x, sh * 0.72 + Math.sin(x * 0.008 + 1.1) * sh * 0.06)
        g.lineTo(w + 12, sh)
        g.closePath()
        g.fill()
        const windowsLit: number[] = []
        let x = rnd() * 20 * k
        while (x < w) {
            const bw = (16 + rnd() * 30) * k
            const bh = sh * (0.25 + rnd() * 0.5)
            const base = sh * 0.76
            g.fillStyle = silhouette
            g.fillRect(x, base - bh, bw, bh + sh * 0.3)
            const r = rnd()
            if (r < 0.18) {
                g.beginPath()
                g.moveTo(x - 1, base - bh)
                g.lineTo(x + bw / 2, base - bh - bw * 0.6)
                g.lineTo(x + bw + 1, base - bh)
                g.closePath()
                g.fill()
            } else if (r < 0.26) {
                g.fillRect(x + bw / 2 - 0.75, base - bh - 14 * k, 1.5, 14 * k)
            }
            const cols = Math.max(1, Math.floor(bw / (7 * k)))
            const rows = Math.max(1, Math.floor(bh / (9 * k)))
            for (let i = 0; i < cols; i++) {
                for (let j = 0; j < rows; j++) {
                    if (rnd() < 0.16) windowsLit.push(x + 3 * k + i * 7 * k, base - bh + 4 * k + j * 9 * k)
                }
            }
            x += bw + (rnd() < 0.3 ? rnd() * 24 * k : 0)
        }
        for (let i = 0; i < windowsLit.length; i += 2) {
            g.fillStyle = rgba(i % 6 === 0 ? mix(pal.bell, pal.red, 0.4) : pal.bell, 0.45 + rnd() * 0.45)
            g.fillRect(windowsLit[i], windowsLit[i + 1], 2.6 * k, 3.4 * k)
        }
    }

    function buildPools() {
        pMax = phone ? 60 : 100
        px = new Float32Array(SHELLS * pMax)
        py = new Float32Array(SHELLS * pMax)
        pvx = new Float32Array(SHELLS * pMax)
        pvy = new Float32Array(SHELLS * pMax)
        sState.fill(0)

        cannonN = phone ? 60 : 120
        steadyN = phone ? 30 : 60
        cN = steadyN + cannonN * 2
        qx = new Float32Array(cN)
        qy = new Float32Array(cN)
        qvx = new Float32Array(cN)
        qvy = new Float32Array(cN)
        qrot = new Float32Array(cN)
        qvr = new Float32Array(cN)
        qflip = new Float32Array(cN)
        qvf = new Float32Array(cN)
        qsz = new Float32Array(cN)
        qfall = new Float32Array(cN)
        qsway = new Float32Array(cN)
        qshape = new Uint8Array(cN)
        qcol = new Uint8Array(cN)
        qact = new Uint8Array(cN)
        qkind = new Uint8Array(cN)
        const fallK = h / 800
        for (let i = 0; i < cN; i++) {
            const kind = i < steadyN ? 0 : 1
            qkind[i] = kind
            qshape[i] = Math.random() < 0.5 ? 0 : Math.random() < 0.55 ? 1 : 2
            qcol[i] = Math.floor(Math.random() * CONFETTI.length)
            qsz[i] = rand(6, 11)
            qfall[i] = rand(55, 115) * fallK
            qsway[i] = rand(14, 34)
            qrot[i] = Math.random() * Math.PI * 2
            qvr[i] = rand(-3, 3)
            qflip[i] = Math.random() * Math.PI * 2
            qvf[i] = rand(3, 8)
        }
        fired = false
        drifting = false
    }

    function fireCannons() {
        fired = true
        for (let i = steadyN; i < steadyN + cannonN * 2; i++) {
            const left = i < steadyN + cannonN
            const theta = rand(0.18, 0.78) // from vertical, towards the middle
            const v = rand(0.75, 1.35) * h * 1.15
            qx[i] = left ? rand(-6, 10) : w - rand(-6, 10)
            qy[i] = h + rand(0, 12)
            qvx[i] = Math.sin(theta) * v * (left ? 1 : -1)
            qvy[i] = -Math.cos(theta) * v
            qact[i] = 1
        }
    }

    function startDrift() {
        drifting = true
        cards.start()
        for (let i = 0; i < cN; i++) {
            if (qkind[i] === 1) continue
            qx[i] = Math.random() * w
            qy[i] = -20 - Math.random() * h * 0.9
            qvx[i] = 0
            qvy[i] = qfall[i]
            qact[i] = 1
        }
    }

    function launch(s: number) {
        sState[s] = 1
        sX[s] = w * rand(0.12, 0.88)
        sY[s] = h + 6
        const ty = h * rand(0.1, 0.4)
        const G = h * 0.5
        sVy[s] = -Math.sqrt(2 * G * (sY[s] - ty))
        sVx[s] = rand(-1, 1) * w * 0.02
        sAge[s] = 0
        trHead[s] = 0
        trN[s] = 0
        const r = Math.random()
        sKind[s] = r < 0.36 ? PEONY : r < 0.58 ? RING : r < 0.8 ? WILLOW : CRACKLE
    }

    function explode(s: number) {
        const kind = KINDS[sKind[s]]
        sState[s] = 2
        sAge[s] = 0
        sFlash[s] = 1
        sCol[s] = sKind[s] === WILLOW ? 0 : sKind[s] === CRACKLE ? 1 : Math.floor(Math.random() * SPARK.length)
        const n = Math.round(pMax * kind.count)
        sN[s] = n
        const base = s * pMax
        const tilt = Math.random() * Math.PI
        const ct = Math.cos(tilt)
        const st = Math.sin(tilt)
        for (let i = 0; i < n; i++) {
            const j = base + i
            let vx: number
            let vy: number
            if (sKind[s] === RING) {
                const a = (i / n) * Math.PI * 2
                const ex = Math.cos(a) * kind.speed * sc
                const ey = Math.sin(a) * kind.speed * sc * 0.5
                vx = ex * ct - ey * st
                vy = ex * st + ey * ct
            } else {
                const a = Math.random() * Math.PI * 2
                const v = kind.speed * sc * (0.45 + 0.55 * Math.sqrt(Math.random()))
                vx = Math.cos(a) * v
                vy = Math.sin(a) * v
            }
            px[j] = sX[s]
            py[j] = sY[s]
            pvx[j] = vx
            pvy[j] = vy
        }
    }

    function stepShells(dt: number) {
        const G = h * 0.5
        for (let s = 0; s < SHELLS; s++) {
            if (sState[s] === 1) {
                sVy[s] += G * dt
                sX[s] += sVx[s] * dt
                sY[s] += sVy[s] * dt
                const slot = s * TRAIL + trHead[s]
                trX[slot] = sX[s]
                trY[slot] = sY[s]
                trHead[s] = (trHead[s] + 1) % TRAIL
                if (trN[s] < TRAIL) trN[s]++
                if (sVy[s] >= -G * 0.08) explode(s)
            } else if (sState[s] === 2) {
                const kind = KINDS[sKind[s]]
                sAge[s] += dt
                sFlash[s] *= Math.exp(-5 * dt)
                const f = Math.exp(-kind.drag * dt)
                const base = s * pMax
                for (let i = 0; i < sN[s]; i++) {
                    const j = base + i
                    pvx[j] *= f
                    pvy[j] = pvy[j] * f + kind.grav * sc * dt
                    px[j] += pvx[j] * dt
                    py[j] += pvy[j] * dt
                }
                if (sAge[s] >= kind.life) sState[s] = 0
            }
        }
    }

    function stepConfetti(dt: number) {
        const g = h * 0.9
        const drag = Math.exp(-2.2 * dt)
        const slow = Math.exp(-1 * dt)
        for (let i = 0; i < cN; i++) {
            if (!qact[i]) continue
            if (qkind[i] === 1) {
                qvx[i] *= drag
                qvy[i] = qvy[i] * drag + g * dt
                if (qvy[i] > qfall[i]) qvy[i] = qfall[i]
            } else {
                qvx[i] *= slow
                qvy[i] = qfall[i]
            }
            qflip[i] += qvf[i] * dt
            qrot[i] += qvr[i] * dt
            qx[i] += (qvx[i] + Math.sin(qflip[i]) * qsway[i]) * dt
            qy[i] += qvy[i] * dt
            if (qy[i] > h + 30) {
                if (qkind[i] === 1) {
                    qact[i] = 0
                } else {
                    qy[i] = -20 - Math.random() * 40
                    qx[i] = Math.random() * w
                }
            }
        }
    }

    function render(ctx: CanvasRenderingContext2D, t: number, moving: boolean) {
        if (!sky) return
        ctx.clearRect(0, 0, w, h)
        sky.back(ctx, easeOutCubic(progress(C.sky, t)))

        ctx.globalCompositeOperation = "lighter"
        // The flash each burst throws on the sky.
        const flashSize = Math.max(w, h) * 0.9
        for (let s = 0; s < SHELLS; s++) {
            if (sState[s] !== 2 || sFlash[s] < 0.02) continue
            const glow = sparkGlow[sCol[s]]
            if (!glow) continue
            ctx.globalAlpha = 0.2 * sFlash[s]
            ctx.drawImage(glow, sX[s] - flashSize / 2, sY[s] - flashSize / 2, flashSize, flashSize)
        }
        // Bursts: one path per shell.
        ctx.lineCap = "round"
        ctx.lineWidth = phone ? 1.5 : 1.8
        for (let s = 0; s < SHELLS; s++) {
            if (sState[s] !== 2) continue
            const kind = KINDS[sKind[s]]
            const k = sAge[s] / kind.life
            const base = s * pMax
            if (sKind[s] === CRACKLE && k > 0.55) {
                ctx.fillStyle = creamCss
                for (let i = 0; i < sN[s]; i++) {
                    ctx.globalAlpha = moving ? Math.random() * (1 - k) * 2 : 0.6
                    ctx.fillRect(px[base + i] - 1, py[base + i] - 1, 2, 2)
                }
                continue
            }
            ctx.globalAlpha = Math.max(0, 1 - k * k)
            ctx.strokeStyle = sparkCss[sCol[s]]
            ctx.beginPath()
            for (let i = 0; i < sN[s]; i++) {
                const j = base + i
                ctx.moveTo(px[j] - pvx[j] * kind.trail, py[j] - pvy[j] * kind.trail)
                ctx.lineTo(px[j], py[j])
            }
            ctx.stroke()
        }
        // Rockets with their fading trails.
        if (moving) {
            ctx.strokeStyle = trailCss
            ctx.lineWidth = 2
            for (let s = 0; s < SHELLS; s++) {
                if (sState[s] !== 1) continue
                const n = trN[s]
                for (let i = 1; i < n; i++) {
                    const a = (trHead[s] - n + i - 1 + TRAIL * 2) % TRAIL
                    const b = (a + 1) % TRAIL
                    ctx.globalAlpha = (i / n) * 0.8
                    ctx.beginPath()
                    ctx.moveTo(trX[s * TRAIL + a], trY[s * TRAIL + a])
                    ctx.lineTo(trX[s * TRAIL + b], trY[s * TRAIL + b])
                    ctx.stroke()
                }
                if (headGlow) {
                    ctx.globalAlpha = 1
                    ctx.drawImage(headGlow, sX[s] - 8, sY[s] - 8, 16, 16)
                }
            }
        }
        ctx.globalCompositeOperation = "source-over"
        ctx.globalAlpha = 1

        // The town, sliding up.
        if (skyline) {
            const p = easeOutCubic(progress(C.skyline, t))
            const y = h - skylineH + (1 - p) * skylineH
            ctx.drawImage(skyline, 0, y, w, skylineH)
        }

        // Far cards, the confetti, then the near cards.
        if (moving) {
            cards.draw(ctx, dpr, 0, NEAR_CARDS)
            for (let i = 0; i < cN; i++) {
                if (!qact[i]) continue
                const cos = Math.cos(qrot[i])
                const sin = Math.sin(qrot[i])
                const fs = Math.cos(qflip[i])
                ctx.setTransform(cos * dpr, sin * dpr, -sin * fs * dpr, cos * fs * dpr, qx[i] * dpr, qy[i] * dpr)
                ctx.globalAlpha = 0.7 + 0.3 * Math.abs(fs)
                const sz = qsz[i]
                const shape = qshape[i]
                ctx.fillStyle = confettiCss[qcol[i]]
                if (shape === 0) ctx.fillRect(-sz / 2, -sz * 0.3, sz, sz * 0.6)
                else if (shape === 1) ctx.fillRect(-sz * 0.14, -sz * 1.1, sz * 0.28, sz * 2.2)
                else {
                    ctx.beginPath()
                    ctx.arc(0, 0, sz * 0.38, 0, Math.PI * 2)
                    ctx.fill()
                }
            }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx.globalAlpha = 1
            cards.draw(ctx, dpr, NEAR_CARDS, 2)
        } else {
            cards.still(ctx, dpr)
        }

        sky.vignette(ctx)
    }

    return {
        resize(ctx, nw, nh, ndpr) {
            w = nw
            h = nh
            dpr = ndpr
            phone = w < 768
            sc = Math.max(0.55, Math.min(1.3, Math.min(w, h) / 700))
            sky = makeSky(ctx, pal, w, h, h - Math.max(70, Math.min(160, h * 0.17)) * 0.4)
            buildSkyline()
            buildPools()
            cards.resize(w, h, dpr)
            stillBuilt = false
            nextRocket = Math.max(lastT, C.rockets.start)
            if (lastT >= C.cannons.start) fired = true
            if (lastT >= C.drift.start) startDrift()
        },
        frame(ctx, dt, t) {
            lastT = t
            if (!fired && t >= C.cannons.start) fireCannons()
            if (!drifting && t >= C.drift.start) startDrift()
            if (t >= nextRocket) {
                let free = -1
                for (let s = 0; s < SHELLS; s++) {
                    if (sState[s] === 0) {
                        free = s
                        break
                    }
                }
                if (free >= 0) {
                    launch(free)
                    nextRocket = t + (t >= C.calm.start ? rand(1.1, 1.8) : rand(0.6, 1.1))
                } else {
                    nextRocket = t + 0.1
                }
            }
            stepShells(dt)
            stepConfetti(dt)
            cards.step(dt)
            render(ctx, t, true)
        },
        still(ctx) {
            // Three bursts frozen mid-bloom, a few cards; no rockets, no
            // confetti. Built once per resize, so a repaint (a card face that
            // just decoded) shows the same frame.
            if (!stillBuilt) {
                stillBuilt = true
                const spots = [[0.2, 0.2, PEONY], [0.8, 0.24, RING], [0.52, 0.1, WILLOW]] as const
                for (let s = 0; s < spots.length; s++) {
                    sX[s] = w * spots[s][0]
                    sY[s] = h * spots[s][1]
                    sKind[s] = spots[s][2]
                    explode(s)
                }
                for (let i = 0; i < 10; i++) stepShells(0.05)
                for (let s = 0; s < SHELLS; s++) sFlash[s] = 0
            }
            render(ctx, 99, false)
        },
        onAssetReady(cb) {
            cards.onReady(cb)
        },
    }
}
