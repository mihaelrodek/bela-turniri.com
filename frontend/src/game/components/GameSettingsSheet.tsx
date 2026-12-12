import { useEffect, useState } from "react"
import { Box, Button, Dialog, HStack, IconButton, Input, Popover, Portal, Separator, SimpleGrid, Text, VStack } from "@chakra-ui/react"
import { isOffensiveName, LIMITS, TRICK_REVIEWS } from "@bela/protocol"
import type { ClientMessage, RoomState, TargetScore } from "@bela/protocol"
import { useTranslation } from "../../i18n"
import { formatDate } from "../../utils/format"
import AvatarPicker from "../../components/avatars/AvatarPicker"
import { type AvatarId } from "../../components/avatars/avatarArt"
import { useGamePrefs } from "../hooks/useGamePrefs"
import { keepAwakeSupported } from "../hooks/useKeepAwake"
import { DECK_STYLES } from "../util/cards"
import { useGameSocket } from "../hooks/useGameSocket"
import { readGuest, saveGuest } from "../hooks/guestIdentity"
import PlayingCard from "./PlayingCard"
import GameOption from "./GameOption"
import { FiBookOpen, FiCoffee, FiFileText, FiFlag, FiInfo, FiLogOut } from "react-icons/fi"
import { Link } from "react-router-dom"
import { gameLearnPath, gameLobbyPath, gameRulesPath } from "../../site"
import { DIALOG_SHORT_LANDSCAPE } from "./dialogFit"
import { BottomSheet, SheetBody, SheetFooter, SheetTitle } from "../../components/sheet/AdaptiveSheet"
import { usePhoneSheet } from "../../components/sheet/usePhoneSheet"
import { DESIGN } from "../../designFlags"
import { BlockedPlayersList } from "./PlayerModerationMenu"
import ThemeChoice from "../../components/ThemeChoice"
import LanguagePicker from "../../components/LanguagePicker"
import { TABLET } from "../../utils/tablet"
import { useWinterMode } from "../../winter/winterMode"
import CheatSheet from "./CheatSheet"
import ReportProblemSheet from "./ReportProblemSheet"
import { donateAvailable, openDonatePage } from "../../donate"

/**
 * "Ime za igru" — the name this player wears at the card table, which is a
 * DIFFERENT thing from their account name (2026-09-09, user request).
 *
 * The write goes over the game socket (`profile.setName`) rather than the REST
 * API because a guest has no bearer token: their identity is the uid the game
 * server derived from their browser's secret, and that uid is what the
 * once-a-week limit is measured against. So the same control serves both, and
 * a guest who clears their browser name still cannot rename themselves early.
 *
 * The limit belongs to the backend, which owns the clock. This only ever
 * REPORTS it: `profile.name` carries the instant the name may next change,
 * and it arrives on a refusal too, precisely so the screen can name a date
 * instead of saying "no".
 */
function GameNameSetting() {
    const { t } = useTranslation()
    // Passive: the lobby and the room already hold the connection open, and a
    // settings sheet must never be the reason a socket exists.
    const { me, gameName, gameNameNextChangeAt, error, send, clearError } = useGameSocket({ passive: true })
    const current = gameName ?? me?.name ?? ""
    const [draft, setDraft] = useState(current)
    const [sent, setSent] = useState(false)

    // Follow the server whenever it renames us — including the rename we just
    // asked for, and the one another tab asked for.
    useEffect(() => { setDraft(current) }, [current])

    const limited = error?.code === "NAME_RATE_LIMITED"
    const trimmed = draft.trim()
    const changed = trimmed.length > 0 && trimmed !== current
    // Client-side hint only — `ws.ts`'s `profile.setName` handler is the
    // authoritative check and refuses the change (`BAD_REQUEST`) if this is
    // ever bypassed.
    const offensive = trimmed.length > 0 && isOffensiveName(trimmed)
    // `gameNameNextChangeAt` is only in the past once a change has landed, so a
    // player who has never renamed themselves sees no deadline at all.
    const blocked = gameNameNextChangeAt !== null && gameNameNextChangeAt > Date.now()

    function save() {
        if (!changed || blocked || offensive) return
        clearError()
        setSent(true)
        send({ t: "profile.setName", name: trimmed })
        // A guest's next `hello` carries the browser's copy; keep it in step so
        // the seat does not flash the old name on a reconnect. (The server's
        // stored name wins either way — this only avoids the flicker.)
        if (readGuest()) saveGuest(trimmed)
    }

    return (
        <VStack align="stretch" gap="1.5">
            <HStack gap="1">
                <Text fontSize="sm" fontWeight="semibold">{t("game.settings.gameName")}</Text>
                <Popover.Root positioning={{ placement: "bottom-start" }}>
                    <Popover.Trigger asChild>
                        <IconButton
                            aria-label={t("game.settings.gameNameHint")}
                            title={t("game.settings.gameNameHint")}
                            size="xs" // was 2xs (24 px) — 2026-10-14, design review: HIG ≥ 28 pt, now 32 px
                            variant="ghost"
                            color="fg.muted"
                        >
                            <FiInfo />
                        </IconButton>
                    </Popover.Trigger>
                    <Popover.Positioner>
                        <Popover.Content maxW="260px">
                            <Popover.Body fontSize="sm" color="fg.soft">
                                {t("game.settings.gameNameHint")}
                            </Popover.Body>
                        </Popover.Content>
                    </Popover.Positioner>
                </Popover.Root>
            </HStack>
            <HStack gap="2">
                <Input flex="1" size="sm" value={draft} maxLength={LIMITS.playerNameMax}
                    autoComplete="nickname" disabled={blocked}
                    aria-label={t("game.settings.gameName")}
                    placeholder={t("game.settings.gameName")}
                    onChange={(e) => { setSent(false); setDraft(e.target.value) }}
                    onKeyDown={(e) => { if (e.key === "Enter") save() }} />
                <Button size="sm" colorPalette="brand" disabled={!changed || blocked || offensive} onClick={save}>
                    {t("game.common.save")}
                </Button>
            </HStack>
            {offensive ? (
                <Text fontSize="xs" color="fg.error">{t("game.settings.gameNameOffensive")}</Text>
            ) : (blocked || (sent && !changed)) && (
                <Text fontSize="xs" color={limited ? "fg.error" : "fg.muted"}>
                    {blocked
                        ? t("game.settings.gameNameNext", { date: formatDate(new Date(gameNameNextChangeAt).toISOString()) })
                        : t("game.settings.gameNameSaved")}
                </Text>
            )}
        </VStack>
    )
}

/**
 * The face this player wears at the table, changeable from inside the game so
 * a guest who picked one on the way in — and a signed-in player who never
 * visited their profile — can change their mind without leaving the room.
 *
 * Unlike the name there is NO once-a-week rule and no round trip to wait on:
 * `profile.setAvatar` is answered with `profile.avatar` and the table redraws
 * from the room state, so the picker is applied on tap and reads the truth
 * back out of `me`.
 */
function GameAvatarSetting() {
    const { t } = useTranslation()
    // Passive for the same reason as the name control below: the settings
    // sheet must never be the reason a socket exists.
    const { me, send } = useGameSocket({ passive: true })

    function pick(id: AvatarId) {
        send({ t: "profile.setAvatar", preset: id })
        // A guest's face lives in their own browser and rides along on the
        // next `hello`; without this the pick would last only as long as the
        // socket. (For a signed-in player the game server keeps it on the
        // connection — see the note in `ws.ts`.)
        if (readGuest()) saveGuest(readGuest()?.name ?? "", id)
    }

    return (
        <VStack align="stretch" gap="1.5">
            <Text fontSize="sm" fontWeight="semibold">{t("game.settings.avatar")}</Text>
            {/* Every face at once (2026-10-30, owner): since the sheet split
                into tabs the profile tab has the room, so the two-row window
                with its own scroll is gone. */}
            <Box py="1">
                <AvatarPicker value={me?.avatarPreset ?? null} onChange={pick} size="40px"
                    label={t("game.settings.avatar")} />
            </Box>
        </VStack>
    )
}

/** What `room.setOptions` carries, minus the tag. */
export type RoomOptionsPatch = Omit<Extract<ClientMessage, { t: "room.setOptions" }>, "t">

const TARGETS: readonly TargetScore[] = [163, 501, 701, 1001]

/**
 * THIS GAME'S settings, at the top of the sheet — 2026-09-09, user request.
 *
 * They were only ever choosable in "Nova igra", which meant a host who wanted
 * 701 instead of 1001 had to leave the room and make another one. They live
 * here now, above the app's own preferences, because that is the order the
 * questions arrive in: what are we playing, then how does my phone behave.
 *
 * Rendered only while the room is in the LOBBY and only for the host — once a
 * deal is running these are the rules it is being judged by, so the server
 * refuses them and the screen must not offer what the server will refuse.
 *
 * "Privatna igra" is NOT here on purpose: it has its own switch on the room
 * screen and its own message (`room.setPrivate`), and one flag with two
 * controls is how the two get out of step.
 */
function RoomSettings({ room, onChange }: {
    room: RoomState
    onChange: (patch: RoomOptionsPatch) => void
}) {
    const { t } = useTranslation()
    const quickGame = room.targetScore === 163
    return (
        <VStack gap="3" align="stretch">
            <Text fontSize="sm" fontWeight="semibold">{t("game.settings.thisGame")}</Text>

            <VStack align="stretch" gap="1.5">
                <Text fontSize="xs" color="fg.muted">{t("game.lobby.form.target")}</Text>
                <HStack gap="2">
                    {TARGETS.map((target) => (
                        <Button key={target} flex="1" h="10" px="1" colorPalette="brand"
                            fontSize={target === 163 ? "sm" : "md"}
                            fontFamily={target === 163 ? undefined : "mono"} fontVariantNumeric="tabular-nums"
                            variant={room.targetScore === target ? "solid" : "outline"}
                            aria-pressed={room.targetScore === target}
                            onClick={() => onChange({ targetScore: target })}>
                            {target === 163 ? t("game.create.quick.name") : target}
                        </Button>
                    ))}
                </HStack>
            </VStack>

            {/* "Brza 163" has no end rule to choose: it is decided at the end
                of a deal, by 163 or by the third deal (README §1.7), and the
                server pins the rule to "prolaz" whatever is sent. */}
            {room.targetScore !== 163 && (
            <HStack gap="2" minH="44px" px="3" py="2" rounded="lg"
                bg="bg.subtle" borderWidth="1px" borderColor="border.subtle"
                justifyContent="space-between">
                <Text fontSize="sm" fontWeight="semibold" flex="1" minW="0">
                    {t("game.lobby.form.endRule")}
                </Text>
                <HStack gap="1" flexShrink={0}>
                    {(["prolaz", "dosta"] as const).map((rule) => (
                        <Button key={rule} size="xs" px="2" colorPalette="brand"
                            variant={room.gameEndRule === rule ? "solid" : "outline"}
                            aria-pressed={room.gameEndRule === rule}
                            onClick={() => onChange({ gameEndRule: rule })}>
                            {t(`game.lobby.form.endRule.${rule}`)}
                        </Button>
                    ))}
                </HStack>
            </HStack>
            )}

            <GameOption compact label={t("game.room.allowSpectators")}
                checked={room.allowSpectators}
                onChange={(allowSpectators) => onChange({ allowSpectators })} />
            {/* Turning declarations back ON re-allows the bela, exactly as the
                create dialog does — with declarations on it always counts, so
                the switch must not be left saying otherwise. */}
            <GameOption compact label={t("game.rules.noDeclarations")}
                checked={quickGame || room.noDeclarations} disabled={quickGame}
                onChange={(noDeclarations) =>
                    onChange(noDeclarations ? { noDeclarations } : { noDeclarations, allowBela: true })} />
            <GameOption compact label={t("game.rules.allowBela")}
                checked={quickGame || room.allowBela} disabled={quickGame || !room.noDeclarations}
                onChange={(allowBela) => onChange({ allowBela })} />

            <HStack gap="2" minH="44px" px="3" py="2" rounded="lg"
                bg="bg.subtle" borderWidth="1px" borderColor="border.subtle"
                justifyContent="space-between">
                <Text fontSize="sm" fontWeight="semibold" flex="1" minW="0">
                    {t("game.rules.trickReview")}
                </Text>
                <HStack gap="1" flexShrink={0}>
                    {TRICK_REVIEWS.map((value) => (
                        <Button key={value} size="xs" px="2" colorPalette="brand"
                            variant={room.trickReview === value ? "solid" : "outline"}
                            aria-pressed={room.trickReview === value}
                            aria-label={t(`game.rules.trickReview.${value}`)}
                            title={t(`game.rules.trickReview.${value}`)}
                            onClick={() => onChange({ trickReview: value })}>
                            {t(`game.rules.trickReviewShort.${value}`)}
                        </Button>
                    ))}
                </HStack>
            </HStack>

            <Separator my="1" />
        </VStack>
    )
}

type SettingsTab = "profile" | "game"

/** Two segments in a pill track: a tab list with real tab semantics. */
function SettingsTabs({ value, onChange }: { value: SettingsTab; onChange: (tab: SettingsTab) => void }) {
    const { t } = useTranslation()
    const tabs: { id: SettingsTab; label: string }[] = [
        { id: "profile", label: t("game.settings.tabProfile") },
        { id: "game", label: t("game.settings.title") },
    ]
    return (
        <HStack role="tablist" aria-label={t("game.settings.title")} gap="1" p="1" rounded="full" bg="bg.muted">
            {tabs.map((tab) => {
                const selected = tab.id === value
                return (
                    <Button
                        key={tab.id}
                        id={`game-settings-tab-${tab.id}`}
                        role="tab"
                        aria-selected={selected}
                        aria-controls={`game-settings-panel-${tab.id}`}
                        tabIndex={selected ? 0 : -1}
                        flex="1"
                        size="sm"
                        rounded="full"
                        variant={selected ? "solid" : "ghost"}
                        colorPalette={selected ? "brand" : undefined}
                        color={selected ? undefined : "fg.muted"}
                        onClick={() => onChange(tab.id)}
                        onKeyDown={(e) => {
                            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
                            e.preventDefault()
                            const next = tabs[(tabs.findIndex((x) => x.id === value) + 1) % tabs.length].id
                            onChange(next)
                            document.getElementById(`game-settings-tab-${next}`)?.focus()
                        }}
                    >
                        {tab.label}
                    </Button>
                )
            })}
        </HStack>
    )
}

export default function GameSettingsSheet({ open, onClose, room, isHost = false, onChangeOptions }: {
    open: boolean
    onClose: () => void
    /** The room being sat in, or absent on the lobby screen. */
    room?: RoomState | null
    /** Only the host may change the room's settings. */
    isHost?: boolean
    onChangeOptions?: (patch: RoomOptionsPatch) => void
}) {
    const { t } = useTranslation()
    const [prefs, setPrefs] = useGamePrefs()
    const winter = useWinterMode()
    /* Once a deal is running these settings are the rules it is judged by, so
       the server refuses them — and a control that cannot work must not be on
       screen. */
    const canEditRoom =
        room != null && room.status !== "PLAYING" && isHost && onChangeOptions !== undefined
    /* A real bottom sheet on a phone (2026-10-14, design review, Faza 2),
       resting at half height first — name, avatar and the first switches —
       and dragged up to the whole list. `DESIGN.nativeSheets` off → the
       centred dialog everywhere, as before. */
    const phoneSheet = usePhoneSheet()
    /* The way out of a running table (2026-10-14, design review). With the
       NavBar gone from the portrait table (`DESIGN.hideNavInRoom`) the
       portrait header has the gear and nothing else, so leaving lives here:
       a plain link to the lobby, which `GameRoomExitGuard` intercepts and
       turns into its usual "Napustiti stol?" confirmation — the same path
       the NavBar's links took. */
    const showLeave = DESIGN.hideNavInRoom && room != null && room.status === "PLAYING"
    /* Two tabs (2026-10-30, owner): who I am (name, face, language, theme,
       blocked players) and how the game plays. In a room — waiting or
       playing — it opens on the game tab (2026-12-12, owner: at the table the
       game's settings are what the gear is pressed for); from the lobby on
       the profile tab. */
    const [tab, setTab] = useState<SettingsTab>("profile")
    const [cheatOpen, setCheatOpen] = useState(false)
    const [reportOpen, setReportOpen] = useState(false)
    useEffect(() => {
        if (open) setTab(room != null ? "game" : "profile")
        // Only on opening: a host who switches tabs must not be thrown back.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open])

    const parts = (
                    <>
                        {/* No visible heading (2026-10-12, owner): on a phone,
                            and above all on the landscape table, "Postavke
                            igre" cost the row that should show my name and
                            the first row of faces the moment the sheet
                            opens. The title stays for assistive tech. */}
                        <SheetTitle srOnly>{t("game.settings.title")}</SheetTitle>
                        <SheetBody pt="4">
                            <SettingsTabs value={tab} onChange={setTab} />
                            <VStack gap="3" align="stretch" mt="4">
                                {/* Both panels share one grid cell, the hidden one
                                    included, so the sheet is as tall as the longer
                                    of them and switching tabs never resizes it
                                    (2026-11-03, owner: "oba taba iste visine"). */}
                                <Box display="grid">
                                <VStack gap="3" align="stretch" gridArea="1 / 1" minW="0" role="tabpanel"
                                    id="game-settings-panel-profile" aria-labelledby="game-settings-tab-profile"
                                    visibility={tab === "profile" ? "visible" : "hidden"}
                                    // `opacity` too: a deck sample sets its own
                                    // `visibility`, which beats an inherited hidden.
                                    opacity={tab === "profile" ? 1 : 0} pointerEvents={tab === "profile" ? undefined : "none"}
                                    aria-hidden={tab !== "profile"} inert={tab !== "profile"}>
                                {/* Name and avatar FIRST — they are what
                                    everyone opens the sheet for. */}
                                <GameNameSetting />
                                <GameAvatarSetting />
                                {/* Language and theme, right under who I am
                                    (2026-10-28, owner). The games app's native
                                    shell has no NavBar menu and a guest has no
                                    Postavke page, so this is where both live
                                    after the onboarding. Flags with the codes
                                    (owner); the theme icons wrap to their own
                                    line when the two do not fit side by side. */}
                                {/* One under the other, each across the whole
                                    sheet, the theme with its words (2026-11-03,
                                    owner: names next to the icons, wider
                                    language chips). */}
                                <VStack align="stretch" gap="1.5">
                                    <Text fontSize="sm" fontWeight="semibold">{t("common.language.label")}</Text>
                                    <LanguagePicker fill />
                                </VStack>
                                <VStack align="stretch" gap="1.5">
                                    <Text fontSize="sm" fontWeight="semibold">{t("common.nav.themeLabel")}</Text>
                                    <ThemeChoice size="sm" fill />
                                </VStack>
                                {/* "Blokirani igrači" (App Store 1.2): only once
                                    there is someone on it — a guest has no
                                    profile page to unblock from, so this is
                                    their only way back. */}
                                <BlockedPlayersList showEmpty={false} />
                                </VStack>
                                <VStack gap="3" align="stretch" gridArea="1 / 1" minW="0" role="tabpanel"
                                    id="game-settings-panel-game" aria-labelledby="game-settings-tab-game"
                                    visibility={tab === "game" ? "visible" : "hidden"}
                                    // `opacity` too: a deck sample sets its own
                                    // `visibility`, which beats an inherited hidden.
                                    opacity={tab === "game" ? 1 : 0} pointerEvents={tab === "game" ? undefined : "none"}
                                    aria-hidden={tab !== "game"} inert={tab !== "game"}>
                                {canEditRoom ? (
                                    <RoomSettings room={room} onChange={onChangeOptions} />
                                ) : null}
                                {/* "Nauči kartati belu" (2026-09-29) and "Pravila
                                    igre" (2026-10-28): the tutorial the lobby
                                    offers once and the reference page, here for
                                    good. Lobby only — inside a room they would
                                    be links that walk a seated player away from
                                    their table. One row of two compact buttons
                                    (2026-12-02, owner): as two full-width boxes
                                    with a hint line each they were what made
                                    this sheet scroll; the hint is the tooltip. */}
                                {room == null && (
                                    <HStack gap="2" align="stretch">
                                        <Button asChild variant="outline" flex="1" minW="0" h="auto" minH="44px" px="3" py="2" rounded="lg"
                                            justifyContent="flex-start" title={t("game.learn.settingsRowHint")} onClick={onClose}>
                                            <Link to={gameLearnPath}>
                                                <FiBookOpen />
                                                <Text fontSize="sm" fontWeight="semibold" whiteSpace="normal" textAlign="start" lineHeight="1.2">
                                                    {t("game.learn.settingsRow")}
                                                </Text>
                                            </Link>
                                        </Button>
                                        <Button asChild variant="outline" flex="1" minW="0" h="auto" minH="44px" px="3" py="2" rounded="lg"
                                            justifyContent="flex-start" title={t("game.rulesPage.settingsRowHint")} onClick={onClose}>
                                            <Link to={gameRulesPath}>
                                                <FiFileText />
                                                <Text fontSize="sm" fontWeight="semibold" whiteSpace="normal" textAlign="start" lineHeight="1.2">
                                                    {t("game.rulesPage.settingsRow")}
                                                </Text>
                                            </Link>
                                        </Button>
                                    </HStack>
                                )}
                                {/* "Podsjetnik" (the cheat sheet), "Prijavi problem" and, on the web only, "Doniraj" (2026-12-12, owner). */}
                                <HStack gap="2" align="stretch" wrap="wrap">
                                    <Button variant="outline" flex="1" minW="0" h="auto" minH="44px" px="3" py="2" rounded="lg"
                                        justifyContent="flex-start" onClick={() => setCheatOpen(true)}>
                                        <FiBookOpen />
                                        <Text fontSize="sm" fontWeight="semibold" whiteSpace="normal" textAlign="start" lineHeight="1.2">
                                            {t("game.cheat.title")}
                                        </Text>
                                    </Button>
                                    <Button variant="outline" flex="1" minW="0" h="auto" minH="44px" px="3" py="2" rounded="lg"
                                        justifyContent="flex-start" onClick={() => setReportOpen(true)}>
                                        <FiFlag />
                                        <Text fontSize="sm" fontWeight="semibold" whiteSpace="normal" textAlign="start" lineHeight="1.2">
                                            {t("game.report.title")}
                                        </Text>
                                    </Button>
                                    {donateAvailable() && (
                                        <Button variant="outline" flex="1" minW="0" h="auto" minH="44px" px="3" py="2" rounded="lg"
                                            justifyContent="flex-start" title={t("common.donate.settingsRowHint")} onClick={() => openDonatePage()}>
                                            <FiCoffee />
                                            <Text fontSize="sm" fontWeight="semibold" whiteSpace="normal" textAlign="start" lineHeight="1.2">
                                                {t("common.donate.settingsRow")}
                                            </Text>
                                        </Button>
                                    )}
                                </HStack>
                                <GameOption label={t("game.settings.alwaysReady")} hint={t("game.settings.alwaysReadyHint")}
                                    checked={prefs.alwaysReady} onChange={(alwaysReady) => setPrefs({ alwaysReady })} />
                                <GameOption label={t("game.settings.sound")} checked={prefs.sound} onChange={(sound) => setPrefs({ sound })} />
                                <GameOption label={t("game.settings.reduceMotion")} checked={prefs.reduceMotion} onChange={(reduceMotion) => setPrefs({ reduceMotion })} />
                                {winter.available && (
                                    <GameOption label={t("common.winter.toggle")} hint={t("common.winter.toggleHint")}
                                        checked={winter.on} onChange={(on) => winter.setOn(on)} />
                                )}
                                {/* Only offered where the browser can actually
                                    do it (Screen Wake Lock: Chrome/Edge, and
                                    Safari from iOS 16.4; always in the native
                                    apps, which use a plugin) — a switch that
                                    silently does nothing is worse than no
                                    switch. */}
                                {keepAwakeSupported() && (
                                    <GameOption label={t("game.settings.keepAwake")}
                                        checked={prefs.keepAwake} onChange={(keepAwake) => setPrefs({ keepAwake })} />
                                )}
                                <Text fontSize="sm" fontWeight="semibold" mt="3">{t("game.settings.deckType")}</Text>
                                {/* Four decks since 2026-09-20 (util/cards.ts).
                                    Each sample FORCES its deck through
                                    `PlayingCard`'s `deck` prop — including the
                                    image decks, which decode here exactly as
                                    they do at the table. */}
                                {/* One row of four since 2026-10-30 (owner: "malo
                                    kompaktnije"): the sample card at 80 % of
                                    `sm`, the label at 11 px so "Francuske"
                                    still fits a 320 px phone's column. */}
                                <SimpleGrid columns={4} gap="2">
                                    {DECK_STYLES.map((deck) => (
                                        <Button key={deck} h="auto" py="2.5" px="1" flexDirection="column" gap="1.5" colorPalette="brand"
                                            fontSize="11px" whiteSpace="normal" minW="0"
                                            variant={prefs.deck === deck ? "subtle" : "outline"} aria-pressed={prefs.deck === deck} onClick={() => setPrefs({ deck })}>
                                            <Box css={{ zoom: 0.8 }}>
                                                <PlayingCard card="JHERC" size="sm" deck={deck} />
                                            </Box>
                                            {t(`game.settings.deck.${deck}`)}
                                        </Button>
                                    ))}
                                </SimpleGrid>
                                </VStack>
                                </Box>
                            </VStack>
                        </SheetBody>
                        {/* "Izađi iz sobe" lives in the footer, opposite
                            Zatvori (2026-11-03, owner): a quiet red ghost
                            button instead of a full-width red box in the
                            middle of the profile. */}
                        <SheetFooter display="flex" justifyContent={showLeave ? "space-between" : "flex-end"} gap="2">
                            {showLeave && (
                                <Button asChild variant="ghost" colorPalette="red" color="fg.error" minH="44px" gap="2"
                                    px="3" onClick={onClose}>
                                    <Link to={gameLobbyPath}>
                                        <FiLogOut />
                                        {t("game.exit.leave")}
                                    </Link>
                                </Button>
                            )}
                            <Button colorPalette="brand" onClick={onClose}>{t("game.common.close")}</Button>
                        </SheetFooter>
                    </>
    )

    // Once for both the phone sheet and the dialog, outside their frames, so
    // they stay mounted (and visible) whichever tab is showing.
    const helperSheets = (
        <>
            <CheatSheet open={cheatOpen} onClose={() => setCheatOpen(false)} room={room} />
            <ReportProblemSheet open={reportOpen} onClose={() => setReportOpen(false)} room={room} />
        </>
    )

    if (phoneSheet) {
        return (
            <>
            <BottomSheet open={open} onOpenChange={(next) => { if (!next) onClose() }}
                // No snap points and no drag on the content (2026-10-28,
                // owner: "čudno je scrollanje"): resting at 55 % left the
                // bottom of the list and Zatvori below the screen edge, and
                // every swipe was both a scroll and a sheet drag. The sheet
                // now opens at its content's height (capped below the status
                // bar), the body scrolls on its own, the grabber drags.
                //
                // The whole sheet drags again (2026-12-12, owner: only the
                // grabber "nije prirodno"). What was wrong in October was the
                // snap point, not the drag: the drawer only takes a downward
                // pull when the list under the finger is already at its top
                // (zag `preventDragOnScroll`, on by default) — anywhere else
                // the same gesture scrolls.
                >
                {parts}
            </BottomSheet>
            {helperSheets}
            </>
        )
    }

    return (
        <>
        <Dialog.Root open={open} onOpenChange={(e) => { if (!e.open) onClose() }} placement="center" scrollBehavior="inside">
            <Portal>
                <Dialog.Backdrop backdropFilter="blur(6px)" />
                <Dialog.Positioner>
                    <Dialog.Content maxW={{ base: "94%", sm: "480px" }} rounded="2xl"
                        // Tablet (2026-10-29, owner): roomier centred card.
                        css={{ ...DIALOG_SHORT_LANDSCAPE, [TABLET]: { maxW: "600px" } }}>
                        {parts}
                    </Dialog.Content>
                </Dialog.Positioner>
            </Portal>
        </Dialog.Root>
        {helperSheets}
        </>
    )
}
