import { Box, Text } from "@chakra-ui/react"
import type { ReactNode } from "react"
import { Link as RouterLink, useLocation } from "react-router-dom"
import { PiCards, PiCardsFill, PiNotePencil, PiNotePencilFill, PiUserCircle, PiUserCircleFill } from "react-icons/pi"
import { useAuth } from "../auth/authContextValue"
import { useTranslation } from "../i18n"
import { gameLobbyPath } from "../site"
import { NATIVE_TAB_BAR_H, RAW_SAFE_BOTTOM, useNativeTabBarVisible } from "./nativeTabBarState"

/* ──────────────────────────────────────────────────────────────────────────
   NativeTabBar — Igraj · Blok · Profil at the bottom of the games app's
   native shell (2026-10-14, design review, Faza 3 item 2; look-review.md
   Ekran 8). Replaces the web header + hamburger there; the web keeps both.

   Shaped like UITabBar: 49 pt row + the home-indicator inset, three equal
   columns, icon over an 11 px label, the active tab in brand with a FILLED
   symbol (outline when inactive — HIG tab bars), `aria-current="page"`.
   Tabs only navigate: no action hides behind one.

   Profil goes to the signed-in player's own page, which opens on Postavke
   for its owner (PublicProfilePage) — account deletion is the last card
   there: tab, then "Obriši račun" (2 taps, a scroll between them) instead of
   hamburger → Profil → scroll → button (App Review 5.1.1(v)). Signed out it
   lands on /prijava via /profil.

   Glass like the web's bottom bar (`layerStyle="glass.bar"`), above page
   chrome (z 900 → 1050: above the blok's MI/VI bar, 940, which App.tsx lifts
   above this bar anyway), below every overlay.
   ────────────────────────────────────────────────────────────────────── */

type Tab = {
    to: string
    label: string
    icon: ReactNode
    activeIcon: ReactNode
    match: (pathname: string) => boolean
}

const ICON = 25

export default function NativeTabBar() {
    const { t } = useTranslation()
    const { pathname } = useLocation()
    const { user, mySlug } = useAuth()
    const visible = useNativeTabBarVisible()
    if (!visible) return null

    const tabs: Tab[] = [
        {
            to: gameLobbyPath,
            label: t("common.nav.igraj"),
            icon: <PiCards size={ICON} />,
            activeIcon: <PiCardsFill size={ICON} />,
            match: (p) => p === gameLobbyPath || (p.startsWith("/igra") && !p.startsWith("/igra/ucenje")),
        },
        {
            to: "/blok",
            label: t("common.nav.blok"),
            icon: <PiNotePencil size={ICON} />,
            activeIcon: <PiNotePencilFill size={ICON} />,
            match: (p) => p === "/blok" || p.startsWith("/blok/"),
        },
        {
            to: user && mySlug ? `/profil/${mySlug}` : "/profil",
            label: t("common.nav.profil"),
            icon: <PiUserCircle size={ICON} />,
            activeIcon: <PiUserCircleFill size={ICON} />,
            match: (p) => p.startsWith("/profil") || p.startsWith("/prijava") || p.startsWith("/registracija") || p.startsWith("/zaboravljena-lozinka") || p.startsWith("/racun/akcija"),
        },
    ]

    return (
        <Box
            as="nav"
            aria-label={t("common.mobileNav.ariaLabel")}
            position="fixed"
            left="0"
            right="0"
            bottom="0"
            zIndex={1050}
            layerStyle="glass.bar"
            borderTopWidth="1px"
            borderColor="border.glass"
            style={{
                // The raw inset, not `--safe-bottom`: App.tsx redefines that
                // for the page to include this bar.
                paddingBottom: RAW_SAFE_BOTTOM,
                paddingInlineStart: "max(var(--chakra-spacing-2), var(--safe-left))",
                paddingInlineEnd: "max(var(--chakra-spacing-2), var(--safe-right))",
            }}
        >
            <Box display="grid" gridTemplateColumns={`repeat(${tabs.length}, 1fr)`} h={`${NATIVE_TAB_BAR_H}px`}>
                {tabs.map((tab) => {
                    const active = tab.match(pathname)
                    return (
                        <Box
                            asChild
                            key={tab.label}
                            display="flex"
                            flexDirection="column"
                            alignItems="center"
                            justifyContent="center"
                            gap="2px"
                            color={active ? "brand.fg" : "fg.muted"}
                            css={{ touchAction: "manipulation", WebkitTapHighlightColor: "transparent" }}
                            _active={{ opacity: 0.6 }}
                        >
                            <RouterLink to={tab.to} aria-current={active ? "page" : undefined}>
                                {active ? tab.activeIcon : tab.icon}
                                <Text as="span" fontSize="11px" lineHeight="1" fontWeight={active ? "semibold" : "medium"}>
                                    {tab.label}
                                </Text>
                            </RouterLink>
                        </Box>
                    )
                })}
            </Box>
        </Box>
    )
}
