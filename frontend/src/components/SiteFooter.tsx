import type { BoxProps } from "@chakra-ui/react"
import { Box, Flex, Text } from "@chakra-ui/react"
import { Link as RouterLink, useLocation } from "react-router-dom"
import { useTranslation } from "../i18n"
import { isGameRoute, publicOrigin } from "../site"
import KodekCredit from "./KodekCredit"
import { SHORT_LANDSCAPE } from "../utils/shortLandscape"
import { NAV_TOP } from "./navChrome"
import { NATIVE_TAB_BAR } from "./nativeTabBarState"

/** "https://bela-turniri.com" → "bela-turniri.com" (or whichever games twin
 *  the visitor is on — see `publicOrigin` in site.ts) — the copyright line
 *  wants the bare host, not the scheme. */
const FOOTER_DOMAIN = publicOrigin.replace(/^https?:\/\//, "")

/* ──────────────────────────────────────────────────────────────────────────
   SiteFooter — global footer rendered once in App.tsx, under the routed
   content, as a sibling of every page. Not a floating/glass surface (see
   design rules: glass is reserved for chrome that overlaps content — the
   sticky header, the mobile tab bar) — this sits in normal document flow,
   so it gets an ordinary opaque `bg.panel` + a hairline top border like any
   other in-flow surface.

   Layout: App.tsx wraps NavBar + the routed Container + this footer in a
   `minH="100dvh"` flex column and passes `mt="auto"` down to us — the
   classic sticky-footer trick. On a page shorter than the viewport that
   margin expands to fill the gap and the footer lands on the viewport's
   bottom edge; on a longer page it collapses to ~0 and the footer just
   follows the content. Deliberately NOT position:fixed — MobileTabBar
   already owns the fixed bottom slot on mobile, and stacking two fixed
   bars would be a layering mess.

   Mobile clearance: MobileTabBar is fixed and paints on top of whatever is
   at the bottom of the document, so once this footer becomes the last
   in-flow element on the page (which it now always is), IT is what needs
   to clear the bar — not the page content above it. `mb` (not `pb`) is used
   so the reserved space stays transparent rather than stretching this
   footer's own background/border down into the gap.
   ────────────────────────────────────────────────────────────────────── */

export default function SiteFooter(props: BoxProps) {
    const { t } = useTranslation()
    const { pathname } = useLocation()
    const year = new Date().getFullYear()

    // The create-tournament wizard claims the whole viewport on purpose —
    // CreateTournamentPage.tsx sizes itself to `100dvh - chrome above` so
    // its own sticky "Odustani / Dalje" bar sits on the true bottom edge
    // with zero page scroll, and MobileTabBar already hides on this same
    // route for the same reason. Rendering this footer here as well would
    // push the document past 100dvh and bring the scrollbar (and a dead
    // gap under the action bar) right back.
    //
    // /igra* is the same deal: the game table is a `100dvh - chrome` column
    // with the hand docked at its bottom edge, and MobileTabBar hides there
    // for exactly this reason too.
    // `/blok` joins them (2026-09-09, reported): the blok sizes itself to
    // `100dvh - chrome` on a phone precisely so the PAGE does not scroll and
    // only the deal list inside it does. A footer under that column makes the
    // document taller than the viewport all the same, and because the score
    // card is `position: sticky` the result was the worst of both — a drag
    // started anywhere outside the inner scroller slid the whole screen up
    // UNDER the pinned card, revealing nothing but the footer.
    if (
        pathname.startsWith("/turniri/novi")
        || isGameRoute(pathname)
        || pathname.startsWith("/blok")
    ) return null

    // Sign-in / sign-up (2026-12-02, owner): MobileTabBar hides itself there,
    // so the 100px this footer reserves for it on a phone was dead space
    // under the form — and the only reason a form that fits could be scrolled.
    const noTabBar = pathname.startsWith("/prijava") || pathname.startsWith("/registracija")
        || pathname.startsWith("/zaboravljena-lozinka") || pathname.startsWith("/racun/akcija")

    return (
        <Box
            as="footer"
            borderTopWidth="0"
            borderColor="border.subtle"
            bg="transparent"
            // Mobile (base/sm) does not show the footer at all — Kontakt /
            // Privatnost / Uvjeti are reachable from the menu, and on a phone
            // the strip only ever appeared squeezed between the content and
            // the fixed MobileTabBar. The element still renders there, just
            // empty: its `mb` is what reserves the room the fixed tab bar
            // paints over (~64px bar body + 28px raised Kreiraj circle ≈ 100px,
            // plus the iOS home-indicator inset), and `mt="auto"` from App.tsx
            // keeps that reserve pinned to the bottom of short pages. md+
            // hides the tab bar, so the reserve drops and the footer shows.
            // The games app's native shell (2026-10-14, design review): its
            // tab bar is 49 pt, not the web bar's raised 100 px, and App.tsx
            // already folds it into `--safe-bottom` for the page.
            mb={NATIVE_TAB_BAR || noTabBar ? "var(--safe-bottom)" : "calc(100px + var(--safe-bottom))"}
            // Desktop: always on screen, pinned to the viewport bottom
            // (2026-09-29, owner). `sticky`, not `fixed`: it stays the last
            // in-flow child of App.tsx's 100dvh column, so it never covers the
            // end of a page — it simply scrolls into its own slot there. The
            // game routes already return null above.
            //
            // 2026-10-12, owner: pinned from `lg` only. At 768–1023 px (a
            // tablet in portrait, a Fold opened sideways at 840×690) the
            // credit, links and copyright wrap onto two or three lines, and
            // ~90 px of a near-square screen permanently under the content
            // was what read as broken. Below `lg` it simply follows the page.
            position={{ base: "static", lg: "sticky" }}
            bottom="0"
            zIndex={{ lg: "sticky" }}
            // A phone held sideways (2026-10-12, owner): ~55 px of a 390 px
            // screen was this strip, pinned. There it is an ordinary
            // last-in-flow block — reached only at the end of the content —
            // and shows its links at every width (the bottom tab bar it used
            // to reserve room for is not drawn in this mode).
            // From 600 px (`NAV_TOP`, 2026-10-12) there is no bottom tab bar
            // to reserve room for, so the footer is a real strip there.
            css={{
                [NAV_TOP]: {
                    mb: "0",
                    borderTopWidth: "1px",
                    bg: "bg.panel",
                },
                [SHORT_LANDSCAPE]: {
                    position: "static",
                    mb: "0",
                    borderTopWidth: "1px",
                    bg: "bg.panel",
                },
            }}
            {...props}
        >
            <Flex
                // Native games app (2026-10-14, design review): no hamburger
                // any more, so Pravila / Kontakt / Privatnost / Uvjeti live
                // here at every width.
                display={NATIVE_TAB_BAR ? "flex" : "none"}
                maxW="6xl"
                mx="auto"
                px={{ base: "4", md: "6" }}
                // md+ is a mouse layout: a slim strip (2026-12-07, owner), ~36px.
                py={{ base: "4", md: "1" }}
                align="center"
                justify="space-between"
                gap={{ base: "3", md: "6" }}
                wrap="wrap"
                fontSize="xs"
                color="fg.muted"
                css={{
                    [NAV_TOP]: { display: "flex" },
                    [SHORT_LANDSCAPE]: { display: "flex", py: "1", gap: "3", fontSize: "2xs", "& a": { py: "1" } },
                }}
            >
                {/* Who built it, on the far left (2026-09-29, owner). */}
                <KodekCredit />
                <Flex align="center" gap="6" wrap="wrap" justify="center">
                    <Flex gap={{ base: "3", md: "5" }} wrap="wrap" justify="center">
                        <Box asChild py={{ base: "2", md: "1" }} _hover={{ color: "fg" }}>
                            <RouterLink to="/pravila">{t("common.footer.rulesLink")}</RouterLink>
                        </Box>
                        <Box asChild py={{ base: "2", md: "1" }} _hover={{ color: "fg" }}>
                            <RouterLink to="/kontakt">{t("common.footer.contactLink")}</RouterLink>
                        </Box>
                        <Box asChild py={{ base: "2", md: "1" }} _hover={{ color: "fg" }}>
                            <RouterLink to="/privatnost">{t("common.footer.privacyLink")}</RouterLink>
                        </Box>
                        <Box asChild py={{ base: "2", md: "1" }} _hover={{ color: "fg" }}>
                            <RouterLink to="/uvjeti">{t("common.footer.termsLink")}</RouterLink>
                        </Box>
                    </Flex>
                    <Text whiteSpace="nowrap">
                        {t("common.footer.copyright", { year, domain: FOOTER_DOMAIN })}
                    </Text>
                </Flex>
            </Flex>
        </Box>
    )
}
