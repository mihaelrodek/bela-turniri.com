/* ──────────────────────────────────────────────────────────────────────────
   Site design flags — 2026-10-14, art-director pass
   (docs/design/review-2026-10-14/art-director-critique.md, plan Faza 2 #6 and
   Faza 3 #5–6).

   Each structural change of that pass on bela-turniri.com sits behind one of
   these booleans, so flipping a single value back to `false` restores the
   previous rendering branch without a revert:

     · typeScale        — screen titles on `textStyle="title"`, section heads a
                          step below, money / time / counts on the mono
                          `numeric` styles, no `FiDollarSign` next to euros.
     · factList         — tournament "Detalji" as a hairline fact list instead
                          of the 10–14 tile grid.
     · leanCards        — `ListingCard` subtraction: time inside the date
                          "pločica", no blur overlays, status pill only for
                          live / full, flat felt placeholder with one suit mark.
     · wallpaperHomeOnly — the card-art wallpaper (`AppBackground`) only on the
                          home listing; every other route gets plain `bg`.
     · motifs           — the three product motifs in place of stock pieces:
                          MI | ONI vertical rule between match scores, the
                          four suit marks as the only ornament (EmptyState),
                          the "pločica" tile for the table number.

   Radius-token migration and the per-prop typography swaps are not flagged:
   each changed prop carries its old value in a trailing `was …` comment.
   ────────────────────────────────────────────────────────────────────── */

export const SITE_DESIGN: Record<"typeScale" | "factList" | "leanCards" | "wallpaperHomeOnly" | "motifs", boolean> = {
    typeScale: true,
    factList: false,
    leanCards: false,
    wallpaperHomeOnly: true,
    motifs: true,
}
