import type { Rank, Suit } from "@bela/engine"
import { FIG_LINE, SUIT_PALETTE } from "../../game/cards/madjarice/palette"
import { flakePath } from "./flake"

/* ──────────────────────────────────────────────────────────────────────────
   Winter dress for the `vektorske` deck, drawn OVER `VectorFace` in its own
   200 × 300 grid (game/cards/madjarice/VectorFace.tsx, figures.tsx).

   Every court keeps its silhouette — cap / feathered brim / crown is the
   glance read (figures.tsx), so winter only dresses it:
     Dolnji   the soft cap becomes a knitted cap in the same suit colour,
              with a white fur trim and a pompom — still a low cap.
     Gornji   snow lies on the crown of the brimmed hat and along the brim;
              the feather stays.
     Kralj    the gold band becomes white ermine and the three spike tips
              carry snow; the gold spikes stay.
     all      a scarf at the neck and snow on the shoulders.

   Kept clear, by coordinates from VectorFace.tsx: the corner index boxes
   (x ≤ 48, y 22–83 top-left and their 180° twins), the printed name strips
   (x ≥ 177 on the right, x ≤ 23 on the left), the chest suit mark
   (y ≥ 222) and, on numerals/aces, the field pips and the big glyph.
   ────────────────────────────────────────────────────────────────────── */

const SNOW = "#ffffff"
const SNOW_LINE = "#7f9db5"
const FLAKE = "#8db3d1"
/** Scarf per suit, chosen against that suit's robe (palette.ts). */
const SCARF: Record<Suit, string> = {
    HERC: "#c8323a", // on blue
    KARA: "#c8323a", // on green
    PIK: "#e2a524", // on red
    TREF: "#c8323a", // on navy
}

/** Snow lying along the card's top edge, inside the 12-unit corner radius,
 *  clear of the index (its top is y ≈ 22) and the King's crown (y = 20). */
export function VectorSnowCap() {
    return (
        <path
            d="M3 9C5 4 9 2 14 2.5 20 1 26 3 32 2 40 1 46 3 54 2.5 62 1.5 70 3 78 2 86 1 94 3 102 2 110 1 118 3 126 2.5 134 1.5 142 3 150 2 158 1 166 3 174 2 182 1.5 188 3 191 2.5 195 4 197 9 194 11 190 10 186 12 182 10.5 177 12 172 10 167 14.5 163 10.5 156 12 150 10 144 11.5 138 10 132 12 126 10 120 15 116 10.5 110 12 104 10 98 11.5 92 10 86 12 80 10 74 14 70 10.5 64 12 58 10 52 11.5 46 10 40 12 34 10 28 15 24 10.5 18 12 12 10 7 11.5Z"
            fill={SNOW}
            stroke={SNOW_LINE}
            strokeWidth={1.8}
            strokeLinejoin="round"
        />
    )
}

/** Snow drifted along the card's foot (2026-12-12): the cap's own band
 *  mirrored — the face is point-symmetric, so y ≥ 285 is as clear down here
 *  as y ≤ 15 is at the top. */
export function VectorSnowDrift() {
    return (
        <path
            d="M3 291C8 288 14 287 22 288.5 30 290 38 287 48 287.5 58 288 66 290 76 289 86 288 94 287 104 288.5 114 290 122 288 132 287.5 142 287 150 289.5 160 289 170 288.5 178 287 188 288 193 288.5 196 290 197 291 197 295 195 297.5 191 297.5H9C5 297.5 3 295 3 291Z"
            fill={SNOW}
            stroke={SNOW_LINE}
            strokeWidth={1.8}
            strokeLinejoin="round"
        />
    )
}

/** [x, y, r] per kind of face — free areas measured against VectorFace. */
const FLAKES: Record<"numeral" | "court" | "ace", readonly (readonly [number, number, number])[]> = {
    numeral: [
        [150, 40, 7],
        [50, 100, 7],
        [150, 200, 7],
        [50, 260, 7],
    ],
    court: [
        [30, 120, 6],
        [170, 180, 6],
    ],
    ace: [
        [148, 36, 7],
        [44, 106, 7],
        [160, 96, 6],
    ],
}

export function VectorFlakes({ rank }: { rank: Rank }) {
    const kind = rank === "A" ? "ace" : rank === "J" || rank === "Q" || rank === "K" ? "court" : "numeral"
    return (
        <path
            d={FLAKES[kind].map(([x, y, r]) => flakePath(x, y, r)).join("")}
            fill="none"
            stroke={FLAKE}
            strokeWidth={1.8}
            strokeLinecap="round"
        />
    )
}

/** Scarf at the neck: a band over the collar and one hanging end, which
 *  stops above the chest suit mark (y 222). */
function Scarf({ suit }: { suit: Suit }) {
    const color = SCARF[suit]
    return (
        <>
            <path
                d="M109 180 121 181 125 213 111 214Z"
                fill={color}
                stroke={FIG_LINE}
                strokeWidth={2.2}
                strokeLinejoin="round"
            />
            <path d="M113 214v5M118 214v5M123 213v5" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
            <path d="M112 190 123 191M113 201 124 202" stroke={SNOW} strokeWidth={2.4} />
            <path
                d="M75 171C88 179 112 179 125 171L127 183C112 191 88 191 73 183Z"
                fill={color}
                stroke={FIG_LINE}
                strokeWidth={2.4}
                strokeLinejoin="round"
            />
        </>
    )
}

/** Snow on both shoulders, following the robe's own shoulder curve. */
function ShoulderSnow() {
    const d =
        "M35 212C36 194 50 179 70 173L74 180C66 183 62 187 57 186 53 191 50 192 47 196 45 201 43 205 42 212Z"
    return (
        <>
            <path d={d} fill={SNOW} stroke={SNOW_LINE} strokeWidth={1.8} strokeLinejoin="round" />
            <path d={d} transform="matrix(-1 0 0 1 200 0)" fill={SNOW} stroke={SNOW_LINE} strokeWidth={1.8} strokeLinejoin="round" />
        </>
    )
}

/** Dolnji: knitted cap with fur trim and pompom. It covers the summer cap
 *  completely (that cap spans x 56–144, y 57–99 including its stroke). */
function DolnjiWinter({ suit }: { suit: Suit }) {
    const { alt } = SUIT_PALETTE[suit]
    return (
        <>
            <path d="M61 88C61 42 139 42 139 88Z" fill={alt} stroke={FIG_LINE} strokeWidth={3} strokeLinejoin="round" />
            <path d="M82 84C80 70 82 60 88 54M118 84C120 70 118 60 112 54M100 84V52" fill="none" stroke={FIG_LINE} strokeWidth={1.5} strokeLinecap="round" />
            <rect x={55} y={80} width={90} height={19} rx={9.5} fill={SNOW} stroke={SNOW_LINE} strokeWidth={2.4} />
            <circle cx={100} cy={47} r={10} fill={SNOW} stroke={SNOW_LINE} strokeWidth={2.4} />
        </>
    )
}

/** Gornji: snow on the hat's crown and along both sides of the brim. */
function GornjiWinter() {
    const brim = "M44 79C47 73 56 69 66 68L66 74C57 75 50 77 44 81Z"
    return (
        <>
            <path
                d="M67 70C64 44 136 44 133 70 126 66 119 72 111 67 103 72 95 66 87 71 80 66 73 72 67 70Z"
                fill={SNOW}
                stroke={SNOW_LINE}
                strokeWidth={2}
                strokeLinejoin="round"
            />
            <path d={brim} fill={SNOW} stroke={SNOW_LINE} strokeWidth={1.8} strokeLinejoin="round" />
            <path d={brim} transform="matrix(-1 0 0 1 200 0)" fill={SNOW} stroke={SNOW_LINE} strokeWidth={1.8} strokeLinejoin="round" />
        </>
    )
}

/** Kralj: ermine band over the gold one, snow on the three spike tips. */
function KraljWinter() {
    return (
        <>
            <rect x={54} y={73} width={92} height={22} rx={6} fill={SNOW} stroke={SNOW_LINE} strokeWidth={2.4} />
            <path
                d="M68 79l-2.4 7h4.8ZM84 79l-2.4 7h4.8ZM100 79l-2.4 7h4.8ZM116 79l-2.4 7h4.8ZM132 79l-2.4 7h4.8Z"
                fill={FIG_LINE}
            />
            <path
                d="M58 29C59 22 70 22 70 29 66 31 62 27 58 29ZM93 22C94 14 106 14 107 22 103 25 97 20 93 22ZM130 29C130 22 141 22 142 29 138 27 134 31 130 29Z"
                fill={SNOW}
                stroke={SNOW_LINE}
                strokeWidth={1.6}
                strokeLinejoin="round"
            />
        </>
    )
}

export function CourtWinter({ court, suit }: { court: "J" | "Q" | "K"; suit: Suit }) {
    return (
        <>
            <ShoulderSnow />
            <Scarf suit={suit} />
            {court === "J" ? <DolnjiWinter suit={suit} /> : court === "Q" ? <GornjiWinter /> : <KraljWinter />}
        </>
    )
}
