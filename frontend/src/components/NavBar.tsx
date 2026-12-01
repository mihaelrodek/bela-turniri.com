import React, { useEffect, useState, type ReactNode } from "react"
import {
    Box, Flex, HStack, IconButton, Image, Button, Container, Menu, Switch, Text, chakra,
    CloseButton, Drawer, Portal, VStack,
} from "@chakra-ui/react"
import { Link as RouterLink, useLocation, useMatch, useResolvedPath, useNavigate } from "react-router-dom"
import { CardsIcon, LiveRoomsBadge } from "./MobileTabBar"
import {
    FiCalendar, FiEdit3, FiExternalLink, FiHome, FiLogOut, FiMap, FiMenu, FiMoon, FiSun, FiUser, FiVolume2,
    FiBookOpen,
} from "react-icons/fi"
import { useAuth } from "../auth/authContextValue"
import { useColorMode } from "../color-mode-hooks"
import { GAMES_BRAND_NAME, GAMES_ORIGIN, gameLobbyPath, homePath, isGamesSite, siteName } from "../site"
import BrandMark, { BrandWordmark } from "./BrandMark"
import { updateColorMode } from "../api/userMe"
import { useGameEnabled } from "../game/hooks/useGameEnabled"
import { useGameStats } from "../game/hooks/useGameStats"
import { useInstallPrompt, type InstallPromptState } from "../hooks/useInstallPrompt"
import { useInvalidateMyProfile, useMyProfile } from "../hooks/useMyProfile"
import { useTranslation, usePlural } from "../i18n"
import UserAvatar from "./avatars/UserAvatar"
import { InstallAppButton } from "./InstallAppButton"
import LanguagePicker from "./LanguagePicker"
import ThemeChoice from "./ThemeChoice"
import { useWinterMode } from "../winter/winterMode"
import { DESIGN } from "../designFlags"
import LiveDot from "./LiveDot"
import { NAVBAR_H, NAV_TOP, NAV_TOP_QUERY } from "./navChrome"
import { useMediaQuery } from "../hooks/useMediaQuery"
import { useShortLandscape } from "../hooks/useShortLandscape"
import { SHORT_LANDSCAPE, SHORT_LANDSCAPE_QUERY } from "../utils/shortLandscape"
import { open as openWhatsNew, useHasUnseenWhatsNew } from "../whatsNew/store"
import { usePrefetchRoute } from "../hooks/usePrefetchRoute"
import NewBadge from "./NewBadge"
import {
    calendarPageFactory,
    mapPageFactory,
    profilePageFactory,
} from "../routes/lazyPages"
import { preloadVectorBasemap } from "../utils/mapPreload"

/** Map route paths to their chunk factories for prefetching. */
const PREFETCH_MAP: Record<string, (() => Promise<unknown>) | undefined> = {
    "/kalendar": calendarPageFactory,
    // Hover intent only (never on idle): the page chunk plus the MapLibre
    // renderer, its worker pool and the style, so the map paints at once.
    "/karta": () => Promise.all([mapPageFactory(), preloadVectorBasemap()]),
    "/profil": profilePageFactory,
}

/**
 * Inner height of the bar, i.e. NAVBAR_H minus the 1px bottom hairline.
 * Pinned explicitly rather than derived from padding + content so the header
 * measures EXACTLY what navChrome promises — several screens (tournament
 * sidebar, mobile section band, the map's computed height) position
 * themselves against those numbers and a drift shows up as a gap or overlap.
 */
const BAR_H = {
    base: `${NAVBAR_H.base - 1}px`,
    md: `${NAVBAR_H.md - 1}px`,
}

/* ── Phone held sideways (2026-10-12, owner) ────────────────────────────────
   360–430 px of height on a 667–932 px wide screen: the desktop row is the
   one that renders (whatever the width — the mobile top bar and the bottom
   tab bar both step aside), squeezed to 40 px (`--nav-h` in index.css; 39 +
   the hairline), with smaller pills, the mark without its wordmark and no
   bela.games chip. The header also stops being sticky there, so a scroll
   gives the height back to the page. */
const SL_BAR_H = "39px"
/** Narrow side of the landscape range (an older 667 px phone up to the
 *  ~850 px of most current ones): the pill labels go visually hidden and the
 *  capsule is icons only. The label stays in the DOM as the link's name. */
const SL_ICONS_ONLY = `@media ${SHORT_LANDSCAPE_QUERY} and (max-width: 899px)`
/* ── Tablet / foldable widths (2026-10-12, owner) ───────────────────────────
   The header row renders from 600 px (`NAV_TOP`), and the full row — mark +
   wordmark, five pills with icon AND label, bela.games chip, user name — did
   not fit until ~1100 px: on a Fold opened sideways (840–860 px) the capsule
   ran over the wordmark. So the row sheds in steps instead:
     600–767  icons-only pills (label kept as the link's name), mark only;
     768–1023 labelled pills without their icons, mark only;
     1024+    icon + label, wordmark, user name (truncated);
     1280+    the bela.games chip.
   The `min-height: 561px` keeps the md–lg rule off a phone held sideways,
   whose own rules above decide there. */
const TABLET_ICONS_ONLY = "@media screen and (max-width: 47.99rem)"
const TABLET_LABELS_ONLY = "@media screen and (min-width: 48rem) and (max-width: 63.99rem) and (min-height: 561px)"
const SR_ONLY = {
    position: "absolute",
    width: "1px",
    height: "1px",
    padding: "0",
    margin: "-1px",
    overflow: "hidden",
    clip: "rect(0, 0, 0, 0)",
    whiteSpace: "nowrap",
    borderWidth: "0",
} as const

/**
 * One pill inside the desktop nav capsule below.
 *
 * The links used to float straight on the bar with only the active one
 * carrying a filled background, so the row read as "one button plus some
 * loose text". They now live inside a single rounded container (see
 * `NavCapsule`) and each is a pill within it, which makes the group read as
 * one segmented control — the sibling app's treatment.
 *
 * Colours are semantic tokens, so both themes work without a
 * `useColorModeValue` round-trip: the inactive pill is transparent against
 * the capsule's `bg.subtle` and hovers to `bg.muted`, which is one step
 * LOUDER than the capsule in both directions of the ladder (light
 * gray.50 → gray.100, dark gray.800 → gray.700). Hovering to `bg.panel`
 * would have gone the wrong way in dark and read as a hole in the capsule.
 */
function NavButton({
                       to, exact, icon, accent, isNew, liveBadge, children, onClick,
                   }: {
    to: string
    exact?: boolean
    /** Same glyph the mobile tab bar uses for this destination — see NAV_ITEMS. */
    icon?: ReactNode
    /**
     * Painted as filled even when it is not the current page ("Igraj").
     *
     * The mobile bar gives that destination a raised disc in its middle slot;
     * this is the same emphasis at desktop width, so the two navigations keep
     * agreeing about what stands out. It changes nothing about behaviour — the
     * active pill still wins when you are actually there, so the accent never
     * claims you are on a page you are not.
     */
    accent?: boolean
    isNew?: boolean
    /**
     * Rendered instead of the NOVO badge when present (still hidden while
     * active, same as `isNew`) — the "Igraj · 3 sobe" live-room pill. `null`
     * or `undefined` falls back to the ordinary `isNew` badge, so a caller
     * only has to pass this for the one destination that has live data.
     */
    liveBadge?: React.ReactNode
    children: React.ReactNode
    onClick?: () => void
}) {
    const resolved = useResolvedPath(to)
    const match = useMatch({ path: resolved.pathname, end: !!exact })
    const isActive = !!match
    const prefetch = usePrefetchRoute(PREFETCH_MAP[to])

    return (
        <Button
            asChild
            /* SOLID means "you are here" and nothing else — 2026-09-08, user
               report. The accent used to be solid too, so "Igraj" looked
               exactly like the current page and neither could be read for what
               it was. `subtle` is a pale brand tint: unmistakably highlighted,
               unmistakably not the active pill. When you actually ARE on
               /igra, `isActive` wins and it fills in like every other tab. */
            variant={isActive ? "solid" : accent ? "subtle" : "ghost"}
            colorPalette="brand"
            size="sm"
            // `full` is a real step on the theme's radii scale (src/system.ts),
            // not a hard-coded corner.
            rounded="full"
            px="3"
            gap="1.5"
            color={isActive ? undefined : accent ? "colorPalette.fg" : "fg.soft"}
            _hover={isActive ? undefined : accent ? { bg: "colorPalette.muted" } : { bg: "bg.muted", color: "fg" }}
            onClick={onClick}
            onPointerEnter={prefetch}
            onFocus={prefetch}
            css={{
                [TABLET_ICONS_ONLY]: { px: "2.5", gap: "0" },
                [SHORT_LANDSCAPE]: { h: "28px", minW: "28px", px: "2", fontSize: "xs" },
            }}
        >
            <RouterLink to={to} title={typeof children === "string" ? children : undefined}>
                {/* The icon is decorative here — the link's own text is the
                    accessible name, so no aria-label and no title. */}
                {icon && <Box as="span" display="inline-flex" flexShrink="0" aria-hidden="true"
                    css={{ [TABLET_LABELS_ONLY]: { display: "none" } }}>{icon}</Box>}
                <Box as="span" position="relative" display="inline-flex" alignItems="center"
                    css={{ [TABLET_ICONS_ONLY]: SR_ONLY, [SL_ICONS_ONLY]: SR_ONLY }}>
                    {children}
                    {!isActive && !liveBadge && isNew && <NewBadge ml="1.5" />}
                </Box>
                {!isActive && liveBadge}
            </RouterLink>
        </Button>
    )
}

/**
 * The five destinations, in order, shared by BOTH navigations.
 *
 * The desktop capsule below and `MobileTabBar` render the same list with the
 * same icons and the same labels, so the two bars read as one navigation seen
 * at two widths rather than as two different menus. Each bar keeps its own
 * array (they render very differently), but the CONTENTS must stay in step —
 * change one, change the other.
 *
 * Deliberately absent:
 *   - "Kreiraj turnir" — an action, not a place. It lives in the /turniri
 *     toolbar (TournamentsPage) and in that page's empty state.
 *   - "Pronađi para" — the /pronadi-para page still exists and is still
 *     reachable by URL; it is only out of the menus for now.
 *   - "Profil" — the avatar in the top-right corner is the way there.
 *
 * "Igraj" is ALWAYS here, including in production while the online-bela kill
 * switch (game/hooks/useGameEnabled.ts) is off. The flag no longer decides
 * whether the destination is visible, only whether it is playable: with it
 * off, /igra renders the "dolazi uskoro" page (src/game/GameFeatureGate.tsx).
 * Do not reintroduce a `gameEnabled` filter here — a menu that grows an item
 * a second after load is worse than one that always tells the truth.
 */
type NavItem = {
    to: string
    label: string
    icon: ReactNode
    /** Exact match, so "/" (home) doesn't stay lit on every other page. */
    exact?: boolean
    /** Filled even when it is not the current page — see `NavButton`. */
    accent?: boolean
    isNew?: boolean
}

function buildNavItems(t: (key: string) => string): NavItem[] {
    // Built by APPENDING, not by filtering a full-site array down afterwards
    // (2026-09-29, user report — live DOM still showed "Turniri" on
    // bela.games after a confirmed-fresh deploy). The old filter compared
    // `item.to === gameLobbyPath`, but `gameLobbyPath` IS `"/"` on the games
    // domains — the exact same `to` "Turniri" already had — so the filter's
    // own equality check could not tell the two apart and kept both. Adding
    // each item only under the site it belongs to has no `to` to collide on.
    const items: NavItem[] = []
    if (!isGamesSite) {
        items.push({ to: "/", label: t("common.nav.turniri"), icon: <FiHome size={16} />, exact: true })
        items.push({ to: "/kalendar", label: t("common.nav.kalendar"), icon: <FiCalendar size={16} /> })
    }
    // Online bela (src/game), dead centre — the same slot it holds in the
    // mobile tab bar, where the middle is the thumb's home position. Its
    // label lives in the `game` namespace, not in `common`.
    // The same card mark the mobile bar's centre disc carries — the two
    // bars are one navigation seen at two widths (MobileTabBar's header).
    // On the games domains the lobby IS "/", so it must match exactly there
    // or it would light up on every page.
    items.push({ to: gameLobbyPath, label: t("common.nav.igraj"), icon: <CardsIcon size={16} />, accent: true, isNew: true, exact: isGamesSite })
    if (!isGamesSite) {
        items.push({ to: "/karta", label: t("common.nav.karta"), icon: <FiMap size={16} /> })
    }
    // Bela blok (src/blok) — public offline scorepad, no feature flag, no
    // auth. Its label lives in the `blok` namespace with the rest of that
    // subtree.
    items.push({ to: "/blok", label: t("common.nav.blok"), icon: <FiEdit3 size={16} /> })
    return items
}

/**
 * The segmented container the desktop nav pills sit in.
 *
 * Height budget: this renders only inside the md+ grid, whose row height is
 * pinned to `BAR_H` (NAVBAR_H − 1px hairline = 51px on md). A `size="sm"`
 * Button is 32px, plus `p="1"` (4px twice) and the 1px hairline twice → 42px,
 * comfortably inside 51px. The capsule therefore changes the padding AROUND
 * the links, never the bar's total height, which several screens read back
 * out of `navChrome.ts`.
 *
 * The fill and the hairline carry each other across the themes: in light the
 * `bg.subtle` fill (gray.50) is nearly invisible on the white/glass bar and
 * the `border.subtle` hairline draws the container; in dark the fill
 * (gray.800) does the work over the gray.900 bar and the hairline (also
 * gray.800) simply disappears into it. Neither theme ends up with an
 * invisible or a heavy box.
 */
function NavCapsule({ children, tourAnchor }: { children: React.ReactNode; tourAnchor?: string }) {
    return (
        <HStack
            data-tour={tourAnchor}
            gap="0.5"
            justify="center"
            bg="bg.subtle"
            borderWidth="1px"
            borderColor="border.subtle"
            rounded="full"
            p="1"
            css={{ [SHORT_LANDSCAPE]: { p: "2px" } }}
        >
            {children}
        </HStack>
    )
}

/**
 * "Novosti" row, shared by both the guest hamburger and the signed-in avatar
 * menu — same megaphone icon and unseen dot as `WhatsNewFab`, just as a menu
 * item instead of a floating button. `onSelect` opens the dialog directly
 * (no navigation involved), same as the theme switch/language picker beside
 * it not needing a route.
 */
/** "Pravila" row — the unified bela rulebook (/pravila), in every menu
 *  (2026-09-29, owner request). */
function PravilaMenuItem() {
    const { t } = useTranslation()
    const navigate = useNavigate()
    return (
        <Menu.Item value="pravila" onSelect={() => navigate("/pravila")}>
            <FiBookOpen />
            {t("common.nav.pravila")}
        </Menu.Item>
    )
}

function NovostiMenuItem() {
    const { t } = useTranslation()
    const unseen = useHasUnseenWhatsNew()
    return (
        <Menu.Item value="novosti" onSelect={openWhatsNew}>
            <FiVolume2 />
            {t("common.nav.novosti")}
            {unseen && (
                <Box
                    boxSize="6px"
                    rounded="full"
                    bg="fg.error"
                    ml="1"
                    aria-hidden="true"
                />
            )}
        </Menu.Item>
    )
}

/** Small uppercase section heading inside the dropdowns ("TEMA" / "JEZIK"). */
function MenuSectionLabel({ children }: { children: React.ReactNode }) {
    return (
        <Text
            fontSize="2xs"
            fontWeight="bold"
            letterSpacing="wider"
            textTransform="uppercase"
            color="fg.muted"
        >
            {children}
        </Text>
    )
}

/**
 * Sun/moon slider driving the ONE colour-mode mechanism (`src/color-mode`,
 * next-themes). Flipping it applies the theme locally straight away and, when
 * signed in, persists the choice to the profile exactly like the Postavke tab
 * does — `updateColorMode` + a `qk.profile` invalidation so `ThemeSync` reads
 * the new value back instead of handing the stale one out on the next login.
 */
function ThemeSwitch() {
    const { colorMode, setColorMode } = useColorMode()
    const { user } = useAuth()
    const { t } = useTranslation()
    const invalidateMyProfile = useInvalidateMyProfile()

    async function apply(dark: boolean) {
        const next = dark ? "dark" : "light"
        // Flip locally first — the network round-trip only confirms the save.
        setColorMode(next)
        if (!user) return
        try {
            await updateColorMode(next)
            await invalidateMyProfile()
        } catch {
            // Best-effort: the local theme is already right and the next
            // login resyncs via ThemeSync.
        }
    }

    return (
        <Switch.Root
            checked={colorMode === "dark"}
            onCheckedChange={(e) => { void apply(e.checked) }}
            colorPalette="blue"
            size="lg"
        >
            <Switch.HiddenInput aria-label={t("common.nav.themeLabel")} />
            <Switch.Control>
                <Switch.Thumb>
                    <Switch.ThumbIndicator fallback={<FiSun size={13} />}>
                        <FiMoon size={13} />
                    </Switch.ThumbIndicator>
                </Switch.Thumb>
            </Switch.Control>
        </Switch.Root>
    )
}

/**
 * Install row. Gated on `useInstallPrompt()` here rather than relying on
 * InstallAppButton's own early return, because the surrounding padded and
 * bordered row must disappear too — otherwise browsers that can't install
 * would show an empty divider strip at the bottom of the menu.
 */
function InstallMenuRow({ promptState }: { promptState: InstallPromptState }) {
    const { canInstall, isIos } = promptState
    if (!canInstall && !isIos) return null
    return (
        <Box
            px="3"
            py="2"
            borderTopWidth="1px"
            borderColor="border.subtle"
            onClick={(e) => e.stopPropagation()}
        >
            <InstallAppButton size="sm" variant="labeled" promptState={promptState} />
        </Box>
    )
}

/**
 * "Zimski ugođaj" on/off (2026-12-01, owner) — the same switch as in the
 * game settings sheet and the profile's Postavke, here so a signed-out
 * visitor can turn the snow off too. Rendered only in season
 * (`winter.available`), border and all, like `InstallMenuRow`.
 */
function WinterMenuRow() {
    const { t } = useTranslation()
    const winter = useWinterMode()
    if (!winter.available) return null
    return (
        <Box
            px="3"
            py="2"
            borderTopWidth="1px"
            borderColor="border.subtle"
            onClick={(e) => e.stopPropagation()}
        >
            <HStack justify="space-between" gap="3">
                <MenuSectionLabel>{t("common.winter.toggle")}</MenuSectionLabel>
                <Switch.Root
                    checked={winter.on}
                    onCheckedChange={(e) => winter.setOn(e.checked)}
                    colorPalette="blue"
                    size="md"
                >
                    <Switch.HiddenInput aria-label={t("common.winter.toggle")} />
                    <Switch.Control>
                        <Switch.Thumb />
                    </Switch.Control>
                </Switch.Root>
            </HStack>
        </Box>
    )
}

/**
 * Theme + language + install, the block shared by the signed-in user menu and
 * the signed-out guest menu.
 *
 * These are plain Boxes, NOT Menu.Item — an item would swallow the click and
 * auto-close the menu the moment you flip the switch or pick a language, and
 * you'd have to reopen it to see the result. stopPropagation on the row keeps
 * the menu open for the same reason.
 */
function PreferencesSection({ installPrompt }: { installPrompt: InstallPromptState }) {
    const { t } = useTranslation()
    return (
        <>
            <Box
                px="3"
                py="2"
                mt="1"
                borderTopWidth="1px"
                borderColor="border.subtle"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Three choices since 2026-10-14 (design review): Sustav ·
                    Svijetla · Tamna, stacked like the language picker below —
                    a two-state switch cannot say "follow the device". */}
                {DESIGN.systemTheme ? (
                    <>
                        <MenuSectionLabel>{t("common.nav.themeLabel")}</MenuSectionLabel>
                        <Box mt="1.5"><ThemeChoice size="xs" /></Box>
                    </>
                ) : (
                    <HStack justify="space-between">
                        <MenuSectionLabel>{t("common.nav.themeLabel")}</MenuSectionLabel>
                        <ThemeSwitch />
                    </HStack>
                )}
            </Box>
            <Box
                px="3"
                py="2"
                borderTopWidth="1px"
                borderColor="border.subtle"
                onClick={(e) => e.stopPropagation()}
            >
                <MenuSectionLabel>{t("common.language.label")}</MenuSectionLabel>
                <Box mt="1.5">
                    <LanguagePicker />
                </Box>
            </Box>
            <WinterMenuRow />
            <InstallMenuRow promptState={installPrompt} />
        </>
    )
}

/**
 * Signed-out visitors have no user pill to hang the preferences off, so a
 * small hamburger next to "Prijava" carries theme + language + install
 * instead. Anonymous visitors must be able to reach all three; rendering this
 * alongside a signed-in avatar menu would just be a redundant second dropdown,
 * hence it is guest-only.
 */
function GuestMenu({ tourAnchor }: { tourAnchor?: string }) {
    const { t } = useTranslation()
    /* The guest menu body is mounted lazily by Chakra. Listen for the
       one-shot install event here, while the hamburger trigger is always on
       screen, then pass the captured prompt into the menu row. */
    const installPrompt = useInstallPrompt()
    return (
        <Menu.Root>
            <Menu.Trigger asChild>
                <IconButton
                    aria-label={t("common.nav.menuAriaLabel")}
                    title={t("common.nav.menuAriaLabel")}
                    size="sm"
                    variant="ghost"
                    rounded="full"
                    data-tour={tourAnchor}
                    css={{ [SHORT_LANDSCAPE]: { h: "28px", w: "28px", minW: "28px" } }}
                >
                    <FiMenu />
                </IconButton>
            </Menu.Trigger>
            <Menu.Positioner>
                <Menu.Content minW="220px">
                    <PravilaMenuItem />
                    <NovostiMenuItem />
                    <PreferencesSection installPrompt={installPrompt} />
                </Menu.Content>
            </Menu.Positioner>
        </Menu.Root>
    )
}

/**
 * Signed-in menu: profile link → TEMA → JEZIK → (install, when the browser
 * offers it) → sign out. "Odjavi se" sits last behind its own divider so a
 * mis-tap next to "Profil" can't cost a login.
 */
function UserMenu({ tourAnchor, compact }: { tourAnchor?: string; compact?: boolean }) {
    const { user, signOut } = useAuth()
    const { data: profile } = useMyProfile()
    const navigate = useNavigate()
    const { t } = useTranslation()
    const installPrompt = useInstallPrompt()

    async function onSignOut() {
        try {
            await signOut()
        } finally {
            navigate(homePath)
        }
    }

    if (!user) return null
    return (
        <Menu.Root>
            {/* The avatar + name sit in their own pill, matching the nav
                capsule's treatment (same fill, same hairline, same `full`
                radius) so the two clusters read as one system. `compact` is
                the mobile top bar: there it stays a plain ghost button,
                because at 390px the pill's extra padding is width the bar
                cannot spare. */}
            <Menu.Trigger asChild>
                <Button
                    aria-label={t("common.nav.profileMenuAriaLabel")}
                    size="sm"
                    variant="ghost"
                    px={compact ? 1 : undefined}
                    pl={compact ? undefined : "1"}
                    pr={compact ? undefined : { base: "1", lg: "3" }}
                    gap={compact ? undefined : "2"}
                    rounded={compact ? undefined : "full"}
                    bg={compact ? undefined : "bg.subtle"}
                    borderWidth={compact ? undefined : "1px"}
                    borderColor={compact ? undefined : "border.subtle"}
                    _hover={compact ? undefined : { bg: "bg.muted" }}
                    data-tour={tourAnchor}
                >
                    <UserAvatar
                        avatarUrl={profile?.avatarUrl ?? null}
                        avatarPreset={profile?.avatarPreset ?? null}
                        name={user.displayName || user.email}
                        alt={user.displayName ?? t("common.nav.avatarAlt")}
                        size="28px"
                        fontSize="2xs"
                        fontWeight="semibold"
                    />
                    {!compact && (
                        <Box display={{ base: "none", lg: "block" }} fontSize="sm" fontWeight="medium"
                            maxW="160px" truncate>
                            {user.displayName || user.email}
                        </Box>
                    )}
                </Button>
            </Menu.Trigger>
            <Menu.Positioner>
                <Menu.Content minW="240px">
                    {/* No "Prijavljen kao <e-mail>" header — the trigger pill
                        already shows who is signed in, and the raw address
                        added nothing but a PII line on screen. The menu now
                        starts straight at the items, like the sibling app's.
                        Bela has no Obavijesti / Cjenik / Vodič / Kontakt
                        pages, so only its own real destination (Profil) is
                        listed — a link to a route that does not exist would
                        be worse than a short menu. */}
                    <Menu.Item value="profile" onSelect={() => navigate("/profil")}>
                        <FiUser /> {t("common.nav.profil")}
                    </Menu.Item>
                    <PravilaMenuItem />
                    <NovostiMenuItem />
                    <PreferencesSection installPrompt={installPrompt} />
                    <Menu.Item
                        value="logout"
                        onSelect={onSignOut}
                        mt="1"
                        borderTopWidth="1px"
                        borderColor="border.subtle"
                    >
                        <FiLogOut /> {t("common.nav.logout")}
                    </Menu.Item>
                </Menu.Content>
            </Menu.Positioner>
        </Menu.Root>
    )
}

/**
 * Small outline chip pointing at bela.games — the dedicated site for the
 * SAME online-bela lobby this build also renders at /igra (2026-09-23, owner
 * request). Desktop-only: `GamesSiteBanner` on the lobby page itself already
 * carries this on mobile, where the right cluster has no room for a second
 * pill next to the auth button. Kept visually quieter than `NavCapsule`'s
 * pills — outline, not filled — so it doesn't compete with the actual nav.
 */
function GamesSiteLinkChip() {
    return (
        <Button asChild size="sm" variant="outline" rounded="full" color="fg.muted" borderColor="border.subtle"
            flexShrink="0"
            // 1280 px and up only (2026-10-12, owner): below that the row
            // needs this width for the pills; /igra's GamesSiteBanner still
            // carries the pointer at every width.
            css={{ display: "none", "@media screen and (min-width: 80rem)": { display: "inline-flex" }, [SHORT_LANDSCAPE]: { display: "none" } }}>
            <chakra.a
                href={GAMES_ORIGIN}
                target="_blank"
                rel="noopener noreferrer"
                display="inline-flex"
                alignItems="center"
                gap="1"
            >
                {/* The app's own mark + product name (2026-09-23, owner) —
                    "bela.games" read as a bare domain; this reads as a product. */}
                <Image src="/games/symbol.svg" alt="" boxSize="18px" rounded="sm" />
                {GAMES_BRAND_NAME} <FiExternalLink size={13} />
            </chakra.a>
        </Button>
    )
}

/**
 * Right-hand cluster. Signed in: just the avatar pill (everything else is
 * inside its menu). Signed out: "Prijava" plus the guest hamburger.
 *
 * Module-level, NOT nested inside NavBar: a component declared in the render
 * body is a brand-new type on every parent render, so React would unmount and
 * remount the whole dropdown — and flipping the theme invalidates `qk.profile`,
 * which re-renders NavBar, which used to snap the menu shut mid-interaction.
 */
function AuthArea({ compact, tourAnchor }: { compact?: boolean; tourAnchor?: string }) {
    const { user, loading } = useAuth()
    const { t } = useTranslation()

    if (loading) return null
    if (!user) {
        // Single Prijava button — the login page itself has a "Nemaš račun?
        // Registriraj se" link, so showing both buttons in the navbar was
        // redundant noise.
        return (
            <HStack gap="1.5">
                <Button asChild size="sm" variant="solid" colorPalette="blue"
                    css={{ [SHORT_LANDSCAPE]: { h: "28px", px: "2.5", fontSize: "xs" } }}>
                    <RouterLink to="/prijava">{t("common.nav.login")}</RouterLink>
                </Button>
                <GuestMenu tourAnchor={tourAnchor} />
            </HStack>
        )
    }
    return <UserMenu tourAnchor={tourAnchor} compact={compact} />
}

/* ── bela.games mobile bar (2026-09-20, owner's design) ─────────────────────
   The games site has exactly two places to be, so they are a SWITCH in the
   middle of the header rather than a tab bar at the bottom: mark on the left
   (no wordmark — the address bar and the icon already say it), Igraj | Blok
   in the centre, and one hamburger on the right that opens a side drawer with
   everything else (account, news, theme, language, install, sign out). The
   bottom tab bar is not rendered at all on this site (`MobileTabBar`). */

function GamesSwitch() {
    const { t } = useTranslation()
    const { pathname } = useLocation()
    const onBlok = pathname.startsWith("/blok")
    const items = [
        { to: gameLobbyPath, label: t("common.nav.igraj"), icon: <CardsIcon size={16} />, active: !onBlok },
        { to: "/blok", label: t("common.nav.blok"), icon: <FiEdit3 size={15} />, active: onBlok },
    ]
    // Same live-room pull as NavBar's desktop capsule (useGameStats.ts, one
    // shared poller — mounting this alongside the desktop capsule never
    // starts a second interval). Games-site visitors only ever see this
    // switch, never the capsule, so it gets its own compact rendering rather
    // than reusing NavButton's pill markup.
    const gameEnabled = useGameEnabled()
    const gameStats = useGameStats(gameEnabled)
    const plural = usePlural()
    const liveRooms = gameStats?.rooms ?? 0
    return (
        <HStack
            as="nav"
            aria-label={t("common.mobileNav.ariaLabel")}
            gap="0.5"
            p="0.5"
            rounded="full"
            bg="bg.subtle"
            borderWidth="1px"
            borderColor="border.subtle"
        >
            {items.map((item) => (
                <chakra.a
                    key={item.to}
                    asChild
                    position="relative"
                    display="inline-flex"
                    alignItems="center"
                    gap="1.5"
                    h="32px"
                    px="3.5"
                    rounded="full"
                    fontSize="sm"
                    fontWeight="semibold"
                    textDecoration="none"
                    bg={item.active ? "brand.solid" : "transparent"}
                    color={item.active ? "brand.contrast" : "fg.muted"}
                    _hover={{ textDecoration: "none", color: item.active ? "brand.contrast" : "fg" }}
                    transition="background 0.15s ease, color 0.15s ease"
                >
                    <RouterLink to={item.to} aria-current={item.active ? "page" : undefined}>
                        {item.icon}
                        {item.label}
                        {/* Floating shoulder bubble, same shape MobileTabBar's
                            raised "Igraj" disc wears on bela-turniri.com
                            (2026-09-29, user request), not inline text inside
                            the pill. Shown only while "Igraj" is NOT the
                            current tab — "samo ako si na blok" — both because
                            the count answers a question you've already
                            answered by being there, and because it already
                            covers "inside an active table" for free: a table
                            page isn't `/blok` either, so `onBlok` is false and
                            "Igraj" reads as active there too. */}
                        {item.to === gameLobbyPath && liveRooms > 0 && onBlok && (
                            <LiveRoomsBadge
                                count={liveRooms}
                                ariaLabel={plural("common.nav.liveRoomsAria", liveRooms)}
                                position="absolute"
                                top="-6px"
                                right="-6px"
                                zIndex="1"
                            />
                        )}
                    </RouterLink>
                </chakra.a>
            ))}
        </HStack>
    )
}

/** One row of the side drawer: icon, label, optional trailing node. */
function DrawerRow({ icon, children, onClick, danger }: {
    icon: ReactNode
    children: ReactNode
    onClick: () => void
    danger?: boolean
}) {
    return (
        <Button
            variant="ghost"
            w="100%"
            h="12"
            px="3"
            justifyContent="flex-start"
            gap="3"
            fontSize="md"
            fontWeight="medium"
            rounded="lg"
            color={danger ? "fg.error" : "fg"}
            onClick={onClick}
        >
            {icon}
            {children}
        </Button>
    )
}

function GamesSideMenu({ tourAnchor }: { tourAnchor?: string }) {
    const { t } = useTranslation()
    const { user, signOut } = useAuth()
    const { data: profile } = useMyProfile()
    const navigate = useNavigate()
    const installPrompt = useInstallPrompt()
    const unseen = useHasUnseenWhatsNew()
    const [open, setOpen] = useState(false)

    const go = (to: string) => {
        setOpen(false)
        navigate(to)
    }
    async function onSignOut() {
        setOpen(false)
        try {
            await signOut()
        } finally {
            navigate(homePath)
        }
    }

    return (
        <Drawer.Root open={open} onOpenChange={(e) => setOpen(e.open)} placement="end" size="xs">
            <Drawer.Trigger asChild>
                <IconButton
                    aria-label={t("common.nav.menuAriaLabel")}
                    title={t("common.nav.menuAriaLabel")}
                    size="sm"
                    variant="ghost"
                    rounded="full"
                    position="relative"
                    data-tour={tourAnchor}
                >
                    <FiMenu />
                    {unseen && (
                        <Box position="absolute" top="1.5" right="1.5" boxSize="7px" rounded="full" bg="fg.error" aria-hidden="true" />
                    )}
                </IconButton>
            </Drawer.Trigger>
            <Portal>
                <Drawer.Backdrop />
                <Drawer.Positioner>
                    <Drawer.Content
                        /* OPAQUE on purpose. The drawer recipe's stock
                           `bg.panel` is 61% translucent and a sliding panel
                           cannot hold a backdrop blur, so the lobby read
                           straight through the menu (2026-09-20, user report:
                           "previše glossy"). A side menu is a solid sheet. */
                        bg="bg.opaque"
                        shadow="xl"
                        css={{
                            paddingTop: "var(--safe-top)",
                            paddingBottom: "var(--safe-bottom)",
                            paddingRight: "var(--safe-right)",
                        }}
                    >
                        <Drawer.Header pb="2">
                            {user ? (
                                <HStack gap="3" minW="0">
                                    <UserAvatar
                                        avatarUrl={profile?.avatarUrl ?? null}
                                        avatarPreset={profile?.avatarPreset ?? null}
                                        name={user.displayName || user.email}
                                        alt={user.displayName ?? t("common.nav.avatarAlt")}
                                        size="40px"
                                        fontSize="sm"
                                        fontWeight="semibold"
                                    />
                                    <Drawer.Title fontSize="md" truncate>
                                        {user.displayName || user.email}
                                    </Drawer.Title>
                                </HStack>
                            ) : (
                                <Drawer.Title fontSize="md">{siteName}</Drawer.Title>
                            )}
                            <Drawer.CloseTrigger asChild>
                                <CloseButton size="sm" />
                            </Drawer.CloseTrigger>
                        </Drawer.Header>
                        <Drawer.Body px="2" pt="1">
                            <VStack align="stretch" gap="0.5">
                                {user ? (
                                    <DrawerRow icon={<FiUser />} onClick={() => go("/profil")}>
                                        {t("common.nav.profil")}
                                    </DrawerRow>
                                ) : (
                                    <Button colorPalette="brand" size="lg" mx="1" mb="2" onClick={() => go("/prijava")}>
                                        {t("common.nav.login")}
                                    </Button>
                                )}
                                <DrawerRow icon={<FiBookOpen />} onClick={() => go("/pravila")}>
                                    {t("common.nav.pravila")}
                                </DrawerRow>
                                <DrawerRow
                                    icon={<FiVolume2 />}
                                    onClick={() => {
                                        setOpen(false)
                                        openWhatsNew()
                                    }}
                                >
                                    {t("common.nav.novosti")}
                                    {unseen && <Box boxSize="6px" rounded="full" bg="fg.error" aria-hidden="true" />}
                                </DrawerRow>
                            </VStack>
                            <PreferencesSection installPrompt={installPrompt} />
                            {user && (
                                <Box mt="2" pt="2" borderTopWidth="1px" borderColor="border.subtle">
                                    <DrawerRow icon={<FiLogOut />} onClick={() => { void onSignOut() }} danger>
                                        {t("common.nav.logout")}
                                    </DrawerRow>
                                </Box>
                            )}
                        </Drawer.Body>
                    </Drawer.Content>
                </Drawer.Positioner>
            </Portal>
        </Drawer.Root>
    )
}

function GamesMobileBar({ tourAnchor }: { tourAnchor?: string }) {
    const { t } = useTranslation()
    return (
        <Flex display="flex" h={BAR_H} align="center" position="relative"
            css={{ [NAV_TOP]: { display: "none" }, [SHORT_LANDSCAPE]: { display: "none" } }}>
            <RouterLink to={homePath} aria-label={t("common.nav.brandAriaLabel", { site: siteName })} style={{ display: "inline-flex" }}>
                <BrandMark alt="" h="30px" w="auto" />
            </RouterLink>
            {/* Centred on the BAR, not on the space left between the two
                side items, which have different widths. */}
            <Box position="absolute" left="50%" top="50%" transform="translate(-50%, -50%)">
                <GamesSwitch />
            </Box>
            <Box flex="1" />
            <GamesSideMenu tourAnchor={tourAnchor} />
        </Flex>
    )
}

export default function NavBar() {
    const { t } = useTranslation()

    /**
     * True when the viewport is below the md breakpoint (Chakra's mobile
     * range). Computed via Chakra's breakpoint hook rather than CSS so we
     * can conditionally apply `data-tour` attributes — only the currently
     * visible variant of the nav (desktop HStack vs. mobile top-bar Flex)
     * gets the anchor. Otherwise Joyride's querySelector would find the
     * hidden desktop nav first on mobile, anchor on a 0×0 element, and
     * the tooltip would render off-screen. {ssr: false} keeps SSR happy
     * by deferring evaluation to the client (the actual desktop SPA build
     * runs in the browser anyway).
     */
    // 2026-10-12, owner: "mobile" now means "the header row is not the one
    // drawn" — below 600 px (`NAV_TOP_QUERY`) and not a phone held sideways,
    // which renders the header row at any width.
    const navTop = useMediaQuery(NAV_TOP_QUERY)
    const shortLandscape = useShortLandscape()
    const isMobile = !navTop && !shortLandscape

    // NavBar itself is not hidden on the table page (`/igra/soba/:id`) — only
    // MobileTabBar is — so its desktop capsule keeps rendering there too, and
    // the "Igraj" pill's live-room count would otherwise answer a question
    // that no longer applies while already seated at one (2026-09-29, user
    // report). Same `/igra/soba/` prefix `GamesSwitch` below and
    // `GameRoomExitGuard.tsx` key off.
    const { pathname } = useLocation()
    const inRoom = pathname.startsWith("/igra/soba/")

    /* Built on every render rather than once at import time: `useTranslation`
       only re-renders the component that called it, so the labels have to be
       recomputed here for a language switch to reach them. Same reasoning as
       MobileTabBar's buildTabs. */
    const navItems = buildNavItems(t)

    /**
     * Live-room count for the "Igraj" pill (owner, 2026-09-22). `useGameStats`
     * shares ONE poller across every consumer (this bar, MobileTabBar, and —
     * on the games domains — GamesSwitch below), so mounting several of them
     * at once never starts a second 30s loop. `useGameEnabled` gates it: no
     * fetch at all while the feature is off or the kill switch hasn't
     * resolved yet.
     *
     * `undefined` (not `null`/0) when there is nothing to show, so
     * `NavButton` shows `<NewBadge/>` only when there is no liveBadge, falling back to
     * today's NOVO badge exactly as before — the pill only replaces it once
     * there is a real count to show.
     */
    const gameEnabled = useGameEnabled()
    const gameStats = useGameStats(gameEnabled)
    const plural = usePlural()
    const liveRooms = gameStats?.rooms ?? 0
    // Floats above the "Igraj" pill's top edge like a notification bubble, so
    // the label itself stays as short as every other tab.
    const liveRoomsBadge = liveRooms > 0 && !inRoom ? (
        <HStack
            as="span"
            position="absolute"
            top="-11px"
            right="-6px"
            zIndex="1"
            gap="1"
            px="2"
            h="20px"
            rounded="full"
            bg="bg.panel"
            borderWidth="1px"
            borderColor="border.subtle"
            boxShadow="0 2px 8px rgba(0, 0, 0, 0.18)"
            display="inline-flex"
            alignItems="center"
            pointerEvents="none"
            whiteSpace="nowrap"
        >
            <LiveDot size="6px" />
            <Box as="span" fontSize="11px" fontFamily="mono" fontVariantNumeric="tabular-nums" fontWeight="600" color="fg" lineHeight="1">
                {plural("common.nav.liveRooms", liveRooms)}
            </Box>
        </HStack>
    ) : undefined

    // Bridge for the legacy `bela:profile-updated` window event that
    // PublicProfilePage dispatches after an avatar upload/removal: turn it into
    // a cache invalidation so every consumer of qk.profile repaints (the avatar
    // in UserMenu comes from that same shared query), not just this component.
    const invalidateMyProfile = useInvalidateMyProfile()
    useEffect(() => {
        const handler = () => { invalidateMyProfile() }
        window.addEventListener("bela:profile-updated", handler)
        return () => window.removeEventListener("bela:profile-updated", handler)
    }, [invalidateMyProfile])

    // zIndex must beat Leaflet's internal panes (controls go up to ~800)
    // because Menu.Positioner is rendered inside this sticky header's
    // stacking context — without it the profile dropdown ends up behind
    // the Leaflet map on /karta.
    // Semantic tokens rather than useColorModeValue(): the hook resolves on the
    // client AFTER hydration, so the bar painted one frame in the wrong theme on
    // every cold load. `layerStyle` / `border.glass` carry both halves the
    // same way.
    //
    // `layerStyle="glass.bar"` (src/system.ts) is the frosted surface: a
    // translucent background plus a backdrop blur, so page content softens as
    // it scrolls under the header instead of hard-cutting at its edge. The
    // nav's own text is NOT faded — the translucency is on the background
    // only — and browsers without backdrop-filter fall back to an opaque
    // bg.panel via the @supports guard in the layer style.
    return (
        <Box
            as="header"
            layerStyle="glass.bar"
            borderBottomWidth="1px"
            borderColor="border.glass"
            position="sticky"
            top={0}
            zIndex={1000}
            // Clears the notch/Dynamic Island when this PWA is installed and
            // launched standalone on iOS (viewport-fit=cover in index.html
            // lets content draw under the notch, so without this the header
            // sits behind it). 0px on every other browser — see navChrome.ts.
            // `--safe-top` (index.html) rather than a bare `env(...)`: below
            // WebView 140 that resolves to 0px even under Android 16
            // edge-to-edge, where Capacitor's own `--safe-area-inset-top`
            // still carries the real value.
            style={{ paddingTop: "var(--safe-top)" }}
            // Phone held sideways: scrolls away with the page (2026-10-12,
            // owner) — `--nav-pin` (index.css) drops to 0 there, so the
            // sticky things that pin under the bar pin to the top instead.
            css={{ [SHORT_LANDSCAPE]: { position: "static" } }}
        >
            {/* py={0}: the row height is pinned by BAR_H instead, so the
                rendered header matches NAVBAR_H to the pixel (plus the safe-area
                inset above, on a notched device). */}
            <Container
                maxW="6xl"
                py={0}
                /* Same treatment the page Container gets in App.tsx: in
                   LANDSCAPE on a notched phone the logo on one end and the
                   language/account controls on the other would otherwise sit
                   under the cutout. Both terms are 0 in portrait and in a
                   browser tab, so this costs nothing anywhere else. */
                css={{
                    paddingInlineStart: "max(var(--chakra-spacing-4), var(--safe-left))",
                    paddingInlineEnd: "max(var(--chakra-spacing-4), var(--safe-right))",
                }}
            >
                <Box
                    display="none"
                    h={BAR_H}
                    // `auto` minimums on the sides: when the right cluster is
                    // wider than its half (a long name, the chip), the capsule
                    // slides off-centre instead of the row overflowing.
                    gridTemplateColumns="1fr auto 1fr"
                    alignItems="center"
                    gap={{ base: "2", lg: "3" }}
                    // From 600 px (`NAV_TOP`), and at every width on a phone
                    // held sideways — the mobile bar and the bottom tab bar
                    // step aside in both.
                    css={{
                        [NAV_TOP]: { display: "grid" },
                        [SHORT_LANDSCAPE]: { display: "grid", h: SL_BAR_H, gap: "2" },
                    }}
                >
                    <Box>
                        {/* Brand mark — rendered as a plain link, NOT a Button.
                            We don't want the ghost-button hover/active background
                            washing across the logo when the mouse passes over.
                            The chakra factory call gives us style props on a
                            real <a>; visited/focus/active styles are reset to
                            keep it visually quiet, while the link still
                            navigates and shows a keyboard focus ring. */}
                        <chakra.a
                            asChild
                            display="inline-flex"
                            alignItems="center"
                            gap="2"
                            color="fg"
                            fontWeight="semibold"
                            textDecoration="none"
                            _hover={{ textDecoration: "none", color: "fg" }}
                            _active={{ color: "fg" }}
                            _focusVisible={{ outline: "2px solid", outlineColor: "blue.solid", outlineOffset: "2px", borderRadius: "md" }}
                        >
                            <RouterLink
                                to={homePath}
                                aria-label={t("common.nav.brandAriaLabel", { site: siteName })}
                            >
                                <BrandMark
                                    alt=""
                                    h={{ base: "28px", md: "32px" }}
                                    w="auto"
                                    css={{ [SHORT_LANDSCAPE]: { h: "24px" } }}
                                />
                                <Box
                                    as="span"
                                    // lg+ only: from 600 to 1023 px the pills
                                    // need the width (2026-10-12, owner — the
                                    // capsule ran over it on a Fold).
                                    display={{ base: "none", lg: "inline" }}
                                    whiteSpace="nowrap"
                                    // The link's aria-label still names the site.
                                    css={{ [SHORT_LANDSCAPE]: { display: "none" } }}
                                    fontFamily="heading"
                                    fontWeight="semibold"
                                    letterSpacing="-0.015em"
                                >
                                    <BrandWordmark />
                                </Box>
                            </RouterLink>
                        </chakra.a>
                    </Box>

                    {/* Segmented nav group. Desktop-only by construction: it
                        lives inside the `md`-and-up grid, so at 390px it is
                        not rendered at all and cannot wrap the bar onto a
                        second row — day-to-day navigation on a phone is the
                        fixed MobileTabBar at the foot of the viewport. */}
                    <NavCapsule tourAnchor={isMobile ? undefined : "nav-items"}>
                        {navItems.map((item) => (
                            <NavButton
                                key={item.to}
                                to={item.to}
                                exact={item.exact}
                                icon={item.icon}
                                accent={item.accent}
                                isNew={item.isNew}
                                liveBadge={item.to === gameLobbyPath ? liveRoomsBadge : undefined}
                            >
                                {item.label}
                            </NavButton>
                        ))}
                    </NavCapsule>

                    {/* One trigger, nothing else: theme, language and install
                        used to sit out here as loose icons and now live inside
                        the dropdown below it. */}
                    <HStack
                        data-tour={isMobile ? undefined : "nav-auth"}
                        justify="end"
                        gap="1.5"
                    >
                        {/* bela.games pointer — only the full site has a
                            twin to point at, and only here (md+): the mobile
                            top bar has no spare width for a second pill next
                            to the auth control, so /igra's own
                            GamesSiteBanner carries this there instead. */}
                        {!isGamesSite && <GamesSiteLinkChip />}
                        <AuthArea tourAnchor={isMobile ? undefined : "help-install"} />
                    </HStack>
                </Box>

                {/* ====================== Mobile top bar ======================
                    Day-to-day navigation lives in the fixed bottom tab bar
                    (MobileTabBar) — the same five destinations as the desktop
                    capsule above (Turniri / Kalendar / Igraj / Karta / Blok)
                    are one tap away there, and are deliberately NOT duplicated
                    in the menu. What stays in the top bar:

                      - Brand mark (logo + "Bela Turniri") on the left
                      - Auth control on the right: the avatar menu, or
                        "Prijava" + a guest hamburger

                    The `data-tour` anchors are kept so the guided tour can
                    still spotlight nav-auth + help-install on mobile. The
                    nav-items anchor moved to the bottom tab bar itself. */}
                {isGamesSite ? (
                    <GamesMobileBar tourAnchor={isMobile ? "help-install" : undefined} />
                ) : (
                    <Flex display="flex" h={BAR_H} align="center" gap="1"
                        css={{ [NAV_TOP]: { display: "none" }, [SHORT_LANDSCAPE]: { display: "none" } }}>
                        <chakra.a
                            asChild
                            display="inline-flex"
                            alignItems="center"
                            gap="1.5"
                            color="fg"
                            fontWeight="semibold"
                            textDecoration="none"
                            _hover={{ textDecoration: "none", color: "fg" }}
                            _active={{ color: "fg" }}
                            _focusVisible={{ outline: "2px solid", outlineColor: "blue.solid", outlineOffset: "2px", borderRadius: "md" }}
                        >
                            <RouterLink
                                to={homePath}
                                aria-label={t("common.nav.brandAriaLabel", { site: siteName })}
                            >
                                <BrandMark
                                    alt=""
                                    h="28px"
                                    w="auto"
                                />
                                <Box as="span" fontFamily="heading" fontWeight="semibold" letterSpacing="-0.015em"><BrandWordmark /></Box>
                            </RouterLink>
                        </chakra.a>
                        <Box flex="1" />
                        <Box data-tour={isMobile ? "nav-auth" : undefined}>
                            <AuthArea compact tourAnchor={isMobile ? "help-install" : undefined} />
                        </Box>
                    </Flex>
                )}
            </Container>
        </Box>
    )
}
