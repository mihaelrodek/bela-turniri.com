import { Suspense, useEffect, useLayoutEffect, useState, type ComponentType } from 'react'
import { Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom'
import { homePath, isFullSiteOnlyPath, isGamesSite, mainSiteUrl } from './site'
import { isNative } from './platform'
import { Box, Container, Flex, Text } from '@chakra-ui/react'
import NavBar from './components/NavBar'
import { useLandscapeTable } from './game/hooks/useLandscapeTable'
import { useTablePlaying } from './game/landscapeTableStore'
import MobileTabBar from './components/MobileTabBar'
import NativeTabBar from './components/NativeTabBar'
import { NATIVE_TAB_BAR, NATIVE_TAB_BAR_H, RAW_SAFE_BOTTOM, useNativeTabBarVisible } from './components/nativeTabBarState'
import { DESIGN } from './designFlags'
import { useCoverScreen } from './utils/formFactor'
import CoverGlanceHost from './components/CoverGlanceHost'
import PushBootstrap from './components/PushBootstrap'
import ThemeSync from './components/ThemeSync'
import LocaleSync from './components/LocaleSync'
import SiteFooter from './components/SiteFooter'
import { RequireAuth } from "./components/RequireAuth"
import { ACCOUNT_DELETION_PATH } from "./pages/accountDeletionPath"
import { readStickyRoomId } from "./game/activeRoomKey"
import { lazyWithReload } from "./utils/lazyWithReload"
import { loadNamespace, type LazyNamespace } from "./i18n"
import { useViewTransitionLocation } from "./hooks/useViewTransitionLocation"

/**
 * A lazy route that also needs one of the four ROUTE-SCOPED dictionary
 * namespaces (`admin`, `legal`, `game`, `blok` — see src/i18n/index.ts).
 *
 * The namespace chunk is awaited TOGETHER WITH the page chunk, inside the
 * same `React.lazy` factory, so the route's <Suspense> fallback covers both
 * and the page's FIRST paint already has its strings. Loading the namespace
 * in an effect instead would paint one frame of raw "legal.privacy.title"
 * keys, which is the whole thing this split has to avoid.
 *
 * `lazyWithReload` keeps its stale-chunk reload and its offline handling for
 * both halves, and `.preload()` (used by usePrefetchRoute) warms both too,
 * because the combined factory is what gets attached.
 */
function lazyRoute<P extends object = Record<string, unknown>>(
    factory: () => Promise<{ default: ComponentType<P> }>,
    namespace: LazyNamespace,
) {
    return lazyWithReload<P>(() =>
        Promise.all([factory(), loadNamespace(namespace)]).then(([mod]) => mod),
    )
}

/* ──────────────────────────────────────────────────────────────────────────
   Eager imports — small components on the critical path. The tournaments
   list is the landing route, and login/register/404 are tiny, so splitting
   them would only add a round-trip.
   ────────────────────────────────────────────────────────────────────── */
import TournamentsPage from './pages/TournamentsPage'
import LoginPage from "./pages/LoginPage"
import RegisterPage from "./pages/RegisterPage"
import ProfileRedirect from "./pages/ProfileRedirect"
import NotFoundPage from "./pages/NotFoundPage"
import SuitSpinner from './components/SuitSpinner'
import { useTranslation } from './i18n'
import GameLobbySkeleton from './game/components/GameLobbySkeleton'
import GameTableSkeleton from './game/components/GameTableSkeleton'
import TournamentDetailsSkeleton from './components/TournamentDetailsSkeleton'
import ProfilePageSkeleton from './components/ProfilePageSkeleton'
import CalendarPageSkeleton from './components/CalendarPageSkeleton'
import MapPageSkeleton from './components/MapPageSkeleton'

/* ──────────────────────────────────────────────────────────────────────────
   Lazy-loaded routes. These either pull in big deps (Leaflet on /karta and
   inside the details page, react-datepicker + the whole organiser console on
   /turniri/novi and /turniri/:uuid) or are only ever reached deep in a flow
   (the claim-token landing pages). Splitting them keeps the initial bundle
   off the critical path for the landing route.
   ────────────────────────────────────────────────────────────────────── */
const CreateTournamentPage = lazyWithReload(() => import('./pages/CreateTournamentPage'))
/* `admin` rides along: the organiser's `CjenikTab` (drink price list) is a
   section of this page and reads `admin.cjenik.*`. */
const TournamentDetailsPage = lazyRoute(() => import('./pages/TournamentDetailsPage'), 'admin')
/* `blok` rides along: the profile's "Blok" tab (BlokHistoryCard →
   BlokGamesList) renders saved scorepad series. The admin-only tabs pull
   `admin` themselves — see PublicProfilePage's own lazy imports. */
const PublicProfilePage = lazyRoute(() => import('./pages/PublicProfilePage'), 'blok')
const MapPage = lazyWithReload(() => import('./pages/MapPage'))
const CalendarPage = lazyWithReload(() => import('./pages/CalendarPage'))
const FindPairPage = lazyWithReload(() => import('./pages/FindPairPage'))
const ClaimPairPage = lazyWithReload(() => import('./pages/ClaimPairPage'))
const ClaimNamePage = lazyWithReload(() => import('./pages/ClaimNamePage'))
const ContactPage = lazyWithReload(() => import('./pages/ContactPage'))
const ForgotPasswordPage = lazyWithReload(() => import('./pages/ForgotPasswordPage'))
const AuthActionPage = lazyWithReload(() => import('./pages/AuthActionPage'))
const PrivacyPage = lazyRoute(() => import('./pages/PrivacyPage'), 'legal')
const TermsPage = lazyRoute(() => import('./pages/TermsPage'), 'legal')
/* "Pravila bele" — the unified tournament rulebook; its text lives in the
   `legal` namespace beside the other long-form pages. */
const RulesPage = lazyRoute(() => import('./pages/RulesPage'), 'legal')
/* Public, login-free account-deletion instructions — the URL listed in
   Google Play's Data safety form and linked from the privacy policy and the
   delete card. The path itself lives in its own const module so importing it
   here does not pull the page out of its chunk. */
const AccountDeletionPage = lazyRoute(() => import('./pages/AccountDeletionPage'), 'legal')
/* Bela blok — offline scorepad for a table game (src/blok/BLOK.md). Its own
   localStorage-backed subtree, no auth, no backend calls — split out purely
   because it's a heavy-ish page that most visitors never open. */
const BlokPage = lazyRoute(() => import('./blok/pages/BlokPage'), 'blok')
/* Public, read-only view of a shared "Bela blok" session (BLOK-HISTORY.md
   §5.2) — /blok/z/{token}, no sign-in, no localStorage of its own. Its own
   chunk since most visitors to /blok never open a share link. */
const SharedBlokPage = lazyRoute(() => import('./pages/SharedBlokPage'), 'blok')
/* Online bela. Its own subtree (src/game) with a WebSocket client, a table
   renderer and the shared @bela/engine types — none of which any other route
   touches, so it is strictly a separate chunk. */
const GameLobbyPage = lazyRoute(() => import('./game/pages/GameLobbyPage'), 'game')
const GameRoomPage = lazyRoute(() => import('./game/pages/GameRoomPage'), 'game')
/* "Nauči kartati belu" (2026-09-29): lessons + a practice game against bots,
   played in the browser with the engine and the bot. Its own chunk, so the
   bot's code reaches only somebody who opens the tutorial. */
const GameLearnPage = lazyRoute(() => import('./game/learn/GameLearnPage'), 'game')
const GameRulesPage = lazyRoute(() => import('./game/learn/GameRulesPage'), 'game')
/* App-wide game chrome. Both live in the game chunk and are mounted only when
   they can possibly matter, so a visitor who never opens /igra never
   downloads them (see GameChrome below). */
const ActiveRoomWidget = lazyRoute(() => import('./game/components/ActiveRoomWidget'), 'game')
const GameRoomExitGuard = lazyRoute(() => import('./game/components/GameRoomExitGuard'), 'game')
/* The two gates that WRAP the game pages. Lazy for the same reason the pages
   are: eagerly imported they dragged the avatar art set, `AvatarPicker`,
   `@bela/protocol`'s LIMITS and the "dolazi uskoro" page into the entry
   bundle for every visitor who never opens /igra. They sit inside the route
   <Suspense> below, so the one extra round-trip they add is on the /igra
   navigation that was going to fetch the game chunk anyway. */
const GameFeatureGate = lazyRoute(() => import('./game/GameFeatureGate'), 'game')
const GameIdentityGate = lazyRoute(() => import('./game/components/GameIdentityGate'), 'game')
/* The scorepad's outbox (see its own file for why it is mounted app-wide).
   Renders nothing and only ever acts for a signed-in player with a queued
   series, so nothing is lost by letting its chunk — which carries the whole
   blok store — arrive after first paint instead of inside the entry bundle. */
const BlokOutbox = lazyWithReload(() => import('./blok/BlokOutbox'))

/** Generic Suspense fallback while a route chunk is being fetched. The
 *  min-height matches roughly what a page's first screenful occupies so the
 *  layout doesn't jump when the real page finally mounts.
 *
 *  The main routes no longer reach it (2026-09-29): the tournament page, the
 *  profile, the calendar, the map and the game room/lobby each have their own
 *  <Suspense> with a layout-shaped skeleton — small eager files outside the
 *  lazy chunks — so the chunk wait looks like the page's own loading state
 *  instead of a spinner that is then replaced by that state. This stays for
 *  the rarely-visited rest (claim links, legal pages, create form, …). */
function RouteLoading() {
    const { t } = useTranslation()
    return (
        <Flex direction="column" align="center" justify="center" minH="60vh" gap="3">
            <SuitSpinner size="lg" />
            <Text fontSize="sm" color="fg.muted">{t("common.loading")}</Text>
        </Flex>
    )
}

/**
 * Legacy English-alias redirects. We can't use <Navigate to="/turniri/:uuid">
 * because react-router doesn't expand path params on Navigate destinations
 * — :uuid would be taken literally. These small components pull the param
 * out of the current URL and forward it to the Croatian canonical path,
 * preserving the query string (?bill=, ?match=, ?next=) which push
 * notifications and OAuth back-links rely on.
 *
 * Servers also handle this via 301 in Caddy; these wrappers exist for the
 * edge case of an in-app <Link to="/profile/..."> that snuck past the
 * codemod, or a typed URL inside the already-loaded SPA where the
 * server-side rule never fires.
 */
function LegacyTournamentRedirect() {
    const { uuid, section } = useParams()
    const { search } = useLocation()
    // The section segment rides along so a legacy /tournaments/{slug}/parovi
    // link lands on Parovi, not just on the tournament. Mirrors Caddy's
    // `^/tournaments/(.+)$` → /turniri/{1} 301, which already preserves
    // everything after the route name.
    const tail = section ? `/${section}` : ""
    return <Navigate to={`/turniri/${uuid ?? ""}${tail}${search}`} replace />
}
function LegacyProfileRedirect() {
    const { slug } = useParams()
    const { search } = useLocation()
    return <Navigate to={`/profil/${slug ?? ""}${search}`} replace />
}
function LegacyClaimPairRedirect() {
    const { token } = useParams()
    const { search } = useLocation()
    return <Navigate to={`/preuzmi-par/${token ?? ""}${search}`} replace />
}
function LegacyClaimNameRedirect() {
    const { token } = useParams()
    const { search } = useLocation()
    return <Navigate to={`/preuzmi-ime/${token ?? ""}${search}`} replace />
}

/**
 * The two pieces of game UI that exist OUTSIDE the game pages:
 *
 *  • `GameRoomExitGuard` — on a table, asks "ostani ili izađi?" before a click
 *    carries a seated player out of the game area.
 *  • `ActiveRoomWidget` — everywhere else, the small dock back into a room
 *    they are still a member of.
 *
 * Both are gated so the game chunk is never fetched for someone who has
 * nothing to do with it: the guard only on `/igra/soba/*` (where the chunk is
 * loaded anyway), the widget only when this tab actually holds a room. The
 * sticky flag is re-read on every navigation — which is exactly when it can
 * change from this component's point of view (`activeRoomKey.ts` is a
 * dependency-free module for precisely this reason).
 */
/**
 * bela.games has no tournaments, calendar or map (src/site.ts). A link to one
 * of them that lands there anyway — an old share, a push tap, a typed URL —
 * is sent on to the same path on the full site instead of dying in a 404.
 *
 * The native games app has no browser chrome to come back with, so there it
 * goes home instead. Caddy 301s the same paths for crawlers and first loads;
 * this covers navigation that happens inside the already-running SPA.
 */
function FullSiteRedirect() {
    const { pathname, search, hash } = useLocation()
    useEffect(() => {
        if (!isNative) window.location.replace(mainSiteUrl(`${pathname}${search}${hash}`))
    }, [pathname, search, hash])
    return isNative ? <Navigate to={homePath} replace /> : <RouteLoading />
}

/** Old home address (/turniri, or /igra on the games domains) → "/",
 *  keeping ?query and #hash. Caddy 301s the cold load; this covers links
 *  followed inside the running SPA. */
function HomeRedirect() {
    const { search, hash } = useLocation()
    return <Navigate to={{ pathname: "/", search, hash }} replace />
}

/* The lobby is mounted on "/" (games domains) or "/igra" (full site).
   GameFeatureGate stays OUTSIDE the identity gate — see the comment above
   the /igra route in <Routes>. */
const gameLobbyElement = (
    // One loading picture for every wait on the way in (2026-09-29): the lazy
    // chunks, the kill switch and the sign-in check all show the lobby's own
    // skeleton instead of a spinner each, in a different place each time.
    <Suspense fallback={<GameLobbySkeleton />}>
        <GameFeatureGate fallback={<GameLobbySkeleton />}>
            <GameIdentityGate fallback={<GameLobbySkeleton />}><GameLobbyPage /></GameIdentityGate>
        </GameFeatureGate>
    </Suspense>
)

function GameChrome() {
    const { pathname } = useLocation()
    const onTable = pathname.startsWith("/igra/soba/")
    const [sticky, setSticky] = useState(false)

    useEffect(() => {
        setSticky(readStickyRoomId() !== null)
    }, [pathname])

    if (!onTable && !sticky) return null
    return (
        <Suspense fallback={null}>
            {onTable ? <GameRoomExitGuard /> : <ActiveRoomWidget />}
        </Suspense>
    )
}

/* Flip-phone cover screen (2026-10-29, owner): a glance OVER the shell, not
   instead of it (2026-11-11, review). Swapping the two unmounted every page,
   so closing the phone threw away whatever was half done — the create
   wizard, a contact form, a blok deal being typed, a practice game — and
   unfolding started it again from scratch. Now the shell stays mounted at
   the same tree position (so nothing remounts either way) and the glance
   portals itself to <body>; `platform/foldable.css` hides every other body
   child under `html[data-cover]` — #root with the whole shell, and the
   Chakra portals (an open dialog or sheet, the landscape table, toasts) that
   sit outside it. `display: none` also takes the hidden tree out of focus
   and the accessibility tree. `CoverGlanceHost` (main bundle) owns that
   portal and the glance's own boundary + Suspense INSIDE it, so a chunk that
   is pending or cannot load (offline, not precached) shows an empty canvas /
   the logo instead of a blank screen — a fallback rendered here in #root
   would be hidden by that very rule — and never tears the shell down. */

export default function App() {
    const cover = useCoverScreen()
    return (
        <>
            <AppShell />
            {cover && <CoverGlanceHost />}
        </>
    )
}

function AppShell() {
    // Route changes cross-fade (View Transitions API) — see the hook. The
    // router still owns the real location; `<Routes>` just renders this
    // one-frame-behind copy so the browser can snapshot the old page first.
    const displayed = useViewTransitionLocation()
    /* The full-screen landscape table (2026-10-12, owner): on `/igra/soba/*`
       on a phone held sideways, the NavBar, SiteFooter and MobileTabBar are
       not rendered at all — the felt is the whole screen and the room page
       pins itself to the viewport. `GameChrome` stays: on the table it is
       only `GameRoomExitGuard`, a dialog with no footprint, and it is what
       makes the table's own X ask "napustiti stol?" during play. The hook
       is route + `matchMedia`, so a rotation back to portrait brings the
       chrome straight back. */
    const landscapeTable = useLandscapeTable()
    /* The PORTRAIT table loses the web header too (2026-10-14, design review,
       Faza 2 item 3; look-review.md "ukloniti web NavBar iz sobe"): same
       store flag the landscape table reads (`tablePlaying`, written by
       GameRoomPage), same route. The 48 pt go to the felt. The way out stays
       on the table: Android back and every in-app link go through
       `GameRoomExitGuard`, and the settings gear's sheet carries
       "Izađi iz sobe" (GameSettingsSheet). `DESIGN.hideNavInRoom`. */
    const { pathname } = useLocation()
    const tablePlaying = useTablePlaying()
    const roomTable = DESIGN.hideNavInRoom && tablePlaying && pathname.startsWith('/igra/soba/')
    /* The games app's native shell has no web header at all: a bottom tab
       bar (NativeTabBar) carries Igraj · Blok · Profil instead
       (2026-10-14, design review, Faza 3 item 2). `DESIGN.nativeTabBar`. */
    const tabBarVisible = useNativeTabBarVisible()
    const headerless = !landscapeTable && (roomTable || NATIVE_TAB_BAR)
    /* Without the header, every "fit under the bar" length (`--nav-h`,
       `--nav-pin`, navChrome.ts) must read 0, or the room box and the blok
       board come up a header short. An inline style on <html> outranks the
       media-query values in index.css; removing it restores them. */
    useLayoutEffect(() => {
        if (!headerless) return
        const root = document.documentElement.style
        root.setProperty('--nav-h', '0px')
        root.setProperty('--nav-pin', '0px')
        return () => {
            root.removeProperty('--nav-h')
            root.removeProperty('--nav-pin')
        }
    }, [headerless])
    // Warm the heaviest "next click" chunk while the browser is idle. From the
    // tournaments list the overwhelmingly common navigation is into a
    // tournament's detail page, so we prefetch that lazy chunk after first
    // paint — opening a tournament then feels instant.
    useEffect(() => {
        // The games site never opens a tournament — do not fetch its chunk.
        if (isGamesSite) return
        const prefetch = () => {
            void TournamentDetailsPage.preload().catch(() => {})
        }
        const ric = typeof window.requestIdleCallback === "function"
            ? window.requestIdleCallback
            : null
        const id = ric ? ric(prefetch, { timeout: 3000 }) : window.setTimeout(prefetch, 1500)
        return () => {
            if (ric && typeof window.cancelIdleCallback === "function") {
                window.cancelIdleCallback(id)
            } else {
                window.clearTimeout(id)
            }
        }
    }, [])

    return (
        <>
            {/* While the native tab bar is up, everything the PAGE docks to the
                bottom edge (the lobby's "Nova igra" dock, the blok's MI / VI
                bar, footers, the active-room widget) must clear it. They all
                already add `--safe-bottom`, so the page subtree gets a
                `--safe-bottom` that includes the bar. Portalled dialogs and
                sheets sit on <body>, outside this box, and keep the real
                inset — they cover the bar. `display: contents` = no box. */}
            <Box
                display="contents"
                css={tabBarVisible ? { '--safe-bottom': `calc(${NATIVE_TAB_BAR_H}px + ${RAW_SAFE_BOTTOM})` } : undefined}
            >
            {/* Sticky-footer pattern: this column is at least one viewport
                tall, so SiteFooter (mt="auto" below) sits at the bottom of
                the viewport on short pages and right after content on long
                ones — never floating mid-screen. MobileTabBar stays a
                sibling OUTSIDE this column: it's position:fixed, so its own
                place in the DOM doesn't matter, only that it paints last. */}
            <Flex direction="column" minH="100dvh">
                {!landscapeTable && !headerless && <NavBar />}
                {/* The header used to pay for the status bar / notch; without
                    it the column starts under it (StatusBarSafeArea paints
                    the strip itself). */}
                {headerless && <Box h="var(--safe-top)" flexShrink={0} aria-hidden="true" />}
                {/* Auto-subscribes the user to Web Push once we know who they
                    are. Also listens for SW notification-click navigation
                    messages and routes the SPA without a reload. */}
                <PushBootstrap />
                {/* Pulls the user's saved theme from /user/me/profile on
                    login so the choice follows them across devices. */}
                <ThemeSync />
                {/* Same idea for language: applies the profile's saved locale on
                    login and writes back whatever the navbar picker changes it to. */}
                <LocaleSync />
                {/* The scorepad's outbox: closed series waiting to reach the
                    profile. Mounted here rather than on /blok so that coming
                    back into signal — or signing in on /prijava, which is a
                    different route — sends what is queued at that moment. It
                    is the ONLY mount; see src/blok/BlokOutbox.tsx for why two
                    would be worse than none, and why a signed-out player still
                    makes no request. It is lazy (see the declaration above), so
                    it needs its own boundary out here: the route <Suspense>
                    below would not cover a sibling, and a fallback of `null` is
                    exactly right for a component that renders nothing. */}
                <Suspense fallback={null}><BlokOutbox /></Suspense>
                <Container
                    className="app-page-container"
                    maxW="6xl"
                    py={6}
                    css={{
                        paddingInlineStart: "max(var(--chakra-spacing-4), var(--safe-left))",
                        paddingInlineEnd: "max(var(--chakra-spacing-4), var(--safe-right))",
                    }}
                >
                {/* All user-facing routes use Croatian slugs. English slugs
                    (/tournaments, /profile, /calendar, …) are kept around
                    purely as <Navigate replace> aliases so existing
                    in-browser links don't break — server-side 301 redirects
                    in Caddy handle the SEO side. */}
                <Suspense fallback={<RouteLoading />}>
                {isGamesSite && isFullSiteOnlyPath(displayed.pathname) ? <FullSiteRedirect /> : (
                <Routes location={displayed}>
                    {/* Home is the bare domain (2026-09-29): the listing on the
                        full site, the game lobby on the games domains. The
                        old home addresses keep working as redirects that
                        carry the query string (?q= search links). */}
                    <Route path="/" element={isGamesSite ? gameLobbyElement : <TournamentsPage />} />

                    {/* Croatian (canonical) routes. */}
                    <Route path="/prijava" element={<LoginPage />} />
                    <Route path="/registracija" element={<RegisterPage />} />
                    <Route path="/zaboravljena-lozinka" element={<ForgotPasswordPage />} />
                    <Route path="/racun/akcija" element={<AuthActionPage />} />
                    <Route path="/turniri" element={<HomeRedirect />} />
                    <Route
                        path="/turniri/novi"
                        element={
                            <RequireAuth>
                                <CreateTournamentPage />
                            </RequireAuth>
                        }
                    />
                    {/* The detail page's open section is part of the path:
                        /turniri/:uuid renders Detalji (and stays the one
                        canonical URL per tournament), while /detalji,
                        /parovi, /zdrijeb, /cjenik and /pravila deep-link straight to a
                        section. One route with an optional segment, not two
                        routes — React Router keeps the same element mounted
                        as the param changes, so switching sections never
                        remounts the page or refetches the tournament. The
                        slugs themselves live in TournamentDetailsPage
                        (SECTION_SLUG); an unknown one falls back to Detalji
                        rather than 404. */}
                    <Route
                        path="/turniri/:uuid/:section?"
                        element={
                            <Suspense fallback={<TournamentDetailsSkeleton />}>
                                <TournamentDetailsPage />
                            </Suspense>
                        }
                    />
                    {/* Online bela. Both routes require a signed-in user:
                        the game server authenticates the socket with a
                        Firebase ID token, so an anonymous visitor could not
                        get past `hello` anyway. GameFeatureGate is the ONE
                        place the production kill switch is acted on (see its
                        own file) — while the flag is off it renders the
                        "dolazi uskoro" page in place of these children, so
                        it must stay OUTSIDE the identity gate: a signed-out
                        visitor should read why the game isn't there yet, not
                        be sent to a login form for a feature that is off. */}
                    <Route path="/igra" element={isGamesSite ? <HomeRedirect /> : gameLobbyElement} />
                    <Route
                        path="/igra/soba/:roomId"
                        element={
                            <Suspense fallback={<GameTableSkeleton />}>
                                <GameFeatureGate fallback={<GameTableSkeleton />}>
                                    <GameIdentityGate fallback={<GameTableSkeleton />}><GameRoomPage /></GameIdentityGate>
                                </GameFeatureGate>
                            </Suspense>
                        }
                    />
                    {/* The tutorial. Behind the kill switch like the rest
                        of the game, but NOT behind the identity gate: it
                        opens no socket, so there is nobody to be. */}
                    <Route
                        path="/igra/ucenje"
                        element={
                            <Suspense fallback={<RouteLoading />}>
                                <GameFeatureGate><GameLearnPage /></GameFeatureGate>
                            </Suspense>
                        }
                    />
                    {/* "Pravila igre" — the reference page. Public and
                        ungated: it is only text and pictures, useful even
                        while the game itself is switched off. */}
                    <Route
                        path="/igra/pravila"
                        element={<Suspense fallback={<RouteLoading />}><GameRulesPage /></Suspense>}
                    />
                    {/* Bela blok — public on purpose: no RequireAuth, no
                        feature gate. It works entirely offline against
                        localStorage, so there is nothing to sign in to. */}
                    <Route path="/blok" element={<BlokPage />} />
                    {/* Public share link for one saved "Bela blok" session
                        (BLOK-HISTORY.md §5.2) — read-only, no sign-in, no
                        RequireAuth: the whole point is a recipient without
                        an account can open it. */}
                    <Route path="/blok/z/:token" element={<SharedBlokPage />} />
                    <Route path="/kalendar" element={<Suspense fallback={<CalendarPageSkeleton />}><CalendarPage /></Suspense>} />
                    <Route path="/karta" element={<Suspense fallback={<MapPageSkeleton />}><MapPage /></Suspense>} />
                    {/* KEEP. "Pronađi para" was deliberately taken out of both
                        navigations (NavBar's capsule and MobileTabBar) — the
                        page itself is NOT orphaned: /pronadi-para stays
                        reachable by URL, by the /find-pair legacy alias below
                        and by any link already in the wild. Do not delete this
                        route or FindPairPage as "dead code". */}
                    <Route path="/pronadi-para" element={<FindPairPage />} />
                    {/* /profil bounces to /profil/{my-slug} once the backend
                        has synced. /profil/:slug is publicly visible per
                        product decision. */}
                    <Route path="/profil" element={<ProfileRedirect />} />
                    <Route path="/profil/:slug" element={<Suspense fallback={<ProfilePageSkeleton />}><PublicProfilePage /></Suspense>} />
                    {/* Pair-sharing claim landing pages — token routes, not
                        SEO-relevant, but translated for consistency. Old
                        share tokens still resolve via the legacy aliases
                        below. */}
                    <Route path="/preuzmi-par/:token" element={<ClaimPairPage />} />
                    <Route path="/preuzmi-ime/:token" element={<ClaimNamePage />} />
                    {/* Static content pages — no auth, no path params, so a
                        plain <Navigate> alias below is enough (no wrapper
                        component needed like the tokenised routes above). */}
                    <Route path="/kontakt" element={<ContactPage />} />
                    <Route path="/privatnost" element={<PrivacyPage />} />
                    <Route path="/uvjeti" element={<TermsPage />} />
                    <Route path="/pravila" element={<RulesPage />} />
                    <Route path={ACCOUNT_DELETION_PATH} element={<AccountDeletionPage />} />

                    {/* Legacy English aliases — client-side Navigate for any
                        in-app link or typed URL that slips past Caddy's
                        301. We preserve :param segments so the destination
                        gets the same slug/token. NB: <Navigate to=> doesn't
                        forward path params automatically; the wrappers
                        below extract and forward them. */}
                    <Route path="/login" element={<Navigate to="/prijava" replace />} />
                    <Route path="/register" element={<Navigate to="/registracija" replace />} />
                    <Route path="/tournaments" element={<Navigate to="/" replace />} />
                    <Route path="/tournaments/new" element={<Navigate to="/turniri/novi" replace />} />
                    <Route path="/tournaments/:uuid/:section?" element={<LegacyTournamentRedirect />} />
                    <Route path="/calendar" element={<Navigate to="/kalendar" replace />} />
                    <Route path="/map" element={<Navigate to="/karta" replace />} />
                    <Route path="/find-pair" element={<Navigate to="/pronadi-para" replace />} />
                    <Route path="/profile" element={<Navigate to="/profil" replace />} />
                    <Route path="/profile/:slug" element={<LegacyProfileRedirect />} />
                    <Route path="/claim-pair/:token" element={<LegacyClaimPairRedirect />} />
                    <Route path="/claim-name/:token" element={<LegacyClaimNameRedirect />} />
                    <Route path="/contact" element={<Navigate to="/kontakt" replace />} />
                    <Route path="/privacy" element={<Navigate to="/privatnost" replace />} />
                    <Route path="/terms" element={<Navigate to="/uvjeti" replace />} />
                    <Route path="/rules" element={<Navigate to="/pravila" replace />} />

                    {/* Catch-all — keep last so explicit routes win. */}
                    <Route path="*" element={<NotFoundPage />} />
                </Routes>
                )}
                </Suspense>
                </Container>
                {/* mt="auto" is the second half of the sticky-footer pattern:
                    on a page shorter than the viewport it gets pushed all the
                    way to the bottom of this flex column; on a longer page it
                    just sits right after the content, no extra gap. */}
                {/* No footer in the games app's native shell (2026-10-28, owner): the
                    tab bar is the chrome there, and Profil carries the legal links. */}
                {!landscapeTable && !NATIVE_TAB_BAR && <SiteFooter mt="auto" />}
            </Flex>
            {/* Mobile-only bottom tab bar — supplements the hamburger
                drawer in NavBar. The drawer still handles the help-tour
                replay + install affordance, but day-to-day routing is
                one tap away here on mobile. Rendered after (not inside) the
                flex column above: it's position:fixed, so paint order is all
                that matters, and keeping it a sibling means the column's
                min-height math never has to account for it. */}
            {!landscapeTable && !NATIVE_TAB_BAR && <MobileTabBar />}
            {/* Seat-hold chrome: the exit prompt on a table, the "active room"
                dock everywhere else. Sibling of the tab bar for the same
                reason — it is position:fixed and only paint order matters. */}
            <GameChrome />
            </Box>
            {!landscapeTable && <NativeTabBar />}
        </>
    )
}
