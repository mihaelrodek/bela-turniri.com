/* ──────────────────────────────────────────────────────────────────────────
   One place that decides which colour each side wears.

   "MI" is the `green` palette (teal) and "ONI" the `red` one. THEME.md asked
   for brand green / tan (2026-09-21 rollout), but the dark theme read too
   loud that way and the owner preferred the earlier green/red, so the pair
   stays as it was. Four components need to agree on that (the header totals,
   the deal rows, the winner card, the two bottom buttons). Hard-coding a
   palette at each of them is how the app ends up with a green "MI" button
   above a teal "MI" score, so the mapping lives here and every consumer sets
   `colorPalette={sidePalette(side)}` and then styles with the palette-relative
   tokens (`colorPalette.fg`, `colorPalette.subtle`, `colorPalette.solid`,
   `colorPalette.contrast`).

   Why palette-relative tokens and not literal ramp steps: `green` and `red`
   ship AA-checked `fg`/`solid`/`contrast` pairings for the light and the dark
   theme. Writing a ramp step here would opt out of all of that and break the
   moment the theme moves.

   Colour is never the only carrier: each side also has its name under the
   score, a fixed left/right position, and — in the deal list — a filled dot
   marking who called. Someone who cannot tell the two hues apart still reads
   the board correctly.
   ────────────────────────────────────────────────────────────────────── */

import { useTranslation } from "../../i18n"
import { DESIGN } from "../../designFlags"
import type { BlokSide } from "../types"

/* 2026-10-14, design review — owner's decision (README "Odluke za
   vlasnika"): ONI wears TAN, as at the online table (`TEAM.them` in
   tableStyles.ts), so a player who moves between the blok and the game the
   same evening sees one pair of colours, and red goes back to meaning
   "error / destructive" only (docs/DESIGN-PRINCIPLES.md §2). `purple` is
   re-pointed at THEME tan in system.ts — the full palette (`fg`, `solid`,
   `contrast`, `subtle`), so every palette-relative token below keeps
   working. `DESIGN.oneColourOneMeaning` off → the 2026-09-21 green/red. */
export type SidePalette = "green" | "red" | "purple"

/** Chakra `colorPalette` name per side. */
export const SIDE_PALETTE: Record<BlokSide, SidePalette> = {
    us: "green",
    them: DESIGN.oneColourOneMeaning ? "purple" : "red",
}

export function sidePalette(side: BlokSide): SidePalette {
    return SIDE_PALETTE[side]
}

/** i18n key for a side's default name. */
export function sideNameKey(side: BlokSide): string {
    return side === "us" ? "blok.side.us" : "blok.side.them"
}

/**
 * `BlokGame.names` starts as EMPTY STRINGS and `rename(side, "")` resets a
 * side back to empty — empty means "no name of its own", NOT "no name". So
 * nothing may print `game.names[side]` raw: a saved game would otherwise show
 * a blank header, and storing "MI"/"VI" at creation time would freeze one
 * language into a game that outlives the language switch.
 *
 * Every screen that DISPLAYS a name goes through here. The rename dialog is
 * the one exception — it edits the raw values, because a cleared field has to
 * stay cleared long enough to be saved as a reset.
 */
export function useSideNames(names: Record<BlokSide, string>): Record<BlokSide, string> {
    const { t } = useTranslation()
    return {
        us: names.us?.trim() || t(sideNameKey("us")),
        them: names.them?.trim() || t(sideNameKey("them")),
    }
}

/** Same fallback outside a component — for a row rendering some OTHER game's
 *  names (the archive), where a hook per row is not on. */
export function sideName(
    side: BlokSide,
    names: Record<BlokSide, string>,
    t: (key: string) => string,
): string {
    return names[side]?.trim() || t(sideNameKey(side))
}

/** i18n key for "<side> won". */
export function sideWinnerKey(side: BlokSide): string {
    return side === "us" ? "blok.winner.us" : "blok.winner.them"
}
