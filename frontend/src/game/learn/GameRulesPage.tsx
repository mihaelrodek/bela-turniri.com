import { useMemo, type ReactNode } from "react"
import { Box, Button, Heading, HStack, SimpleGrid, Text, VStack } from "@chakra-ui/react"
import { FiArrowLeft, FiBookOpen, FiChevronRight, FiPlay } from "react-icons/fi"
import { Link, useNavigate } from "react-router-dom"
import { cardPoints, findDeclarations, fullDeck } from "@bela/engine"
import type { Card, Rank, Suit } from "@bela/engine"
import { useTranslation } from "../../i18n"
import { useDocumentHead } from "../../hooks/useDocumentHead"
import { gameLearnPath, gameLobbyPath } from "../../site"
import { TABLET } from "../../utils/tablet"
import PlayingCard from "../components/PlayingCard"
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion"
import { LegalExample, type LegalPosition } from "./LegalViews"
import SeatCompass from "./SeatCompass"
import { useCardNames } from "./useCardNames"

/* ──────────────────────────────────────────────────────────────────────────
   GameRulesPage — "Pravila igre", the whole game on one page (2026-10-28,
   owner, after bela.fun shipped its /rules: "takva pravila ugradi i kod
   nas").

   The lessons (`/igra/ucenje`) TEACH, one idea at a time with tasks; this
   page is the REFERENCE a player comes back to: who plays first, what must
   be played, what every card and declaration is worth, how a deal is scored
   and how a game ends. Same order bela.fun uses, our rules (game/README.md
   §1), our wording.

   Nothing countable is typed in: card points are the engine's `cardPoints`,
   the 152 is the deck summed through it, declaration values are
   `findDeclarations` run on a sample, and the three "what may I play"
   pictures are `LegalExample` — the engine's `legalMoves` on a position. So
   if the rules ever change in the engine, this page changes with them.
   ────────────────────────────────────────────────────────────────────── */

const TRUMP: Suit = "HERC"
const PLAIN: Suit = "PIK"
/** Trump strength, strongest first (README §1.3). Points come from the engine. */
const TRUMP_ORDER: readonly Rank[] = ["J", "9", "A", "10", "K", "Q", "8", "7"]
const PLAIN_ORDER: readonly Rank[] = ["A", "10", "K", "Q", "J", "9", "8", "7"]
const LAST_TRICK = 10
const STIGLJA = 90
const BELA = 20

/** The three "what may I play" pictures, the same three bela.fun draws. */
const PLAY_EXAMPLES: readonly LegalPosition[] = [
    {
        rule: "game.learn.follow.rule.over",
        scenario: {
            trump: "TREF",
            trick: [{ seat: 2, card: "9HERC" }, { seat: 3, card: "KHERC" }],
            hand: ["7HERC", "10HERC", "AHERC", "JPIK", "8TREF"],
        },
    },
    {
        rule: "game.rulesPage.play.cutFollow",
        scenario: {
            trump: "TREF",
            trick: [{ seat: 2, card: "8HERC" }, { seat: 3, card: "7TREF" }],
            hand: ["7HERC", "AHERC", "KPIK", "9KARA"],
        },
    },
    {
        rule: "game.learn.follow.rule.trump",
        scenario: { trump: "TREF", trick: [{ seat: 3, card: "10HERC" }], hand: ["7TREF", "QTREF", "APIK", "KPIK", "9KARA"] },
    },
]

/** One sample per declaration; its value is whatever the engine finds in it. */
const DECLARATIONS: readonly { label: string; cards: readonly Card[] }[] = [
    { label: "game.learn.decl.value.seq3", cards: ["10HERC", "JHERC", "QHERC"] },
    { label: "game.learn.decl.value.seq4", cards: ["7PIK", "8PIK", "9PIK", "10PIK"] },
    { label: "game.learn.decl.value.seq5", cards: ["9KARA", "10KARA", "JKARA", "QKARA", "KKARA"] },
    { label: "game.learn.decl.value.four", cards: ["AHERC", "AKARA", "APIK", "ATREF"] },
    { label: "game.learn.decl.value.fourNines", cards: ["9HERC", "9KARA", "9PIK", "9TREF"] },
    { label: "game.learn.decl.value.fourJacks", cards: ["JHERC", "JKARA", "JPIK", "JTREF"] },
]

/** Belot: all eight cards of one suit, shown in the trump of the bela row. */
const BELOT_CARDS = (["7", "8", "9", "10", "J", "Q", "K", "A"] as const).map((rank) => `${rank}${TRUMP}` as Card)

function declarationValue(cards: readonly Card[]): number {
    return Math.max(0, ...findDeclarations(cards).map((d) => d.points))
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <VStack as="section" align="stretch" gap="3">
            <Heading as="h2" size="lg">{title}</Heading>
            {children}
        </VStack>
    )
}

/** Tablet: children side by side (2026-10-29, owner). Elsewhere it is
 *  transparent (`display: contents`), so the parent's stack keeps its gaps. */
function Pair({ children, cols = 2, gap = "8", align = "start" }: { children: ReactNode; cols?: number; gap?: string; align?: string }) {
    return (
        <Box
            css={{
                display: "contents",
                [TABLET]: {
                    display: "grid",
                    gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                    gap,
                    alignItems: align,
                },
            }}
        >
            {children}
        </Box>
    )
}

function Bullets({ items }: { items: string[] }) {
    return (
        <VStack as="ul" align="stretch" gap="1.5" ps="0" listStyleType="none">
            {items.map((text) => (
                <HStack as="li" key={text} align="start" gap="2">
                    <Box mt="0.55em" w="1.5" h="1.5" rounded="full" bg="brand.solid" flexShrink={0} />
                    <Text color="fg.muted">{text}</Text>
                </HStack>
            ))}
        </VStack>
    )
}

/** A raised panel for the pictures and tiles, the table's own surface. */
function Panel({ children, p = "4" }: { children: ReactNode; p?: string }) {
    return (
        <Box bg="bg.panel" borderWidth="1px" borderColor="border.subtle" rounded="l2" p={p} shadow="sm">
            {children}
        </Box>
    )
}

function Tile({ value, caption, wide }: { value: string; caption: string; wide?: boolean }) {
    return (
        <Box gridColumn={wide ? "1 / -1" : undefined} bg="bg.panel" borderWidth="1px" borderColor="border.subtle" rounded="l2" p="4" shadow="sm">
            <Text fontSize="3xl" fontWeight="bold" fontFamily="mono" lineHeight="1.1">{value}</Text>
            <Text fontSize="sm" color="fg.muted" mt="1">{caption}</Text>
        </Box>
    )
}

/** A few cards side by side, slightly overlapped, for a declaration row. */
/** `tight` packs a whole hand (the belot's eight) into a phone's width. */
function CardFan({ cards, tight = false }: { cards: readonly Card[]; tight?: boolean }) {
    return (
        <HStack gap="0" aria-hidden="true">
            {cards.map((card, i) => (
                <Box key={card} ms={i === 0 ? "0" : tight ? { base: "-7", sm: "-5" } : "-3"}>
                    <PlayingCard card={card} size="sm" disabled />
                </Box>
            ))}
        </HStack>
    )
}

export default function GameRulesPage() {
    const { t } = useTranslation()
    const navigate = useNavigate()
    const reducedMotion = usePrefersReducedMotion()
    const { cardName, rankName: rawRankName, rankParams } = useCardNames()
    // The dictionaries hold rank names in running-text case ("dečko"); as a
    // table label and in the strength order they start a phrase.
    const rankName = (rank: Rank) => {
        const name = rawRankName(rank)
        return name.charAt(0).toLocaleUpperCase() + name.slice(1)
    }

    useDocumentHead({ title: t("game.rulesPage.metaTitle"), description: t("game.rulesPage.metaDescription") })

    const cardTotal = useMemo(() => fullDeck().reduce((sum, card) => sum + cardPoints(card, TRUMP), 0), [])
    const dealTotal = cardTotal + LAST_TRICK
    const passWithout = Math.floor(dealTotal / 2) + 1
    const declarations = useMemo(
        () => DECLARATIONS.map((row) => ({ ...row, points: declarationValue(row.cards) })),
        [],
    )

    return (
        <Box maxW="680px" mx="auto" px={{ base: "4", md: "0" }} py={{ base: "4", md: "8" }} css={{ [TABLET]: { maxW: "1000px" } }}>
            <HStack mb="4" gap="2">
                <Button variant="ghost" size="sm" ms="-2" onClick={() => navigate(-1)}>
                    <FiArrowLeft /> {t("game.learn.back")}
                </Button>
            </HStack>
            <Heading as="h1" size="2xl" mb="6">{t("game.rulesPage.title")}</Heading>

            <VStack align="stretch" gap="9">
                <Section title={t("game.rulesPage.basics.title")}>
                    <VStack align="stretch" gap="3" css={{ [TABLET]: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "8", alignItems: "center" } }}>
                        <SeatCompass />
                        <Bullets items={[t("game.rulesPage.basics.players"), t("game.rulesPage.basics.goal")]} />
                    </VStack>
                </Section>

                <Pair>
                <Section title={t("game.rulesPage.bid.title")}>
                    <Bullets items={[t("game.rulesPage.bid.deal"), t("game.rulesPage.bid.mus"), t("game.rulesPage.bid.rest")]} />
                </Section>

                <Section title={t("game.rulesPage.play.title")}>
                    <Bullets
                        items={[
                            t("game.rulesPage.play.lead"),
                            t("game.rulesPage.play.win"),
                            t("game.learn.follow.rule.suit"),
                            t("game.learn.follow.rule.over"),
                            t("game.learn.follow.rule.trump"),
                            t("game.learn.follow.rule.overtrump"),
                            t("game.learn.follow.rule.free"),
                            t("game.rulesPage.play.partner"),
                        ]}
                    />
                </Section>
                </Pair>

                {/* Examples: on a phone they stay inside the play section's gap (-6 cancels the stack's 9). */}
                <VStack
                    align="stretch"
                    gap="3"
                    css={{ marginTop: "-24px", [TABLET]: { marginTop: "0" } }}
                >
                    <Text fontSize="sm" fontWeight="semibold" mt="1">{t("game.rulesPage.play.examples")}</Text>
                    <VStack align="stretch" gap="3" css={{ [TABLET]: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))" } }}>
                        {PLAY_EXAMPLES.map((position) => (
                            <Panel key={position.rule}>
                                <LegalExample position={position} size="sm" reducedMotion={reducedMotion} />
                            </Panel>
                        ))}
                    </VStack>
                </VStack>

                <Pair>

                <Section title={t("game.rulesPage.values.title")}>
                    <Panel p="3">
                        <Box as="table" w="full" css={{ borderCollapse: "collapse" }}>
                            <Box as="thead">
                                <Box as="tr">
                                    <Box as="th" />
                                    <Box as="th" textAlign="end" fontSize="sm" color="fg.muted" pb="2" px="2">{t("game.rulesPage.values.trump")}</Box>
                                    <Box as="th" textAlign="end" fontSize="sm" color="fg.muted" pb="2" px="2">{t("game.rulesPage.values.plain")}</Box>
                                </Box>
                            </Box>
                            <Box as="tbody">
                                {TRUMP_ORDER.map((rank) => {
                                    const card = `${rank}${TRUMP}` as Card
                                    return (
                                        <Box as="tr" key={rank} borderTopWidth="1px" borderColor="border.subtle">
                                            <Box as="td" py="1.5">
                                                <HStack gap="3">
                                                    <Box aria-hidden="true"><PlayingCard card={card} size="sm" disabled /></Box>
                                                    <Text fontWeight="semibold">{rankName(rank)}</Text>
                                                </HStack>
                                            </Box>
                                            <Box as="td" textAlign="end" px="2" fontFamily="mono" fontWeight="bold" fontSize="lg">
                                                {cardPoints(card, TRUMP)}
                                            </Box>
                                            <Box as="td" textAlign="end" px="2" fontFamily="mono" fontSize="lg" color="fg.muted">
                                                {cardPoints(`${rank}${PLAIN}` as Card, TRUMP)}
                                            </Box>
                                        </Box>
                                    )
                                })}
                            </Box>
                        </Box>
                    </Panel>
                    <Bullets
                        items={[
                            t("game.rulesPage.values.orderTrump", { order: TRUMP_ORDER.map(rankName).join(" › ") }),
                            t("game.rulesPage.values.orderPlain", { order: PLAIN_ORDER.map(rankName).join(" › ") }),
                        ]}
                    />
                </Section>

                <Section title={t("game.rulesPage.scoring.title")}>
                    <SimpleGrid columns={2} gap="3">
                        <Tile wide value={String(dealTotal)} caption={t("game.rulesPage.scoring.total", { cards: cardTotal, last: LAST_TRICK })} />
                        <Tile value={String(passWithout)} caption={t("game.rulesPage.scoring.pass")} />
                        <Tile value={`+${STIGLJA}`} caption={t("game.rulesPage.scoring.stiglja")} />
                    </SimpleGrid>
                    <Bullets items={[t("game.rulesPage.scoring.fall"), t("game.rulesPage.scoring.noRound")]} />
                </Section>
                </Pair>

                <Section title={t("game.learn.decl.title")}>
                    <Text color="fg.muted">{t("game.learn.decl.intro", rankParams)}</Text>
                    <Panel p="3">
                        <VStack align="stretch" gap="0">
                            {declarations.map((row, i) => (
                                <HStack
                                    key={row.label}
                                    justify="space-between"
                                    gap="3"
                                    py="2.5"
                                    borderTopWidth={i === 0 ? "0" : "1px"}
                                    borderColor="border.subtle"
                                    aria-label={`${t(row.label, rankParams)}: ${row.points}. ${row.cards.map(cardName).join(", ")}`}
                                >
                                    <VStack align="start" gap="1.5" minW="0">
                                        <Text fontWeight="semibold">{t(row.label, rankParams)}</Text>
                                        <CardFan cards={row.cards} />
                                    </VStack>
                                    <Text fontFamily="mono" fontWeight="bold" fontSize="xl" flexShrink={0}>+{row.points}</Text>
                                </HStack>
                            ))}
                            <HStack justify="space-between" gap="3" py="2.5" borderTopWidth="1px" borderColor="border.subtle">
                                <VStack align="start" gap="1.5" minW="0">
                                    <Text fontWeight="semibold">{t("game.learn.decl.value.bela", rankParams)}</Text>
                                    <CardFan cards={[`K${TRUMP}` as Card, `Q${TRUMP}` as Card]} />
                                </VStack>
                                <Text fontFamily="mono" fontWeight="bold" fontSize="xl" flexShrink={0}>+{BELA}</Text>
                            </HStack>
                            {/* Eight cards need the row's whole width on a
                                phone, so the value sits on the title line. */}
                            <VStack
                                align="stretch"
                                gap="1.5"
                                py="2.5"
                                borderTopWidth="1px"
                                borderColor="border.subtle"
                                aria-label={`${t("game.rulesPage.decl.belotRow")}: ${t("game.rulesPage.decl.belotValue")}. ${BELOT_CARDS.map(cardName).join(", ")}`}
                            >
                                <HStack justify="space-between" gap="3">
                                    <Text fontWeight="semibold">{t("game.rulesPage.decl.belotRow")}</Text>
                                    <Text fontWeight="bold" flexShrink={0}>{t("game.rulesPage.decl.belotValue")}</Text>
                                </HStack>
                                <CardFan cards={BELOT_CARDS} tight />
                            </VStack>
                        </VStack>
                    </Panel>
                    <Bullets
                        items={[
                            t("game.rulesPage.decl.only"),
                            t("game.rulesPage.decl.bela"),
                            t("game.rulesPage.decl.trick"),
                            t("game.rulesPage.decl.auto"),
                        ]}
                    />
                </Section>

                <Pair>
                <VStack align="stretch" gap="3" css={{ marginTop: "-20px", [TABLET]: { marginTop: "0" } }}>
                    <Text fontSize="sm" fontWeight="semibold" mt="1">{t("game.rulesPage.ties.title")}</Text>
                    <Bullets items={[t("game.rulesPage.ties.fourBeatsSeq"), t("game.rulesPage.ties.higher"), t("game.rulesPage.ties.order")]} />
                </VStack>

                <Section title={t("game.rulesPage.end.title")}>
                    <Bullets
                        items={[
                            t("game.rulesPage.end.prolaz"),
                            t("game.rulesPage.end.dosta"),
                            t("game.rulesPage.end.tie"),
                            t("game.rulesPage.end.belot"),
                            t("game.rulesPage.end.quick"),
                        ]}
                    />
                </Section>
                </Pair>

                <Button asChild variant="outline" h="auto" minH="56px" px="4" py="3" rounded="l2" justifyContent="space-between">
                    <Link to={gameLearnPath}>
                        <HStack gap="3" minW="0">
                            <FiBookOpen />
                            <Box textAlign="start" minW="0">
                                <Text fontWeight="semibold">{t("game.learn.settingsRow")}</Text>
                                <Text fontSize="sm" color="fg.muted" fontWeight="normal" whiteSpace="normal">{t("game.learn.settingsRowHint")}</Text>
                            </Box>
                        </HStack>
                        <FiChevronRight />
                    </Link>
                </Button>
            </VStack>

            {/* Back to the table from anywhere on the page, like bela.fun's
                "Igraj" bar. Sticky, not fixed: it rests at the end of the
                page and never covers the last section. */}
            <Box position="sticky" bottom="calc(var(--safe-bottom, 0px) + 12px)" mt="8" zIndex="1">
                <Button asChild colorPalette="brand" size="xl" w="full" shadow="lg">
                    <Link to={gameLobbyPath}><FiPlay /> {t("game.rulesPage.play.cta")}</Link>
                </Button>
            </Box>
        </Box>
    )
}
