import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { Badge, Box, Button, Flex, HStack, Heading, IconButton, Input, InputGroup, Portal, SimpleGrid, Skeleton, SkeletonCircle, Text, VStack, VisuallyHidden, chakra } from "@chakra-ui/react"
import { FiCpu, FiBookOpen, FiClock, FiLogIn, FiLogOut, FiPlus, FiSearch, FiSettings, FiUsers, FiWifiOff } from "react-icons/fi"
import type { RoomStatus, RoomSummary, TargetScore } from "@bela/protocol"
import type { CreateGameOptions } from "../components/CreateGameDialog"
import EmptyState from "../../components/EmptyState"
import { MOBILE_TABBAR_CLEARANCE, NAVBAR_TOP } from "../../components/navChrome"
import { SHORT_LANDSCAPE } from "../../utils/shortLandscape"
import { TABLET } from "../../utils/tablet"
import { FOLD_WIDE } from "../../utils/formFactor"
import { NATIVE_TAB_BAR_H, useNativeTabBarVisible } from "../../components/nativeTabBarState"
import { useDocumentHead } from "../../hooks/useDocumentHead"
import { useTranslation } from "../../i18n"
import { showError } from "../../toaster"
import CreateGameDialog from "../components/CreateGameDialog"
import { probeGameServer } from "../gameConnection"
import GamesSiteBanner from "../components/GamesSiteBanner"
import JoinByCodeDialog from "../components/JoinByCodeDialog"
import { MyGameStatsPills, SeatKarmaPill } from "../components/GameStatsPills"
import PlayerAvatar from "../components/PlayerAvatar"
import ConfirmDialog from "../../components/ConfirmDialog"
import GameSettingsSheet from "../components/GameSettingsSheet"
import RoomListItem from "../components/RoomListItem"
import { preloadDeck } from "../cards/madjarice/preload"
import { useGamePrefs } from "../hooks/useGamePrefs"
import { usePrefersReducedMotion, useReduceMotionAttribute } from "../hooks/usePrefersReducedMotion"
import { DESIGN } from "../../designFlags"
import { formatCountdown, useHoldCountdown } from "../hooks/useHoldCountdown"
import { useGameSocket } from "../hooks/useGameSocket"
import { useSlowConnection } from "../hooks/useSlowConnection"
import { RoomCardSkeletons } from "../components/GameLobbySkeleton"
import { useAuth } from "../../auth/authContextValue"
import { gameLearnPath, OFFLINE_QUERY } from "../../site"
import { readStickyRoomId } from "../activeRoomKey"
import LearnPromptDialog from "../learn/LearnPromptDialog"
import { learnIdentity, readLearnEntry, saveLearnAnswer } from "../learn/learnStorage"
import { readPendingOnboarding } from "../hooks/onboardingPending"

/* ──────────────────────────────────────────────────────────────────────────
   GameLobbyPage (/igra) — one header row (player, stats, create, settings),
   a search+filter bar and a grid of public rooms.

   The room list is pushed, not polled: `lobby.subscribe` and the server
   re-sends `lobby.rooms` on every change (README §3), so a table filling up
   is visible without a refresh.

   `?mock=1` in dev swaps the socket's transport for the in-browser fake so
   the whole flow — create, sit, add bots, play a deal — works with no server
   running. See `src/game/README.md`.
   ────────────────────────────────────────────────────────────────────── */

/** The lobby's "you have a game running" card, with the live hold countdown. */
function ActiveGameCard({
    roomName,
    status,
    holdUntil,
    onResume,
    onLeave,
}: {
    roomName: string
    status: RoomStatus
    holdUntil: number | null
    onResume: () => void
    onLeave: () => void
}) {
    const { t } = useTranslation()
    const remaining = useHoldCountdown(holdUntil)
    // Walking out of a RUNNING game for good costs karma and cannot be undone,
    // so the red button only opens a confirmation (2026-09-21, user request).
    const [confirmLeave, setConfirmLeave] = useState(false)

    return (
        <Box
            rounded="l3"
            borderWidth="1px"
            borderColor={status === "PLAYING" ? "live" : "brand.400"}
            bg="bg.opaque"
            px="3"
            py="2"
            shadow="md"
        >
            {/* Compact — one row on web, at most two tight rows on a narrow
                phone (2026-09-20, user request). The card used to say "you
                have an active game" twice (a heading AND a badge) with a
                whole sentence underneath repeating it a third time; the
                badge alone now carries that ("Igra u tijeku" / "Čeka
                početak"), and the room name sits right next to it so the
                whole thing reads as one line: [badge] name … [resume]. */}
            <Flex align="center" justify="space-between" gap="2" wrap={{ base: "wrap", md: "nowrap" }}>
                <HStack gap="2" minW="0" flex="1">
                    <Badge size="sm" variant="subtle"
                        /* "Igra u tijeku" is `live` (orange → live in system.ts),
                           like the card's own border — the badge was `green`
                           (= teal "plaćeno / uspjeh"), two colours for one
                           state in one card (2026-10-14, design review,
                           art-director-critique C1). */
                        colorPalette={status === "PLAYING" ? (DESIGN.oneColourOneMeaning ? "orange" : "green") : "gray"}
                        flexShrink={0}>
                        {t(`game.active.status.${status}`)}
                    </Badge>
                    <Text fontFamily="heading" fontWeight="semibold" minW="0" truncate>{roomName}</Text>
                    {/* Just the countdown (2026-09-29, user request) — the
                        sentence around it pushed the room name to "ve…" on a
                        phone. It stays as the accessible name and tooltip. */}
                    {remaining !== null && remaining > 0 && (
                        <Badge
                            size="sm"
                            variant="subtle"
                            colorPalette="orange"
                            flexShrink={0}
                            fontFamily="mono"
                            fontVariantNumeric="tabular-nums"
                            title={t("game.active.holdLeft", { time: formatCountdown(remaining) })}
                            aria-label={t("game.active.holdLeft", { time: formatCountdown(remaining) })}
                        >
                            <FiClock /> {formatCountdown(remaining)}
                        </Badge>
                    )}
                </HStack>
                <HStack gap="1.5" flexShrink={0} w={{ base: "full", md: "auto" }}>
                    <Button
                        size="sm"
                        flex={{ base: "1", md: "initial" }}
                        colorPalette="brand"
                        onClick={onResume}
                    >
                        <FiLogIn /> {t("game.active.resume")}
                    </Button>
                    {status === "PLAYING" && (
                        <Button size="sm" colorPalette="red" onClick={() => setConfirmLeave(true)}>
                            <FiLogOut /> {t("game.active.leaveNow")}
                        </Button>
                    )}
                    {status !== "PLAYING" && (
                        <IconButton
                            aria-label={t("game.active.leave")}
                            title={t("game.active.leave")}
                            size="sm"
                            variant="ghost"
                            onClick={onLeave}
                        >
                            <FiLogOut />
                        </IconButton>
                    )}
                </HStack>
            </Flex>
            <ConfirmDialog
                open={confirmLeave}
                destructive
                title={t("game.active.leaveConfirm.title")}
                description={t("game.active.leaveConfirm.body")}
                confirmLabel={t("game.active.leaveConfirm.confirm")}
                cancelLabel={t("game.active.leaveConfirm.cancel")}
                onCancel={() => setConfirmLeave(false)}
                onConfirm={() => {
                    setConfirmLeave(false)
                    onLeave()
                }}
            />
        </Box>
    )
}

/* A lobby filter chip (2026-09-21, user request). A real `<button>` with
   `aria-pressed` rather than a Chakra `Badge`/`Tag`: these toggle the list,
   so a screen reader has to be able to say whether they are on. Selected is
   the brand palette's own subtle pair, unselected an outline on `bg.panel`
   — the same treatment the search field next to it gets, so the row reads as
   one control strip. */
function FilterChip({ label, active, ariaLabel, onClick }: {
    label: string
    active: boolean
    ariaLabel?: string
    onClick: () => void
}) {
    return (
        <chakra.button
            type="button"
            aria-pressed={active}
            aria-label={ariaLabel}
            onClick={onClick}
            px="3"
            py="1.5"
            rounded="full"
            flexShrink={0}
            whiteSpace="nowrap"
            fontSize="sm"
            fontWeight="medium"
            cursor="pointer"
            borderWidth="1px"
            bg={active ? "brand.subtle" : "bg.panel"}
            color={active ? "brand.fg" : "fg.muted"}
            borderColor={active ? "brand.emphasized" : "border.emphasized"}
            _hover={{ borderColor: "brand.emphasized" }}
        >
            {label}
        </chakra.button>
    )
}

/** Which target scores get their own filter chip. 163 ("Brza") deliberately
 *  has none — the owner asked for these three (2026-09-21); a quick game is
 *  still found with no target filter on. */
const FILTER_TARGETS: readonly TargetScore[] = [163, 501, 701, 1001]

export default function GameLobbyPage() {
    const { t } = useTranslation()
    const navigate = useNavigate()
    const [params] = useSearchParams()
    const devMock = import.meta.env.DEV && params.get("mock") === "1"
    /* No network (2026-12-12): the same lobby against the in-app table of
       `offline/offlineGameServer.ts`, on the socket's `mock` flag ("a local
       transport"). ONE flow, no switch for the player (owner, same day): the
       lobby goes offline by itself when the server cannot be reached and
       back online by itself when it answers again — see the two effects
       below. `?offline=1` is only how the offline TABLE says where it came
       from, so walking back from it does not wait on a dead server first. */
    const [autoOffline, setAutoOffline] = useState(
        () => navigator.onLine === false || params.get("offline") === "1")
    const offline = !devMock && autoOffline
    const mock = devMock || offline
    const localQuery = devMock ? "?mock=1" : offline ? OFFLINE_QUERY : ""

    const socket = useGameSocket({ lobby: true, mock })
    const [search, setSearch] = useState("")
    /* Client-side filters over the list the socket already pushed — no new
       protocol message, so they cost nothing and survive a `lobby.rooms`
       fan-out. Deliberately NOT persisted: a filter still on from yesterday
       would look like an empty lobby. */
    /* One status at a time: "has a seat" and "being played" exclude each
       other, so two independent toggles could only ever produce an empty
       list. */
    const [statusFilter, setStatusFilter] = useState<"open" | "playing" | null>(null)
    const [publicOnly, setPublicOnly] = useState(false)
    const [targetFilter, setTargetFilter] = useState<TargetScore | null>(null)
    const [createOpen, setCreateOpen] = useState(false)
    const [joinOpen, setJoinOpen] = useState(false)
    const [privateRoom, setPrivateRoom] = useState<RoomSummary | null>(null)
    const [settingsOpen, setSettingsOpen] = useState(false)

    useDocumentHead({ title: t("game.lobby.metaTitle"), description: t("game.lobby.metaDescription") })

    /* Warm the chosen pack here as well as at the table (2026-09-20, user
       request): /igra is where a player spends the seconds before sitting
       down, so the deck can be fetched and decoded at idle instead of
       competing with the first deal. `preloadDeck` is idempotent PER DECK and
       skips the drawn decks entirely, so the table's own call is a no-op and
       switching the setting warms the newly chosen pack. It also hands the
       pack to the service worker for offline play. See
       cards/madjarice/preload.ts. */
    const [gamePrefs] = useGamePrefs()
    useEffect(() => {
        preloadDeck(gamePrefs.deck)
    }, [gamePrefs.deck])

    // The server answers `room.create` / `room.joinByCode` with `room.joined`,
    // so the moment a room appears we hand over to the room page — but ONLY
    // when this page asked for it. The connection now outlives these pages
    // (see `../gameConnection.ts`), so `socket.room` can perfectly well be a
    // room we are still a member of while deliberately standing in the lobby;
    // navigating on its mere presence would make /igra impossible to open.
    const wantsRoomRef = useRef(false)
    const joinedId = socket.room?.id ?? null
    useEffect(() => {
        if (!joinedId || !wantsRoomRef.current) return
        wantsRoomRef.current = false
        setJoinOpen(false)
        setPrivateRoom(null)
        navigate(`/igra/soba/${joinedId}${localQuery}`, { replace: true })
    }, [joinedId, localQuery, navigate])

    useEffect(() => {
        if (!socket.error) return
        /* A room page may redirect here just as its final `room.left` or a
           failed automatic rejoin reaches the shared connection. When this
           lobby did not initiate an entry, ROOM_NOT_FOUND / NOT_IN_ROOM only
           mean the room we deliberately left has already been cleaned up.
           Showing that expected cleanup as a red error makes a successful
           exit look broken. A failed code join keeps `wantsRoomRef` true and
           therefore still shows its real error. */
        const expectedAfterExit =
            !wantsRoomRef.current &&
            (socket.error.code === "ROOM_NOT_FOUND" || socket.error.code === "NOT_IN_ROOM")
        if (expectedAfterExit) {
            socket.clearError()
            return
        }
        // Schedule the imperative toaster after React has finished this
        // lifecycle. Chakra's toaster flushes synchronously; calling it from
        // inside the effect body produced React's "flushSync inside a
        // lifecycle" warning visible in devtools.
        const error = socket.error
        wantsRoomRef.current = false
        queueMicrotask(() => showError(t(`game.error.${error.code}`), error.message))
        socket.clearError()
    }, [socket, t])

    /* WHICH ROOMS ARE NEW. The first list the server sends is the state of the
       world, not news, so nothing in it animates; a room id that shows up in a
       LATER list is a room somebody just opened, and its card slides in
       (`RoomListItem` `entering`). Tracked on the unfiltered list, so typing in
       the search box never makes old rooms "arrive". */
    const knownRoomIds = useRef<Set<string> | null>(null)
    const [enteringIds, setEnteringIds] = useState<ReadonlySet<string>>(() => new Set())
    useEffect(() => {
        const ids = socket.rooms.map((r) => r.id)
        if (knownRoomIds.current === null) {
            // Wait for a real first list: an empty one before the socket
            // answers must not turn the whole lobby into "new rooms".
            if (socket.status !== "open") return
            knownRoomIds.current = new Set(ids)
            return
        }
        const known = knownRoomIds.current
        const fresh = ids.filter((id) => !known.has(id))
        knownRoomIds.current = new Set(ids)
        // From nothing to a full list is the first load arriving late, not
        // eleven rooms opening at once.
        if (fresh.length === 0 || (known.size === 0 && fresh.length > 1)) return
        setEnteringIds(new Set(fresh))
        const timer = window.setTimeout(() => setEnteringIds(new Set()), 700)
        return () => window.clearTimeout(timer)
    }, [socket.rooms, socket.status])

    const systemReducedMotion = usePrefersReducedMotion()
    const reducedMotion = systemReducedMotion || gamePrefs.reduceMotion
    // The lobby's dialogs and sheets fade instead of sliding when reduced
    // (2026-10-14, design review; the global rule lives in index.css).
    useReduceMotionAttribute(reducedMotion)

    /* Text and chips combine (AND). "Ima mjesta" is `seatsTaken` against the
       four seats the summary always carries, narrowed to LOBBY — a PLAYING
       room with a bot-filled seat is not somewhere you can sit down. Note
       this is the FILTERED list: `enteringIds` above is tracked on
       `socket.rooms` on purpose, so filtering never makes an old room
       "arrive". */
    const rooms = useMemo(() => {
        const q = search.trim().toLowerCase()
        return socket.rooms.filter((r) => {
            if (q && !r.name.toLowerCase().includes(q)) return false
            if (statusFilter === "open" && (r.status !== "LOBBY" || r.seatsTaken >= r.occupants.length)) return false
            if (statusFilter === "playing" && r.status !== "PLAYING") return false
            if (publicOnly && r.private) return false
            if (targetFilter !== null && r.targetScore !== targetFilter) return false
            return true
        })
    }, [socket.rooms, search, statusFilter, publicOnly, targetFilter])

    const connected = socket.status === "open"
    /* The game server not answering for a while (2026-10-12): the grey cards
       alone looked like a slow page forever. After 8 s they say so, and
       point at the one part of the game that needs no server — the lessons
       and their practice game. */
    const serverSlow = useSlowConnection(socket.status, 8000)
    // Online → offline: the device lost its network, or the server has not
    // answered for eight seconds.
    useEffect(() => {
        if (offline || devMock) return
        if (serverSlow) { setAutoOffline(true); return }
        const lost = () => setAutoOffline(true)
        window.addEventListener("offline", lost)
        return () => window.removeEventListener("offline", lost)
    }, [offline, devMock, serverSlow])
    // Offline → online: ask the real server now and then, and go back as soon
    // as it answers — but never from under an offline table that is still
    // open (`activeSeat`); that one is finished or left first.
    const offlineTableOpen = socket.activeSeat !== null
    useEffect(() => {
        if (!offline || offlineTableOpen) return
        let live = true
        const ask = () => {
            if (navigator.onLine === false) return
            void probeGameServer().then((ok) => { if (ok && live) setAutoOffline(false) })
        }
        const first = window.setTimeout(ask, 1500)
        const id = window.setInterval(ask, 10_000)
        window.addEventListener("online", ask)
        return () => {
            live = false
            window.clearTimeout(first)
            window.clearInterval(id)
            window.removeEventListener("online", ask)
        }
    }, [offline, offlineTableOpen])
    const filtersOn = search.trim() !== "" || statusFilter !== null || publicOnly || targetFilter !== null
    const clearFilters = () => {
        setSearch("")
        setStatusFilter(null)
        setPublicOnly(false)
        setTargetFilter(null)
    }

    const create = (options: CreateGameOptions) => {
        wantsRoomRef.current = true
        socket.send({ t: "room.create", ...options })
        setCreateOpen(false)
    }

    const joinByCode = (code: string) => {
        wantsRoomRef.current = true
        socket.send({ t: "room.joinByCode", code })
    }

    const openRoom = (room: RoomSummary) => {
        const mine = active?.roomId === room.id
        const myWinRate = (socket.me?.gameStats?.global.winRate ?? 0) * 100
        if (!mine && myWinRate < room.minWinRatePercent) {
            showError(t("game.error.WIN_RATE_TOO_LOW", { percent: room.minWinRatePercent }))
            return
        }
        /* "Puna" is the server's own verdict (`RoomSummary.joinable`), not a
           guess from the counts, so the refusal here says exactly what the
           join would say — instead of walking into the room screen to be
           thrown out of it, or worse, parked there as a spectator in a room
           that has none. Our own room is never refused. */
        if (!room.joinable && !mine) {
            showError(t("game.lobby.fullBlocked"))
            return
        }
        // A running private game that its host opened to spectators can be
        // watched without the code — the server lets that through, and only
        // the waiting room asks for it (owner, 2026-09-21).
        const watchable = room.status === "PLAYING" && room.allowSpectators
        if (room.private && !mine && !watchable) {
            setPrivateRoom(room)
            setJoinOpen(true)
            return
        }
        navigate(`/igra/soba/${room.id}${localQuery}`)
    }

    /* ONE GAME AT A TIME (game/README.md §3.2). While a room still holds a
       seat for us, opening or joining another one is refused by the server —
       so the buttons that would fire that request are disabled here instead,
       and the card above says how to get out of it (back to the table, or
       leave it). The client is not the boundary: the server refuses the same
       thing whatever this page does. */
    const active = socket.activeSeat
    const tabBarVisible = useNativeTabBarVisible()
    const blocked = active !== null

    /* "ZNAŠ LI KARTATI BELU?" (2026-09-29, owner request) — asked once per
       identity on this browser (`learn/learnStorage.ts`): a guest lands here
       straight from the name-and-face step, a signed-in player on their
       first visit.

       It waits until the lobby knows who we are AND has had a moment to be
       told about a seat we still hold: the server sends `game.active` right
       after `hello`, and somebody on their way back to a running game must
       not be stopped by a question. If the game server does not answer at
       all the question is asked anyway after a few seconds — the tutorial
       needs no server. It is never shown while a game is held for us, while
       this tab still belongs to a room, or over another dialog. */
    const { user } = useAuth()
    const learnWho = learnIdentity(user?.uid)
    const [learnAnswered, setLearnAnswered] = useState<string | null>(null)
    // A signed-in player who answered during onboarding has the answer
    // parked (`onboardingPending`) until GameIdentityGate's effect moves it
    // into learnStorage — after this first render. Count the parked answer
    // as an answer so they are never asked twice (2026-11-09, review).
    const learnUnasked = useMemo(
        () => learnAnswered !== learnWho && readLearnEntry(learnWho) === null
            && (learnWho === learnIdentity(null) || readPendingOnboarding()?.learn == null),
        [learnWho, learnAnswered],
    )
    const [learnReady, setLearnReady] = useState(false)
    const knowsMe = socket.me !== null
    useEffect(() => {
        if (!learnUnasked) return
        const timer = window.setTimeout(() => setLearnReady(true), knowsMe ? 700 : 4000)
        return () => window.clearTimeout(timer)
    }, [learnUnasked, knowsMe])
    const learnPromptOpen =
        learnUnasked && learnReady && !blocked && readStickyRoomId() === null
        && !createOpen && !joinOpen && !settingsOpen
    const answerLearn = (answer: "knows" | "learn") => {
        saveLearnAnswer(learnWho, answer)
        setLearnAnswered(learnWho)
        if (answer === "learn") navigate(gameLearnPath)
    }

    return (
        <Box maxW="1040px" mx="auto" pb={{ base: `calc(${MOBILE_TABBAR_CLEARANCE} + 96px)`, md: "8" }}
            // Phone held sideways (2026-10-12, owner): no tab bar to clear,
            // only the (shorter) "Nova igra" dock below.
            // Tablet (2026-10-28, owner): the dock is back at the bottom
            // (see it below), so the page keeps the phone's clearance under
            // the last row of rooms.
            css={{
                [SHORT_LANDSCAPE]: { pb: "calc(72px + var(--safe-bottom))" },
                [TABLET]: { pb: `calc(${MOBILE_TABBAR_CLEARANCE} + 96px)` },
                [FOLD_WIDE]: { pb: `calc(${MOBILE_TABBAR_CLEARANCE} + 96px)` }, // 2026-10-29, owner
            }}>
            <VStack gap="6" align="stretch">
                {/* Points bela-turniri.com visitors at bela.games — the
                    dedicated site for THIS SAME lobby (2026-09-23, owner
                    request). Renders nothing on bela.games/belot.games
                    itself (see GamesSiteBanner). Sits above the profile row
                    so it is the first thing a visitor sees. */}
                {/* Not offline: it advertises a site that cannot be reached. */}
                {!offline && <GamesSiteBanner />}
                {/* ONE header row (2026-09-21, user request). The profile row
                    and the big "Igre" title used to be two stacked rows that
                    together ate the top third of a phone screen for a word
                    nobody needed to read — the page is /igra, the room cards
                    say what this is. The heading stays as a visually hidden
                    `<h1>` for the document outline and for SEO.

                    A `Flex` rather than a `Grid`: `MyGameStatsPills` renders
                    nothing until the player has finished a game, and the
                    "Nova igra" button is `display: none` below `md` — neither
                    is a flex item then, so the gap collapses with them and no
                    empty column is left behind. Rendered ONCE for every
                    breakpoint; the phone-only tile row underneath is gone. */}
                {/* Sticky under the navbar while the room list scrolls
                    (2026-09-29, user request): who you are, your stats and the
                    settings gear stay in reach. It paints the page's own
                    canvas colour and bleeds over the Container's side padding
                    (`mx`/`px`) so cards scrolling under it are fully hidden. */}
                <Flex
                    align="center"
                    // Tighter on a phone (2026-10-12, owner): on a 344 px fold
                    // cover the avatar, karma, stats tile and gear left the
                    // name ~30 px before it truncated to "…".
                    gap={{ base: "2", sm: "3" }}
                    position="sticky"
                    top={NAVBAR_TOP}
                    zIndex={5}
                    bg="bg.canvas"
                    mx="-4"
                    px="4"
                    py="2"
                    // On a phone held sideways a 72 px row pinned over ~350 px
                    // of room list costs more than it gives: it scrolls away.
                    // A tablet has the height for a little more air
                    // (2026-10-28, owner).
                    css={{ [SHORT_LANDSCAPE]: { position: "static" }, [TABLET]: { py: "3" }, [FOLD_WIDE]: { py: "3" } }}
                >
                    <HStack gap={{ base: "2", sm: "3" }} minW="0" flex="1">
                        {/* Until the server's `hello` names us, the same
                            skeleton the loading screen showed — not a "?"
                            face and a "…" name (2026-09-29). */}
                        {socket.me ? (
                            <PlayerAvatar name={socket.me.name} avatarUrl={socket.me.avatarUrl} avatarPreset={socket.me.avatarPreset} size="lg" />
                        ) : (
                            <SkeletonCircle size="56px" flexShrink={0} />
                        )}
                        {/* Name over karma on a phone (2026-12-10, owner:
                            "karma smeta da se vidi ime"): side by side the
                            pill left the name ~60 px and it read "Miha…".
                            From `sm` up they share a line again. `truncate`
                            stays: a long name must never push the stats tile
                            or the gear out past the viewport. */}
                        <Flex
                            direction={{ base: "column", sm: "row" }}
                            align={{ base: "flex-start", sm: "center" }}
                            gap={{ base: "0.5", sm: "3" }}
                            minW="0"
                            flex="1"
                        >
                            {socket.me ? (
                                <Text fontWeight="semibold" fontSize={{ base: "lg", md: "xl" }} lineHeight="short" minW="0" maxW="full" truncate>{socket.me.name}</Text>
                            ) : (
                                <Skeleton h="22px" w="45%" maxW="200px" rounded="md" />
                            )}
                            {/* Karma is a fact about the PLAYER, so it sits
                                with the player, not among the stat tiles. */}
                            <Box flexShrink={0}><SeatKarmaPill karma={socket.me?.karma} reliability={socket.me?.reliability} /></Box>
                        </Flex>
                    </HStack>
                    <VisuallyHidden>
                        <Heading as="h1">{t("game.lobby.heading")}</Heading>
                    </VisuallyHidden>
                    <Box flexShrink={0}>
                        <MyGameStatsPills stats={socket.me?.gameStats} variant="row" />
                    </Box>
                    <Button
                        display={{ base: "none", md: "inline-flex" }}
                        // On a tablet "Nova igra" lives in the bottom dock,
                        // under the thumb, not up here (2026-10-28, owner:
                        // "da je dolje negdje, intuitivniji").
                        css={{ [TABLET]: { display: "none" }, [FOLD_WIDE]: { display: "none" } }}
                        flexShrink={0}
                        size="lg"
                        colorPalette="brand"
                        onClick={() => setCreateOpen(true)}
                        disabled={!connected || blocked}
                    >
                        <FiPlus />{t("game.lobby.newGame")}
                    </Button>
                    <HStack gap="2" flexShrink={0}>
                        <IconButton aria-label={t("game.settings.title")} variant="outline" rounded="full" onClick={() => setSettingsOpen(true)}><FiSettings /></IconButton>
                    </HStack>
                </Flex>

                {/* Offline (2026-12-12): say so — this lobby has no other
                    tables in it. No button: the lobby goes back online by
                    itself. */}
                {offline && (
                    <Flex
                        align="center" justify="space-between" gap="3" wrap="wrap"
                        px="4" py="3" rounded="l3" bg="bg.muted" borderWidth="1px" borderColor="border.subtle"
                    >
                        <HStack gap="3" minW="0" align="flex-start">
                            <Box color="fg.muted" pt="0.5" flexShrink={0}><FiWifiOff /></Box>
                            <Box minW="0">
                                <Text fontWeight="semibold">{t("game.lobby.offline.title")}</Text>
                                <Text fontSize="sm" color="fg.muted">{t("game.lobby.offline.description")}</Text>
                            </Box>
                        </HStack>
                    </Flex>
                )}

                {socket.me?.guest && !offline && <Text fontSize="sm" color="fg.muted">
                    <Link to="/prijava" style={{ fontWeight: 700, color: "var(--chakra-colors-brand-fg)", textDecoration: "underline", textUnderlineOffset: "3px" }}>
                        {t("game.guest.loginInline")}
                    </Link>
                    {" "}{t("game.guest.statsHintSuffix")}
                </Text>}

                {/* "Imaš aktivnu igru" — the server tells us which room still
                    holds a seat for this user (`game.active`), so walking out
                    of a table is recoverable instead of a silent forfeit. */}
                {active && (
                    <ActiveGameCard
                        roomName={active.roomName}
                        status={active.status}
                        holdUntil={active.holdUntil}
                        onResume={() => navigate(`/igra/soba/${active.roomId}${localQuery}`)}
                        // `forfeit`: this tab can still be attached to the room
                        // (lobby opened without leaving the table). A plain
                        // leave then only started the two-minute hold and the
                        // card came back — "Napusti" took two clicks
                        // (2026-12-02).
                        onLeave={() => socket.leaveRoom({ forfeit: true })}
                    />
                )}
                {/* Search and filters share one strip (2026-09-21, user
                    request). The search box no longer runs the full width —
                    a room name is two words, it never needed 1040px — so the
                    chips sit beside it on md+. On a phone the box takes the
                    first line (`flexBasis: 100%` forces the wrap) and the
                    chips the second, scrolling sideways inside their own
                    container so a fourth chip can never give the PAGE a
                    horizontal scrollbar.

                    The room count badge is gone with it: it counted rooms,
                    not anything a player decides on, and the list below
                    already shows how many there are. */}
                {/* Nothing to search offline: there is one table, mine. */}
                {!offline && (
                <Flex gap="2" wrap={{ base: "wrap", md: "nowrap" }} align="center" w="full">
                    <InputGroup
                        startElement={<FiSearch />}
                        /* Basis 0 on md+, not `auto` (2026-09-21, reported):
                           InputGroup is `width: 100%`, so `auto` resolved to
                           the whole row and pushed the chips to a second
                           line under a page-wide box. From 0 it only takes
                           what the chips leave, on the same line. */
                        w="auto"
                        flexBasis={{ base: "100%", md: "0" }}
                        flexGrow="1"
                        /* No max width (2026-09-21, reported): capped at 320px
                           the strip ended half way across a desktop page and
                           left a hole beside the chips. The box now takes
                           whatever the chips leave. */
                        minW={{ base: "0", md: "240px" }}
                    >
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder={t("game.lobby.searchPlaceholder")}
                            aria-label={t("game.lobby.searchAria")}
                            /* Spelled out (2026-09-09, reported): the default
                               border is a hairline that disappears against the
                               light theme's page, and a search field nobody can
                               see the edges of reads as a stray caption. */
                            bg="bg.panel"
                            borderColor="border.emphasized"
                            rounded="lg"
                        />
                    </InputGroup>
                    <HStack gap="2" minW="0" flexShrink={0} maxW="full" overflowX="auto" py="1" css={{ scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}>
                        <FilterChip
                            label={t("game.lobby.filter.hasSeats")}
                            active={statusFilter === "open"}
                            onClick={() => setStatusFilter((cur) => (cur === "open" ? null : "open"))}
                        />
                        <FilterChip
                            label={t("game.lobby.playing")}
                            active={statusFilter === "playing"}
                            onClick={() => setStatusFilter((cur) => (cur === "playing" ? null : "playing"))}
                        />
                        <FilterChip
                            label={t("game.lobby.filter.public")}
                            active={publicOnly}
                            onClick={() => setPublicOnly((on) => !on)}
                        />
                        <Box w="1px" h="5" bg="border.emphasized" flexShrink={0} aria-hidden />
                        {FILTER_TARGETS.map((target) => (
                            <FilterChip
                                key={target}
                                /* The number itself is the label — a target
                                   score is not a word to translate. The aria
                                   label is. */
                                label={target === 163 ? t("game.stats.quickLabel") : String(target)}
                                ariaLabel={t("game.lobby.filter.targetAria", { target })}
                                active={targetFilter === target}
                                // Click the selected one again to clear it.
                                onClick={() => setTargetFilter((cur) => (cur === target ? null : target))}
                            />
                        ))}
                    </HStack>
                </Flex>
                )}

                {/* Not connected = the list is not known yet, so say THAT, in the
                    middle of the page, with the turning logo (2026-09-21, user
                    request). It used to be a small orange badge in the header
                    row — which shoved the settings gear to the left while it
                    was there — above a confident "Nema otvorenih soba", which
                    was simply untrue: nobody had asked the server yet. Rooms
                    already on screen stay while a dropped connection comes
                    back; only the empty state is replaced. */}
                {offline ? (
                    /* Offline there is no list (2026-12-12, owner: the search,
                       the chips and a second card for my own table "ne izgleda
                       dobro nikako"): either my saved table, which the card
                       above already offers, or one way to start a new one. */
                    active || !connected ? null : (
                        <EmptyState
                            icon={FiCpu}
                            title={t("game.lobby.offline.emptyTitle")}
                            description={t("game.lobby.offline.emptyDescription")}
                            action={
                                <Button size="sm" colorPalette="brand" onClick={() => setCreateOpen(true)}>
                                    <FiPlus /> {t("game.lobby.newGame")}
                                </Button>
                            }
                        />
                    )
                ) : !connected && rooms.length === 0 ? (
                    // Grey room cards where the real ones will land, not a
                    // spinner of its own under the filters (2026-09-29).
                    // With the device itself reporting no network there is
                    // nothing to wait eight seconds for (2026-12-12).
                    serverSlow || navigator.onLine === false ? (
                        <EmptyState
                            icon={FiWifiOff}
                            title={t("game.lobby.serverDown.title")}
                            description={t("game.lobby.serverDown.description")}
                            action={
                                <Button asChild size="sm" variant="outline">
                                    <Link to={gameLearnPath}><FiBookOpen /> {t("game.lobby.learn")}</Link>
                                </Button>
                            }
                        />
                    ) : (
                        <RoomCardSkeletons
                            label={t("game.connection.connecting")}
                        />
                    )
                ) : rooms.length === 0 && filtersOn && socket.rooms.length > 0 ? (
                    /* Rooms exist, the filters hid them all: saying "no open
                       rooms" here sent people off to create one next to a
                       table they would have joined. */
                    <EmptyState
                        icon={FiSearch}
                        title={t("game.lobby.empty.filteredTitle")}
                        description={t("game.lobby.empty.filteredDescription")}
                        action={<Button size="sm" variant="outline" onClick={clearFilters}>{t("game.lobby.empty.clearFilters")}</Button>}
                    />
                ) : rooms.length === 0 ? (
                    <EmptyState
                        icon={FiUsers}
                        title={t("game.lobby.empty.title")}
                        description={t("game.lobby.empty.description")}
                        action={
                            <Button size="sm" colorPalette="brand" onClick={() => setCreateOpen(true)} disabled={!connected || blocked}>
                                <FiPlus /> {t("game.lobby.newGame")}
                            </Button>
                        }
                    />
                ) : (
                    <SimpleGrid className="responsive-room-grid" gap="4">
                        {rooms.map((room) => (
                            <RoomListItem
                                key={room.id}
                                room={room}
                                entering={enteringIds.has(room.id)}
                                reducedMotion={reducedMotion}
                                mine={active?.roomId === room.id}
                                /* Our own room is always open to us; any other
                                   one is closed while we hold a seat. */
                                disabled={blocked && active?.roomId !== room.id}
                                onClick={() => openRoom(room)}
                            />
                        ))}
                    </SimpleGrid>
                )}
            </VStack>

            {/* "Nova igra" as a full-width bar on the phone (2026-09-21, user
                request), where it used to be a centred floating pill. A pill
                hanging in the middle of a scrolling list looked like a toast
                that forgot to leave; a bar pinned to the bottom edge reads as
                the page's one action.

                The strip behind it fades the page's own canvas colour up to
                transparent, so room cards scrolling underneath pass out of
                sight instead of clashing with the button. The strip itself is
                `pointerEvents: none` — only the button takes taps, the list
                stays scrollable right up to it.

                `fold-center-action` is gone with the pill: that class only
                re-centres a `left: 50%` element on the front segment of a
                foldable, and there is no centred element here any more. The
                page's own `pb` reserves this bar's height plus the tab-bar
                clearance, so the last card clears it. */}
            {/* Portalled to <body> (2026-10-29, owner: "na Android tabletu se ne
                vidi gumb"): `.app-page-container` is a size container, and a
                WebView before ~128 still treats that as layout containment —
                a `position: fixed` descendant is then placed at the bottom of
                the PAGE, off-screen on a long lobby. Outside the page box the
                `--safe-bottom` that App.tsx widens for the native tab bar does
                not reach it, so the bar's height is added here by hand. */}
            <Portal>
            <Box
                display={{ base: "block", md: "none" }}
                position="fixed"
                left="0"
                right="0"
                bottom="0"
                zIndex="910"
                px="4"
                pt="8"
                pb={`calc(${MOBILE_TABBAR_CLEARANCE} + ${tabBarVisible ? NATIVE_TAB_BAR_H : 0}px + 12px)`}
                // Sideways there is no tab bar under it (2026-10-12, owner).
                // A tablet gets this same dock, centred at 420 px, instead
                // of the header button (2026-10-28, owner); the clearance
                // already includes the native tab bar on the games site.
                css={{
                    [SHORT_LANDSCAPE]: { pt: "4", pb: "calc(8px + var(--safe-bottom))" },
                    [TABLET]: { display: "block" },
                    [FOLD_WIDE]: { display: "block" },
                }}
                pointerEvents="none"
                backgroundImage="linear-gradient(to bottom, transparent, var(--chakra-colors-bg-canvas) 45%)"
            >
                <Button
                    // A thumb bar on a phone; from `sm` up — an opened
                    // foldable, a portrait iPad mini, a phone on its side —
                    // a centred 420 px button, not a 700 px slab (2026-10-12,
                    // owner).
                    display="flex"
                    w="full"
                    maxW={{ base: "full", sm: "420px" }}
                    mx="auto"
                    size="xl"
                    rounded="l3"
                    colorPalette="brand"
                    shadow="lg"
                    justifyContent="space-between"
                    pointerEvents="auto"
                    onClick={() => setCreateOpen(true)}
                    disabled={!connected || blocked}
                >
                    {t("game.lobby.newGame")}<FiPlus />
                </Button>
            </Box>
            </Portal>

            {createOpen && <CreateGameDialog
                open={createOpen}
                onOpenChange={setCreateOpen}
                onCreate={create}
                busy={!connected}
            />}
            <GameSettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
            <LearnPromptDialog
                open={learnPromptOpen}
                onKnows={() => answerLearn("knows")}
                onLearn={() => answerLearn("learn")}
            />
            <JoinByCodeDialog open={joinOpen} roomName={privateRoom?.name} error={socket.error}
                onOpenChange={(open) => { setJoinOpen(open); if (!open) setPrivateRoom(null) }} onSubmit={joinByCode} />
        </Box>
    )
}
