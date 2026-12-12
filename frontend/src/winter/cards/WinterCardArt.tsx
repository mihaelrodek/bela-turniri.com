import type { CSSProperties } from "react"
import type { Card, Rank, Suit } from "@bela/engine"
import { flakePath } from "./flake"
import { RASTER_WINTER } from "./rasterWinterData"
import { RASTER_SNOW, SNOW_XS } from "./rasterSnowData"
import { CourtWinter, VectorFlakes, VectorSnowCap, VectorSnowDrift } from "./vectorWinter"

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

/** Snow in shade — white snow on white paper cannot be seen, so the banks
 *  are a pale ice blue with a white crest along their edge. */
const SNOW_SHADE = "#d9eaf7"

/* Deep snow (2026-12-12, owner: the cap alone was "malo leda na vrhu"): a
   bank hanging from the top frame line and a drift on the bottom one, each
   as deep as THIS card's own free paper allows (`rasterSnowData.ts`). */
function snowEdge(depths: readonly number[], point: (x: number, depth: number) => [number, number]): string {
    const pts = SNOW_XS.map((x, i) => point(x, depths[i]))
    let d = `M${pts[0][0]} ${pts[0][1]}`
    // Quadratic through the midpoints: a soft bank, not a zigzag.
    for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i][0] + pts[i + 1][0]) / 2
        const my = (pts[i][1] + pts[i + 1][1]) / 2
        d += `Q${pts[i][0]} ${pts[i][1]} ${mx.toFixed(1)} ${my.toFixed(1)}`
    }
    const last = pts[pts.length - 1]
    return `${d}L${last[0]} ${last[1]}`
}
/* Less of it (2026-12-12, owner, same day: "makni toliko leda"): the
   measured depth is only a ceiling — the bank takes 45 % of what is free
   past the frame line and never hangs lower than y = 30. */
const shallow = (depth: number) => +Math.min(30, 17 + (depth - 17) * 0.45).toFixed(1)
const topPoint = (x: number, depth: number): [number, number] => [x, shallow(depth)]
/** The foot: the rotated measurement turned back, a little lower still. */
const footPoint = (x: number, depth: number): [number, number] => [363 - x, +(585 - (shallow(depth) * 0.8 + 3.5)).toFixed(1)]

function SnowBank({ edge, baseY, crest }: { edge: string; baseY: number; crest: number }) {
    return (
        <>
            <path d={`${edge}V${baseY}H${edge.slice(1, edge.indexOf(" "))}Z`} fill={SNOW_SHADE} />
            <path d={edge} transform={`translate(0 ${crest})`} fill="none" stroke={SNOW} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            <path d={edge} fill="none" stroke={SNOW_LINE} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        </>
    )
}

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
    const snow = RASTER_SNOW[deck][card]
    return (
        <svg viewBox="0 0 363 585" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false" style={LAYER}>
            <path d={data.cap.fill} fill={SNOW} />
            {data.cap.icicles && <path d={data.cap.icicles} fill={SNOW} stroke={SNOW_EDGE} strokeWidth={2} strokeLinejoin="round" />}
            <path d={data.cap.top} fill="none" stroke={SNOW_LINE} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
            {snow && <SnowBank edge={snowEdge(snow[0], topPoint)} baseY={15} crest={-2.5} />}
            {snow && <SnowBank edge={snowEdge(snow[1], footPoint)} baseY={571} crest={2.5} />}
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
            <VectorSnowDrift />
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
