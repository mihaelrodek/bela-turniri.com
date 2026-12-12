import { useCallback, useEffect, useRef, useState } from "react"
import { Box, Flex, HStack, Portal, Text, VStack } from "@chakra-ui/react"
import { keyframes } from "@emotion/react"
import type { RoomState, Seat } from "@bela/protocol"
import type { Declaration, Suit, Team } from "@bela/engine"
import { useTranslation } from "../../i18n"
import { SEATS, teamOf } from "../util/seats"
import { makeCard } from "../util/cards"
import { seatName, totalPoints } from "../util/declarations"
import PlayingCard from "./PlayingCard"
import { GLASS_STRONG, INK, INK_MUTED, TEAM, type TeamSide } from "./tableStyles"
import { useOverlayDialog } from "../hooks/useOverlayDialog"
import { useTableReducedMotion } from "../hooks/usePrefersReducedMotion"
import { REDUCED_FADE_MS } from "../util/spring"

/* ──────────────────────────────────────────────────────────────────────────
   TeamDeclarations — one pair's declarations, opened from that pair's own
   half of the score panel (2026-12-12, owner: tap MI or ONI and that side
   unfolds into its declarations).

   The card covers the score panel's whole width and grows out of the corner
   that was tapped — top left for my pair, top right for the other — while
   the table dims behind it. The rows then arrive one after another. A tap
   anywhere closes it.

   The tapped pair is always there; the OTHER pair joins it under a hairline
   whenever it has something too (owner, same day: "ako i mi i vi imamo
   zvanja neka prikaže i jedno i drugo") — in practice one pair's
   declarations and the other's bela.

   Same data and the same rule as `DeclarationsReveal`: only the SCORING
   pair's declarations ever reach a client (README §1.4), so the other pair's
   card says "Nema zvanja" — plus its bela, which is its own 20 points
   whoever won the declarations.
   ────────────────────────────────────────────────────────────────────── */

const FADE_IN = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
const UNFOLD = keyframes({
    from: { opacity: 0, transform: "scale(0.55, 0.4)" },
    to: { opacity: 1, transform: "scale(1, 1)" },
})
const ROW_IN = keyframes({
    from: { opacity: 0, transform: "translateY(8px)" },
    to: { opacity: 1, transform: "translateY(0)" },
})
/* The way out (2026-12-12, owner): the same corner, backwards and quicker —
   the card folds into where it came from and the dim lifts with it. */
const FADE_OUT = keyframes({ from: { opacity: 1 }, to: { opacity: 0 } })
const FOLD = keyframes({
    from: { opacity: 1, transform: "scale(1, 1)" },
    to: { opacity: 0, transform: "scale(0.55, 0.4)" },
})
const FOLD_MS = 200
const POP = "cubic-bezier(0.22, 1.2, 0.36, 1)"
const UNFOLD_MS = 300
const ROW_STEP_MS = 70

/** Where the tapped score panel is on screen — the card pins itself to it. */
export interface TeamDeclarationsAnchor {
    top: number
    left: number
    right: number
    height: number
}

export default function TeamDeclarations({
    team,
    side,
    labels,
    anchor,
    score,
    perSeat,
    scoringTeam,
    declarationPoints,
    belaDeclared,
    trumpSuit,
    seats,
    onDismiss,
}: {
    /** The pair whose side was tapped, and which side that is. */
    team: Team
    side: TeamSide
    /** "MI" / "ONI" (or the spectator's pair names). */
    labels: Record<TeamSide, string>
    anchor: TeamDeclarationsAnchor
    /** Match totals. */
    score: Record<Team, number>
    /** The SCORING pair only — that is all the engine sends. */
    perSeat: Partial<Record<Seat, Declaration[]>>
    scoringTeam: Team | null
    /** Live declaration points per pair, bela included. */
    declarationPoints: Record<Team, number>
    belaDeclared: Team | null
    trumpSuit: Suit | null
    seats: RoomState["seats"]
    onDismiss: () => void
}) {
    const { t } = useTranslation()
    const reducedMotion = useTableReducedMotion()
    /* Closing plays the fold first and only then unmounts (the parent drops
       this component on `onDismiss`). A second tap while it folds does
       nothing; unmounting for any other reason cancels the timer. */
    const [closing, setClosing] = useState(false)
    const closeTimer = useRef<number | null>(null)
    useEffect(() => () => {
        if (closeTimer.current !== null) window.clearTimeout(closeTimer.current)
    }, [])
    const close = useCallback(() => {
        if (closeTimer.current !== null) return
        setClosing(true)
        closeTimer.current = window.setTimeout(onDismiss, reducedMotion ? REDUCED_FADE_MS : FOLD_MS)
    }, [onDismiss, reducedMotion])
    const { titleId, dialogProps } = useOverlayDialog(close)

    const otherTeam: Team = team === "A" ? "B" : "A"
    const otherSide: TeamSide = side === "us" ? "them" : "us"
    const rowsOf = (of: Team) => scoringTeam === of
        ? SEATS.filter((seat) => teamOf(seat) === of && (perSeat[seat]?.length ?? 0) > 0)
        : []
    const belaOf = (of: Team) => belaDeclared === of && trumpSuit !== null
    const otherHasContent = rowsOf(otherTeam).length > 0 || belaOf(otherTeam)
    /* ONE view wherever the panel was tapped (2026-12-12, owner: left,
       middle and right "treba biti isti prikaz"): the pair that has
       something, both when both do, my pair first; with nothing at all, my
       pair's "Nema zvanja". The card grows from the top's middle. */
    const tappedHasContent = rowsOf(team).length > 0 || belaOf(team)
    const all: { team: Team; side: TeamSide; has: boolean }[] = [
        { team, side, has: tappedHasContent },
        { team: otherTeam, side: otherSide, has: otherHasContent },
    ]
    all.sort((a, b) => (a.side === "us" ? 0 : 1) - (b.side === "us" ? 0 : 1))
    const shown = all.some((pair) => pair.has) ? all.filter((pair) => pair.has) : all.slice(0, 1)

    // One running index across both pairs, so the rows arrive top to bottom.
    let step = 0
    const rowAnimation = () => {
        const index = step++
        // Left alone while closing: the rows leave with the card.
        return reducedMotion || closing
            ? undefined
            : `${ROW_IN} 260ms ${POP} ${UNFOLD_MS - 120 + index * ROW_STEP_MS}ms both`
    }

    return (
        <Portal>
            <Box
                position="fixed"
                inset="0"
                zIndex={1500}
                bg="blackAlpha.600"
                backdropFilter="blur(2px)"
                onClick={close}
                pointerEvents={closing ? "none" : undefined}
                css={{
                    animation: closing
                        ? `${FADE_OUT} ${reducedMotion ? REDUCED_FADE_MS : FOLD_MS}ms ease-in both`
                        : `${FADE_IN} ${reducedMotion ? REDUCED_FADE_MS : 180}ms ease-out both`,
                    userSelect: "none",
                    WebkitUserSelect: "none",
                    WebkitTouchCallout: "none",
                }}
            >
                <VStack
                    {...dialogProps}
                    aria-labelledby={titleId}
                    position="absolute"
                    top={`${Math.max(8, anchor.top)}px`}
                    // The panel's whole width.
                    left={`${anchor.left + 8}px`}
                    right={`${anchor.right + 8}px`}
                    minH={`${anchor.height}px`}
                    maxH={`calc(100dvh - ${Math.max(8, anchor.top) + 16}px)`}
                    overflowY="auto"
                    align="stretch"
                    gap="3"
                    {...GLASS_STRONG}
                    rounded="l3"
                    px="4"
                    py="3"
                    boxShadow="0 18px 40px rgba(0,0,0,0.5)"
                    transformOrigin="top center"
                    willChange="transform, opacity"
                    css={{
                        ...GLASS_STRONG.css,
                        animation: closing
                            ? (reducedMotion ? undefined : `${FOLD} ${FOLD_MS}ms cubic-bezier(0.4, 0, 1, 1) both`)
                            : reducedMotion
                                ? `${FADE_IN} ${REDUCED_FADE_MS}ms ease-out both`
                                : `${UNFOLD} ${UNFOLD_MS}ms ${POP} both`,
                    }}
                >
                    {shown.map((pair, pairIndex) => {
                        const rows = rowsOf(pair.team)
                        const bela = belaOf(pair.team)
                        const points = declarationPoints[pair.team] ?? 0
                        return (
                            <VStack
                                key={pair.team}
                                align="stretch"
                                gap="3"
                                {...(pairIndex > 0
                                    ? { pt: "3", borderTopWidth: "1px", borderColor: "border.subtle" }
                                    : {})}
                            >
                                <Flex align="baseline" justify="space-between" gap="3">
                                    <Text
                                        id={pairIndex === 0 ? titleId : undefined}
                                        fontFamily="mono"
                                        fontWeight="bold"
                                        letterSpacing="wider"
                                        textTransform="uppercase"
                                        color={TEAM[pair.side]}
                                    >
                                        {labels[pair.side]}
                                    </Text>
                                    <HStack gap="2" align="baseline">
                                        <Text fontSize="3xl" fontWeight="black" lineHeight="1" color={INK} fontVariantNumeric="tabular-nums">
                                            {score[pair.team]}
                                        </Text>
                                        {points > 0 && (
                                            <Text fontFamily="mono" fontWeight="bold" color="gold.fg" fontVariantNumeric="tabular-nums">
                                                +{points}
                                            </Text>
                                        )}
                                    </HStack>
                                </Flex>

                                {rows.length === 0 && !bela && (
                                    <Text color={INK_MUTED} css={{ animation: rowAnimation() }}>
                                        {t("game.declarations.noneForTeam")}
                                    </Text>
                                )}
                                {rows.map((seat) => {
                                    const declarations = perSeat[seat] ?? []
                                    return (
                                        <Box key={seat} css={{ animation: rowAnimation() }}>
                                            <HStack gap="2" align="baseline">
                                                <Text fontWeight="bold" color={INK} lineClamp={1}>
                                                    {seatName(seats, seat, t("game.seat.empty"))}
                                                </Text>
                                                <Text fontFamily="mono" fontWeight="black" color="gold.fg" fontVariantNumeric="tabular-nums" flexShrink={0}>
                                                    +{totalPoints(declarations)}
                                                </Text>
                                            </HStack>
                                            <Flex gap="3" wrap="wrap" mt="1.5">
                                                {declarations.map((declaration) => (
                                                    <HStack key={declaration.cards.join("-")} gap="0">
                                                        {declaration.cards.map((card, i) => (
                                                            <Box key={card} ml={i === 0 ? "0" : "-10px"}>
                                                                <PlayingCard card={card} size="sm" />
                                                            </Box>
                                                        ))}
                                                    </HStack>
                                                ))}
                                            </Flex>
                                        </Box>
                                    )
                                })}
                                {bela && trumpSuit !== null && (
                                    <Box css={{ animation: rowAnimation() }}>
                                        <Text fontWeight="bold" color={INK}>{t("game.declarations.bela")}</Text>
                                        <HStack gap="0" mt="1.5">
                                            {[makeCard("K", trumpSuit), makeCard("Q", trumpSuit)].map((card, i) => (
                                                <Box key={card} ml={i === 0 ? "0" : "-10px"}>
                                                    <PlayingCard card={card} size="sm" />
                                                </Box>
                                            ))}
                                        </HStack>
                                    </Box>
                                )}
                            </VStack>
                        )
                    })}
                </VStack>
            </Box>
        </Portal>
    )
}
