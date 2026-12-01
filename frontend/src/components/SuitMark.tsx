import { chakra, HStack } from "@chakra-ui/react"
import type { HTMLChakraProps } from "@chakra-ui/react"

/* ──────────────────────────────────────────────────────────────────────────
   SuitMark — motif 2 of the art-director pass (2026-10-14): the four
   mađarice suit marks (srce, zvono/bundeva, list, žir) are the ONLY ornament
   the site carries. Used for section eyebrows, the empty state and the
   poster-less card placeholder — never as a general icon set.

   Same four paths and THEME "Boje znakova karata" fills as bela.games's
   mark (`public/games/symbol.svg`, inlined in `SuitSpinner`), each in its
   own 100 × 100 box. `tone="current"` paints a suit in `currentColor`, for
   a mark that sits on a coloured surface (the felt placeholder).
   ────────────────────────────────────────────────────────────────────── */

export type Suit = "heart" | "bell" | "leaf" | "acorn"

const SUITS: readonly Suit[] = ["heart", "bell", "leaf", "acorn"]

const PATH: Record<Suit, string> = {
    heart: "M50 88C22 66 10 52 10 33a20 20 0 0 1 40-8a20 20 0 0 1 40 8c0 19-12 33-40 55Z",
    bell: "M42 20a8 8 0 0 1 16 0v3c13 6 20 20 20 39v6h8v8H14v-8h8v-6c0-19 7-33 20-39z",
    leaf: "M50 8C32 26 12 40 12 58a20 20 0 0 0 33 15l-3 19h16l-3-19a20 20 0 0 0 33-15C88 40 68 26 50 8Z",
    acorn: "M46 8h8v8h-8z M22 42c0-16 12-26 28-26s28 10 28 26v6H22z M27 54h46c0 20-11 34-23 38C38 88 27 74 27 54Z",
}

/** THEME "Boje znakova karata" — fill, identical in both themes. */
const FILL: Record<Suit, string> = {
    heart: "#E24B4A",
    bell: "#F2C14E",
    leaf: "#4DA66A",
    acorn: "#B8823F",
}

export default function SuitMark({
    suit,
    size = 12,
    tone = "suit",
    ...rest
}: {
    suit: Suit
    /** Edge length in px. */
    size?: number
    /** `suit` = the card colour, `current` = inherit `color`. */
    tone?: "suit" | "current"
} & Omit<HTMLChakraProps<"svg">, "children">) {
    return (
        <chakra.svg
            viewBox="0 0 100 100"
            width={`${size}px`}
            height={`${size}px`}
            aria-hidden="true"
            flexShrink={0}
            {...rest}
        >
            <path d={PATH[suit]} fill={tone === "current" ? "currentColor" : FILL[suit]} />
        </chakra.svg>
    )
}

/** All four marks in deck order — the eyebrow ornament. */
export function SuitRow({ size = 10, gap = "1" }: { size?: number; gap?: string }) {
    return (
        <HStack gap={gap} aria-hidden="true" flexShrink={0}>
            {SUITS.map((s) => (
                <SuitMark key={s} suit={s} size={size} />
            ))}
        </HStack>
    )
}
