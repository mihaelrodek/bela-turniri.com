/* ──────────────────────────────────────────────────────────────────────────
   entryLayout — what the deal-entry form, the sheet that frames it on a
   phone / desktop and the always-visible panel that frames it on a tablet
   all share: the fit steps (`STEP_VARS`), the control height and the class
   names the sideways-phone grid places by (2026-10-28, owner — split out of
   RoundEntrySheet.tsx when `EntryForm` got a second host, `EntryPanel`;
   a non-component module so react-refresh keeps working in both).
   ────────────────────────────────────────────────────────────────────── */

/** The sheet defines a smaller value on shorter screens (`STEP_VARS`). */
export const CONTROL_H = "var(--blok-entry-control-h, 52px)"

/* ─────────── fitting the sheet to the height that is REALLY there ───────────
   2026-10-03, owner: in the installed PWA the whole sheet fits, but in a
   Safari/Chrome TAB the browser's own toolbars eat ~100 px and the ADUT row
   was cut off behind the pad. `100dvh` already follows those bars, so the
   sheet is exactly as tall as the visible area — what has to change is the
   CONTENT: the steps below shrink keys, controls, gaps and paddings (never
   the digits' legibility) as the visible height falls, down to ~560 px where
   everything still fits without scrolling. Above 900 px nothing changes from
   the comfortable look.

   The step is read from `visualViewport.height` (falls back to
   `innerHeight`), which tracks the collapsing/expanding toolbar. It is a JS
   measurement rather than `@media (max-height)` because on iOS the media
   query reports the LAYOUT viewport and can disagree with the visible one.

     step   visible height    control  key
     xl     >= 900            52       56   (today's roomy look)
     lg     800 - 899         46       46   (today's compact look)
     md     700 - 799         44       42
     sm     600 - 699         40       38
     xs     480 - 599         36       36   (title hidden, tightest paddings)
     xxs    < 480             as xs, and the whole sheet scrolls — a phone on
                              its side has no height for pinned cards + pad.

   Below 600 the controls are under the 40 px tap-target wish on purpose: the
   alternative is hiding something. */
export type SheetStep = "xl" | "lg" | "md" | "sm" | "xs" | "xxs"

export function stepFor(height: number): SheetStep {
    if (height >= 900) return "xl"
    if (height >= 800) return "lg"
    if (height >= 700) return "md"
    if (height >= 600) return "sm"
    if (height >= 480) return "xs"
    return "xxs"
}

const vars = (
    control: number, section: number, row: number, key: number, keyGap: number,
    cardPy: number, cardFs: number, chip: number, hdrPt: number, cardsPb: number,
    footPb: number, btnMt: number, bodyPy: number, title: "block" | "none",
) => ({
    "--blok-entry-control-h": `${control}px`,
    "--blok-entry-section-gap": `${section}px`,
    "--blok-entry-row-gap": `${row}px`,
    "--blok-key-h": `${key}px`,
    "--blok-key-gap": `${keyGap}px`,
    "--blok-card-py": `${cardPy}px`,
    "--blok-card-fs": `${cardFs}px`,
    "--blok-chip-h": `${chip}px`,
    "--blok-hdr-pt": `${hdrPt}px`,
    "--blok-cards-pb": `${cardsPb}px`,
    "--blok-foot-pb": `${footPb}px`,
    "--blok-btn-mt": `${btnMt}px`,
    "--blok-body-py": `${bodyPy}px`,
    "--blok-title-display": title,
})

export const STEP_VARS: Record<SheetStep, Record<string, string>> = {
    xl: vars(52, 16, 12, 56, 8, 8, 36, 36, 16, 12, 16, 12, 8, "block"),
    lg: vars(46, 8, 12, 46, 8, 8, 36, 36, 16, 12, 16, 12, 8, "block"),
    md: vars(44, 8, 12, 42, 8, 6, 32, 34, 12, 8, 12, 8, 4, "block"),
    sm: vars(40, 6, 10, 38, 6, 4, 28, 32, 8, 6, 8, 6, 2, "block"),
    xs: vars(36, 4, 8, 36, 5, 3, 24, 30, 6, 4, 6, 4, 0, "none"),
    xxs: vars(36, 4, 8, 36, 5, 3, 24, 30, 6, 4, 6, 4, 0, "none"),
}

/* ─────────── a phone on its side: two panes, not one long scroll ───────────
   2026-10-12, owner. Below 480 px of height the sheet used to stack header,
   cards, declarations, trump AND the pad into one column and scroll it — on a
   375 px landscape phone that put the pad two screens down from the figure it
   types into. The width is what a sideways phone has plenty of, so the sheet
   becomes a grid: who-called, the two side cards and the declarations / trump
   (scrolling on its own if it must) on the left; the pad and Odustani /
   Spremi on the right, full height, keys sized to the height that is there.

   Each piece is placed by class name rather than by `data-part`, because the
   side cards are a plain HStack that has no slot part of its own. */
export const LANDSCAPE_CLASS = {
    header: "blok-entry-header",
    cards: "blok-entry-cards",
    body: "blok-entry-body",
    footer: "blok-entry-footer",
} as const

