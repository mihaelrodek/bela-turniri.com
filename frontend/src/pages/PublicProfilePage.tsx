import { Suspense, useEffect, useMemo, useRef, useState, type ComponentType } from "react"
import {
    Box,
    Button,
    Card,
    chakra,
    Flex,
    HStack,
    IconButton,
    Menu,
    Text,
    VStack,
} from "@chakra-ui/react"
import { useQueryClient } from "@tanstack/react-query"
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom"
import { FiAlertCircle, FiFlag, FiMoreHorizontal, FiSlash } from "react-icons/fi"
import { getPublicProfile, type PublicProfile } from "../api/publicProfile"
import { blockUser, type MyTournamentParticipation } from "../api/userMe"
import ConfirmDialog from "../components/ConfirmDialog"
import ReportDialog from "../components/ReportDialog"
import { qk } from "../queryClient"
import { showError, showSuccess } from "../toaster"
import { CONTENT_STICKY_TOP } from "../components/navChrome"
import { StickyHeaderStrip, StickyPageHeader } from "../components/StickyPageHeader"
import { useAuth } from "../auth/authContextValue"
import { useDocumentHead } from "../hooks/useDocumentHead"
import { homePath, isGamesSite, publicOrigin } from "../site"
import { errorMessage } from "../utils/apiError"
import { lazyWithReload } from "../utils/lazyWithReload"
import { TABLET } from "../utils/tablet"
// `tStatic` is the non-reactive translator: the fetch effect below writes
// its message into state, and depending on the hook's `t` (a fresh closure
// every render) would re-fire the request on every render.
import { loadNamespace, t as tStatic, usePlural, useTranslation } from "../i18n"
import { ProfileIdentityBlock, PublicIdentityCard } from "./profile/ProfileHeader"
import { TournamentsCard } from "./profile/TournamentsCard"
import { pairKey } from "./profile/pairKey"
import { TournamentRow } from "./profile/TournamentRow"
import { MyDataCard } from "./profile/MyDataCard"
import { BlockedUsersCard } from "./profile/BlockedUsersCard"
import { ChangePasswordCard } from "./profile/ChangePasswordCard"
import { DeleteAccountCard } from "./profile/DeleteAccountCard"
import { FollowedTournamentsCard } from "./profile/FollowedTournamentsCard"
import { MyPairsCard } from "./profile/MyPairsCard"
import { DrinkTemplateCard } from "./profile/DrinkTemplateCard"
import { SettingsCard } from "./profile/SettingsCard"
import { InvoicesCard } from "./profile/InvoicesCard"
import { GameStatsCard } from "./profile/GameStatsCard"
import { BlokHistoryCard } from "./profile/BlokHistoryCard"
import { buildProfileSections, SIDEBAR_MAX_H, type ProfileSectionDef, type ProfileSectionKey } from "./profile/sections"
import ProfilePageSkeleton, { ProfileCardSkeleton } from "../components/ProfilePageSkeleton"
import { matchesQuery } from "../utils/search"

/* The three admin consoles are reachable only by an admin, only on their own
   profile, and only after clicking the tab — so their (sizeable) code is
   split out of the profile chunk and fetched on demand. */
/* Each awaits the route-scoped `admin` dictionary namespace alongside its own
   chunk (see src/i18n/index.ts): the namespace is not in the entry bundle, and
   loading it after mount would paint one frame of raw "admin.*" keys. */
const adminTab = <P extends object>(factory: () => Promise<{ default: ComponentType<P> }>) =>
    lazyWithReload<P>(() => Promise.all([factory(), loadNamespace("admin")]).then(([mod]) => mod))

const AdminDashboardTab = adminTab(() => import("../components/AdminDashboardTab"))
const AdminGameAnalyticsTab = adminTab(() => import("../components/AdminGameAnalyticsTab"))
const AdminOnlinePlayersTab = adminTab(() => import("../components/AdminOnlinePlayersTab"))
const AdminPlayersListTab = adminTab(() => import("../components/AdminPlayersListTab"))
const AdminContactMessagesTab = adminTab(() => import("../components/AdminContactMessagesTab"))

export default function PublicProfilePage() {
    const { slug } = useParams<{ slug: string }>()
    const { user, mySlug, isAdmin, loading: authLoading } = useAuth()
    const navigate = useNavigate()
    const { t } = useTranslation()
    const plural = usePlural()

    const [profile, setProfile] = useState<PublicProfile | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    // Cancellation guards for `refreshProfile` below. Unlike the main load
    // effect it is fired from child callbacks after a mutation, so it has no
    // cleanup of its own: its response can land after the user navigated away
    // or hopped to a different profile, and would then repaint the page with
    // someone else's record.
    const aliveRef = useRef(true)
    const slugRef = useRef<string | undefined>(slug)
    slugRef.current = slug
    useEffect(() => {
        aliveRef.current = true
        return () => { aliveRef.current = false }
    }, [])

    const [activePair, setActivePair] = useState<string | null>(null) // pair name (case preserved)
    const [search, setSearch] = useState("")

    // Profile sections. Predlošci + Postavke + Računi only show for the
    // profile owner; visitors viewing someone else's page see Turniri only.
    // Starts on "statistika", the first row on both sites since 2026-10-28
    // (see buildProfileSections); the "postavke" default effect below still
    // decides where an owner lands once the profile has loaded.
    const [profileTab, setProfileTab] = useState<ProfileSectionKey>("statistika")

    // Per-route SEO. We deliberately do NOT include the user's phone in any
    // meta tag — phone display is a product call on the page itself, but
    // there's no need to make it any more discoverable than it already is.
    const totalTournaments = profile?.tournaments?.length ?? 0
    const totalWins = (profile?.pairs ?? []).reduce((sum, p) => sum + (p.wins ?? 0), 0)
    const profileCanonical = slug ? `${publicOrigin}/profil/${slug}` : undefined
    // Both counts go through the plural helper and then into ONE sentence key:
    // gluing translated fragments together would freeze the word order to
    // Croatian's.
    const tournamentsLabel = plural("profile.tournamentsCount", totalTournaments)
    const winsLabel = plural("profile.winsCount", totalWins)
    const profileDescription = profile?.displayName
        ? t("profile.seo.description", {
            name: profile.displayName,
            tournaments: tournamentsLabel,
            wins: winsLabel,
        })
        : undefined

    // Person JSON-LD for Googlebot. Mirrors what ProfilePreviewController
    // emits for non-JS crawlers so structured-data validators see one
    // consistent record per URL regardless of which path rendered it.
    const profileJsonLd = useMemo(() => {
        if (!profile?.displayName || !profileCanonical) return undefined
        const items: object[] = []
        const person: Record<string, unknown> = {
            "@context": "https://schema.org",
            "@type": "Person",
            name: profile.displayName,
            url: profileCanonical,
            description: profileDescription,
            knowsAbout: ["Bela", "Belot", t("profile.seo.knowsAboutCardGames")],
            interactionStatistic: [
                {
                    "@type": "InteractionCounter",
                    interactionType: "https://schema.org/RegisterAction",
                    userInteractionCount: totalTournaments,
                },
                {
                    "@type": "InteractionCounter",
                    interactionType: "https://schema.org/WinAction",
                    userInteractionCount: totalWins,
                },
            ],
        }
        if (slug) {
            person.identifier = slug
            person.alternateName = slug
        }
        if (profile.avatarUrl) person.image = profile.avatarUrl
        items.push(person)

        // BreadcrumbList — gives Google an "Igrači › {name}" trail.
        // There's no top-level "Igrači" index page yet, but the schema
        // still helps Google understand the URL hierarchy and is cheap
        // to ship pre-emptively.
        items.push({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
                {
                    "@type": "ListItem",
                    position: 1,
                    name: t("profile.seo.breadcrumbPlayers"),
                    item: `${publicOrigin}/`,
                },
                {
                    "@type": "ListItem",
                    position: 2,
                    name: profile.displayName,
                    item: profileCanonical,
                },
            ],
        })
        return items
    }, [t, profile?.displayName, profile?.avatarUrl, profileCanonical, profileDescription, slug, totalTournaments, totalWins])

    useDocumentHead({
        title: profile?.displayName
            ? t("profile.seo.title", { name: profile.displayName })
            : t("profile.seo.titleFallback"),
        description: profileDescription,
        ogTitle: profile?.displayName ?? undefined,
        ogDescription: profile?.displayName
            ? t("profile.seo.ogDescription", { tournaments: tournamentsLabel, wins: winsLabel })
            : undefined,
        ogImage: profile?.avatarUrl ?? undefined,
        ogType: "profile",
        canonical: profileCanonical,
        jsonLd: profileJsonLd,
    })

    // Why this depends on `authLoading` + `user?.uid` as well as `slug`:
    //
    // The backend redacts the phone number for anonymous viewers (the
    // "Prijavi se da vidiš broj" affordance is driven by the `hasPhone`
    // flag the API returns). If we fire this fetch before Firebase has
    // restored the persisted session, the request goes anonymous and we
    // get back a redacted record — even if the user IS logged in on
    // this device. Then `setProfile` stores that stale anonymous record
    // and the page shows the blurred phone permanently for this session.
    //
    // Fix: don't fetch until `authLoading` is false (the initial auth
    // probe finished), and re-fetch whenever `user?.uid` flips
    // (login/logout while the page is open). With this, a logged-in
    // user lands on the profile, the request goes out with their
    // Bearer token, and the backend returns the real phone.
    useEffect(() => {
        if (!slug) return
        if (authLoading) return
        let cancelled = false
        ;(async () => {
            try {
                setLoading(true)
                setError(null)
                setActivePair(null)
                setSearch("")
                const data = await getPublicProfile(slug)
                if (cancelled) return
                setProfile(data)
                if (data.pairs.length > 0) setActivePair(data.pairs[0].name)
            } catch (e) {
                if (cancelled) return
                if ((e as { response?: { status?: number } })?.response?.status === 404) {
                    setError(tStatic("profile.notFound"))
                } else {
                    setError(errorMessage(e, tStatic("profile.loadFailed")))
                }
                setProfile(null)
            } finally {
                if (!cancelled) setLoading(false)
            }
        })()
        return () => { cancelled = true }
    }, [slug, authLoading, user?.uid])

    /** Tournaments filtered to the active pair, then optionally to the search query. */
    const filteredTournaments = useMemo<MyTournamentParticipation[]>(() => {
        if (!profile) return []
        const q = search.trim()
        return profile.tournaments
            .filter((t) => activePair == null || pairKey(t.pairName) === pairKey(activePair))
            .filter((t) => {
                if (!q) return true
                return matchesQuery(q, t.tournamentName, t.tournamentLocation)
            })
    }, [profile, activePair, search])

    /**
     * The rendered row list, memoised. `search` lives on this component, so
     * every keystroke re-rendered the header, the pair chips AND all
     * tournament rows. TournamentRow is React.memo'd (its `row` objects keep
     * their identity across a filter), and holding the element array here
     * keeps the untouched rows out of the reconciler entirely.
     */
    const tournamentRows = useMemo(
        () => filteredTournaments.map((t) => (
            <TournamentRow
                key={`${t.tournamentUuid}-${t.pairId}`}
                slug={profile?.slug ?? ""}
                row={t}
            />
        )),
        [filteredTournaments, profile?.slug],
    )

    // Owner detection — backend deliberately doesn't ship the target UID, so
    // we compare slugs. mySlug is populated after /user/me/sync runs.
    const isOwner = !!profile && !!user?.uid && !!mySlug && mySlug === profile.slug

    /* Landing tab: the owner's own profile opens straight on "Postavke" —
       clicking the navbar avatar is now how you get here at all (it used to
       open a dropdown with its own quick theme/language toggle; that menu
       item is gone, so this page has to be the destination that shows them
       instead). A visitor on someone else's profile still lands on
       "Turniri", unchanged — `profileTab`'s initial value stays that
       default, and this only overrides it once ownership is actually known,
       which needs `profile` (and `mySlug`) to have loaded first. The ref
       guards it to ONCE: without it, `isOwner` flipping between renders
       (or `profile` changing shape) would keep resetting a tab the owner
       had already switched away from. */
    const defaultTabAppliedRef = useRef(false)
    useEffect(() => {
        if (defaultTabAppliedRef.current) return
        if (!profile) return
        defaultTabAppliedRef.current = true
        if (isOwner) setProfileTab("postavke")
    }, [isOwner, profile])

    if (loading) {
        // Same component App.tsx shows while this page's chunk downloads.
        return <ProfilePageSkeleton />
    }

    if (error || !profile) {
        return (
            <VStack align="stretch" gap="4" maxW="780px" mx="auto">
                <Card.Root variant="outline" rounded="l3" /* was xl */ borderColor="red.muted">
                    <Card.Body p="5">
                        <HStack gap="3" align="center" color="red.fg">
                            <FiAlertCircle />
                            <Text>{error ?? t("profile.unavailable")}</Text>
                        </HStack>
                        <HStack mt="4">
                            <Button size="sm" variant="ghost" onClick={() => navigate(-1)}>{t("profile.back")}</Button>
                            <Button size="sm" variant="solid" colorPalette="blue" asChild>
                                <RouterLink to={homePath}>
                                    {isGamesSite ? t("profile.toHome") : t("profile.toTournaments")}
                                </RouterLink>
                            </Button>
                        </HStack>
                    </Card.Body>
                </Card.Root>
            </VStack>
        )
    }

    async function refreshProfile() {
        const requestedSlug = profile!.slug
        try {
            const fresh = await getPublicProfile(requestedSlug)
            if (!aliveRef.current) return
            // The route may have moved on to another profile while this was
            // in flight — dropping the response is better than flashing the
            // previous player's data over the new page.
            if (slugRef.current !== undefined && slugRef.current !== requestedSlug) return
            setProfile(fresh)
        } catch { /* ignore */ }
    }

    /* Turniri — the one section a visitor also sees, so it is built once here
       and rendered by both branches below. bela.games has no tournaments
       product at all, so this is never built or rendered there — see the two
       `isGamesSite` guards below. */
    const tournamentsCard = !isGamesSite && (
        <TournamentsCard
            profile={profile}
            activePair={activePair}
            setActivePair={setActivePair}
            search={search}
            setSearch={setSearch}
            filteredCount={filteredTournaments.length}
            rows={tournamentRows}
        />
    )

    /* The section list, in sidebar order. Admin entries are appended only
       when the Firebase `role=admin` claim is present, exactly as the old tab
       strip gated them; a non-admin never gets the row, so the lazy chunk is
       never even referenced. `isGamesSite` drops every tournament-only row —
       see buildProfileSections. */
    const sections: ProfileSectionDef[] = buildProfileSections(t, isAdmin, isGamesSite)

    /* ── Visitor view ───────────────────────────────────────────────────────
       Someone looking at another player's profile gets the identity card and
       the Turniri list, and nothing else: no section nav, no Moji podaci, no
       Postavke. The redaction itself is the backend's (`profile.phone` comes
       back null with `hasPhone` true), and `isOwner` is a slug comparison —
       both unchanged. Keeping the visitor on its own branch means an owner-
       only card can never be reached by a visitor through a stale tab state.
       On bela.games there is no Turniri list to show a visitor at all, so the
       identity card stands alone.
       ────────────────────────────────────────────────────────────────────── */
    if (!isOwner) {
        return (
            <VStack align="stretch" gap="4" maxW="900px" mx="auto" w="full" css={{ [TABLET]: { maxW: "1100px" } }}>
                <PublicIdentityCard
                    profile={profile}
                    actions={<VisitorProfileActions profile={profile} />}
                />
                {tournamentsCard}
            </VStack>
        )
    }

    /* ── Owner view: sidebar + content column ───────────────────────────────
       lg+: a sticky card on the left carrying the avatar, name, phone and the
       section links, with the selected section in the column beside it.
       Below lg: the same card collapses ABOVE the content (a 390px viewport
       cannot hold two columns), its links laid out as a wrapping pill row.
       Nothing here is fixed-position, so nothing can hide behind
       MobileTabBar — App.tsx's Container already reserves
       `calc(100px + safe-area)` of bottom padding for it.
       ────────────────────────────────────────────────────────────────────── */
    const sectionNav = (
        <ProfileSectionNav
            sections={sections}
            active={profileTab}
            onSelect={setProfileTab}
        />
    )
    const identity = (
        <ProfileIdentityBlock
            profile={profile}
            onEdit={() => setProfileTab("postavke")}
        />
    )
    // The collapsed mobile header sits right above "Moji podaci" (MyDataCard),
    // which already shows the phone number as an editable field — see
    // ProfileIdentityBlock's `hidePhone` doc comment.
    const identityMobile = (
        <ProfileIdentityBlock
            profile={profile}
            onEdit={() => setProfileTab("postavke")}
            hidePhone
        />
    )

    return (
        <Flex align="stretch" gap={{ base: "4", lg: "5" }} maxW="1100px" mx="auto" w="full">
            {/* Desktop column. Sticky offset comes from navChrome
                (CONTENT_STICKY_TOP = navbar + the Container's py), never a
                literal, and the column is viewport-bound with its own scroll
                so a long section list can't push the nav out of reach on a
                short laptop screen — the same construction TournamentSidebar
                uses. */}
            {/* 2026-10-29, owner: on a tablet narrower than 1200 px the sidebar
                would leave ~730 px for the content, too little for two
                columns, so the pill strip below takes over. */}
            <Box
                w="248px"
                flexShrink={0}
                display={{ base: "none", lg: "block" }}
                css={{ [TABLET]: { [NARROW_TABLET]: { display: "none" } } }}
            >
                <Box
                    position="sticky"
                    top={CONTENT_STICKY_TOP}
                    maxH={SIDEBAR_MAX_H}
                    overflowY="auto"
                    overscrollBehavior="contain"
                >
                    <Card.Root variant="outline" rounded="l3" /* was xl */ borderColor="border.emphasized" shadow="sm">
                        <Card.Body p="3">
                            {identity}
                            <Box borderTopWidth="1px" borderColor="border.subtle" my="3" />
                            {sectionNav}
                        </Card.Body>
                    </Card.Root>
                </Box>
            </Box>

            <VStack
                align="stretch"
                gap="4"
                flex="1"
                minW="0"
                css={{ [TABLET]: { [NARROW_TABLET]: { "& > .profile-strip": { display: "block" } } } }}
            >
                {/* Collapsed header for base → lg: a bare identity row + a
                    scrollable pill strip, pinned under the navbar so they
                    stay reachable while the section below scrolls. It is the
                    SAME `StickyPageHeader` the tournament shell uses — full
                    bleed to both screen edges, square, hairline-bottomed, on
                    the navbar's own frosted surface — so the two headers are
                    one component rather than two drifting copies. */}
                <StickyPageHeader className="profile-strip" display={{ base: "block", lg: "none" }} mb="0">
                    <Box pb="2.5">{identityMobile}</Box>
                    <StickyHeaderStrip
                        as="nav"
                        aria-label={t("profile.nav.sectionsAria")}
                        activeKey={profileTab}
                    >
                        {sectionNav}
                    </StickyHeaderStrip>
                </StickyPageHeader>

                {/* === TURNIRI — full site only, see buildProfileSections === */}
                {/* "Pratim" first: it is the shortcut the owner came for
                    (2026-12-02); the played-tournaments history follows. */}
                {profileTab === "turniri" && !isGamesSite && <FollowedTournamentsCard />}
                {profileTab === "turniri" && tournamentsCard}

                {/* === STATISTIKA IGRANJA — the online-bela stats, their own
                    section on both sites (2026-10-28, owner). === */}
                {profileTab === "statistika" && <GameStatsCard />}

                {/* === PREDLOŠCI — saved pair presets + drink templates,
                    full site only (tournament registration tooling) === */}
                {profileTab === "predlosci" && (
                    <CardGrid>
                        <MyPairsCard />
                        <DrinkTemplateCard />
                    </CardGrid>
                )}

                {/* === POSTAVKE — "Moji podaci" (identity, editable) followed
                    by the app preferences card. Contact details and the
                    avatar live here now that the header card is gone. === */}
                {profileTab === "postavke" && (
                    <CardGrid>
                        <MyDataCard profile={profile} onProfileChanged={refreshProfile} />
                        <SettingsCard />
                        <BlockedUsersCard />
                        <ChangePasswordCard />
                        {/* Last card on the page, deliberately: the only
                            irreversible thing here, with nothing under it. */}
                        <DeleteAccountCard />
                    </CardGrid>
                )}

                {/* === RAČUNI === */}
                {profileTab === "racuni" && <InvoicesCard />}

                {/* === BLOK — private scorepad history (BLOK-HISTORY.md §4),
                    owner-only: reachable only through this owner-view branch,
                    same as every other tab above. === */}
                {profileTab === "blok" && <BlokHistoryCard />}

                {/* === DASHBOARD — admin-only, on own profile === */}
                {isAdmin && profileTab === "dashboard" && (
                    <Suspense fallback={<TabChunkLoading />}>
                        <AdminDashboardTab />
                    </Suspense>
                )}

                {isAdmin && profileTab === "analitika" && (
                    <Suspense fallback={<TabChunkLoading />}>
                        <AdminGameAnalyticsTab onOpenPlayers={() => setProfileTab("online-igraci")} />
                    </Suspense>
                )}

                {/* === ONLINE IGRAČI — admin-only (2026-10-13, owner): who
                    played the online game, filterable + sortable. Distinct
                    from "Popis igrača", which lists registered profiles. === */}
                {isAdmin && profileTab === "online-igraci" && (
                    <Suspense fallback={<TabChunkLoading />}>
                        <AdminOnlinePlayersTab />
                    </Suspense>
                )}

                {/* === POPIS IGRAČA — admin-only, on own profile === */}
                {isAdmin && profileTab === "popis-igraca" && (
                    <Suspense fallback={<TabChunkLoading />}>
                        <AdminPlayersListTab />
                    </Suspense>
                )}

                {/* === PORUKE — admin-only contact-form inbox, on own profile === */}
                {isAdmin && profileTab === "poruke" && (
                    <Suspense fallback={<TabChunkLoading />}>
                        <AdminContactMessagesTab />
                    </Suspense>
                )}
            </VStack>
        </Flex>
    )
}

/** Tablet below 1200 px wide (portrait iPad): the sidebar gives way to the pill strip. */
const NARROW_TABLET = "@media (max-width: 74.99em)"

/** One column everywhere; two on a tablet (2026-10-29, owner). */
function CardGrid({ children }: { children: React.ReactNode }) {
    return (
        <Box
            display="grid"
            gap="4"
            alignItems="start"
            gridTemplateColumns="minmax(0, 1fr)"
            css={{
                "& > *": { minWidth: 0 },
                [TABLET]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
            }}
        >
            {children}
        </Box>
    )
}

/* -------------------------------------------------------------------------- */
/* Visitor actions — report / block                                            */
/* -------------------------------------------------------------------------- */

/**
 * The "…" menu on someone else's profile: "Prijavi profil" and "Blokiraj
 * korisnika" (App Store review requires both to be reachable from the content
 * itself, not only from a settings screen).
 *
 * ANONYMOUS VIEWERS SEE NO MENU AT ALL. Both actions need an identity —
 * a report is attributed to its reporter and a block is stored on the
 * blocker's own row — so a disabled item with a "Prijavi se" tooltip would be
 * an affordance that can never do anything on this page. The same rule is
 * applied at the other two entry points (tournament, pair).
 *
 * Blocking navigates away on success: the block takes effect immediately and
 * this very page then 404s, so staying would repaint into the error state.
 */
function VisitorProfileActions({ profile }: { profile: PublicProfile }) {
    const { t } = useTranslation()
    const { user } = useAuth()
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const [reportOpen, setReportOpen] = useState(false)
    const [blockOpen, setBlockOpen] = useState(false)
    const [blocking, setBlocking] = useState(false)

    if (!user) return null

    const name = profile.displayName ?? profile.slug
    // No uid on the payload means there is nothing `PUT /user/me/blocks/{uid}`
    // could be keyed on — hide the item rather than send a bad id.
    const canBlock = !!profile.uid

    async function onConfirmBlock() {
        if (!profile.uid) return
        try {
            setBlocking(true)
            await blockUser(profile.uid)
            showSuccess(t("profile.blocks.blocked", { name }))
            // Tournaments created by a blocked user drop out of the list
            // server-side, so that cache has to go along with the block list.
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: qk.blocks }),
                queryClient.invalidateQueries({ queryKey: ["tournaments"] }),
            ])
            navigate(homePath)
        } catch (err) {
            showError(t("profile.blocks.failed"), errorMessage(err))
        } finally {
            setBlocking(false)
        }
    }

    return (
        <>
            <Menu.Root>
                <Menu.Trigger asChild>
                    <IconButton
                        aria-label={t("profile.actions.more")}
                        title={t("profile.actions.more")}
                        size="sm"
                        variant="ghost"
                        rounded="full"
                    >
                        <FiMoreHorizontal />
                    </IconButton>
                </Menu.Trigger>
                <Menu.Positioner>
                    <Menu.Content minW="220px">
                        <Menu.Item value="report" onSelect={() => setReportOpen(true)}>
                            <FiFlag /> {t("profile.report.profileItem")}
                        </Menu.Item>
                        {canBlock && (
                            <Menu.Item
                                value="block"
                                color="red.fg"
                                onSelect={() => setBlockOpen(true)}
                            >
                                <FiSlash /> {t("profile.blocks.blockItem")}
                            </Menu.Item>
                        )}
                    </Menu.Content>
                </Menu.Positioner>
            </Menu.Root>

            <ReportDialog
                targetType="PROFILE"
                targetId={profile.slug}
                targetLabel={name}
                open={reportOpen}
                onClose={() => setReportOpen(false)}
            />

            <ConfirmDialog
                open={blockOpen}
                title={t("profile.blocks.confirmTitle")}
                description={t("profile.blocks.confirmBody", { name })}
                confirmLabel={t("profile.blocks.blockItem")}
                destructive
                busy={blocking}
                onConfirm={() => void onConfirmBlock()}
                onCancel={() => setBlockOpen(false)}
            />
        </>
    )
}

/* -------------------------------------------------------------------------- */
/* Section navigation                                                          */
/* -------------------------------------------------------------------------- */

/** Placeholder shown while a lazily-loaded admin tab chunk is downloading:
 *  a card-shaped skeleton (2026-09-29) instead of a spinner, so the tab's
 *  own card replaces it in place. */
function TabChunkLoading() {
    return <ProfileCardSkeleton lines={4} />
}

/**
 * The section links. One component for both shells: a full-width stacked
 * list inside the desktop sidebar card, and a single non-wrapping row of
 * pills in the pinned band above the content on smaller screens. Only the
 * width, the radius and the flex direction differ, so a second component
 * would just be two copies of the same active-state logic.
 *
 * Below `lg` the row does NOT wrap. An admin sees seven entries — three of
 * them the purple admin chips — and a wrapping row put three lines of pills
 * in a header that is pinned for the whole page, eating a third of a 390px
 * screen. It scrolls sideways inside `StickyHeaderStrip` instead, which is
 * also what the tournament shell does with its own section pills.
 */
function ProfileSectionNav({
    sections,
    active,
    onSelect,
}: {
    sections: ProfileSectionDef[]
    active: ProfileSectionKey
    onSelect: (key: ProfileSectionKey) => void
}) {
    return (
        <Flex
            direction={{ base: "row", lg: "column" }}
            wrap="nowrap"
            gap="1"
            align="stretch"
            minW={{ base: "max-content", lg: "0" }}
        >
            {sections.map((s) => {
                const isActive = s.key === active
                // Admin-only rows (Dashboard, Popis igrača, Poruke) get their
                // own purple tint — always tinted, not just on hover/active —
                // so they read as "different kind of row" at a glance, the
                // same way a destructive action reads red without anyone
                // having to hover it first.
                const palette = s.admin ? "purple" : "brand"
                return (
                    <chakra.button
                        key={s.key}
                        type="button"
                        onClick={() => onSelect(s.key)}
                        data-nav-active={isActive ? "true" : undefined}
                        aria-current={isActive ? "page" : undefined}
                        display="inline-flex"
                        alignItems="center"
                        gap="2"
                        w={{ base: "auto", lg: "full" }}
                        flexShrink={0}
                        px="3"
                        py="2"
                        border="0"
                        cursor="pointer"
                        textAlign="left"
                        fontSize="sm"
                        fontWeight={isActive ? "semibold" : "medium"}
                        // Pills when they wrap in a row, rows when they stack
                        // in the sidebar. Both values are steps on the theme's
                        // radii scale (src/system.ts).
                        rounded={{ base: "full", lg: "l2" }} /* was lg: "md" */
                        bg={isActive ? `${palette}.subtle` : s.admin ? "purple.subtle/40" : "transparent"}
                        color={isActive ? `${palette}.fg` : s.admin ? "purple.fg" : "fg.soft"}
                        _hover={isActive ? undefined : { bg: `${palette}.subtle`, color: `${palette}.fg` }}
                        _focusVisible={{
                            outline: "2px solid",
                            outlineColor: "brand.focusRing",
                            outlineOffset: "1px",
                        }}
                        css={{ scrollSnapAlign: "start" }}
                    >
                        <Box
                            as="span"
                            display="flex"
                            flexShrink={0}
                            color={isActive || s.admin ? `${palette}.fg` : "fg.muted"}
                        >
                            {s.icon}
                        </Box>
                        <Box as="span" flex="1" minW="0" truncate>{s.label}</Box>
                    </chakra.button>
                )
            })}
        </Flex>
    )
}
