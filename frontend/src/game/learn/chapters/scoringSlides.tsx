import { Text, VStack } from "@chakra-ui/react"
import { useTranslation } from "../../../i18n"
import Lines from "../Lines"
import { SCORE_EXAMPLES, SCORE_QUESTIONS } from "../scoreData"
import { ScoreAsked, ScoreShown } from "../ScoreViews"
import type { SlideProps } from "./types"

/* ──────────────────────────────────────────────────────────────────────────
   Chapter 4 — Bodovanje (2026-10-28).

   What a deal holds, passing and falling, what a declaration adds, the
   štiglja, two "passed or fell?" questions, and how a game ends. Every
   number is the engine's `scoreManualDeal` — see ScoreViews.
   ────────────────────────────────────────────────────────────────────── */

function Shown({ index, intro, reducedMotion }: { index: number; intro?: string; reducedMotion: boolean }) {
    const { t } = useTranslation()
    const example = SCORE_EXAMPLES[index]
    if (example === undefined) return null
    return (
        <VStack gap={{ base: "2", md: "3" }} align="stretch">
            {intro && <Text textAlign="center" color="fg.muted" fontSize={{ base: "sm", md: "md" }}>{t(intro)}</Text>}
            <ScoreShown example={example} reducedMotion={reducedMotion} />
        </VStack>
    )
}

function Asked({ index, reducedMotion, onDone }: { index: number; reducedMotion: boolean; onDone: () => void }) {
    const question = SCORE_QUESTIONS[index]
    if (question === undefined) return null
    return <ScoreAsked question={question} reducedMotion={reducedMotion} onDone={onDone} />
}

export function TotalSlide({ reducedMotion }: SlideProps) {
    return <Shown index={0} intro="game.learn.score.intro" reducedMotion={reducedMotion} />
}

export function PassedSlide({ reducedMotion }: SlideProps) {
    return <Shown index={1} reducedMotion={reducedMotion} />
}

export function EqualSlide({ reducedMotion }: SlideProps) {
    return <Shown index={2} reducedMotion={reducedMotion} />
}

export function DeclarationSlide({ reducedMotion }: SlideProps) {
    return <Shown index={3} reducedMotion={reducedMotion} />
}

export function StigljaSlide({ reducedMotion }: SlideProps) {
    return <Shown index={4} reducedMotion={reducedMotion} />
}

export function FallAsk({ reducedMotion, onDone }: SlideProps) {
    return <Asked index={0} reducedMotion={reducedMotion} onDone={onDone} />
}

export function DeclarationAsk({ reducedMotion, onDone }: SlideProps) {
    return <Asked index={1} reducedMotion={reducedMotion} onDone={onDone} />
}

export function EndSlide() {
    const { t } = useTranslation()
    return (
        <VStack gap={{ base: "3", md: "4" }} align="stretch">
            <Lines keys={["game.rulesPage.end.prolaz", "game.rulesPage.end.dosta", "game.rulesPage.end.tie", "game.rulesPage.end.belot"]} />
            <Text textAlign="center" fontWeight="semibold">{t("game.learn.ready")}</Text>
        </VStack>
    )
}
