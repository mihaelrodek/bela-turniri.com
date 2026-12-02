import type { HolidayLayout } from "./layout"
import { buildLand, type Land } from "./christmasLand"
import { buildTree, makeRaysSprite, makeStarSprite, type TreeArt } from "./christmasTree"
import {
    BLACK,
    clamp01,
    cue,
    easeOutCubic,
    glintSprite,
    glowSprite,
    mix,
    offscreen,
    progress,
    rgba,
    streakSprite,
    type Cue,
    type Palette,
    type RGB,
    type Scene,
} from "./sceneKit"

/* ──────────────────────────────────────────────────────────────────────────
   Christmas night (timing in `scenes.ts` → CHRISTMAS_TIMELINE).

   Composition, back to front:
     • the landscape (`christmasLand.ts`): coloured night sky, stars, moon,
       clouds, far and middle snowfields with fir forests, the village with
       lit windows and chimney smoke;
     • far and middle snowfall;
     • the near snowfield with its drifts and edge firs, then the text scrim;
     • a warm glow on the snow round the foot of the tree;
     • the tree (`christmasTree.ts`), revealed from the trunk up, its fairy
       lights switching on bulb by bulb, ornament glints, and the star:
       ignition burst, then a slow breathing glow with turning rays;
     • the near snowfall, a shooting star now and then, the vignette.

   Snowflakes carry a faint dark halo baked into their sprite, so the far
   layer stays visible against the pale snow as well as the dark sky.
   ────────────────────────────────────────────────────────────────────── */

const SNOW_PHONE = [26, 18, 9]
const SNOW_DESKTOP = [60, 40, 18]

export function christmasScene(pal: Palette, tl: readonly Cue[]): Scene {
    const C = {
        sky: cue(tl, "sky"),
        stars: cue(tl, "stars"),
        moon: cue(tl, "moon"),
        clouds: cue(tl, "clouds"),
        hills: cue(tl, "hills"),
        forest: cue(tl, "forest"),
        snow: cue(tl, "snow"),
        windows: cue(tl, "windows"),
        tree: cue(tl, "tree"),
        smoke: cue(tl, "smoke"),
        lights: cue(tl, "lights"),
        star: cue(tl, "star"),
        shooting: cue(tl, "shooting"),
    }

    // Sprites — once per scene.
    const flake = haloFlakeSprite(pal.cream, mix(pal.night, BLACK, 0.2))
    const warmGlow = glowSprite(pal.bell, 64)
    const streak = streakSprite(pal.cream)
    const BULB_COLORS: RGB[] = [pal.bell, pal.red, pal.cream, pal.leaf, pal.cool]
    const bulbGlows = BULB_COLORS.map((c) => glowSprite(c, 48, 0.22))
    const bulbCss = BULB_COLORS.map((c) => rgba(c))
    const bulbOff = rgba(BLACK, 0.45)
    const sparkCss = rgba(pal.cream)
    const ornamentGlint = glintSprite(pal.cream, 32)
    const starSprite = makeStarSprite(pal)
    const raysSprite = makeRaysSprite(pal)
    const SPARKS = 18
    const sparkDx = new Float32Array(SPARKS)
    const sparkDy = new Float32Array(SPARKS)
    for (let i = 0; i < SPARKS; i++) {
        const a = (i / SPARKS) * Math.PI * 2
        const v = 0.7 + ((i * 7) % 5) / 10
        sparkDx[i] = Math.cos(a) * v
        sparkDy[i] = Math.sin(a) * v
    }

    let w = 0
    let h = 0
    let dpr = 1
    let L: HolidayLayout | null = null
    let land: Land | null = null
    let tree: TreeArt | null = null

    // Snow.
    let fN = 0
    let fx = new Float32Array(0)
    let fy = new Float32Array(0)
    let fr = new Float32Array(0)
    let fvy = new Float32Array(0)
    let fph = new Float32Array(0)
    let famp = new Float32Array(0)
    let fsw = new Float32Array(0)
    let fa = new Float32Array(0)
    let farEnd = 0 // [0, farEnd) far + mid (behind the near field), the rest near

    // Shooting star.
    let shootAt = 0
    let shootAge = -1
    let shootX = 0
    let shootY = 0
    let shootVx = 0
    let shootVy = 0

    function buildSnow(phone: boolean) {
        const counts = phone ? SNOW_PHONE : SNOW_DESKTOP
        fN = counts[0] + counts[1] + counts[2]
        farEnd = counts[0] + counts[1]
        fx = new Float32Array(fN)
        fy = new Float32Array(fN)
        fr = new Float32Array(fN)
        fvy = new Float32Array(fN)
        fph = new Float32Array(fN)
        famp = new Float32Array(fN)
        fsw = new Float32Array(fN)
        fa = new Float32Array(fN)
        for (let i = 0; i < fN; i++) {
            const layer = i < counts[0] ? 0 : i < farEnd ? 1 : 2
            const j = Math.random()
            fx[i] = Math.random() * w
            fy[i] = Math.random() * h
            fr[i] = layer === 0 ? 1.6 + j : layer === 1 ? 2.6 + j * 1.6 : 5 + j * 3.5
            fvy[i] = layer === 0 ? 12 + j * 8 : layer === 1 ? 24 + j * 12 : 44 + j * 22
            fph[i] = Math.random() * Math.PI * 2
            famp[i] = layer === 0 ? 3 : layer === 1 ? 8 + j * 6 : 14 + j * 14
            fsw[i] = 0.5 + Math.random() * 0.7
            fa[i] = layer === 0 ? 0.55 + j * 0.2 : layer === 1 ? 0.7 + j * 0.2 : 0.8 + j * 0.2
        }
    }

    function drawSnow(ctx: CanvasRenderingContext2D, from: number, to: number, t: number, alpha: number) {
        if (!flake || alpha <= 0) return
        for (let i = from; i < to; i++) {
            const x = fx[i] + Math.sin(t * fsw[i] + fph[i]) * famp[i]
            const r = fr[i]
            ctx.globalAlpha = fa[i] * alpha
            ctx.drawImage(flake, x - r, fy[i] - r, r * 2, r * 2)
        }
        ctx.globalAlpha = 1
    }

    // The far/middle snowfall runs between the land's middle and near layers;
    // one stable callback (no closure per frame) reading these three.
    let farCtx: CanvasRenderingContext2D | null = null
    let farT = 0
    let farA = 0
    const drawFarSnow = () => {
        if (farCtx) drawSnow(farCtx, 0, farEnd, farT, farA)
    }

    function render(ctx: CanvasRenderingContext2D, t: number, moving: boolean) {
        if (!L || !land) return
        const snowA = moving ? easeOutCubic(progress(C.snow, t)) : 0
        farCtx = ctx
        farT = t
        farA = snowA
        land.back(ctx, t, moving, drawFarSnow)

        // Shooting star (in the sky, so behind the near field and the tree).
        if (moving && shootAge >= 0 && streak) {
            const k = shootAge / C.shooting.dur
            const ang = Math.atan2(shootVy, shootVx)
            const len = Math.min(w, h) * 0.22
            ctx.globalAlpha = Math.sin(Math.PI * Math.min(1, k))
            ctx.setTransform(Math.cos(ang) * dpr, Math.sin(ang) * dpr, -Math.sin(ang) * dpr, Math.cos(ang) * dpr, shootX * dpr, shootY * dpr)
            ctx.drawImage(streak, -len, -2, len, 4)
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx.globalAlpha = 1
        }

        land.front(ctx, t)

        const art = L.art
        const tp = easeOutCubic(progress(C.tree, t))
        const lp = progress(C.lights, t)

        // Warm light on the snow round the foot of the tree.
        if (warmGlow && tp > 0) {
            const gw = art.w * 1.9
            const gh = art.w * 0.42
            ctx.globalAlpha = 0.18 * tp + 0.32 * lp
            ctx.drawImage(warmGlow, art.x + art.w / 2 - gw / 2, L.ground - gh * 0.55, gw, gh)
            ctx.globalAlpha = 1
        }

        // The tree, revealed from the trunk up.
        if (tree && tp > 0) {
            const vh = art.h * tp
            const s = tree.scale
            ctx.drawImage(tree.bitmap, 0, (art.h - vh) * s, art.w * s, vh * s, art.x, art.y + art.h - vh, art.w, vh)
        }

        if (tree) {
            // Fairy lights: on one by one, then twinkling out of phase.
            const b = tree.bulbs
            for (let i = 0; i < b.n; i++) {
                const on = clamp01((t - b.at[i]) / 0.12)
                const x = art.x + b.x[i]
                const y = art.y + b.y[i]
                ctx.globalAlpha = 1
                ctx.fillStyle = on > 0 ? bulbCss[b.col[i]] : bulbOff
                if (on <= 0) {
                    if (tp >= 1) ctx.fillRect(x - b.r * 0.6, y - b.r * 0.6, b.r * 1.2, b.r * 1.2)
                    continue
                }
                const tw = moving ? 0.7 + 0.3 * Math.sin(t * 2.4 + b.ph[i]) : 0.9
                const glow = bulbGlows[b.col[i]]
                if (glow) {
                    const gs = b.r * 7
                    ctx.globalAlpha = on * tw * 0.8
                    ctx.drawImage(glow, x - gs / 2, y - gs / 2, gs, gs)
                }
                ctx.globalAlpha = on
                ctx.beginPath()
                ctx.arc(x, y, b.r * 0.75, 0, Math.PI * 2)
                ctx.fill()
            }
            ctx.globalAlpha = 1

            // Ornaments catching the light now and then.
            const o = tree.ornaments
            if (moving && ornamentGlint && tp >= 1) {
                for (let i = 0; i < o.n; i++) {
                    const c = (t + o.ph[i]) % 4.5
                    if (c > 0.6) continue
                    const s = Math.sin((c / 0.6) * Math.PI)
                    const gs = o.r * 3.2 * s
                    ctx.globalAlpha = s
                    ctx.drawImage(ornamentGlint, art.x + o.x[i] - gs / 2, art.y + o.y[i] - gs / 2, gs, gs)
                }
                ctx.globalAlpha = 1
            }

            // The star: unlit once the tree is up, then the ignition, then breathing.
            const { x: starX, y: starY, r: starR } = tree.star
            const sp = progress(C.star, t)
            if (tp >= 1 && starSprite) {
                if (sp > 0) {
                    const breath = moving ? 0.5 + 0.5 * Math.sin((t - C.star.start) * 1.4) : 0.6
                    if (raysSprite) {
                        const rs = starR * (9 + breath * 1.5) * easeOutCubic(sp)
                        const ang = moving ? t * 0.05 : 0.2
                        ctx.globalAlpha = (0.3 + breath * 0.15) * sp
                        ctx.setTransform(Math.cos(ang) * dpr, Math.sin(ang) * dpr, -Math.sin(ang) * dpr, Math.cos(ang) * dpr, starX * dpr, starY * dpr)
                        ctx.drawImage(raysSprite, -rs / 2, -rs / 2, rs, rs)
                        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
                    }
                    if (warmGlow) {
                        const gs = starR * (5 + breath * 1.2)
                        ctx.globalAlpha = (0.55 + breath * 0.25) * sp
                        ctx.drawImage(warmGlow, starX - gs / 2, starY - gs / 2, gs, gs)
                    }
                    // Ignition: a quick flash ring and sparks.
                    const age = t - C.star.start
                    if (moving && age < 0.9 && warmGlow) {
                        const k = age / 0.9
                        const fs = starR * (4 + k * 16)
                        ctx.globalAlpha = (1 - k) * 0.9
                        ctx.drawImage(warmGlow, starX - fs / 2, starY - fs / 2, fs, fs)
                        ctx.fillStyle = sparkCss
                        const dist = starR * (1 + easeOutCubic(k) * 5)
                        ctx.globalAlpha = 1 - k
                        for (let i = 0; i < SPARKS; i++) {
                            ctx.fillRect(starX + sparkDx[i] * dist - 1.2, starY + sparkDy[i] * dist - 1.2, 2.4, 2.4)
                        }
                    }
                }
                ctx.globalAlpha = sp > 0 ? 1 : 0.35
                const ss = starR * 2.4
                ctx.drawImage(starSprite, starX - ss / 2, starY - ss / 2, ss, ss)
                ctx.globalAlpha = 1
            }
        }

        if (moving) drawSnow(ctx, farEnd, fN, t, snowA)
        land.vignette(ctx)
    }

    return {
        resize(ctx, nw, nh, ndpr, lay) {
            w = nw
            h = nh
            dpr = ndpr
            L = lay
            land = buildLand(ctx, pal, C, lay, w, h, dpr)
            tree = buildTree(pal, lay, dpr, C.lights, BULB_COLORS.length)
            buildSnow(w < 768)
            shootAt = Math.max(shootAt, C.shooting.start)
        },
        frame(ctx, dt, t) {
            for (let i = 0; i < fN; i++) {
                fy[i] += fvy[i] * dt
                if (fy[i] > h + 10) {
                    fy[i] = -10
                    fx[i] = Math.random() * w
                }
            }
            if (shootAge >= 0) {
                shootAge += dt
                shootX += shootVx * dt
                shootY += shootVy * dt
                if (shootAge > C.shooting.dur) shootAge = -1
            } else if (t >= shootAt) {
                shootAge = 0
                shootX = w * (0.35 + Math.random() * 0.6)
                shootY = h * (0.04 + Math.random() * 0.16)
                const speed = Math.max(w, h) * 0.9
                shootVx = -speed * 0.82
                shootVy = speed * 0.4
                shootAt = t + 5 + Math.random() * 4
            }
            render(ctx, t, true)
        },
        still(ctx) {
            render(ctx, 99, false)
        },
    }
}

/** A snowflake that reads on dark sky AND pale snow: a bright soft core
 *  inside a faint dark halo. */
function haloFlakeSprite(core: RGB, halo: RGB): HTMLCanvasElement | null {
    const size = 48
    const o = offscreen(size, size)
    if (!o) return null
    const [el, g] = o
    const c = size / 2
    const grad = g.createRadialGradient(c, c, 0, c, c, c)
    grad.addColorStop(0, rgba(core, 1))
    grad.addColorStop(0.32, rgba(core, 0.85))
    grad.addColorStop(0.5, rgba(halo, 0.22))
    grad.addColorStop(1, rgba(halo, 0))
    g.fillStyle = grad
    g.fillRect(0, 0, size, size)
    return el
}
