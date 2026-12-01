import { Text, VStack } from "@chakra-ui/react"
import { makeCard } from "@bela/engine"
import { useTranslation } from "../../../i18n"
import { LegalExample, LegalQuiz, type LegalPosition } from "../LegalViews"
import SeatCompass from "../SeatCompass"
import StrengthShow, { type StrengthConfig } from "../StrengthShow"
import { PairTask, PointsTask } from "../StrengthTasks"
import { TrickExample, TrickQuiz, type TrickPosition } from "../TrickViews"
import TrumpChip from "../TrumpChip"
import Lines from "../Lines"
import type { SlideProps } from "./types"

/* ──────────────────────────────────────────────────────────────────────────
   Chapter 1 — Osnove (2026-10-28).

   The table and the goal, the four suits, how strong each card is (plain,
   then trump), what a trick is, and what you must play. In that order,
   because each slide needs only the ones before it. Three questions in all,
   one tap each, right after the thing they ask about.
   ────────────────────────────────────────────────────────────────────── */

const PLAIN: StrengthConfig = {
    suit: "HERC",
    // Any suit but HERC: these eight cards must all be plain.
    trump: "TREF",
    text: "game.learn.plain.ordered",
}

const TRUMP: StrengthConfig = { suit: "TREF", trump: "TREF", text: "game.learn.trump.ordered" }

/** Everybody follows suit: the strongest card of the led suit takes it. */
const TRICK_PLAIN: TrickPosition = {
    trump: "PIK",
    trick: [
        { seat: 1, card: "KHERC" },
        { seat: 2, card: "8HERC" },
        { seat: 3, card: "AHERC" },
        { seat: 0, card: "10HERC" },
    ],
}

/** Somebody trumps: the smallest trump beats the biggest plain card. */
const TRICK_TRUMPED: TrickPosition = {
    trump: "TREF",
    trick: [
        { seat: 2, card: "APIK" },
        { seat: 3, card: "10PIK" },
        { seat: 0, card: "KPIK" },
        { seat: 1, card: "7TREF" },
    ],
}

const TRICK_ASK: TrickPosition = {
    trump: "PIK",
    trick: [
        { seat: 0, card: "AHERC" },
        { seat: 1, card: "7PIK" },
        { seat: 2, card: "KHERC" },
        { seat: 3, card: "9PIK" },
    ],
}

const FOLLOW_OVER: LegalPosition = {
    rule: "game.learn.follow.rule.over",
    scenario: {
        trump: "TREF",
        trick: [{ seat: 2, card: "9HERC" }, { seat: 3, card: "KHERC" }],
        hand: ["7HERC", "10HERC", "AHERC", "JPIK", "8TREF"],
    },
}

const FOLLOW_TRUMP: LegalPosition = {
    rule: "game.learn.follow.rule.trump",
    scenario: { trump: "TREF", trick: [{ seat: 3, card: "10HERC" }], hand: ["7TREF", "QTREF", "APIK", "KPIK", "9KARA"] },
}

const FOLLOW_ASK: LegalPosition = {
    rule: "game.learn.follow.rule.overtrump",
    scenario: {
        trump: "KARA",
        trick: [{ seat: 2, card: "APIK" }, { seat: 3, card: "QKARA" }],
        hand: ["7KARA", "KKARA", "10KARA", "8HERC", "9TREF"],
    },
}

export function TableSlide() {
    return (
        <VStack gap={{ base: "3", md: "4" }} align="stretch">
            <SeatCompass />
            <Lines keys={["game.rulesPage.basics.players", "game.rulesPage.basics.goal", "game.learn.basics.dealFlow"]} />
        </VStack>
    )
}

export function PlainShow({ reducedMotion, cardSize }: SlideProps) {
    return <StrengthShow config={PLAIN} reducedMotion={reducedMotion} cardSize={cardSize} />
}

export function TrumpShow({ reducedMotion, cardSize }: SlideProps) {
    return <StrengthShow config={TRUMP} reducedMotion={reducedMotion} cardSize={cardSize} />
}

export function TrumpPairAsk({ onDone, reducedMotion, cardSize }: SlideProps) {
    return (
        <VStack gap={{ base: "2", md: "3" }} align="stretch">
            <TrumpChip trump="TREF" />
            <PairTask a={makeCard("A", "TREF")} b={makeCard("9", "TREF")} trump="TREF" size={cardSize} reducedMotion={reducedMotion} onRight={onDone} />
        </VStack>
    )
}

export function TrumpPointsAsk({ onDone, reducedMotion, cardSize }: SlideProps) {
    return (
        <VStack gap={{ base: "2", md: "3" }} align="stretch">
            <TrumpChip trump="TREF" />
            <PointsTask card={makeCard("J", "TREF")} trump="TREF" choices={[2, 11, 14, 20]} size={cardSize} reducedMotion={reducedMotion} onRight={onDone} />
        </VStack>
    )
}

export function TrickShow({ reducedMotion }: SlideProps) {
    const { t } = useTranslation()
    return (
        <VStack gap={{ base: "2", md: "3" }} align="stretch">
            <Text textAlign="center" color="fg.muted" fontSize={{ base: "sm", md: "md" }}>{t("game.learn.trick.intro")}</Text>
            <TrickExample position={TRICK_PLAIN} reducedMotion={reducedMotion} />
        </VStack>
    )
}

export function TrickTrumpShow({ reducedMotion }: SlideProps) {
    const { t } = useTranslation()
    return (
        <VStack gap={{ base: "2", md: "3" }} align="stretch">
            <Text textAlign="center" color="fg.muted" fontSize={{ base: "sm", md: "md" }}>{t("game.learn.basics.trumpBeats")}</Text>
            <TrickExample position={TRICK_TRUMPED} reducedMotion={reducedMotion} />
        </VStack>
    )
}

export function TrickAsk({ onDone, reducedMotion }: SlideProps) {
    return <TrickQuiz position={TRICK_ASK} reducedMotion={reducedMotion} onRight={onDone} />
}

export function FollowShow({ reducedMotion, cardSize }: SlideProps) {
    return (
        <VStack gap={{ base: "2", md: "4" }} align="stretch">
            <Lines keys={["game.learn.follow.rule.suit", "game.learn.follow.rule.over", "game.learn.follow.rule.free"]} />
            <LegalExample position={FOLLOW_OVER} size={cardSize} reducedMotion={reducedMotion} />
        </VStack>
    )
}

export function FollowTrumpShow({ reducedMotion, cardSize }: SlideProps) {
    return (
        <VStack gap={{ base: "2", md: "4" }} align="stretch">
            <Lines keys={["game.learn.follow.rule.trump", "game.learn.follow.rule.overtrump", "game.rulesPage.play.partner"]} />
            <LegalExample position={FOLLOW_TRUMP} size={cardSize} reducedMotion={reducedMotion} />
        </VStack>
    )
}

export function FollowAsk({ onDone, reducedMotion, cardSize }: SlideProps) {
    return <LegalQuiz position={FOLLOW_ASK} size={cardSize} reducedMotion={reducedMotion} onDone={onDone} />
}
