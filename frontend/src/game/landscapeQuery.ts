/** The ONE media query for the full-screen landscape table (2026-10-12):
 *  a phone held sideways. Since the app-wide short-landscape mode (same day)
 *  it lives in `utils/shortLandscape.ts` and is re-exported here under its
 *  game name, so the table and the rest of the app can never disagree about
 *  where landscape starts. Still dependency-free: `App.tsx` reads it on
 *  every route and must not pull `tableStyles.ts` — with its felt texture
 *  data-URI — into the entry chunk. `tableStyles.LANDSCAPE_TABLE` wraps it
 *  for `css` blocks. */
export { SHORT_LANDSCAPE_QUERY as LANDSCAPE_TABLE_QUERY } from "../utils/shortLandscape"

/** …and a TABLET held sideways (2026-10-29, owner: "tablet da koristi cijeli
 *  ekran"): taller than any sideways phone (the short query above stops at
 *  560) AND `isTablet()` from `utils/tablet.ts` — which is what says
 *  "touch, past the phone breakpoint" (or the dev override), so a desktop
 *  browser never matches and a desktop check with the override does.
 *  `useLandscapeTable` takes EITHER; the app's compact chrome
 *  (`SHORT_LANDSCAPE`) deliberately does not, so a tablet's other screens
 *  keep the full chrome. */
export const TABLET_LANDSCAPE_QUERY = "(orientation: landscape) and (min-height: 561px)"
