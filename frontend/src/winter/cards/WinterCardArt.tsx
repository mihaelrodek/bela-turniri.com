import type { CSSProperties } from "react"
import type { Card, Rank, Suit } from "@bela/engine"
import { flakePath } from "./flake"
import { RASTER_WINTER } from "./rasterWinterData"
import { CourtWinter, VectorFlakes, VectorSnowCap } from "./vectorWinter"

/* ──────────────────────────────────────────────────────────────────────────
   Winter dress for the mađarice ("Zimski ugođaj", 2026-11-26) — one static
   SVG layer drawn ABOVE the card's own paint while winter mode is on.

   Loaded lazily (`index.tsx`), so none of this — nor the ~30 kB of measured
   raster coordinates — is in the game chunk when winter mode is off.

   House rules, same as the vector deck's (`game/cards/madjarice/palette.ts`):
     · STATIC. No filters, no animation, no opacity stacks, no randomness —
       every shape is a fixed path or a pure function of the card id, so a
       hand of eight and the trick pile cost a few dozen paths each.
     · NEVER over what names the card. The rank indices, the suit marks and
       the printed names stay clear: the raster positions were measured off
       the files (see `rasterWinterData.ts`), the vector ones are kept out of
       the index boxes declared in `VectorFace.tsx`.
     · Card ink is fixed, not themed (a card is a physical object).
   ────────────────────────────────────────────────────────────────────── */

/** Snow, its outline and the frost tone — the same on every deck. */
const SNOW = "#ffffff"
const SNOW_LINE = "#7f9db5"
const SNOW_EDGE = "#9fb5c7"
const FLAKE = "#8db3d1"

const LAYER: CSSProperties = {
    display: "block",
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    pointerEvents: "none",
}

/** Overlay for `klasicne` / `moderne`, in the WebP's own 363 × 585 grid. */
function RasterWinter({ deck, card }: { deck: "klasicne" | "moderne"; card: Card }) {
    const data = RASTER_WINTER[deck]
    const hats = data.hats[card]
    const flakes = data.flakes[card]
    return (
        <svg viewBox="0 0 363 585" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false" style={LAYER}>
            <path d={data.cap.fill} fill={SNOW} />
            {data.cap.icicles && <path d={data.cap.icicles} fill={SNOW} stroke={SNOW_EDGE} strokeWidth={2} strokeLinejoin="round" />}
            <path d={data.cap.bottom} fill="none" stroke={SNOW_EDGE} strokeWidth={3} strokeLinecap="round" />
            <path d={data.cap.top} fill="none" stroke={SNOW_LINE} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
            {hats &&
                hats.map((hat, i) => (
                    <g key={i} transform={i === 1 ? "rotate(180 181.5 292.5)" : undefined}>
                        <path d={hat.fill} fill={SNOW} />
                        <path d={hat.line} fill="none" stroke={SNOW_LINE} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
                    </g>
                ))}
            {flakes && flakes.length > 0 && (
                <path
                    d={flakes.map(([x, y, r]) => flakePath(x, y, r)).join("")}
                    fill="none"
                    stroke={FLAKE}
                    strokeWidth={3}
                    strokeLinecap="round"
                />
            )}
        </svg>
    )
}

/** Overlay for `vektorske` (and the raster decks' pre-decode stand-in), in
 *  `VectorFace`'s 200 × 300 grid. */
function VectorWinter({ rank, suit }: { rank: Rank; suit: Suit }) {
    const court = rank === "J" || rank === "Q" || rank === "K"
    return (
        <svg viewBox="0 0 200 300" preserveAspectRatio="none" aria-hidden="true" focusable="false" style={LAYER}>
            {court && <CourtWinter court={rank} suit={suit} />}
            <VectorFlakes rank={rank} />
            <VectorSnowCap />
        </svg>
    )
}

/** The face-down card's winter touch: one quiet white flake in the middle of
 *  the green lattice. Square viewBox, centred, so it holds on every size. */
function BackWinter() {
    return (
        <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false" style={LAYER}>
            <path d={flakePath(50, 50, 18)} fill="none" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={3} strokeLinecap="round" />
        </svg>
    )
}

export type WinterCardArtProps =
    | { kind: "raster"; deck: "klasicne" | "moderne"; rank: Rank; suit: Suit }
    | { kind: "vector"; rank: Rank; suit: Suit }
    | { kind: "back" }

export default function WinterCardArt(props: WinterCardArtProps) {
    if (props.kind === "back") return <BackWinter />
    if (props.kind === "vector") return <VectorWinter rank={props.rank} suit={props.suit} />
    return <RasterWinter deck={props.deck} card={`${props.rank}${props.suit}` as Card} />
}
