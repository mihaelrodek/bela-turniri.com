import type { BlokRound, BlokSide } from "./types"

/** What the deal form is doing: nothing, adding a fresh deal (with the side
 *  that called trump preselected), or editing a recorded deal. */
export type EntryState =
    | { mode: "closed" }
    | { mode: "add"; caller: BlokSide }
    | { mode: "edit"; round: BlokRound }

/** `entry` may point at a deal that has since vanished (long-press delete,
 *  undo, new game, a remote sync). An edit survives only while its deal is
 *  still in `rounds`; otherwise it reads as "closed". Every other entry is
 *  returned as is (same reference). */
export function liveEntryFor(entry: EntryState, rounds: readonly Pick<BlokRound, "id">[]): EntryState {
    if (entry.mode === "edit" && !rounds.some((r) => r.id === entry.round.id)) {
        return { mode: "closed" }
    }
    return entry
}
