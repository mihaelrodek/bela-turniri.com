import { Badge, Box, Button, Flex, HStack, Heading, IconButton, Stack, Text, VStack, useBreakpointValue } from "@chakra-ui/react"
import { Fragment, useState } from "react"
import { FiAward, FiCopy, FiEye, FiEyeOff, FiFileText, FiFlag, FiGlobe, FiLogOut, FiPlay, FiPlus, FiSettings, FiTarget, FiUserPlus, FiUsers, FiX } from "react-icons/fi"
import type { RoomState, Seat as SeatId } from "@bela/protocol"
import { useTranslation } from "../../i18n"
import { CardsIcon } from "../../components/MobileTabBar"
import { showError, showSuccess } from "../../toaster"
import { teamOf } from "../util/seats"
import { botAvatarPreset } from "../util/botAvatar"
import { TEAM } from "./tableStyles"
import PlayerAvatar from "./PlayerAvatar"
import InviteDialog from "./InviteDialog"
import GameOption from "./GameOption"
import { SeatKarmaPill, SeatStatPill } from "./GameStatsPills"
import PlayerModerationMenu from "./PlayerModerationMenu"
import { useShortLandscape } from "../../hooks/useShortLandscape"
import { useMediaQuery } from "../../hooks/useMediaQuery"
import { TABLET, useTablet } from "../../utils/tablet"
import { FOLD_WIDE, useFoldWide, usePosture } from "../../utils/formFactor"
import { CONTENT_TOP, NAVBAR_SAFE_TOP } from "../../components/navChrome"

/** "Gledatelji: Ana, Marko" with "Prijavi / Blokiraj" (⋮) beside every
 *  other human (2026-10-14, motion review leftovers / App Review 1.2): the
 *  seat rows had it, the people watching did not. Spectators are always
 *  humans; never offered for myself. */
function SpectatorList({ spectators, myUid, compact }: {
    spectators: RoomState["spectators"]
    myUid: string | null
    compact: boolean
}) {
    const { t } = useTranslation()
    if (spectators.length === 0) return null
    const fontSize = compact ? "xs" : { base: "xs", md: "sm" }
    return (
        <Flex wrap="wrap" align="center" columnGap="1.5" rowGap="0.5" px={compact ? "1" : undefined} minW="0">
            <Text fontSize={fontSize} color="fg.muted" flexShrink={0}>{t("game.room.spectators")}:</Text>
            {spectators.map((user, index) => (
                <HStack key={user.uid} gap="0" minW="0">
                    <Text fontSize={fontSize} color="fg.muted" truncate>
                        {user.name}{index < spectators.length - 1 ? "," : ""}
                    </Text>
                    {myUid !== null && user.uid !== myUid && (
                        <PlayerModerationMenu size={compact ? "xs" : "sm"} uid={user.uid} name={user.name} />
                    )}
                </HStack>
            ))}
        </Flex>
    )
}

/** A Ne/Da setting as one tight inline group for the sideways lobby's bottom
 *  bar (2026-10-12, owner): the label never truncates, the two answers are
 *  ~36 px each. Same semantics as `GameOption` — a named group of two
 *  pressed/unpressed buttons. */
function InlineOption({ label, groupLabel, checked, disabled, onChange }: {
    label: string
    groupLabel: string
    checked: boolean
    disabled?: boolean
    onChange: (value: boolean) => void
}) {
    const { t } = useTranslation()
    return (
        <HStack gap="1.5" flexShrink={0} minH="36px" /* was h — 2026-10-14, HIG review */ ps="2.5" pe="1" rounded="lg" bg="bg.subtle"
            borderWidth="1px" borderColor="border.subtle" opacity={disabled ? 0.6 : 1}>
            <Text fontSize="sm" fontWeight="semibold" whiteSpace="nowrap">{label}</Text>
            <HStack role="group" aria-label={groupLabel} gap="1">
                {([false, true] as const).map((value) => (
                    <Button key={String(value)} type="button" size="xs" h="32px" /* was 28px — 2026-10-14, HIG review */ minW="36px" px="1.5"
                        colorPalette="brand" variant={checked === value ? "solid" : "outline"}
                        aria-pressed={checked === value} disabled={disabled} onClick={() => onChange(value)}>
                        {t(value ? "common.yes" : "common.no")}
                    </Button>
                ))}
            </HStack>
        </HStack>
    )
}

export default function RoomPanel({ room, mySeat, myUid, disabled = false, onSit, onAddBot,
    onRemoveBot, onReady, onStart, onLeave, onPrivacyChange, onSettings }: {
    room: RoomState
    mySeat: SeatId | null
    myUid: string | null
    disabled?: boolean
    /**
     * Take a specific seat. The server auto-seats every joiner into the first
     * free seat (game/README.md §3.2), so being seatless at a table that still
     * has room should not happen — but if it ever does, the panel offers the
     * chair instead of announcing that the room is full.
     */
    onSit?: (seat: SeatId) => void
    onAddBot: (seat: SeatId) => void
    onRemoveBot: (seat: SeatId) => void
    onReady: (ready: boolean) => void
    onStart: () => void
    onLeave: () => void
    onPrivacyChange: (value: boolean) => void
    onSettings: () => void
}) {
    const { t } = useTranslation()
    const shortLandscape = useShortLandscape()
    // Roomy toggles from `md` up (2026-10-12, owner): the compact 40 px
    // variant with `xs` labels read as tiny on a tablet or a desktop.
    const compactOptions = useBreakpointValue({ base: true, md: false }) ?? true
    // Tablet two-column layout (2026-10-28, owner) — from `lg` only: see
    // the branch below for why a portrait 11" iPad keeps the column.
    const tablet = useTablet()
    // 2026-10-29, owner (docs/FOLDABLES.md): fold-wide chairs get the
    // tablet's avatar; tabletop splits the panel at the hinge.
    const foldWide = useFoldWide()
    const tabletop = usePosture() === "tabletop"
    const tabletLandscape = useMediaQuery("(orientation: landscape)")
    // Seating is collaborative: anyone currently in the room may fill an
    // empty chair with a bot or clear a bot before the game starts. The server
    // enforces the same membership-and-lobby guard. Privacy and starting are
    // open to every SEATED player (2026-09-20); only the rules in the settings
    // sheet remain the host's.
    const canManageBots = myUid !== null
    const mine = mySeat === null ? null : room.seats[mySeat].occupant
    const ready = mine?.kind === "PLAYER" && mine.ready
    const humans = room.seats.filter((s) => s.occupant?.kind === "PLAYER")
    const allReady = humans.length > 0 && humans.every((s) => s.occupant?.kind === "PLAYER" && s.occupant.ready)
    const freeSeats = ([0, 1, 2, 3] as SeatId[]).filter((s) => room.seats[s].occupant === null)
    const tableFull = freeSeats.length === 0
    const canStart = tableFull && allReady
    /* THE SEATING MAP IS THE SAME ON EVERY SCREEN — anchored to the host, not
       to the viewer (game/README.md §3.3).

       It used to be viewer-relative: the left column was labelled "MI" and
       held whichever pair you happened to be in, so the same table looked
       mirrored to the two people sitting at it and "sjedni lijevo od mene"
       meant two different chairs. Now the host's pair is always the left
       column, so someone who sits in the OTHER pair sees themselves on the
       right — exactly as everyone else sees them.

       Teams are absolute on the wire already (A = seats 0+2, B = 1+3); only
       this panel was re-labelling them. The host is seat 0 in practice, but
       `room.sit` lets him move, so the column order follows `hostUid` rather
       than assuming it. The MI/ONI headings and the "1/2" counters are gone
       with the relabelling: the chairs show who is there, and a counter over
       an empty chair only turned a missing player into a statistic. */
    const hostSeat = ([0, 1, 2, 3] as SeatId[]).find((s) => {
        const o = room.seats[s].occupant
        return o?.kind === "PLAYER" && o.user.uid === room.hostUid
    })
    const hostTeam = hostSeat === undefined ? "A" : teamOf(hostSeat)
    const teams: [SeatId[], SeatId[]] = hostTeam === "A" ? [[0, 2], [1, 3]] : [[1, 3], [0, 2]]
    /* "Pozovi prijatelje" (2026-10-12): the room's share sheet — link, code,
       WhatsApp, Viber (InviteDialog). Solid while a chair is still empty,
       because filling one is then the thing to do; a quiet outline once
       the table is full (the link still works for spectators). */
    const [inviteOpen, setInviteOpen] = useState(false)
    const inviteDialog = <InviteDialog open={inviteOpen} room={room} onClose={() => setInviteOpen(false)} />
    const copyCode = async () => {
        try { await navigator.clipboard.writeText(room.code); showSuccess(t("game.room.codeCopied")) }
        catch { showError(t("game.room.codeCopyFailed"), room.code) }
    }
    // Split in two (2026-09-29, user report): one wrapping row used to hold
    // all of these, and on a phone-width room with every optional chip
    // present (tricks off, min win-rate, spectators off) the browser's own
    // wrap point landed mid-group — "Bez gledatelja" stranded alone on its
    // own line, looking like layout breakage rather than a deliberate chip.
    // Grouped explicitly instead: RULES (how the deal is scored) in one row,
    // VIEWING (who else can watch — tricks review, spectators) in the next,
    // public/private in its own row below (unchanged; it doubles as the
    // "copy code" action when private, so it stays apart from plain facts).
    const ruleFacts = [
        { key: "target", icon: <FiTarget />, label: t("game.lobby.target", { target: room.targetScore }) },
        { key: "finish", icon: <FiFlag />, label: t(`game.lobby.finishMode.${room.gameEndRule}`) },
        { key: "declarations", icon: <FiFileText />, label: t(room.noDeclarations ? "game.rules.noDeclarations" : "game.rules.withDeclarations") },
        ...(room.noDeclarations
            ? [{ key: "bela", icon: <CardsIcon size={15} />, label: t(room.allowBela ? "game.rules.allowBela" : "game.rules.noBela") }]
            : []),
        ...(room.minWinRatePercent > 0
            ? [{ key: "win-rate", icon: <FiAward />, label: t("game.room.minWinRate", { percent: room.minWinRatePercent }) }]
            : []),
    ]
    const viewingFacts = [
        {
            key: "tricks",
            icon: room.trickReview === "off" ? <FiEyeOff /> : <FiEye />,
            label: t(`game.rules.trickReviewBadge.${room.trickReview}`),
        },
        { key: "spectators", icon: <FiUsers />, label: t(room.allowSpectators ? "game.room.spectatorsAllowed" : "game.room.spectatorsDisabled") },
    ]

    /* ── Phone held sideways (2026-10-12, owner) ──────────────────────────
       ~350 px of height under the 40 px bar, so three stacked bands from
       the top instead of the tall column below: a one-row top bar (name,
       every fact chip in ONE scrolling row, settings + leave), the four
       chairs as a 2×2 grid — one column per pair, the host's pair on the
       left exactly like the column layout (game/README.md §3.3) — and a
       one-row bottom bar straight under them (Privatna, Spreman, Pokreni
       igru). Same data, same handlers, same conditions as below; portrait
       and desktop never take this branch. */
    if (shortLandscape) {
        const chip = (key: string, icon: React.ReactNode, label: string) => (
            <HStack key={key} gap="1" flexShrink={0} minH="28px" /* was h 22px — 2026-10-14, HIG review */ px="2"
                rounded="full" bg="bg.subtle" borderWidth="1px" borderColor="border.subtle">
                <Box color="brand.500" flexShrink={0} fontSize="xs" display="flex">{icon}</Box>
                <Text fontSize="11px" /* was 2xs (10px) */ fontWeight="semibold" whiteSpace="nowrap">{label}</Text>
            </HStack>
        )
        return (
            <VStack gap="2" align="stretch" p="2" pb="calc(8px + var(--safe-bottom))" flex="1" minH="0">
                <HStack gap="2" minH="40px" /* was h — 2026-10-14, HIG review */ flexShrink={0} px="2.5" bg="bg.panel" rounded="xl"
                    borderWidth="1px" borderColor="border.subtle" shadow="sm">
                    <Heading fontSize="md" lineHeight="short" whiteSpace="nowrap" truncate flexShrink={1} minW="0" maxW="35%">
                        {room.name}
                    </Heading>
                    {/* ONE row of chips: scrolls sideways when it does not
                        fit, scrollbar hidden, never wraps. */}
                    <HStack gap="1" flex="1" minW="0" overflowX="auto"
                        css={{ scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}>
                        {room.private ? (
                            <Button size="xs" h="28px" /* was 22px — 2026-10-14, HIG review: ≥ 28 pt */ minH="0" px="2" rounded="full" variant="subtle" colorPalette="brand"
                                fontFamily="mono" fontVariantNumeric="tabular-nums" flexShrink={0} onClick={copyCode}>
                                <FiCopy /> {t("game.room.codeLabel", { code: room.code })}
                            </Button>
                        ) : (
                            <Badge minH="28px" /* was h 22px — 2026-10-14, HIG review */ display="inline-flex" alignItems="center" gap="1" rounded="full" px="2" flexShrink={0} variant="subtle" colorPalette="gray">
                                <FiGlobe /> {t("game.room.public")}
                            </Badge>
                        )}
                        {ruleFacts.map((fact) => chip(fact.key, fact.icon, fact.label))}
                        {viewingFacts.map((fact) => chip(fact.key, fact.icon, fact.label))}
                    </HStack>
                    <HStack gap="1" flexShrink={0}>
                        <IconButton size="xs" rounded="full" aria-label={t("game.invite.button")} title={t("game.invite.button")}
                            onClick={() => setInviteOpen(true)} variant={tableFull ? "outline" : "solid"} colorPalette="brand"><FiUserPlus /></IconButton>
                        <IconButton size="xs" rounded="full" aria-label={t("game.settings.title")} title={t("game.settings.title")} onClick={onSettings} variant="subtle" colorPalette="brand"><FiSettings /></IconButton>
                        <IconButton size="xs" rounded="full" aria-label={t("game.room.leaveAria")} title={t("game.room.leaveAria")} onClick={onLeave} variant="ghost"><FiLogOut /></IconButton>
                    </HStack>
                </HStack>

                <Box display="grid" gridTemplateColumns="minmax(0, 1fr) minmax(0, 1fr)" gridTemplateRows="auto auto"
                    gridAutoFlow="column" columnGap="2" rowGap="1.5" flexShrink={0}>
                    {teams.flatMap((seats, index) => seats.map((seat) => {
                        const occupant = room.seats[seat].occupant
                        return (
                            <HStack key={seat} gap="2" h="52px" px="1.5" pe="2" rounded="xl" bg="bg.subtle" minW="0"
                                role="group" aria-label={t("game.room.pairAria", { n: index + 1 })}
                                borderInlineStartWidth="4px" borderInlineStartColor={index === 0 ? TEAM.us : TEAM.them}>
                                <PlayerAvatar size="sm" empty={!occupant} emptyIcon={<CardsIcon size={16} />} name={occupant?.kind === "PLAYER" ? occupant.user.name : occupant?.name}
                                    avatarUrl={occupant?.kind === "PLAYER" ? occupant.user.avatarUrl : undefined}
                                    avatarPreset={occupant?.kind === "PLAYER"
                                        ? occupant.user.avatarPreset
                                        : occupant?.kind === "BOT"
                                            ? occupant.avatarPreset ?? botAvatarPreset(occupant.name)
                                            : undefined} />
                                <VStack flex="1" align="start" gap="0" minW="0">
                                    <Text fontSize="sm" fontWeight="semibold" lineHeight="short" truncate maxW="full">
                                        {occupant?.kind === "PLAYER" ? occupant.user.name : occupant?.name ?? t("game.room.waitingSeat")}
                                    </Text>
                                    {occupant?.kind === "PLAYER" && <Text fontSize="xs" lineHeight="short" whiteSpace="nowrap" color={!occupant.connected ? "fg.muted" : occupant.ready ? "brand.500" : "danger"}>
                                        {occupant.connected ? (occupant.ready ? t("game.room.ready") : t("game.room.waitingReady")) : t("game.seat.disconnected")}
                                    </Text>}
                                </VStack>
                                {occupant?.kind === "PLAYER" && (occupant.user.gameStats || occupant.user.karma != null) && (
                                    <HStack flexShrink={0} gap="1">
                                        {occupant.user.gameStats && <SeatStatPill stats={occupant.user.gameStats} />}
                                        <SeatKarmaPill karma={occupant.user.karma} reliability={occupant.user.reliability} />
                                    </HStack>
                                )}
                                {/* "Prijavi / Blokiraj" (App Store 1.2) — another
                                    human only, never myself or a bot. */}
                                {occupant?.kind === "PLAYER" && myUid !== null && occupant.user.uid !== myUid && (
                                    <PlayerModerationMenu uid={occupant.user.uid} name={occupant.user.name} />
                                )}
                                {!occupant && mySeat === null && onSit && (
                                    <Button size="xs" flexShrink={0} colorPalette="brand" disabled={disabled} onClick={() => onSit(seat)}>
                                        {t("game.room.sitHere")}
                                    </Button>
                                )}
                                {!occupant && canManageBots && <Button size="xs" flexShrink={0} variant="outline" disabled={disabled} onClick={() => onAddBot(seat)}><FiPlus />{t("game.room.addBotCta")}</Button>}
                                {/* Just the ✕ here: half a phone's width is
                                    not room for "Ukloni bota" beside a name. */}
                                {occupant?.kind === "BOT" && canManageBots && (
                                    <IconButton size="xs" flexShrink={0} variant="ghost" disabled={disabled}
                                        aria-label={t("game.room.removeBot")} title={t("game.room.removeBot")} onClick={() => onRemoveBot(seat)}>
                                        <FiX />
                                    </IconButton>
                                )}
                            </HStack>
                        )
                    }))}
                </Box>

                {mySeat === null && myUid !== null && freeSeats.length === 0 && (
                    <Text fontSize="xs" color="fg.muted" px="1">{t("game.room.spectatingFull")}</Text>
                )}

                <HStack gap="2" flexShrink={0} p="1" bg="bg.panel" rounded="xl" borderWidth="1px" borderColor="border.subtle">
                    <InlineOption label={t("game.room.privateGameShort")} groupLabel={t("game.room.privateGame")}
                        checked={room.private} disabled={mySeat === null || disabled} onChange={onPrivacyChange} />
                    {mySeat !== null && (
                        <InlineOption label={t("game.room.ready")} groupLabel={t("game.room.ready")}
                            checked={ready} disabled={disabled} onChange={onReady} />
                    )}
                    {mySeat !== null && (
                        <Button flex="1" minW="0" h="36px" size="sm" colorPalette="brand" disabled={disabled || !canStart} onClick={onStart}>
                            <FiPlay />{t("game.room.launch")}
                        </Button>
                    )}
                </HStack>

                <SpectatorList spectators={room.spectators} myUid={myUid} compact />
                {inviteDialog}
            </VStack>
        )
    }

    /* ── Pieces shared by the column and the tablet layouts (2026-10-28,
       owner) ────────────────────────────────────────────────────────────
       The head card, one chair, the "table is full" line and the floor card
       are built ONCE here and placed by whichever layout follows, so the
       tablet's two-column arrangement renders the same moderation menu,
       ready/connection line, pills and buttons as the column — a change to
       a chair lands on both. The phone-only `base` values stay on the
       elements: a tablet is past `md` and resolves them like the column. */
    const seatRow = (seat: SeatId, index: number) => {
        const occupant = room.seats[seat].occupant
        return (
            /* Bigger chairs (2026-09-20, user request): the lobby is one
               screen with four rows on it and half the height was empty
               felt, so the row grew from 44/60 to 64/76 px, the avatar from
               `sm` to `md`, and the name to `md`. The `my="auto"` on the
               column's stack still centres the block on a phone, so the
               extra height comes out of that empty space rather than
               pushing the controls off. */
            <HStack key={seat} justify="space-between" align="center" gap={{ base: "2", md: "3" }} p={{ base: "2", md: "2.5" }}
                pe={{ base: "2.5", md: "3" }}
                rounded="xl" bg="bg.subtle" minH={{ base: "64px", md: "76px" }}
                // Tablet (2026-10-29, owner): a chair round the felt oval is
                // a bigger thing than a row in a list.
                css={{ [FOLD_WIDE]: { minH: "100px" }, [TABLET]: { minH: "100px", px: "4", "& p": { fontSize: "lg" } } }}
                borderInlineStartWidth="4px" borderInlineStartColor={index === 0 ? TEAM.us : TEAM.them}>
                {/* `flex="1"` (2026-10-29): the name takes the free width, so a
                    chair beside the felt oval shows "Bot Marko", not "Bot…". */}
                <HStack gap={{ base: "2", md: "3" }} minW="0" flex="1">
                    <PlayerAvatar size={tablet || foldWide ? "lg" : "md"} empty={!occupant} emptyIcon={<CardsIcon size={20} />} name={occupant?.kind === "PLAYER" ? occupant.user.name : occupant?.name}
                        avatarUrl={occupant?.kind === "PLAYER" ? occupant.user.avatarUrl : undefined}
                        avatarPreset={occupant?.kind === "PLAYER"
                            ? occupant.user.avatarPreset
                            : occupant?.kind === "BOT"
                                ? occupant.avatarPreset ?? botAvatarPreset(occupant.name)
                                : undefined} />
                    <VStack flex="1" align="start" gap="0" minW="0">
                        <Text fontSize={{ base: "sm", md: "md" }} fontWeight="semibold" lineClamp={1}>
                            {occupant?.kind === "PLAYER" ? occupant.user.name : occupant?.name ?? t("game.room.waitingSeat")}
                        </Text>
                        {/* Bots already say "Bot" in their name (e.g. "Bot Mate") — a
                            repeated subtitle just burns a line; only players need a
                            connection/ready subtitle. */}
                        {occupant?.kind === "PLAYER" && <Text fontSize="xs" color={!occupant.connected ? "fg.muted" : occupant.ready ? "brand.500" : "danger"}>
                            {occupant.connected ? (occupant.ready ? t("game.room.ready") : t("game.room.waitingReady")) : t("game.seat.disconnected")}
                        </Text>}
                    </VStack>
                </HStack>
                {/* Right-aligned, not centred (2026-10-29, owner: "da je sve
                    poravnano"): a narrower karma pill centred under a wide
                    stats pill drifted left of the column's edge. */}
                {occupant?.kind === "PLAYER" && (occupant.user.gameStats || occupant.user.karma != null) && (
                    <VStack ms="auto" flexShrink={0} gap="1" align="end">
                        {occupant.user.gameStats && <SeatStatPill stats={occupant.user.gameStats} />}
                        <SeatKarmaPill karma={occupant.user.karma} reliability={occupant.user.reliability} />
                    </VStack>
                )}
                <HStack justify="end" gap="2">
                    {occupant?.kind === "PLAYER" && myUid !== null && occupant.user.uid !== myUid && (
                        <PlayerModerationMenu size="sm" uid={occupant.user.uid} name={occupant.user.name} />
                    )}
                    {/* My own chair has no menu; an empty slot of the same
                        size keeps my pills in the column with everyone
                        else's (2026-10-29, owner: "ruše strukturu"). `9` is
                        the `sm` IconButton's box. */}
                    {occupant?.kind === "PLAYER" && myUid !== null && occupant.user.uid === myUid && (
                        <Box boxSize="9" flexShrink={0} aria-hidden="true" />
                    )}
                    {!occupant && mySeat === null && onSit && (
                        <Button size="sm" colorPalette="brand" disabled={disabled} onClick={() => onSit(seat)}>
                            {t("game.room.sitHere")}
                        </Button>
                    )}
                    {!occupant && canManageBots && <Button size="sm" variant="outline" disabled={disabled} onClick={() => onAddBot(seat)}><FiPlus />{t("game.room.addBotCta")}</Button>}
                    {occupant?.kind === "BOT" && canManageBots && <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onRemoveBot(seat)}><FiX />{t("game.room.removeBot")}</Button>}
                </HStack>
            </HStack>
        )
    }

    /* No `pr="8"` any more: that gutter existed only to keep the title clear
       of the absolutely-positioned chat toggle, and the room text chat is
       gone for good (2026-09-20, app-store review). Without it the settings
       and exit icons reach the panel's own right edge. */
    const headCard = (
        <Box
            // The panel surface, not a green tint (2026-10-28, owner: the
            // green head and floor read as a second brand colour). It is
            // still lighter than the page's cream and keeps its border
            // and shadow, so the sheets do not vanish into the page
            // (the 2026-10-08 reason for the tint); the chips inside sit
            // on `bg.subtle` so they still read as chips.
            bg="bg.panel"
            borderWidth="1px"
            borderColor="border.subtle"
            rounded="2xl"
            p={{ base: "2", sm: "3", md: "4" }}
            shadow="sm"
            // On a phone this box is a SHEET hanging from the header
            // (2026-10-08, owner): edge to edge, flush with the chrome
            // above, only its bottom corners rounded. `mx` cancels the
            // panel's inset; the content keeps its old distance from
            // the screen edge through the wider `px`. md+ unchanged.
            mx={{ base: "-1.5", sm: "0" }}
            px={{ base: "3.5", sm: "3", md: "4" }}
            roundedTop={{ base: "0", sm: "2xl" }}
            borderTopWidth={{ base: "0", sm: "1px" }}
        >
            <HStack justify="space-between" gap="3" align="start">
                <Box minW="0">
                    <Heading fontSize={{ base: "lg", md: "2xl" }} lineHeight="short" overflowWrap="anywhere">
                        {room.name}
                    </Heading>
                </Box>
                <HStack gap="1" flexShrink={0}>
                    <IconButton size={{ base: "sm", md: "md" }} rounded="full" aria-label={t("game.settings.title")} onClick={onSettings} variant="subtle" colorPalette="brand"><FiSettings /></IconButton>
                    <IconButton size={{ base: "sm", md: "md" }} rounded="full" aria-label={t("game.room.leaveAria")} onClick={onLeave} variant="ghost"><FiLogOut /></IconButton>
                </HStack>
            </HStack>
            {/* Compact chips, wrapping ROWS of compact chips (2026-09-20,
                user request; regrouped 2026-09-29 — see `ruleFacts` /
                `viewingFacts` above): the previous 2-column grid of tall
                tiles plus a separate visibility row ate ~200px of a
                phone screen for facts nobody needed to read as a table.
                Chips wrap as needed within each group. */}
            <Flex wrap="wrap" gap={{ base: "1.5", md: "2" }} mt={{ base: "2", md: "3" }}>
                {ruleFacts.map((fact) => (
                    <HStack key={fact.key} gap={{ base: "1", md: "1.5" }} flexShrink={0} minH={{ base: "26px", sm: "28px", md: "32px" }} /* was h — 2026-10-14, HIG review */ px={{ base: "2", md: "3" }}
                        rounded="full" bg="bg.subtle" borderWidth="1px" borderColor="border.subtle">
                        <Box color="brand.500" flexShrink={0} fontSize={{ base: "xs", md: "sm" }} display="flex">{fact.icon}</Box>
                        <Text fontSize={{ base: "11px", sm: "xs", md: "sm" }} /* base was 2xs (10px) — 2026-10-14, HIG review */ fontWeight="semibold" whiteSpace="nowrap">
                            {fact.label}
                        </Text>
                    </HStack>
                ))}
            </Flex>
            <Flex wrap="wrap" gap={{ base: "1.5", md: "2" }} mt={{ base: "1.5", md: "2" }}>
                {viewingFacts.map((fact) => (
                    <HStack key={fact.key} gap={{ base: "1", md: "1.5" }} flexShrink={0} minH={{ base: "26px", sm: "28px", md: "32px" }} /* was h — 2026-10-14, HIG review */ px={{ base: "2", md: "3" }}
                        rounded="full" bg="bg.subtle" borderWidth="1px" borderColor="border.subtle">
                        <Box color="brand.500" flexShrink={0} fontSize={{ base: "xs", md: "sm" }} display="flex">{fact.icon}</Box>
                        <Text fontSize={{ base: "11px", sm: "xs", md: "sm" }} /* base was 2xs (10px) — 2026-10-14, HIG review */ fontWeight="semibold" whiteSpace="nowrap">
                            {fact.label}
                        </Text>
                    </HStack>
                ))}
            </Flex>
            {/* Visibility on its own row (2026-09-20, user request): it is
                the one chip that is an ACTION when private (copy the
                code), and in the rules' flow it read as one more rule. */}
            <Flex mt={{ base: "1.5", md: "2" }} gap={{ base: "1.5", md: "2" }} align="center" wrap="wrap">
                {room.private ? (
                    <Button size={{ base: "xs", md: "sm" }} h={{ base: "26px", sm: "28px", md: "32px" }} minH="0" px={{ base: "2", md: "3" }} rounded="full" variant="subtle" colorPalette="brand"
                        fontFamily="mono" fontVariantNumeric="tabular-nums" flexShrink={0} onClick={copyCode}>
                        <FiCopy /> {t("game.room.codeLabel", { code: room.code })}
                    </Button>
                ) : (
                    <Badge h={{ base: "26px", sm: "28px", md: "32px" }} fontSize={{ base: "xs", md: "sm" }} display="inline-flex" alignItems="center" gap="1" rounded="full" px={{ base: "2", md: "3" }} flexShrink={0} variant="subtle" colorPalette="gray">
                        <FiGlobe /> {t("game.room.public")}
                    </Badge>
                )}
                <Button size={{ base: "xs", md: "sm" }} h={{ base: "26px", sm: "28px", md: "32px" }} minH="0" px={{ base: "2.5", md: "3" }} rounded="full"
                    colorPalette="brand" variant={tableFull ? "outline" : "solid"} flexShrink={0} onClick={() => setInviteOpen(true)}>
                    <FiUserPlus /> {t("game.invite.button")}
                </Button>
            </Flex>
        </Box>
    )

    /* "Sva su mjesta zauzeta" may only be said when they ACTUALLY are. This
       banner once appeared for every seatless member — at a table with three
       empty chairs and no way to take one. */
    const fullBanner = mySeat === null && myUid !== null && freeSeats.length === 0 && (
        <Box p="2.5" rounded="lg" bg="bg.subtle" borderWidth="1px" borderColor="border.subtle">
            <Text fontSize="sm" color="fg.muted">{t("game.room.spectatingFull")}</Text>
        </Box>
    )

    /* `mt="auto"` is the whole of "at the bottom": the column is a flex
       column that fills its box, so the last block is pushed to the floor
       when there is room and simply follows the seats when there is not.
       `pb` adds the safe-area inset on top of the panel's own bottom padding
       (2026-09-20, user request) so the start button clears iOS Safari's
       floating bottom toolbar / the home indicator in the installed PWA.
       …and on a phone this one rises from the floor the same way
       (2026-10-08, owner): edge to edge, down to the screen's bottom edge,
       paying the home-indicator inset itself, only its top corners rounded.
       `mb="-1.5"` cancels the panel's own bottom inset. md+ unchanged.
       `stacked` puts the two toggles under each other — the tablet's head
       column is too narrow for them side by side (~460 px). */
    /* `floating` (tabletop, 2026-10-29): the `sm` card on every width — it
       is centred in the bottom segment, not risen from the screen's floor. */
    const floorCard = (stacked: boolean, floating = false) => (
        <VStack align="stretch" gap={{ base: "1", sm: "1.5", md: "2" }}
            {...(floating
                ? { mt: "0", p: { base: "2.5", md: "3" }, mx: "0", mb: "0", roundedBottom: "2xl", borderBottomWidth: "1px" }
                : {
                    mt: { base: "auto", sm: "0" },
                    p: { base: "1.5", sm: "2.5", md: "3" },
                    px: { base: "3", sm: "2.5", md: "3" },
                    pb: { base: "calc(10px + var(--safe-bottom))", sm: "2.5", md: "3" },
                    mx: { base: "-1.5", sm: "0" },
                    mb: { base: "-1.5", sm: "2" },
                    roundedBottom: { base: "0", sm: "2xl" },
                    borderBottomWidth: { base: "0", sm: "1px" },
                })}
            bg="bg.panel" rounded="2xl" borderWidth="1px" borderColor="border.subtle">
            {/* Side by side on every width now (2026-09-20, user
                request): the two toggles stacked burned a whole row on a
                phone for a decision each answers in one word.
                `GameOption`'s `shortLabel` already collapses "Privatna
                igra" to "Privatna" below the `sm` breakpoint, so the row
                still fits. */}
            <Stack direction={stacked ? "column" : "row"} gap="2" align="stretch">
                <Box flex="1" minW="0">
                    <GameOption compact={compactOptions} label={t("game.room.privateGame")} shortLabel={t("game.room.privateGameShort")}
                        checked={room.private} disabled={mySeat === null || disabled} onChange={onPrivacyChange} />
                </Box>
                {mySeat !== null && (
                    <Box flex="1" minW="0">
                        <GameOption compact={compactOptions} label={t("game.room.ready")} checked={ready} disabled={disabled} onChange={onReady} />
                    </Box>
                )}
            </Stack>
            {mySeat !== null && <Button size={{ base: "md", md: "lg" }} colorPalette="brand" disabled={disabled || !canStart} onClick={onStart}><FiPlay />{t("game.room.launch")}</Button>}
            {/* NO HINT UNDER THE BUTTON (2026-09-09, user request).
                "Za početak popuni sva četiri mjesta" and "Čeka se da svi
                budu spremni" both went: the four chairs are drawn right
                above, an empty one says "čekam…" and offers "Dodaj bota",
                a seated player's row says "Spreman" or does not, and the
                start button is disabled either way. A sentence restating a
                picture is a sentence nobody reads twice. */}
        </VStack>
    )

    /* ── Tablet from `lg` (2026-10-28, owner: "drugačiji prikaz") ─────────
       A landscape iPad, a 13" iPad either way up, a 1280 px Android tablet:
       the room box is 1000–1100 px here (GameRoomPage lifts its cap for the
       waiting room on a tablet) and the 800 px column sat in the middle of
       it with felt on both sides. Two columns instead: LEFT the head card
       with the floor card straight under it, RIGHT the four chairs as a 2×2
       table — one column per pair, the host's pair on the left exactly like
       the column layout (game/README.md §3.3), at full size. 5:7 rather
       than 1:1 because a chair carries an avatar, a name, two pills and a
       button and wants ~300 px, while the head's chips wrap at any width.
       A portrait 11" iPad (834 px) keeps the column below, which was tuned
       for it; a phone on its side took the branch above. */
    /* TABLET (2026-10-29, owner): pairs grouped 2 and 2, pair under pair,
       at full width — the same block sideways and upright. The oval "table"
       composition (partner across, opponents at the sides) was tried first
       and dropped the same day ("promijeni da se vide 2 i 2 grupe"): the
       host's pair first, exactly like the column layout (game/README.md
       §3.3). `fill` lets the block take the column's spare height and
       centre the four rows in it (the upright page); the landscape column
       sizes itself. */
    const pairGroups = (fill: boolean) => (
        <VStack align="stretch" justify={fill ? "center" : "flex-start"} gap="4" minW="0"
            flex={fill ? "1" : "none"} minH="0" w="full" maxW={fill ? "900px" : undefined} mx={fill ? "auto" : undefined}>
            {teams.map((seats, index) => (
                <Fragment key={index}>
                    {index > 0 && <VersusDivider />}
                    <VStack align="stretch" gap="3" minW="0"
                        role="group" aria-label={t("game.room.pairAria", { n: index + 1 })}>
                        {seats.map((seat) => seatRow(seat, index))}
                    </VStack>
                </Fragment>
            ))}
        </VStack>
    )

    /* TABLETOP (2026-10-29, owner; docs/FOLDABLES.md §4): half-opened with
       the hinge across. TOP segment = head card + chairs (the tablet's oval
       or the column's list, whichever this screen draws), scrolling inside
       it; a spacer the size of the hinge band; BOTTOM segment = the floor
       card, centred. The panel's box starts under the navbar (GameRoomPage's
       room root), hence `NAVBAR_SAFE_TOP` / `CONTENT_TOP` off the segment. */
    if (tabletop) {
        return (
            <Flex direction="column" flex="1" minH="0" w="full" maxW={tablet ? "1100px" : { sm: "800px" }} mx="auto">
                <VStack align="stretch" gap={{ base: "1.5", sm: "3" }} p={{ base: "1.5", sm: "4" }} pt={{ base: "0", sm: "3" }}
                    flex="none" minH="0" overflowY="auto" overscrollBehavior="contain"
                    css={{ "& > *": { flexShrink: 0 } }}
                    h={{
                        base: `calc(var(--fold-segment-start-height, 50vh) - ${NAVBAR_SAFE_TOP.base})`,
                        md: `calc(var(--fold-segment-start-height, 50vh) - ${CONTENT_TOP.md})`,
                    }}>
                    {headCard}
                    {fullBanner}
                    {tablet ? pairGroups(false) : (
                        <Stack gap={{ base: "2", md: "3" }} flexShrink={0}>
                            {teams.map((seats, index) => (
                                <Fragment key={index}>
                                    {index > 0 && <VersusDivider />}
                                    <VStack align="stretch" gap={{ base: "1", md: "1.5" }}
                                        role="group" aria-label={t("game.room.pairAria", { n: index + 1 })}>
                                        {seats.map((seat) => seatRow(seat, index))}
                                    </VStack>
                                </Fragment>
                            ))}
                        </Stack>
                    )}
                    <SpectatorList spectators={room.spectators} myUid={myUid} compact={false} />
                </VStack>
                <Box flex="none" h="var(--fold-height, 0px)" aria-hidden="true" />
                <Flex direction="column" justify="center" flex="1" minH="0" px={{ base: "1.5", sm: "4" }}
                    pb="var(--safe-bottom)">
                    {floorCard(false, true)}
                </Flex>
                {inviteDialog}
            </Flex>
        )
    }

    if (tablet) {
        // Sideways (2026-10-29, owner: "u landscape ne izgleda dobro"): the
        // head card, the table and the floor do not stack in ~740 px, so the
        // two cards take the left column and the table the right one, each
        // centred in the height. Upright, the same pairs centred in the
        // height between the head card and the floor.
        if (tabletLandscape) {
            return (
                <Box display="grid" gridTemplateColumns="minmax(300px, 3fr) minmax(0, 9fr)" gap="5" alignItems="center"
                    p="4" pt="2" w="full" maxW="1200px" mx="auto" flex="1" minH="0">
                    <VStack gap="4" align="stretch" minW="0">
                        {headCard}
                        {fullBanner}
                        {floorCard(true, true)}
                    </VStack>
                    {/* Pair under pair, full width (2026-10-29, owner: "ostavi
                        2 i 2 grupirani"). */}
                    <VStack align="stretch" gap="4" minW="0">
                        {pairGroups(false)}
                        {room.spectators.length > 0 && (
                            <SpectatorList spectators={room.spectators} myUid={myUid} compact={false} />
                        )}
                    </VStack>
                    {inviteDialog}
                </Box>
            )
        }
        return (
            <Flex direction="column" gap="4" p="4" pt="2" w="full" maxW="1100px" mx="auto" flex="1" minH="0">
                {headCard}
                {fullBanner}
                {pairGroups(true)}
                {room.spectators.length > 0 && (
                    <SpectatorList spectators={room.spectators} myUid={myUid} compact={false} />
                )}
                {floorCard(false)}
                {inviteDialog}
            </Flex>
        )
    }

    return (
        /* PHONE vs EVERYTHING ELSE splits at `sm` (480 px), not `md`
           (2026-10-12, owner): every phone in portrait is ≤ 430 px wide and
           keeps the edge-to-edge sheets with the controls on the floor; a
           foldable opened (690–744 px), a tablet or a desktop gets a column
           of cards stacked FROM THE TOP — head, chairs, controls straight
           under them — capped at 800 px and centred. Centring the chairs and
           pinning the controls to the floor left 250 + 500 px of empty felt
           between the three blocks on a 960×1440 tablet. */
        <VStack gap={{ base: "1.5", sm: "3", md: "4" }} align="stretch" p={{ base: "1.5", sm: "4" }}
            pt={{ base: "0", sm: "3", md: "2" }} flex="1" minH="0" w="full" maxW={{ sm: "800px" }} mx="auto">
            {headCard}
            {fullBanner}
            {/* Centred in what is left (2026-09-09, user request): with the
                controls pinned to the floor, the seats sat hard against the
                chips and the whole empty half of the screen was between them
                and the buttons. `my="auto"` splits that space above and below,
                which puts the four chairs where the eye lands. PHONES ONLY
                since 2026-10-12 (owner): from `sm` up the column stacks from
                the top — see the root above. */}
            <Stack my={{ base: "auto", sm: "0" }} gap={{ base: "2", md: "3" }}>
                {teams.map((seats, index) => (
                    /* No card, no heading: the pair is grouped by a thin
                       team-coloured rail on each chair (2026-09-20, user
                       request) instead of a bordered/padded wrapper around
                       both chairs — that doubled padding (card padding +
                       row padding) was the single biggest height cost on a
                       phone. The gap between the two team stacks is wider
                       than the gap within one, so the grouping still reads
                       at a glance. */
                    <Fragment key={index}>
                        {index > 0 && <VersusDivider />}
                        <VStack align="stretch" gap={{ base: "1", md: "1.5" }}
                            role="group" aria-label={t("game.room.pairAria", { n: index + 1 })}>
                            {seats.map((seat) => seatRow(seat, index))}
                        </VStack>
                    </Fragment>
                ))}
            </Stack>
            {floorCard(false)}
            <SpectatorList spectators={room.spectators} myUid={myUid} compact={false} />
            {inviteDialog}
        </VStack>
    )
}

/** "VS" between the two pairs (2026-11-03, owner): two hairlines and the
 *  word, quiet — the pairs keep their team rails for colour. Decorative:
 *  each pair is already a labelled group for assistive tech. */
function VersusDivider() {
    const { t } = useTranslation()
    return (
        // Stronger since the first try (2026-11-03, owner: "neka bude jači"):
        // ink, not muted, in its own pill on 2 px rules.
        <HStack gap="3" aria-hidden="true" px="2">
            <Box flex="1" h="2px" rounded="full" bg="border.emphasized" />
            <Box px="3.5" py="1" rounded="full" bg="bg.panel" borderWidth="2px" borderColor="border.emphasized" shadow="xs">
                <Text fontFamily="mono" fontSize="md" fontWeight="black" letterSpacing="wider" color="fg.ink" lineHeight="1.2">
                    {t("game.room.versus")}
                </Text>
            </Box>
            <Box flex="1" h="2px" rounded="full" bg="border.emphasized" />
        </HStack>
    )
}
