import { useEffect, useState } from "react"
import { Box, HStack, Portal, Text } from "@chakra-ui/react"
import { keyframes } from "@emotion/react"
import type { PlayerView, RoomState, Seat } from "@bela/protocol"
import type { Team } from "@bela/engine"
import { useTranslation } from "../../i18n"
import { teamOf } from "../util/seats"
import { seatName } from "../util/declarations"
import { useTableReducedMotion } from "../hooks/usePrefersReducedMotion"
import { REDUCED_FADE_MS } from "../util/spring"
import SuitGlyph from "./SuitGlyph"
import { INK, INK_MUTED, TEAM, type TeamSide } from "./tableStyles"

/* ──────────────────────────────────────────────────────────────────────────
   DealHistoryCard — "Povijest podjela" as a card OVER the score, with the
   table dimmed behind it (2026-12-12, owner: like `TeamDeclarations`). It
   unfolds out of the corner its pill sits in and folds back into it. Shared
   by the portrait score panel (`ScoreBoard`) and the landscape table.

   Stays mounted for its fold after `open` goes false. A tap on the dim or
   Escape closes it; the click is stopped there because a portal's events
   still bubble through React's tree to whatever rendered this.
   ────────────────────────────────────────────────────────────────────── */

const UNFOLD = keyframes({
    from: { opacity: 0, transform: "scale(0.55, 0.4)" },
    to: { opacity: 1, transform: "scale(1, 1)" },
})
const FOLD = keyframes({
    from: { opacity: 1, transform: "scale(1, 1)" },
    to: { opacity: 0, transform: "scale(0.55, 0.4)" },
})
const FADE_IN = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
const FADE_OUT = keyframes({ from: { opacity: 1 }, to: { opacity: 0 } })
/** One pair's column: label, totals and the match total share it, centred. */
const COL_W = "52px"
const IN_MS = 300
const OUT_MS = 200

export interface DealHistoryAnchor {
    top: number
    left: number
    right: number
    height: number
}

export default function DealHistoryCard({
    open,
    onClose,
    anchor,
    origin,
    view,
    seats,
}: {
    open: boolean
    onClose: () => void
    /** The box the card covers: pinned to its top edge, spanning its width. */
    anchor: DealHistoryAnchor
    origin: "top left" | "top center"
    view: PlayerView
    seats: RoomState["seats"]
}) {
    const { t } = useTranslation()
    const reducedMotion = useTableReducedMotion()
    const [mounted, setMounted] = useState(false)
    useEffect(() => {
        if (open) { setMounted(true); return }
        const id = window.setTimeout(() => setMounted(false), reducedMotion ? REDUCED_FADE_MS : OUT_MS)
        return () => window.clearTimeout(id)
    }, [open, reducedMotion])
    useEffect(() => {
        if (!open) return
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose()
        }
        document.addEventListener("keydown", onKeyDown)
        return () => document.removeEventListener("keydown", onKeyDown)
    }, [open, onClose])

    if (!open && !mounted) return null

    const spectator = view.seat === null
    const myTeam: Team = spectator ? "A" : teamOf(view.seat as Seat)
    const theirTeam: Team = myTeam === "A" ? "B" : "A"
    const usLabel = spectator ? t("game.score.teamA") : t("game.score.us")
    const themLabel = spectator ? t("game.score.teamB") : t("game.score.them")
    const top = Math.max(8, anchor.top)

    return (
        <Portal>
            <Box
                position="fixed"
                inset="0"
                zIndex={1500}
                bg="blackAlpha.600"
                backdropFilter="blur(2px)"
                pointerEvents={open ? undefined : "none"}
                onClick={(event) => {
                    event.stopPropagation()
                    onClose()
                }}
                css={{
                    animation: open
                        ? `${FADE_IN} ${reducedMotion ? REDUCED_FADE_MS : 180}ms ease-out both`
                        : `${FADE_OUT} ${reducedMotion ? REDUCED_FADE_MS : OUT_MS}ms ease-in both`,
                }}
            >
                <Box
                    role="dialog"
                    aria-label={t("game.score.historyTitle")}
                    position="absolute"
                    top={`${top}px`}
                    left={`${anchor.left + 8}px`}
                    right={`${anchor.right + 8}px`}
                    minH={`${anchor.height}px`}
                    maxH={`calc(100dvh - ${top + 16}px)`}
                    overflowY="auto"
                    px="4"
                    py="3"
                    rounded="l3"
                    bg="bg.opaque"
                    borderWidth="1px"
                    borderColor="border"
                    boxShadow="0 18px 40px rgba(0,0,0,0.5)"
                    transformOrigin={origin}
                    willChange="transform, opacity"
                    // A tap inside the card is not a tap on the dim.
                    onClick={(event) => event.stopPropagation()}
                    css={{
                        animation: open
                            ? (reducedMotion
                                ? `${FADE_IN} ${REDUCED_FADE_MS}ms ease-out both`
                                : `${UNFOLD} ${IN_MS}ms cubic-bezier(0.22, 1.2, 0.36, 1) both`)
                            : (reducedMotion
                                ? `${FADE_OUT} ${REDUCED_FADE_MS}ms ease-in both`
                                : `${FOLD} ${OUT_MS}ms cubic-bezier(0.4, 0, 1, 1) both`),
                    }}
                >
            {/* The points on the RIGHT again (2026-12-12, owner, after trying
                them in the middle): header, every deal and the match total
                share the two right-hand columns; the caller, and under the
                name who called and how it ended as one chip, take the rest. */}
            <HStack gap="2" justify="space-between" pb="0.5" px="2.5" fontSize="11px" /* ≥ 11 pt, HIG review 2026-10-14 */ fontWeight="bold" textTransform="uppercase" letterSpacing="wider" color={INK_MUTED}>
                <Text>{t("game.score.historyTitle")}</Text>
                <HStack gap="2" flexShrink={0} fontFamily="mono">
                    <Text w={COL_W} textAlign="center" color={TEAM.us}>{usLabel}</Text>
                    <Text w={COL_W} textAlign="center" color={TEAM.them}>{themLabel}</Text>
                </HStack>
            </HStack>
            {view.history.map((deal) => {
                const callerSide: TeamSide = deal.callerTeam === myTeam ? "us" : "them"
                const column = (team: Team, side: TeamSide) => (
                    <Box w={COL_W} textAlign="center">
                        <Text fontWeight="bold" fontSize="md" lineHeight="1.2" color={deal.total[team] > deal.total[team === "A" ? "B" : "A"] ? INK : INK_MUTED}>
                            {deal.total[team]}
                        </Text>
                        {deal.declarationPoints[team] > 0 && (
                            <Text fontSize="xs" fontWeight="bold" lineHeight="1.2" color={TEAM[side]} title={t("game.score.declarationBonus")}>
                                +{deal.declarationPoints[team]}
                            </Text>
                        )}
                    </Box>
                )
                return (
                    <HStack key={deal.dealNo} gap="2.5" align="center" py="2" px="2.5" mt="1.5" rounded="l2" bg="bg.muted" color={INK}>
                        <Box flexShrink={0} lineHeight="0">
                            <SuitGlyph suit={deal.trump} size={24} />
                        </Box>
                        <Box flex="1" minW="0">
                            <Text fontSize="sm" fontWeight="bold" lineClamp={1}>
                                <Box as="span" color={INK_MUTED} fontFamily="mono" fontWeight="normal">{deal.dealNo}. </Box>
                                {seatName(seats, deal.caller, t("game.seat.empty"))}
                            </Text>
                            <Text
                                display="inline-block"
                                mt="1"
                                px="2"
                                py="1"
                                rounded="full"
                                fontSize="xs"
                                fontWeight="bold"
                                lineHeight="1"
                                whiteSpace="nowrap"
                                bg={deal.passed ? "brand.subtle" : "red.subtle"}
                                color={deal.passed ? "brand.fg" : "fg.error"}
                            >
                                {callerSide === "us" ? usLabel : themLabel} {(deal.passed ? t("game.deal.passed") : t("game.deal.fell")).toLowerCase()}
                            </Text>
                        </Box>
                        {/* Top-aligned: the two totals share one line whether or
                            not one pair has a "+zvanja" under its own. */}
                        <HStack gap="2" align="flex-start" fontFamily="mono" fontVariantNumeric="tabular-nums" flexShrink={0}>
                            {column(myTeam, "us")}
                            {column(theirTeam, "them")}
                        </HStack>
                    </HStack>
                )
            })}
            {/* The match so far, under the deals it is made of. */}
            <HStack gap="2" justify="flex-end" pt="2.5" px="2.5" fontFamily="mono" fontVariantNumeric="tabular-nums" fontWeight="black" fontSize="lg">
                <Text w={COL_W} textAlign="center" color={TEAM.us}>{view.score[myTeam]}</Text>
                <Text w={COL_W} textAlign="center" color={TEAM.them}>{view.score[theirTeam]}</Text>
            </HStack>
                </Box>
            </Box>
        </Portal>
    )
}
