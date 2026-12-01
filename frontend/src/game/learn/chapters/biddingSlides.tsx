import { Text, VStack } from "@chakra-ui/react"
import { useTranslation } from "../../../i18n"
import { BID_EXAMPLES, BID_TASKS } from "../bidData"
import { BidExample, BidTask } from "../BidViews"
import SeatCompass from "../SeatCompass"
import Lines from "../Lines"
import type { SlideProps } from "./types"

/* ──────────────────────────────────────────────────────────────────────────
   Chapter 3 — Zvanje aduta (2026-10-28).

   How the call goes round the table, what a call rests on (three hands with
   the bot's verdict and its reason), the mus, and two hands to call on the
   table's own `BiddingPanel`. Every verdict is `hintForBid`, the heuristic
   bot's — see BidViews.
   ────────────────────────────────────────────────────────────────────── */

export function HowSlide() {
    return (
        <VStack gap={{ base: "3", md: "4" }} align="stretch">
            <SeatCompass />
            <Lines keys={["game.rulesPage.bid.deal", "game.rulesPage.bid.mus", "game.rulesPage.bid.rest", "game.learn.bid.intro"]} />
        </VStack>
    )
}

export function WhatToCallSlide() {
    const { t } = useTranslation()
    const position = BID_EXAMPLES[0]
    if (position === undefined) return null
    return (
        <VStack gap={{ base: "3", md: "4" }} align="stretch">
            <Text textAlign="center" color="fg.muted" fontSize={{ base: "sm", md: "md" }}>{t("game.learn.bid.whatToCall")}</Text>
            <BidExample position={position} />
        </VStack>
    )
}

export function LengthSlide() {
    const position = BID_EXAMPLES[1]
    return position === undefined ? null : <BidExample position={position} />
}

export function PassSlide() {
    const position = BID_EXAMPLES[2]
    return position === undefined ? null : <BidExample position={position} />
}

export function MusSlide() {
    const { t } = useTranslation()
    const position = BID_EXAMPLES[3]
    if (position === undefined) return null
    return (
        <VStack gap={{ base: "3", md: "4" }} align="stretch">
            <Text textAlign="center" color="fg.muted" fontSize={{ base: "sm", md: "md" }}>{t("game.learn.note.forced")}</Text>
            <BidExample position={position} />
        </VStack>
    )
}

export function CallAsk({ onDone, reducedMotion }: SlideProps) {
    const position = BID_TASKS[0]
    return position === undefined ? null : <BidTask position={position} reducedMotion={reducedMotion} onDone={onDone} />
}

export function MusAsk({ onDone, reducedMotion }: SlideProps) {
    const position = BID_TASKS[2]
    return position === undefined ? null : <BidTask position={position} reducedMotion={reducedMotion} onDone={onDone} />
}
