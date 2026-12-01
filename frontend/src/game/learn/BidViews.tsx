import { useMemo, useState } from "react"
import { Badge, Box, Flex, Text, VStack } from "@chakra-ui/react"
import { biddingState, hintForBid, LEARNER_SEAT } from "@bela/bots"
import { viewFor } from "@bela/engine"
import type { Card, Seat, Suit } from "@bela/engine"
import type { BidPosition } from "./bidData"
import { useTranslation } from "../../i18n"
import BiddingPanel from "../components/BiddingPanel"
import PlayingCard from "../components/PlayingCard"
import SuitGlyph from "../components/SuitGlyph"
import { sortHandForDisplay } from "../util/cards"
import { useBidAdvice } from "./coachText"
import LessonFeedback, { type Feedback } from "./LessonFeedback"

/* ──────────────────────────────────────────────────────────────────────────
   Calling trump — shown and asked (2026-09-29; game/README.md §1.2).
   Since 2026-10-28 the slides in chapters/bidding.tsx place these.

   SHOWN FIRST — what a call rests on, then four hands of SIX cards (trump is
   called before the last two are dealt), each with its verdict and one line
   of why:
     1. jack and nine of one suit     → call it;
     2. the jack and length behind it → call it;
     3. no jack, no nine              → "dalje";
     4. "mus": everybody passed and you deal → you must call.
   ASKED AFTER — three OTHER hands, answered on the table's own
   `BiddingPanel`; the third is a mus, where the engine's `legalBids` refuses
   the pass and the panel shows "Moraš zvati" where the button was.

   The verdict of EVERY hand, shown or asked, is what the heuristic bot does
   with those six cards (`hintForBid`), and the line beside it is built from
   the facts that function returns. A different call is not called wrong —
   bidding is a judgement — it is answered with the suggestion and can be
   tried again.
   ────────────────────────────────────────────────────────────────────── */

const SEAT_LABEL: Record<Seat, string> = {
    0: "game.learn.seat.you",
    1: "game.learn.seat.right",
    2: "game.learn.seat.partner",
    3: "game.learn.seat.left",
}

function useBidPosition(position: BidPosition) {
    const state = useMemo(() => biddingState(position.hand, position.passed), [position])
    const view = useMemo(() => viewFor(state, LEARNER_SEAT), [state])
    // Asked once per position: the bot may break a tie at random, and the
    // verdict must not change between two looks at the same hand.
    const hint = useMemo(() => hintForBid(view, Math.random), [view])
    const hand = useMemo(() => sortHandForDisplay(position.hand), [position])
    return { state, view, hint, hand }
}

function Passes({ seats }: { seats: readonly Seat[] }) {
    const { t } = useTranslation()
    return (
        <Flex justify="center" gap="2" wrap="wrap" minH="24px">
            {seats.map((seat) => (
                <Badge key={seat} variant="subtle" colorPalette="gray" rounded="full" px="2">
                    {t(SEAT_LABEL[seat])}: {t("game.bidding.pass")}
                </Badge>
            ))}
        </Flex>
    )
}

/** The six cards of the first round in one row. On a phone six `sm`
 *  cards do not fit side by side, so they overlap like a held hand (the
 *  lit suit is raised, so overlap hides nothing that matters). */
function SixCards({ hand, lit }: { hand: readonly Card[]; lit: Suit | null }) {
    const { t } = useTranslation()
    return (
        <Flex justify="center" gap={{ base: "0", md: "3" }} role="group" aria-label={t("game.hand.ariaLabel")}>
            {hand.map((card, i) => (
                <Box key={card} ml={i === 0 ? "0" : { base: "-14px", md: "0" }} flexShrink={0}>
                    <PlayingCard card={card} size="sm" raised={lit !== null && card.endsWith(lit)} />
                </Box>
            ))}
        </Flex>
    )
}

export function BidExample({ position }: { position: BidPosition }) {
    const { t } = useTranslation()
    const advise = useBidAdvice()
    const { state, hint, hand } = useBidPosition(position)
    if (hint === null) return null
    const suit = hint.choice === "PASS" ? null : hint.choice
    return (
        <VStack gap={{ base: "2", md: "3" }} align="stretch">
            <Passes seats={state.bidding.passes} />
            <SixCards hand={hand} lit={suit} />
            <Flex justify="center" align="center" gap="2">
                <Badge size="lg" variant="solid" colorPalette={suit === null ? "gray" : "brand"} rounded="full" px="3" py="1">
                    {suit !== null && <SuitGlyph suit={suit} size={18} />}
                    {suit === null ? t("game.bidding.pass") : t("game.learn.bid.call")}
                </Badge>
            </Flex>
            <Text textAlign="center" fontWeight="semibold" fontSize={{ base: "sm", md: "md" }}>{advise(hint)}</Text>
        </VStack>
    )
}

export function BidTask({ position, reducedMotion, onDone }: {
    position: BidPosition & { intro: string }
    reducedMotion: boolean
    onDone: () => void
}) {
    const { t } = useTranslation()
    const advise = useBidAdvice()
    const { state, view, hint, hand } = useBidPosition(position)
    const [done, setDone] = useState(false)
    const [pulse, setPulse] = useState(0)
    const [feedback, setFeedback] = useState<Feedback | null>(null)

    const answer = (choice: Suit | "PASS") => {
        if (done || hint === null) return
        setPulse((n) => n + 1)
        const advice = advise(hint)
        // "Mus" teaches that a call is compulsory, so any call completes it.
        if (choice === hint.choice || (hint.forced && choice !== "PASS")) {
            setFeedback({
                tone: "right",
                text: choice === hint.choice ? advice : t("game.learn.bid.forcedAny", { advice }),
            })
            setDone(true)
            onDone()
            return
        }
        setFeedback({ tone: "wrong", text: t("game.learn.bid.other", { advice }) })
    }

    return (
        <VStack gap={{ base: "2", md: "3" }} align="stretch">
            <Text textAlign="center" color="fg.muted" fontSize={{ base: "sm", md: "md" }}>{t(position.intro)}</Text>
            <Passes seats={state.bidding.passes} />
            <SixCards hand={hand} lit={null} />
            <Text textAlign="center" fontSize={{ base: "md", md: "lg" }} fontWeight="bold">{t("game.learn.bid.task")}</Text>
            <Box>
                <BiddingPanel view={view} busy={done} onBid={answer} onPass={() => answer("PASS")} />
            </Box>
            <LessonFeedback feedback={feedback} pulse={pulse} reducedMotion={reducedMotion} />
        </VStack>
    )
}

