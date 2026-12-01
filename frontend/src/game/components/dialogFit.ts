import { SHORT_LANDSCAPE } from "../../utils/shortLandscape"

/* ──────────────────────────────────────────────────────────────────────────
   Game dialogs on a phone held sideways (2026-10-12, owner).

   Chakra's `scrollBehavior="inside"` caps the content at `100% - 7.5rem`,
   which on 375–430 px of height left a 255–310 px window with 24 px header
   padding, 24 px body padding and a footer eating most of it. Spread this
   into a `Dialog.Content`'s `css`: in short landscape the dialog may use
   the whole height bar an 8 px margin, the header/body/footer paddings
   shrink, and the content scrolls inside rather than being cut. A dialog
   that keeps the default `outside` scroll still benefits from the tighter
   paddings. Every other viewport is untouched.
   ────────────────────────────────────────────────────────────────────── */
export const DIALOG_SHORT_LANDSCAPE = {
    [SHORT_LANDSCAPE]: {
        maxH: "calc(100dvh - 16px)",
        overflowY: "auto",
        "--dialog-margin": "8px",
        "& [data-part='header']": { pt: "3", pb: "2" },
        "& [data-part='body']": { pt: "1", pb: "3" },
        "& [data-part='footer']": { pt: "1", pb: "3" },
    },
} as const
