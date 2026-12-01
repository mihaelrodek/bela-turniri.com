import { Flex, Text } from "@chakra-ui/react"
import { useLocation } from "react-router-dom"
import { useTranslation } from "../i18n"
import { CoverLogo } from "./CoverGlanceHost"
import { useGameSocket } from "../game/hooks/useGameSocket"
import { TEAM } from "../game/components/tableStyles"
import { occupantName, teamOf } from "../game/util/seats"
import SuitGlyph from "../game/components/SuitGlyph"
import PlayingCard from "../game/components/PlayingCard"
import { useBlok } from "../blok/store"

/* The flip phone's outer screen (2026-10-29, owner; docs/FOLDABLES.md §3):
   a glance, no actions. App.tsx mounts this BESIDE the shell while
   `useCoverScreen()` is true (2026-11-11): the shell stays mounted, so every
   page keeps its state. This is only the lazy BODY: `CoverGlanceHost` (main
   bundle) portals the `data-cover-glance` container to <body> — the one
   child `platform/foldable.css` spares under `html[data-cover]` — and adds
   the unfold hint, the Suspense fallback and the error fallback. One
   component per situation, picked by route and by whether the game socket
   holds a running table. */

function Totals({ us, them }: { us: number; them: number }) {
    const { t } = useTranslation()
    return (
        <Flex justify="center" align="baseline" gap="3" fontFamily="mono" fontWeight="700" fontSize="3xl" lineHeight="1">
            <Flex direction="column" align="center">
                <Text color={TEAM.us}>{us}</Text>
                <Text fontSize="sm" fontWeight="500" color="fg.muted">{t("common.cover.us")}</Text>
            </Flex>
            <Text color="fg.muted">:</Text>
            <Flex direction="column" align="center">
                <Text color={TEAM.them}>{them}</Text>
                <Text fontSize="sm" fontWeight="500" color="fg.muted">{t("common.cover.them")}</Text>
            </Flex>
        </Flex>
    )
}

function Game() {
    const { t } = useTranslation()
    // Only reads; the shell's own retainers keep the connection (see below).
    const { room, view, yourSeat } = useGameSocket({ sticky: true, passive: true })
    if (!room || !view) return null
    const mine = yourSeat !== null ? teamOf(yourSeat) : "A"
    const other = mine === "A" ? "B" : "A"
    const turnSeat = view.turn
    const myTurn = turnSeat !== null && turnSeat === yourSeat
    const trump = view.bidding.trump
    const cards = view.trick.cards.slice(0, 4)
    return (
        <>
            <Totals us={view.score[mine]} them={view.score[other]} />
            <Flex justify="center" align="center" gap="3" minH="7">
                {trump && <SuitGlyph suit={trump} size={24} />}
                {turnSeat !== null && (
                    <Text fontSize="md" fontWeight="600" color={myTurn ? "brand.fg" : "fg"} truncate>
                        {myTurn
                            ? t("common.cover.yourTurn")
                            : t("common.cover.turnOf", { name: occupantName(room.seats[turnSeat].occupant, "…") })}
                    </Text>
                )}
            </Flex>
            <Flex justify="center" gap="1" minH="16" align="center">
                {cards.map((c) => <PlayingCard key={c.seat} card={c.card} size="sm" />)}
            </Flex>
            <Text fontSize="sm" color="fg.muted" textAlign="center">
                {t("common.cover.cards", { n: view.hand.length })}
            </Text>
        </>
    )
}

function BlokGlance() {
    const { game, totals, perRound } = useBlok()
    const last = perRound[perRound.length - 1]
    return (
        <>
            <Totals us={totals.us} them={totals.them} />
            {last && (
                <Text fontSize="md" fontFamily="mono" color="fg.muted" textAlign="center">
                    +{last.total.us} : +{last.total.them}
                </Text>
            )}
            <Text fontSize="sm" color="fg.muted" textAlign="center">{game.target}</Text>
        </>
    )
}

export default function CoverGlance() {
    const { t } = useTranslation()
    const { pathname } = useLocation()
    /* Passive (2026-11-11): the shell stays mounted under the glance, so the
       table page keeps its own retainer and the app-wide widget its sticky
       one — the connection is exactly what it was with the phone open, and
       closing the flip changes nothing on the server. An active retainer
       here (2026-11-10, when the glance REPLACED the shell) would only add a
       second claim the unfolded app does not make. */
    const { room, view, stickyRoomId } = useGameSocket({ sticky: true, passive: true })
    /* A room counts only while we hold a seat in it, or on that room's own
       page (a spectator) — never a stale `room` left in the store after the
       socket idled out, and never just because the route is /igra/pravila. */
    const held = room !== null && (room.id === stickyRoomId || pathname === `/igra/soba/${room.id}`)
    const inGame = held && view !== null && room?.status === "PLAYING"
    let body
    if (inGame) body = <Game />
    else if (held && room) {
        body = (
            <Flex direction="column" align="center" gap="1" flex="1" justify="center">
                <Text fontSize="md" fontWeight="600" truncate maxW="full">{room.name}</Text>
                <Text fontSize="sm" color="fg.muted">{t("common.cover.waiting")}</Text>
            </Flex>
        )
    } else if (pathname.startsWith("/blok")) body = <BlokGlance />
    else body = <CoverLogo />
    return body
}
