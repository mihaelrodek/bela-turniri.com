/* ──────────────────────────────────────────────────────────────────────────
   Design-review switches (2026-10-14, design review).

   Each structural change from docs/design/review-2026-10-14 ("Faza 2" and the
   native tab bar from "Faza 3") sits behind ONE boolean here, so the owner can
   revert any of them with a one-line edit and a rebuild. Read them as
   constants (`DESIGN.nativeSheets`), never copy them into state: the bundler
   folds a `false` branch away.

   nativeSheets        CreateGame / JoinByCode / GameSettings / blok
                       RoundEntry become real bottom sheets on phones (< sm):
                       Ark drawer, grabber, swipe-to-dismiss with velocity,
                       snap points on the settings sheet. ≥ sm keeps the
                       centred dialogs (`components/sheet/AdaptiveSheet.tsx`).
   hideNavInRoom       No web NavBar / footer / tab bar around the PORTRAIT
                       game table while a deal is up — the landscape table
                       already does this (`landscapeTableStore`).
   systemTheme         Theme gets a third choice, "Sustav", and a visitor
                       with nothing stored follows the OS (`color-mode.tsx`).
   nativeTabBar        In the Capacitor shell of the games app the web header
                       + hamburger give way to a bottom tab bar
                       Igraj · Blok · Profil (`components/NativeTabBar.tsx`).
   oneColourOneMeaning "Igra se" is `live` (orange) everywhere it is shown in
                       the lobby, and blok ONI wears tan like the table.
                       See docs/DESIGN-PRINCIPLES.md §2.
   ────────────────────────────────────────────────────────────────────── */
export const DESIGN = {
    nativeSheets: true,
    hideNavInRoom: true,
    systemTheme: true,
    nativeTabBar: true,
    oneColourOneMeaning: true,
} as const
