import { useEffect, useRef } from "react"
import { useColorMode } from "../color-mode-hooks"
import { useTableReducedMotion } from "../game/hooks/usePrefersReducedMotion"

/* ──────────────────────────────────────────────────────────────────────────
   SnowOverlay — falling snow for winter mode (2026-11-26).

   ONE fixed canvas, one rAF loop, no per-flake DOM, no CSS filter / backdrop
   filter (iOS WebView shimmer). Mounted only while winter mode is on
   (`WinterSnow.tsx`), so off = no canvas, no listeners, no loop.

   LAYER (2026-12-01, owner: "na mobitelu se ne vide pahuljice") — the snow
   falls IN FRONT of the page. Behind it (z-index 0, the first version) it
   only showed through the gaps between panels, and a phone has no gaps: the
   cards span the whole column. So the canvas sits at `Z_FRONT`, above page
   content, sticky bars and the tab bar, and BELOW Chakra's overlay layers
   (modal 1400, popover 1500, toast 1700), so a dialog, sheet, menu or toast
   is never snowed on. `pointer-events: none`, `aria-hidden`.

   The one exception is a game room (`/igra/soba/…`): flakes drifting across
   the hand and the trick would get in the way of play, so there the canvas
   drops back to z-index 0 and shows only around the table, behind the
   cards. The path is re-read about once a second inside the loop that is
   already running — no router subscription, the canvas is mounted above it.

   LOOK (2026-12-01, owner: "izgleda više kao točke nego pravi snijeg") —
   hard discs read as dots, so nothing is drawn as an `arc` any more. Two
   sprites are painted ONCE per theme into small offscreen canvases and then
   stamped with `drawImage`:
     • a soft tuft (radial gradient, no edge) for the far and middle snow;
     • a six-armed crystal with side branches for the near flakes, which
       are bigger, fewer, and turn slowly as they fall.
   Depth does the rest: far flakes are small, dim and slow, near ones large,
   brighter and faster, and each sways on its own period, so the fall has
   parallax instead of a flat sheet of points.

   Counts: ≤ 44 flakes on phones, ≤ 110 on desktop; dpr capped at 2. Light
   theme tints flakes blue-grey (white would vanish), dark theme uses white.
   Reduced motion (OS or the game's "Smanji animacije"): one static sprinkle,
   redrawn only on resize / theme change, no rAF.
   ────────────────────────────────────────────────────────────────────── */

interface Flakes {
    x: Float32Array
    y: Float32Array
    /** Drawn radius in css px. */
    r: Float32Array
    vy: Float32Array
    /** Sway phase, amplitude (px) and angular speed (rad/ms). */
    ph: Float32Array
    amp: Float32Array
    sw: Float32Array
    a: Float32Array
    /** Rotation and its speed (rad/s); only crystals use them. */
    rot: Float32Array
    vr: Float32Array
    /** 1 = crystal sprite, 0 = soft tuft. */
    crystal: Uint8Array
}

/** Roughly one flake in seven is a near crystal. */
const CRYSTAL_SHARE = 0.14

function makeFlakes(n: number, w: number, h: number): Flakes {
    const f: Flakes = {
        x: new Float32Array(n), y: new Float32Array(n), r: new Float32Array(n),
        vy: new Float32Array(n), ph: new Float32Array(n), amp: new Float32Array(n),
        sw: new Float32Array(n), a: new Float32Array(n), rot: new Float32Array(n),
        vr: new Float32Array(n), crystal: new Uint8Array(n),
    }
    for (let i = 0; i < n; i++) {
        const near = i < Math.round(n * CRYSTAL_SHARE)
        // Squared: most of the soft snow is far away, a few tufts come close.
        const depth = near ? 0.75 + Math.random() * 0.25 : Math.random() ** 2 * 0.8
        f.crystal[i] = near ? 1 : 0
        f.x[i] = Math.random() * w
        f.y[i] = Math.random() * h
        f.r[i] = near ? 6 + Math.random() * 5 : 2 + depth * 5.5
        f.vy[i] = 16 + depth * 42 // px per second
        f.ph[i] = Math.random() * Math.PI * 2
        f.amp[i] = 6 + depth * 22
        f.sw[i] = 0.0003 + Math.random() * 0.0006
        f.a[i] = near ? 0.55 + Math.random() * 0.3 : 0.3 + depth * 0.6
        f.rot[i] = Math.random() * Math.PI * 2
        f.vr[i] = (Math.random() - 0.5) * 0.9
    }
    return f
}

/** Above page content and sticky chrome, below Chakra's modal layers (1400+). */
const Z_FRONT = "1200"

/** Sprite edge in device px; flakes are scaled down from it, never up. */
const SPRITE = 64

function sprite(paint: (ctx: CanvasRenderingContext2D, c: number) => void): HTMLCanvasElement | null {
    const el = document.createElement("canvas")
    el.width = SPRITE
    el.height = SPRITE
    const ctx = el.getContext("2d")
    if (!ctx) return null
    paint(ctx, SPRITE / 2)
    return el
}

/** A tuft of snow: dense in the middle, gone by the rim — no outline at all. */
function tuftSprite(rgb: string): HTMLCanvasElement | null {
    return sprite((ctx, c) => {
        const g = ctx.createRadialGradient(c, c, 0, c, c, c)
        g.addColorStop(0, `rgba(${rgb},1)`)
        g.addColorStop(0.35, `rgba(${rgb},0.75)`)
        g.addColorStop(0.7, `rgba(${rgb},0.22)`)
        g.addColorStop(1, `rgba(${rgb},0)`)
        ctx.fillStyle = g
        ctx.fillRect(0, 0, SPRITE, SPRITE)
    })
}

/** A six-armed crystal: each arm carries two pairs of side branches. */
function crystalSprite(rgb: string): HTMLCanvasElement | null {
    return sprite((ctx, c) => {
        const arm = c - 4
        ctx.strokeStyle = `rgba(${rgb},1)`
        ctx.lineCap = "round"
        ctx.translate(c, c)
        for (let k = 0; k < 6; k++) {
            ctx.lineWidth = 3.4
            ctx.beginPath()
            ctx.moveTo(0, 0)
            ctx.lineTo(0, -arm)
            ctx.stroke()
            ctx.lineWidth = 2.6
            for (const [at, len] of [[0.45, 0.3], [0.72, 0.2]] as const) {
                const y = -arm * at
                const d = arm * len
                ctx.beginPath()
                ctx.moveTo(-d * 0.8, y - d * 0.62)
                ctx.lineTo(0, y)
                ctx.lineTo(d * 0.8, y - d * 0.62)
                ctx.stroke()
            }
            ctx.rotate(Math.PI / 3)
        }
        ctx.fillStyle = `rgba(${rgb},1)`
        ctx.beginPath()
        ctx.arc(0, 0, 3.4, 0, Math.PI * 2)
        ctx.fill()
    })
}

export default function SnowOverlay() {
    const ref = useRef<HTMLCanvasElement | null>(null)
    const reduced = useTableReducedMotion()
    const { colorMode } = useColorMode()
    const dark = colorMode === "dark"

    useEffect(() => {
        const canvas = ref.current
        const ctx = canvas?.getContext("2d")
        if (!canvas || !ctx) return
        const rgb = dark ? "255,255,255" : "104,136,172"
        // The snow now falls over text. White on a dark page stays light;
        // the blue-grey of the light theme reads as ink blots on a cream
        // row at full strength (2026-12-01, owner's list screenshot).
        const strength = dark ? 1 : 0.55
        let w = 0
        let h = 0
        let dpr = 1
        let flakes = makeFlakes(0, 0, 0)
        let raf = 0
        let last = 0

        const tuft = tuftSprite(rgb)
        const crystal = crystalSprite(rgb)
        if (!tuft || !crystal) return

        const count = () => {
            const n = window.innerWidth < 768 ? 44 : 110
            return reduced ? Math.round(n * 0.6) : n
        }
        const draw = (t: number) => {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx.clearRect(0, 0, w, h)
            for (let i = 0; i < flakes.x.length; i++) {
                const x = flakes.x[i] + Math.sin(t * flakes.sw[i] + flakes.ph[i]) * flakes.amp[i]
                const y = flakes.y[i]
                const r = flakes.r[i]
                ctx.globalAlpha = flakes.a[i] * strength
                if (flakes.crystal[i]) {
                    const cos = Math.cos(flakes.rot[i]) * dpr
                    const sin = Math.sin(flakes.rot[i]) * dpr
                    ctx.setTransform(cos, sin, -sin, cos, x * dpr, y * dpr)
                    ctx.drawImage(crystal, -r, -r, r * 2, r * 2)
                    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
                } else {
                    ctx.drawImage(tuft, x - r, y - r, r * 2, r * 2)
                }
            }
            ctx.globalAlpha = 1
        }
        const resize = () => {
            dpr = Math.min(window.devicePixelRatio || 1, 2)
            w = window.innerWidth
            h = window.innerHeight
            canvas.width = Math.round(w * dpr)
            canvas.height = Math.round(h * dpr)
            flakes = makeFlakes(count(), w, h)
            if (reduced) draw(0)
        }
        // In front of the page everywhere except a game room (see LAYER).
        let layerCheckedAt = -Infinity
        const syncLayer = (now: number) => {
            if (now - layerCheckedAt < 1000) return
            layerCheckedAt = now
            const z = window.location.pathname.includes("/igra/soba/") ? "0" : Z_FRONT
            if (canvas.style.zIndex !== z) canvas.style.zIndex = z
        }
        const frame = (now: number) => {
            syncLayer(now)
            raf = requestAnimationFrame(frame)
            const dt = Math.min((now - (last || now)) / 1000, 0.05)
            last = now
            for (let i = 0; i < flakes.y.length; i++) {
                flakes.y[i] += flakes.vy[i] * dt
                flakes.rot[i] += flakes.vr[i] * dt
                if (flakes.y[i] > h + 14) {
                    flakes.y[i] = -14
                    flakes.x[i] = Math.random() * w
                }
            }
            draw(now)
        }
        const start = () => {
            if (reduced || raf || document.hidden) return
            last = 0
            raf = requestAnimationFrame(frame)
        }
        const stop = () => {
            if (raf) cancelAnimationFrame(raf)
            raf = 0
        }
        const onVisibility = () => (document.hidden ? stop() : start())

        syncLayer(0)
        resize()
        start()
        window.addEventListener("resize", resize)
        window.addEventListener("orientationchange", resize)
        document.addEventListener("visibilitychange", onVisibility)
        return () => {
            stop()
            window.removeEventListener("resize", resize)
            window.removeEventListener("orientationchange", resize)
            document.removeEventListener("visibilitychange", onVisibility)
        }
    }, [reduced, dark])

    return (
        <canvas
            ref={ref}
            aria-hidden="true"
            style={{ position: "fixed", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: Number(Z_FRONT) }}
        />
    )
}
