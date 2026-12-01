import { Text, VStack } from "@chakra-ui/react"
import { useTranslation } from "../../../i18n"
import { DeclarationAsked, DeclarationShown, DeclarationValues, type DeclarationPosition } from "../DeclarationViews"
import { useCardNames } from "../useCardNames"
import Lines from "../Lines"
import type { SlideProps } from "./types"

/* ──────────────────────────────────────────────────────────────────────────
   Chapter 2 — Zvanja (2026-10-28).

   What a declaration is worth, one example of each kind (a run, four of a
   kind, the bela), who scores when both pairs hold one, and two questions.
   The values and every verdict are the engine's (`findDeclarations`,
   `compareDeclarations`, `hasBela`), read off the hands below.
   ────────────────────────────────────────────────────────────────────── */

const SEQ: DeclarationPosition = { kind: "find", hand: ["JPIK", "QPIK", "KPIK", "7HERC", "9HERC", "AKARA", "8TREF", "10TREF"] }
const FOUR: DeclarationPosition = { kind: "find", hand: ["9HERC", "9KARA", "9PIK", "9TREF", "APIK", "7HERC", "KTREF", "QKARA"] }
const BELA: DeclarationPosition = { kind: "bela", trump: "HERC", hand: ["KHERC", "QHERC", "8HERC", "APIK", "10KARA", "9TREF", "7PIK", "JKARA"] }
const COMPARE: DeclarationPosition = { kind: "compare", left: ["8TREF", "9TREF", "10TREF", "JTREF"], right: ["QHERC", "KHERC", "AHERC"] }

const ASK_FIND: DeclarationPosition = { kind: "find", hand: ["10PIK", "JPIK", "QPIK", "KPIK", "7HERC", "9KARA", "ATREF", "8TREF"] }
const ASK_COMPARE: DeclarationPosition = { kind: "compare", left: ["QHERC", "QKARA", "QPIK", "QTREF"], right: ["8KARA", "9KARA", "10KARA", "JKARA", "QKARA"] }

export function WhatSlide() {
    const { t } = useTranslation()
    const { rankParams } = useCardNames()
    return (
        <VStack gap={{ base: "3", md: "4" }} align="stretch">
            <Text textAlign="center" color="fg.muted" fontSize={{ base: "sm", md: "md" }}>{t("game.learn.decl.what")}</Text>
            <DeclarationValues />
            <Text textAlign="center" fontSize={{ base: "xs", md: "sm" }} color="fg.muted">{t("game.learn.decl.intro", rankParams)}</Text>
        </VStack>
    )
}

export function SeqSlide({ reducedMotion, cardSize }: SlideProps) {
    return <DeclarationShown position={SEQ} size={cardSize} reducedMotion={reducedMotion} />
}

export function FourSlide({ reducedMotion, cardSize }: SlideProps) {
    return <DeclarationShown position={FOUR} size={cardSize} reducedMotion={reducedMotion} />
}

export function BelaSlide({ reducedMotion, cardSize }: SlideProps) {
    const { t } = useTranslation()
    return (
        <VStack gap={{ base: "3", md: "4" }} align="stretch">
            <DeclarationShown position={BELA} size={cardSize} reducedMotion={reducedMotion} />
            <Text textAlign="center" fontSize={{ base: "xs", md: "sm" }} color="fg.muted">{t("game.rulesPage.decl.bela")}</Text>
        </VStack>
    )
}

export function WhoScoresSlide({ reducedMotion, cardSize }: SlideProps) {
    return (
        <VStack gap={{ base: "2", md: "4" }} align="stretch">
            <Lines keys={["game.rulesPage.decl.only", "game.rulesPage.decl.trick"]} />
            <DeclarationShown position={COMPARE} size={cardSize} reducedMotion={reducedMotion} />
        </VStack>
    )
}

export function FindAsk({ onDone, reducedMotion, cardSize }: SlideProps) {
    return <DeclarationAsked position={ASK_FIND} size={cardSize} reducedMotion={reducedMotion} onDone={onDone} />
}

export function CompareAsk({ onDone, reducedMotion, cardSize }: SlideProps) {
    return <DeclarationAsked position={ASK_COMPARE} size={cardSize} reducedMotion={reducedMotion} onDone={onDone} />
}
