import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react"
import { Box, Button, Heading, Text } from "@chakra-ui/react"
import { useTranslation } from "../i18n"
import { siteName } from "../site"
import { useTableReducedMotion } from "../game/hooks/usePrefersReducedMotion"
import { isChakraDialogOpen, type Holiday } from "./holidayGreeting"
import { computeLayout, type HolidayLayout, type Insets } from "./layout"
import { createScene, cue, progress, timelineOf } from "./scenes"
import { clamp01, easeOutBack, easeOutCubic, readPalette } from "./sceneKit"

/* ──────────────────────────────────────────────────────────────────────────
   HolidayOverlay — the greeting itself (lazy chunk, mounted by
   `HolidayGreetingMount.tsx` only when one is due; rules in
   `holidayGreeting.ts`).

   THE SCENE IS THE GREETING (2026-12-02, second version — the owner turned
   down a white card over the dimmed app): one fully opaque full-screen
   canvas (`christmasScene.ts` / `newYearScene.ts`) with an opening that
   plays once and then settles into an idle state, and the words set
   straight on it in cream — the title large in the heading font, the body,
   one cream "Zatvori" button. For New Year the year is the hero: huge gold
   numerals popping in digit by digit. Positions come from the pure,
   unit-tested `computeLayout` (`layout.ts`); timing from the cue tables in
   `scenes.ts`, which drive both the canvas and the text reveal below from
   ONE rAF loop.

   LAYER — z-index 1390, a deliberate slot:
     • above the page, sticky chrome (navbar 1000, tab bar 900, Novosti FAB
       920, cookie sheet 950) and the winter snow canvas (`SnowOverlay`
       Z_FRONT 1200);
     • BELOW Chakra's overlay layers (modal 1400, popover 1500, toast 1700)
       and the status-bar strip. The greeting never opens over an open
       Chakra dialog (the gate waits for it to close), but something may
       open one while the greeting is up — a session-expired confirm, a
       push-driven sheet. That dialog then sits cleanly ON TOP with its own
       backdrop and focus trap; Escape goes to it, not to us (see `onKey`),
       and toasts stay readable.

   CLOSE — the button, a tap anywhere on the scene, Escape, or the 14 s
   auto-close (counted only while the tab is visible). Every path runs the
   same fade-out and then `onClose`, which marks the occasion seen.

   FOCUS — the button takes focus on open (it is the only control, so Tab
   and Shift+Tab stay on it), and focus goes back to whatever had it before
   once the overlay unmounts. Its gold ring shows only once the keyboard is
   actually in use (`data-kbd` on the root, set by the first Tab / Enter /
   Space / arrow): browsers treat the programmatic focus on open as
   `:focus-visible`, which drew the ring at rest on a phone (2026-12-02).

   MOTION — one rAF loop, stopped while the tab is hidden and on unmount;
   dpr capped at 2; fewer particles under 768 px. Reduced motion (OS or the
   game's "Smanji animacije", same reading as the snow): the finished scene
   as one static frame, all text in place, a 120 ms fade.
   ────────────────────────────────────────────────────────────────────── */

export interface HolidayOverlayProps {
    holiday: Holiday
    /** The occasion's year — the `{year}` of the New Year title and the hero numerals. */
    year: number
    onClose: () => void
}

const AUTO_CLOSE_MS = 14_000
const Z_GREETING = 1390
/** Seconds between the year's digits popping in, and each digit's pop. */
const DIGIT_STAGGER = 0.12
const DIGIT_POP = 0.55
/** The year's idle highlight: one sweep of `SWEEP` s every `SWEEP_EVERY` s. */
const SWEEP = 1.2
const SWEEP_EVERY = 3.4
/** A time well past every cue: "the finished scene". */
const SETTLED = 99

/** Keys that mean "the visitor is using the keyboard" (FOCUS, below). */
const KEYBOARD_KEYS = new Set(["Tab", "Enter", " ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"])

const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 }

/** The resolved safe-area insets (`--safe-*` are `max(env(…), …)`, so they
 *  can only be read back through an element that uses them). */
function readInsets(): Insets {
    try {
        const el = document.createElement("div")
        el.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;"
            + "padding:var(--safe-top,0px) var(--safe-right,0px) var(--safe-bottom,0px) var(--safe-left,0px)"
        document.body.appendChild(el)
        const cs = getComputedStyle(el)
        const insets = {
            top: parseFloat(cs.paddingTop) || 0,
            right: parseFloat(cs.paddingRight) || 0,
            bottom: parseFloat(cs.paddingBottom) || 0,
            left: parseFloat(cs.paddingLeft) || 0,
        }
        el.remove()
        return insets
    } catch {
        return NO_INSETS
    }
}

/** Text filled with a sweeping highlight: base colour, a narrow bright band
 *  in the middle third of a 300 % wide gradient. `backgroundPosition`
 *  100 % → 0 % carries the band across once. Theme colours via CSS vars. */
function sweepText(base: string, band: string): CSSProperties {
    return {
        backgroundImage: `linear-gradient(100deg, ${base} 0%, ${base} 42%, ${band} 50%, ${base} 58%, ${base} 100%)`,
        backgroundSize: "300% 100%",
        backgroundPosition: "100% 0",
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        color: "transparent",
        WebkitTextFillColor: "transparent",
    }
}

const CREAM = "var(--chakra-colors-gray-50)"
const GOLD = "var(--chakra-colors-suit-bell)"
const TITLE_STYLE: CSSProperties = { ...sweepText(CREAM, GOLD), opacity: 0 }
const DIGIT_STYLE: CSSProperties = { ...sweepText(GOLD, CREAM), display: "inline-block", opacity: 0 }
const HIDDEN: CSSProperties = { opacity: 0 }

export default function HolidayOverlay({ holiday, year, onClose }: HolidayOverlayProps) {
    const { t } = useTranslation()
    const reduced = useTableReducedMotion()
    const canvasRef = useRef<HTMLCanvasElement | null>(null)
    const rootRef = useRef<HTMLDivElement | null>(null)
    const buttonRef = useRef<HTMLButtonElement | null>(null)
    const titleRef = useRef<HTMLHeadingElement | null>(null)
    const bodyRef = useRef<HTMLParagraphElement | null>(null)
    const digitRefs = useRef<(HTMLSpanElement | null)[]>([])
    const titleId = useId()
    const bodyId = useId()
    const [shown, setShown] = useState(false)
    const closing = useRef(false)

    const params = { site: siteName, year }
    const title = holiday === "christmas" ? t("common.holiday.christmas.title", params) : t("common.holiday.newYear.title", params)
    const body = holiday === "christmas" ? t("common.holiday.christmas.body", params) : t("common.holiday.newYear.body", params)
    const lengths = useRef({ titleChars: title.length, bodyChars: body.length })
    lengths.current = { titleChars: title.length, bodyChars: body.length }

    const measure = useCallback(
        () => ({
            lay: computeLayout(holiday, window.innerWidth, window.innerHeight, readInsets(), lengths.current),
            h: window.innerHeight,
        }),
        [holiday],
    )
    const [view, setView] = useState<{ lay: HolidayLayout; h: number }>(measure)

    const fadeMs = reduced ? 120 : 250

    const close = useCallback(() => {
        if (closing.current) return
        closing.current = true
        setShown(false)
        window.setTimeout(onClose, fadeMs)
    }, [onClose, fadeMs])

    // Fade in on the frame after mount; take focus; give it back on unmount.
    useEffect(() => {
        const previous = document.activeElement
        const raf = requestAnimationFrame(() => setShown(true))
        buttonRef.current?.focus({ preventScroll: true })
        return () => {
            cancelAnimationFrame(raf)
            if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true })
        }
    }, [])

    // Escape + the auto-close, which only counts while the tab is visible.
    useEffect(() => {
        let timer = 0
        const arm = () => {
            window.clearTimeout(timer)
            if (!document.hidden) timer = window.setTimeout(close, AUTO_CLOSE_MS)
        }
        const onKey = (e: globalThis.KeyboardEvent) => {
            // A Chakra dialog opened over us owns Escape (see LAYER).
            if (e.key === "Escape" && !isChakraDialogOpen()) close()
            // Keyboard in use: from now on the button may show its ring.
            if (KEYBOARD_KEYS.has(e.key)) rootRef.current?.setAttribute("data-kbd", "")
        }
        arm()
        document.addEventListener("visibilitychange", arm)
        document.addEventListener("keydown", onKey)
        return () => {
            window.clearTimeout(timer)
            document.removeEventListener("visibilitychange", arm)
            document.removeEventListener("keydown", onKey)
        }
    }, [close])

    // The scene and the text reveal: one canvas, one rAF loop, one clock.
    useEffect(() => {
        const canvas = canvasRef.current
        const ctx = canvas?.getContext("2d")
        if (!canvas || !ctx) return
        const scene = createScene(holiday, readPalette())
        let alive = true
        const tl = timelineOf(holiday)
        const cTitle = cue(tl, "title")
        const cShimmer = cue(tl, "shimmer")
        const cBody = cue(tl, "body")
        const cButton = cue(tl, "button")
        const cYear = holiday === "newYear" ? cue(tl, "year") : null
        const yearEnd = cYear ? cYear.start + DIGIT_STAGGER * 3 + DIGIT_POP : 0
        const revealEnd = Math.max(cShimmer.start + cShimmer.dur, cButton.start + cButton.dur, yearEnd)
        let revealDone = false

        const applyText = (time: number) => {
            if (!revealDone) {
                const pt = easeOutCubic(progress(cTitle, time))
                const title = titleRef.current
                if (title) {
                    title.style.opacity = String(pt)
                    title.style.transform = `translateY(${(1 - pt) * 24}px)`
                    title.style.backgroundPosition = `${100 - 100 * progress(cShimmer, time)}% 0`
                }
                if (bodyRef.current) bodyRef.current.style.opacity = String(easeOutCubic(progress(cBody, time)))
                const pb = easeOutCubic(progress(cButton, time))
                const button = buttonRef.current
                if (button) {
                    button.style.opacity = String(pb)
                    button.style.transform = `translateY(${(1 - pb) * 12}px)`
                }
                if (cYear) {
                    for (let i = 0; i < digitRefs.current.length; i++) {
                        const d = digitRefs.current[i]
                        if (!d) continue
                        const p = clamp01((time - cYear.start - i * DIGIT_STAGGER) / DIGIT_POP)
                        d.style.opacity = String(clamp01(p * 2.5))
                        d.style.transform = `translateY(${(1 - p) * 0.25}em) scale(${0.35 + 0.65 * easeOutBack(p)})`
                    }
                }
                revealDone = time >= revealEnd
            }
            // The year's idle highlight, once the digits are in.
            if (cYear && time > yearEnd) {
                const phase = ((time - yearEnd) % SWEEP_EVERY) / SWEEP
                for (let i = 0; i < digitRefs.current.length; i++) {
                    const d = digitRefs.current[i]
                    if (!d) continue
                    const local = phase - i * 0.12
                    d.style.backgroundPosition = local > 0 && local < 1 ? `${100 - 100 * local}% 0` : "100% 0"
                }
            }
        }

        let w = 0
        let h = 0
        let dpr = 1
        let raf = 0
        let last = 0
        let elapsed = 0

        const resize = () => {
            dpr = Math.min(window.devicePixelRatio || 1, 2)
            // A window reporting 0 px (minimised, device toolbar mid-switch)
            // has nothing to lay out; the next resize event redraws.
            if (window.innerWidth < 1 || window.innerHeight < 1) return
            w = window.innerWidth
            h = window.innerHeight
            canvas.width = Math.round(w * dpr)
            canvas.height = Math.round(h * dpr)
            const next = measure()
            setView(next)
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            scene.resize(ctx, w, h, dpr, next.lay)
            if (reduced) {
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
                scene.still(ctx)
                revealDone = false
                applyText(SETTLED)
            }
        }
        const frame = (now: number) => {
            raf = requestAnimationFrame(frame)
            const dt = Math.min((now - (last || now)) / 1000, 0.05)
            last = now
            elapsed += dt
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            scene.frame(ctx, dt, elapsed)
            applyText(elapsed)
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

        // A late asset (a card face) under reduced motion: repaint the still.
        scene.onAssetReady?.(() => {
            if (!alive || !reduced) return
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            scene.still(ctx)
        })

        resize()
        start()
        window.addEventListener("resize", resize)
        window.addEventListener("orientationchange", resize)
        document.addEventListener("visibilitychange", onVisibility)
        return () => {
            alive = false
            stop()
            window.removeEventListener("resize", resize)
            window.removeEventListener("orientationchange", resize)
            document.removeEventListener("visibilitychange", onVisibility)
        }
    }, [holiday, reduced, measure])

    // Only one control, so the focus trap is: Tab never leaves it.
    const onDialogKey = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key !== "Tab") return
        e.preventDefault()
        buttonRef.current?.focus()
    }

    const { lay } = view
    const safeBottom = lay.safe.y + lay.safe.h
    // Stack: the text block grows UP from the bottom of the safe area, so a
    // taller-than-estimated title eats the reserved gap, never the button.
    // Side: centred on the column layout computed for it.
    const anchor = lay.mode === "stack" ? { bottom: `${view.h - safeBottom}px` } : { top: `${lay.column.y}px` }

    return (
        <Box
            ref={rootRef}
            position="fixed"
            inset="0"
            zIndex={Z_GREETING}
            bg="brand.950"
            overflow="hidden"
            opacity={shown ? 1 : 0}
            transition={`opacity ${fadeMs}ms ease-out`}
            onClick={close}
            css={{ touchAction: "none", overscrollBehavior: "contain" }}
        >
            <canvas
                ref={canvasRef}
                aria-hidden="true"
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
            />
            {holiday === "newYear" && (
                <Box
                    aria-hidden="true"
                    position="absolute"
                    left={`${lay.art.x}px`}
                    top={`${lay.art.y}px`}
                    w={`${lay.art.w}px`}
                    h={`${lay.art.h}px`}
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                    fontFamily="heading"
                    fontWeight="800"
                    fontSize={`${lay.yearSize}px`}
                    lineHeight="1"
                    letterSpacing="-0.02em"
                    pointerEvents="none"
                    css={{ fontVariantNumeric: "tabular-nums" }}
                >
                    {String(year).split("").map((digit, i) => (
                        <span
                            key={i}
                            ref={(el) => {
                                digitRefs.current[i] = el
                            }}
                            style={DIGIT_STYLE}
                        >
                            {digit}
                        </span>
                    ))}
                </Box>
            )}
            <Box
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={bodyId}
                onKeyDown={onDialogKey}
                position="absolute"
                left={`${lay.column.x}px`}
                w={`${lay.column.w}px`}
                {...anchor}
                display="flex"
                flexDirection="column"
                alignItems="center"
                textAlign="center"
            >
                <Heading
                    as="h2"
                    ref={titleRef}
                    id={titleId}
                    fontFamily="heading"
                    fontWeight="bold"
                    fontSize={`${lay.titleSize}px`}
                    lineHeight="1.12"
                    letterSpacing="-0.025em"
                    style={TITLE_STYLE}
                >
                    {title}
                </Heading>
                {/* Raw `gray.100`, not `fg.muted`: the scene is dark in both
                    colour modes, so a mode-aware token would turn this ink-dark
                    in the light theme. */}
                <Text ref={bodyRef} id={bodyId} mt="12px" fontSize={`${lay.bodySize}px`} lineHeight="1.5" color="gray.100" style={HIDDEN}>
                    {body}
                </Text>
                <Button
                    ref={buttonRef}
                    mt="24px"
                    h="48px"
                    w={`${lay.button.w}px`}
                    rounded="l2"
                    bg="gray.50"
                    color="brand.900"
                    fontWeight="semibold"
                    fontSize="md"
                    _hover={{ bg: "gray.100" }}
                    _active={{ bg: "gray.200" }}
                    focusVisibleRing="none"
                    _focusVisible={{ outline: "none" }}
                    css={{
                        "[data-kbd] &:focus-visible": {
                            outline: "3px solid var(--chakra-colors-suit-bell)",
                            outlineOffset: "3px",
                        },
                    }}
                    onClick={close}
                    style={HIDDEN}
                >
                    {t("common.close")}
                </Button>
            </Box>
        </Box>
    )
}
