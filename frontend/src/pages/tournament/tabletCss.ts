import { TABLET } from "../../utils/tablet"

/* Tablet styling shared by the tournament page (2026-10-29, owner). Keyed on
   `html[data-tablet]`, so phones and desktop never see any of it. */

/** Centred dialogs: a touch roomier on a tablet (560px, 24px padding). */
export const TABLET_DIALOG = { [TABLET]: { maxW: "560px" } } as const

/** Header / body / footer of a dialog that set a tighter phone padding. */
export const TABLET_DIALOG_PART = { [TABLET]: { px: "6" } } as const
