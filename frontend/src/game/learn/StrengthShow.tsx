import { useMemo } from "react"
import { Text, VStack } from "@chakra-ui/react"
import { RANKS, cardPoints, cardStrength, makeCard } from "@bela/engine"
import type { Card, Suit } from "@bela/engine"
import { useTranslation } from "../../i18n"
import type { CardSize } from "../util/cards"
import StrengthRow from "./StrengthRow"
import TrumpChip from "./TrumpChip"
import { useCardNames } from "./useCardNames"

/* ──────────────────────────────────────────────────────────────────────────
   StrengthShow — the eight cards of one suit by strength, each with its
   points, plain or trump (2026-09-29; simplified 2026-10-28, owner: no
   "sort" / "this is trump" tap and no comparison list under the row — the
   ordered row with the points IS the lesson).

   Order and points are the engine's `cardStrength` / `cardPoints`, read with
   `trump` — the suit itself for the trump slide, any other suit otherwise.
   ────────────────────────────────────────────────────────────────────── */

export interface StrengthConfig {
    suit: Suit
    /** The suit read as trump for strength and points. */
    trump: Suit
    /** i18n key of the one line above the row. */
    text: string
}

export default function StrengthShow({ config, reducedMotion, cardSize }: {
    config: StrengthConfig
    reducedMotion: boolean
    cardSize: CardSize
}) {
    const { t } = useTranslation()
    const { rankParams } = useCardNames()
    const { suit, trump } = config

    const order = useMemo<Card[]>(
        () => RANKS.map((rank) => makeCard(rank, suit)).sort((a, b) => cardStrength(b, trump) - cardStrength(a, trump)),
        [suit, trump],
    )
    const points = useMemo(() => {
        const out: Record<string, number> = {}
        for (const card of order) out[card] = cardPoints(card, trump)
        return out
    }, [order, trump])
    const params = {
        ...rankParams,
        jackPoints: points[makeCard("J", suit)] ?? 0,
        ninePoints: points[makeCard("9", suit)] ?? 0,
        acePoints: points[makeCard("A", suit)] ?? 0,
        tenPoints: points[makeCard("10", suit)] ?? 0,
    }

    return (
        <VStack gap={{ base: "3", md: "4" }} align="stretch">
            <Text textAlign="center" color="fg.muted" fontSize={{ base: "sm", md: "md" }}>{t(config.text, params)}</Text>
            {suit === trump ? (
                <TrumpChip trump={trump} />
            ) : (
                <Text textAlign="center" fontSize="xs" color="fg.subtle" textTransform="uppercase" letterSpacing="wider">
                    {t("game.learn.strongestFirst")}
                </Text>
            )}
            <StrengthRow order={order} points={points} size={cardSize} reducedMotion={reducedMotion} ariaLabel={t("game.learn.strongestFirst")} />
        </VStack>
    )
}
