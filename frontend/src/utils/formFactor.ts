/* ──────────────────────────────────────────────────────────────────────────
   Form factor — the screens between "phone" and "tablet" (2026-10-29,
   owner: "napravi plan za flip, fold, iPhone Duo, prilagodi svim uređajima").
   Companion of `tablet.ts`; same shape: ONE media query per class, a root
   attribute for CSS, a hook for renders, a dev override. The device matrix
   and what each screen does per class is `docs/FOLDABLES.md`.

     data-fold-wide   an unfolded book fold / an iPad mini / an iPhone Duo
                      held upright: a touch screen 640–767 px wide and tall
                      enough to be more than a phone. Below the tablet
                      breakpoint, so the phone layouts apply — the ones
                      that can afford it switch to their tablet composition.
     data-cover       a flip phone's outer screen: ~350 × 350–380 px. Only
                      a glance fits (score, whose turn, trump); the app
                      says so instead of drawing a phone layout at a third
                      of its size. Decided by the PHYSICAL screen
                      (`window.screen`), not only the viewport (2026-11-09,
                      review): the native shell resizes the viewport for the
                      keyboard (`Keyboard.resize: "native"`), so an ordinary
                      phone with an input focused is ~360–375 × 410–460 px
                      and would match COVER_QUERY — the shell unmounted,
                      the input lost focus, the keyboard closed, the shell
                      came back, in a loop. `screen` does not move with the
                      keyboard; a cover screen is ~360 × 374, a phone's
                      screen is ≥ 640 tall. FOLD_WIDE needs no such guard:
                      a keyboard can only switch it OFF (min-height), and
                      the book fold's phone layouts survive that.
     posture          `data-fold-orientation` + `data-fold-state` come from
                      the Android plugin (`platform/foldable.ts`, Jetpack
                      WindowManager) and from `foldable.css` for the web's
                      viewport segments. Half-opened with a HORIZONTAL hinge
                      is the tabletop / flex posture: the top half shows,
                      the bottom half is touched. Half-opened with a
                      VERTICAL hinge is the book posture. The css keys
                      `TABLETOP` / `BOOK` below match them.

   Dev overrides (read at load, like `bela:tablet`):
     localStorage["bela:fold-wide"] = "1" | "0"
     localStorage["bela:cover"]     = "1" | "0"
     localStorage["bela:posture"]   = "tabletop" | "book"   (sets the posture
                      attributes and the hinge variables for a hinge 24 px
                      thick across the middle of the viewport)
   ────────────────────────────────────────────────────────────────────── */

import { useSyncExternalStore } from "react"
import { isNative } from "../platform"

export const FOLD_WIDE_QUERY = "(min-width: 40em) and (max-width: 47.99em) and (min-height: 700px) and (hover: none)"
export const COVER_QUERY = "(max-width: 430px) and (max-height: 480px) and (hover: none)"

/** Chakra `css` block keys. */
export const FOLD_WIDE = "html[data-fold-wide] &"
export const COVER = "html[data-cover] &"
/** Half-opened, hinge across (flip in flex mode, book fold as a laptop). */
export const TABLETOP = 'html[data-fold-orientation="horizontal"][data-fold-state="half-opened"] &'
/** Half-opened, hinge upright (book fold held like a book, a Duo). */
export const BOOK = 'html[data-fold-orientation="vertical"][data-fold-state="half-opened"] &'
/** Either of the two — the hinge is in the way. */
export const HALF_OPENED = 'html[data-fold-state="half-opened"] &'

/** The hinge's thickness the dev override pretends (a Z Flip's is ~0; a
 *  Duo's gap is ~ 20–30 px). */
const FAKE_HINGE_PX = 24

type Store = {
    attr: string
    query: string
    key: string
    /** An extra condition beside the media query (cover: the physical
     *  screen must be cover-sized too). */
    fits: () => boolean
    current: boolean
    listeners: Set<() => void>
}

function readOverride(key: string): boolean | null {
    try {
        const v = window.localStorage.getItem(key)
        return v === "1" ? true : v === "0" ? false : null
    } catch {
        return null
    }
}

function makeStore(attr: string, query: string, key: string, fits: () => boolean = () => true): Store {
    return { attr, query, key, fits, current: false, listeners: new Set() }
}

function compute(store: Store): boolean {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false
    return readOverride(store.key) ?? (window.matchMedia(store.query).matches && store.fits())
}

/** The cover's physical-screen check (CSS px, keyboard-independent). The
 *  viewport's `change` event re-runs it: opening a flip changes both. */
function screenFitsCover(): boolean {
    const s = window.screen
    if (!s) return false
    return s.width <= 430 && s.height <= 480
}

function apply(store: Store, next: boolean): void {
    store.current = next
    if (typeof document !== "undefined") {
        if (next) document.documentElement.setAttribute(store.attr, "")
        else document.documentElement.removeAttribute(store.attr)
    }
    store.listeners.forEach((l) => l())
}

const foldWide = makeStore("data-fold-wide", FOLD_WIDE_QUERY, "bela:fold-wide")
const cover = makeStore("data-cover", COVER_QUERY, "bela:cover", screenFitsCover)

function install(store: Store): void {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return
    apply(store, compute(store))
    window.matchMedia(store.query).addEventListener("change", () => apply(store, compute(store)))
}

/** The dev posture override: pretend a hinge across (tabletop) or down
 *  (book) the middle of the viewport, the way `platform/foldable.ts` would
 *  report a real one. */
function installPostureOverride(): void {
    if (typeof window === "undefined" || typeof document === "undefined") return
    let posture: string | null = null
    try {
        posture = window.localStorage.getItem("bela:posture")
    } catch {
        posture = null
    }
    if (posture !== "tabletop" && posture !== "book") return
    const root = document.documentElement
    const paint = () => {
        const horizontal = posture === "tabletop"
        root.dataset.foldOrientation = horizontal ? "horizontal" : "vertical"
        root.dataset.foldState = "half-opened"
        root.dataset.foldOcclusion = "none"
        const w = window.innerWidth
        const h = window.innerHeight
        if (horizontal) {
            const top = Math.round(h / 2 - FAKE_HINGE_PX / 2)
            root.style.setProperty("--fold-left", "0px")
            root.style.setProperty("--fold-top", `${top}px`)
            root.style.setProperty("--fold-width", `${w}px`)
            root.style.setProperty("--fold-height", `${FAKE_HINGE_PX}px`)
            root.style.setProperty("--fold-segment-start-height", `${top}px`)
            root.style.setProperty("--fold-segment-end-top", `${top + FAKE_HINGE_PX}px`)
            root.style.removeProperty("--fold-segment-start-width")
            root.style.removeProperty("--fold-segment-end-left")
        } else {
            const left = Math.round(w / 2 - FAKE_HINGE_PX / 2)
            root.style.setProperty("--fold-left", `${left}px`)
            root.style.setProperty("--fold-top", "0px")
            root.style.setProperty("--fold-width", `${FAKE_HINGE_PX}px`)
            root.style.setProperty("--fold-height", `${h}px`)
            root.style.setProperty("--fold-segment-start-width", `${left}px`)
            root.style.setProperty("--fold-segment-end-left", `${left + FAKE_HINGE_PX}px`)
            root.style.removeProperty("--fold-segment-start-height")
            root.style.removeProperty("--fold-segment-end-top")
        }
    }
    paint()
    window.addEventListener("resize", paint)
}

/** Web posture from the viewport-segment media queries (a flip or a book
 *  fold in a browser; `foldable.css` maps the same queries to the hinge
 *  variables). Native builds leave the attributes to the Android plugin
 *  (`platform/foldable.ts`); the dev override above wins over both. */
function installWebPosture(): void {
    if (typeof window === "undefined" || typeof document === "undefined" || typeof window.matchMedia !== "function") return
    if (isNative) return
    try {
        if (window.localStorage.getItem("bela:posture")) return
    } catch {
        /* storage blocked: no override, carry on */
    }
    const root = document.documentElement
    const across = window.matchMedia("(vertical-viewport-segments: 2)")
    const upright = window.matchMedia("(horizontal-viewport-segments: 2)")
    const paint = () => {
        const orientation = across.matches ? "horizontal" : upright.matches ? "vertical" : null
        if (orientation !== null) {
            root.dataset.foldOrientation = orientation
            root.dataset.foldState = "half-opened"
        } else {
            delete root.dataset.foldOrientation
            delete root.dataset.foldState
        }
    }
    paint()
    across.addEventListener("change", paint)
    upright.addEventListener("change", paint)
}

install(foldWide)
install(cover)
installPostureOverride()
installWebPosture()

function subscriber(store: Store) {
    return (onChange: () => void): (() => void) => {
        store.listeners.add(onChange)
        return () => store.listeners.delete(onChange)
    }
}

export function isFoldWide(): boolean {
    return foldWide.current
}
export function isCoverScreen(): boolean {
    return cover.current
}

const subscribeFoldWide = subscriber(foldWide)
const subscribeCover = subscriber(cover)

/** True on an unfolded fold / iPad mini / Duo upright (`FOLD_WIDE_QUERY`). */
export function useFoldWide(): boolean {
    return useSyncExternalStore(subscribeFoldWide, isFoldWide, () => false)
}

/** True on a flip phone's outer screen (`COVER_QUERY` + a cover-sized
 *  physical screen). */
export function useCoverScreen(): boolean {
    return useSyncExternalStore(subscribeCover, isCoverScreen, () => false)
}

/* ── posture, for renders ────────────────────────────────────────────── */

export type Posture = "flat" | "tabletop" | "book"

function readPosture(): Posture {
    if (typeof document === "undefined") return "flat"
    const root = document.documentElement
    if (root.dataset.foldState !== "half-opened") return "flat"
    return root.dataset.foldOrientation === "horizontal" ? "tabletop" : "book"
}

let postureCurrent: Posture = readPosture()
const postureListeners = new Set<() => void>()

if (typeof document !== "undefined" && typeof MutationObserver !== "undefined") {
    new MutationObserver(() => {
        const next = readPosture()
        if (next === postureCurrent) return
        postureCurrent = next
        postureListeners.forEach((l) => l())
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-fold-state", "data-fold-orientation"] })
}

function subscribePosture(onChange: () => void): () => void {
    postureListeners.add(onChange)
    return () => postureListeners.delete(onChange)
}

/** `"tabletop"` / `"book"` while the device is half-opened, else `"flat"`
 *  — from the root attributes the Android plugin / `foldable.css` set. */
export function usePosture(): Posture {
    return useSyncExternalStore(subscribePosture, () => postureCurrent, () => "flat" as const)
}
