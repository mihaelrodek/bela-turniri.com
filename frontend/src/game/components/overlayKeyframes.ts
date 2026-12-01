import { keyframes } from "@emotion/react"
import { REDUCED_FADE_MS } from "../util/spring"

/* ──────────────────────────────────────────────────────────────────────────
   The table overlays' entrances as MODULE-SCOPE Emotion keyframes
   (2026-10-14, motion review). They used to be nested "@keyframes" blocks
   inside Chakra `css={{}}` props, which game/DESIGN.md (BelotShowcase,
   2026-09-20) already calls unreliable — sometimes the animation simply does
   not run. Same timings and curves as before; every resting style is the
   final frame, so a dead animation still leaves the overlay visible.

   Reduced motion (OS setting OR "Smanji animacije", `useTableReducedMotion`)
   is a 120 ms opacity fade, never "nothing" (skill §14). BelotShowcase is
   not here on purpose: the owner wants the belot celebration unchanged.
   ────────────────────────────────────────────────────────────────────── */

const FADE_IN = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })

/** "Bela!" flash card. */
const BELA_FLASH_IN = keyframes({
    from: { transform: "scale(0.7)", opacity: 0 },
    to: { transform: "scale(1)", opacity: 1 },
})

/** Trump overlay's card. */
const TRUMP_FLASH_IN = keyframes({
    from: { transform: "scale(0.8)", opacity: 0 },
    to: { transform: "scale(1)", opacity: 1 },
})

/** "Pregled zvanja" panel's small lift. */
const DECL_REVEAL_POP = keyframes({
    from: { transform: "translateY(10px) scale(0.96)", opacity: 0 },
    to: { transform: "translateY(0) scale(1)", opacity: 1 },
})

/** "Zovi belu?" card. */
const BELA_ASK_IN = keyframes({
    from: { transform: "translateY(10px)", opacity: 0 },
    to: { transform: "translateY(0)", opacity: 1 },
})

/** "Želiš li prijaviti zvanja?" sheet / card. */
const DECLARE_ASK_IN = keyframes({
    from: { transform: "translateY(6px)", opacity: 0 },
    to: { transform: "translateY(0)", opacity: 1 },
})

const POP = "cubic-bezier(0.22, 1.2, 0.36, 1)"

/** The reduced-motion stand-in for every entrance below. */
const REDUCED = `${FADE_IN} ${REDUCED_FADE_MS}ms ease-out`

function enter(full: string, reduced: boolean): string {
    return reduced ? REDUCED : full
}

export const overlayEnter = {
    belaFlash: (reduced: boolean) => enter(`${BELA_FLASH_IN} 220ms ${POP}`, reduced),
    trumpBackdrop: (reduced: boolean) => enter(`${FADE_IN} 160ms ease-out`, reduced),
    trumpFlash: (reduced: boolean) => enter(`${TRUMP_FLASH_IN} 180ms ${POP}`, reduced),
    /** The declarations and trick-history backdrops. */
    backdrop: (reduced: boolean) => enter(`${FADE_IN} 180ms ease-out`, reduced),
    declRevealPop: (reduced: boolean) =>
        reduced ? `${REDUCED} backwards` : `${DECL_REVEAL_POP} 220ms ${POP} backwards`,
    belaAsk: (reduced: boolean) => enter(`${BELA_ASK_IN} 160ms ${POP}`, reduced),
    declareAsk: (reduced: boolean) => enter(`${DECLARE_ASK_IN} 160ms ${POP}`, reduced),
}
