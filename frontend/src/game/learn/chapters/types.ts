import type { ComponentType } from "react"
import type { CardSize } from "../../util/cards"

/* ──────────────────────────────────────────────────────────────────────────
   The tutorial's shape (2026-10-28 rework, owner: "jednostavniji,
   intuitivniji — prvo osnove, onda zvanja, pa ostalo").

   CHAPTER  one topic, a few minutes: Osnove, Zvanja, Zvanje aduta, Bodovanje.
   SLIDE    one screen, one idea — either SHOWN (a picture and a line or two)
            or ASKED (one question, one tap). Nothing is nested inside a
            slide: no "example 2 of 3" and no "task 1 of 4" with their own
            buttons. The only way through is "Dalje".

   A slide that asks reports `onDone` once answered; "Dalje" is available
   either way (owner's rule, 2026-09-29: nobody is held on something they
   already know) and simply turns solid.
   ────────────────────────────────────────────────────────────────────── */

export interface SlideProps {
    /** The slide's question was answered. SHOWN slides never call it. */
    onDone: () => void
    /** OS reduced motion OR the in-game "Smanji animacije". */
    reducedMotion: boolean
    /** `sm` on a phone, `md` from 48em — the hand's own two sizes. */
    cardSize: CardSize
}

export interface Slide {
    id: string
    /** i18n key of the slide's heading. */
    title: string
    /** True for a slide that ends in a question. */
    asks?: boolean
    Body: ComponentType<SlideProps>
}

export interface Chapter {
    id: "osnove" | "zvanja" | "adut" | "bodovanje"
    /** i18n keys of the chapter's name and one-line summary (the contents page). */
    title: string
    blurb: string
    slides: readonly Slide[]
}
