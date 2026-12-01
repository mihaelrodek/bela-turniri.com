import { Box, Flex, HStack, IconButton, Portal, Text, VStack } from "@chakra-ui/react"
import { FiX } from "react-icons/fi"
import type { RoomState, Seat, TrickReview, WonTrick } from "@bela/protocol"
import { useTranslation } from "../../i18n"
import PlayingCard from "./PlayingCard"
import { GLASS_STRONG, INK, INK_MUTED } from "./tableStyles"
import { OVERLAY_SAFE_INSET } from "../../components/navChrome"
import { useOverlayDialog } from "../hooks/useOverlayDialog"
import { useTableReducedMotion } from "../hooks/usePrefersReducedMotion"
import { overlayEnter } from "./overlayKeyframes"
import { TABLET } from "../../utils/tablet"

/* ──────────────────────────────────────────────────────────────────────────
   TrickHistory — "gledanje štihova" (game/README.md §1.8).

   Every completed trick of THIS deal, in play order, and for each one WHO
   PLAYED WHICH CARD. That attribution is the whole feature: a flat list of
   cards is something anyone can reconstruct from memory, "the ace of hearts
   came from the seat on my left" is not.

   The component never decides who may look. `PlayerView.trickHistory` is
   `null` for a seat the room's rule excludes — the server redacts it in
   `viewFor`, so there is nothing here to hide and nothing in the frame to
   dig out of devtools. All this does is explain the emptiness.
   ────────────────────────────────────────────────────────────────────── */

function seatName(seats: RoomState["seats"], seat: Seat, fallback: string): string {
    const occupant = seats[seat]?.occupant
    if (!occupant) return fallback
    return occupant.kind === "BOT" ? occupant.name : occupant.user.name
}

export default function TrickHistory({
    tricks,
    trickReview,
    seats,
    mySeat,
    onDismiss,
}: {
    /** `null` = this seat may not review (the server sent nothing). */
    tricks: WonTrick[] | null
    trickReview: TrickReview
    seats: RoomState["seats"]
    mySeat: Seat | null
    onDismiss: () => void
}) {
    const { t } = useTranslation()
    const reducedMotion = useTableReducedMotion()
    // role=dialog + aria-modal + Esc + focus trap/return (2026-10-14, HIG review C5).
    const { titleId, dialogProps } = useOverlayDialog(onDismiss)

    const message =
        tricks === null
            ? t(trickReview === "off" ? "game.tricks.hiddenOff" : "game.tricks.hiddenLeaderPair")
            : tricks.length === 0
              ? t("game.tricks.empty")
              : null

    return (
        <Portal>
        <Flex
            position="fixed"
            inset="0"
            align="center"
            justify="center"
            zIndex={1500}
            bg="blackAlpha.500"
            backdropFilter="blur(2px)"
            onClick={onDismiss}
            css={{
                // The backdrop reaches every edge; the board of cards inside
                // it does not. `px="3"` used to live on the props above and
                // said nothing about a landscape cutout — see navChrome.ts.
                ...OVERLAY_SAFE_INSET,
                // A board of cards, not text (2026-09-20) — see the same rule
                // on the room root and on the declarations overlay.
                userSelect: "none",
                WebkitUserSelect: "none",
                WebkitTouchCallout: "none",
            }}
            // Module-scope keyframes (2026-10-14, motion review).
            animation={overlayEnter.backdrop(reducedMotion)}
        >
            <VStack
                {...dialogProps}
                gap="2"
                align="stretch"
                {...GLASS_STRONG}
                rounded="l3"
                px="4"
                py="3"
                w="100%"
                maxW="460px"
                // Tablet (2026-10-29, owner): roomier centred card.
                css={{ ...GLASS_STRONG.css, [TABLET]: { maxW: "680px", p: "6" } }}
                maxH="94%"
                overflowY="auto"
                position="relative"
                boxShadow="0 18px 40px rgba(0,0,0,0.55)"
                onClick={(event) => event.stopPropagation()}
            >
                {/* Title and close stay put while the tricks scroll under
                    them (2026-10-08, owner). Sticky inside the scrolling
                    panel, pulled out over its own padding so no strip of
                    card ever shows above the title, and opaque — a sticky
                    glass would blur the cards into the words. */}
                <Flex
                    position="sticky"
                    top="-3"
                    zIndex={2}
                    mt="-3"
                    mx="-4"
                    px="4"
                    pt="3"
                    pb="2"
                    align="center"
                    justify="center"
                    bg="bg.opaque"
                    borderBottomWidth="1px"
                    borderColor="border.subtle"
                >
                    <Text id={titleId} fontSize="sm" fontFamily="heading" fontWeight="bold" textAlign="center" color={INK} letterSpacing="wide">
                        {t("game.tricks.title")}
                    </Text>
                    <IconButton
                        aria-label={t("game.common.close")}
                        title={t("game.common.close")}
                        variant="ghost"
                        size="xs"
                        position="absolute"
                        top="2"
                        right="2"
                        onClick={onDismiss}
                    >
                        <FiX />
                    </IconButton>
                </Flex>

                {message !== null ? (
                    <Text fontSize="xs" color={INK_MUTED} textAlign="center" py="2">
                        {message}
                    </Text>
                ) : (
                    tricks!.map((trick) => (
                        <Box
                            key={trick.no}
                            rounded="l2"
                            px="2"
                            py="1.5"
                            borderWidth="1px"
                            borderColor="bg.subtle"
                            bg="bg.subtle"
                        >
                            <Text fontSize="xs" fontFamily="mono" fontVariantNumeric="tabular-nums" fontWeight="bold" color={INK}>
                                {t("game.tricks.trickNo", { n: trick.no })}
                            </Text>

                            {/* One column per play, in the order they were
                                thrown: the card with the name of whoever
                                threw it directly under it. */}
                            <HStack gap="1.5" mt="1.5" align="start">
                                {trick.plays.map((play) => {
                                    const won = play.seat === trick.winner
                                    return (
                                        <VStack key={play.card} gap="0.5" flex="1" minW="0" align="center">
                                            <Box opacity={won ? 1 : 0.75}>
                                                <PlayingCard card={play.card} size="sm" />
                                            </Box>
                                            <Text
                                                fontSize="11px" // was 9px — 2026-10-14, HIG review: ≥ 11 pt
                                                lineClamp={1}
                                                maxW="100%"
                                                fontWeight={won ? "bold" : "normal"}
                                                color={won ? "brand.fg" : INK_MUTED}
                                                title={seatName(seats, play.seat, t("game.seat.empty"))}
                                            >
                                                {play.seat === mySeat
                                                    ? t("game.seat.youSuffix", {
                                                          name: seatName(seats, play.seat, t("game.seat.empty")),
                                                      })
                                                    : seatName(seats, play.seat, t("game.seat.empty"))}
                                            </Text>
                                        </VStack>
                                    )
                                })}
                            </HStack>

                            {/* Label + name as two words, not one sentence
                                (2026-10-08, owner: "otvara Test" / "uzeo Bot
                                Lucija" read as one grey mumble); who opened
                                bottom-left, who took it bottom-right. */}
                            <HStack justify="space-between" gap="2" mt="1.5">
                                <Text fontSize="xs" lineClamp={1}>
                                    <Text as="span" color={INK_MUTED}>{t("game.tricks.ledBy")} </Text>
                                    <Text as="span" color={INK} fontWeight="semibold">
                                        {seatName(seats, trick.leader, t("game.seat.empty"))}
                                    </Text>
                                </Text>
                                <Text fontSize="xs" lineClamp={1} textAlign="end">
                                    <Text as="span" color={INK_MUTED}>{t("game.tricks.wonBy")} </Text>
                                    <Text as="span" color="brand.fg" fontWeight="bold">
                                        {seatName(seats, trick.winner, t("game.seat.empty"))}
                                    </Text>
                                </Text>
                            </HStack>
                        </Box>
                    ))
                )}

            </VStack>
        </Flex>
        </Portal>
    )
}
