import { Box, Card, Heading, HStack, SimpleGrid, Skeleton, Text, VStack } from "@chakra-ui/react"
import { FiAlertCircle } from "react-icons/fi"
import { useQuery } from "@tanstack/react-query"
import { fetchMyGameReliability, fetchMyGameStats, fetchMyGameStatsDetails, type GameStatCategory, type GameStatsDto } from "../../api/userMe"
import GameStatsDetails from "./GameStatsDetails"
import { useAuth } from "../../auth/authContextValue"
import { useTranslation, usePlural } from "../../i18n"
import { qk } from "../../queryClient"
import { formatDateLong } from "../../utils/format"
import { TABLET, useTablet } from "../../utils/tablet"

/**
 * Game statistics card — displays bela online game results for the profile owner.
 * Shows global stats (games, wins, losses, win rate) and per-category breakdown
 * for target scores actually present in the data.
 */
export function GameStatsCard() {
    const { user } = useAuth()
    const { t } = useTranslation()
    const plural = usePlural()
    const tablet = useTablet()

    const { data: stats, isLoading, error } = useQuery({
        queryKey: qk.gameStats,
        queryFn: fetchMyGameStats,
        enabled: !!user,
        staleTime: 5 * 60_000,
    })
    // The bela.fun-style detail (2026-10-28): optional on purpose — an older
    // backend without the endpoint just leaves the card as it was.
    const { data: details } = useQuery({
        queryKey: qk.gameStatsDetails,
        queryFn: fetchMyGameStatsDetails,
        enabled: !!user,
        staleTime: 5 * 60_000,
        retry: false,
    })
    const { data: reliability } = useQuery({
        queryKey: qk.gameReliability,
        queryFn: fetchMyGameReliability,
        enabled: !!user,
        staleTime: 5 * 60_000,
    })

    if (isLoading) {
        return (
            <Card.Root variant="outline" rounded="l3" /* was xl */ borderColor="border.emphasized" shadow="sm">
                <Card.Body p={{ base: "4", md: "5" }}>
                    <VStack align="stretch" gap="3">
                        <Skeleton h="24px" w="200px" rounded="l2" /* was md */ />
                        <Skeleton h="60px" rounded="l2" /* was md */ />
                        <Skeleton h="40px" rounded="l2" /* was md */ />
                    </VStack>
                </Card.Body>
            </Card.Root>
        )
    }

    if (error || !stats) {
        return (
            <Card.Root variant="outline" rounded="l3" /* was xl */ borderColor="border.emphasized" shadow="sm">
                <Card.Body p={{ base: "4", md: "5" }}>
                    <VStack align="stretch" gap="3">
                        <Heading textStyle="heading" fontSize="lg" /* was size="md" */>{t("profile.gameStats.title")}</Heading>
                        <HStack gap="3" align="center" color="fg.muted" fontSize="sm">
                            <FiAlertCircle size={16} />
                            <Text>{t("profile.gameStats.loadFailed")}</Text>
                        </HStack>
                    </VStack>
                </Card.Body>
            </Card.Root>
        )
    }

    // Period start line and the previous period's block (2027 statistics
    // reset). Both optional: an older backend omits `since` and `legacy`.
    const sinceLine = stats.since
        ? <Text fontSize="xs" color="fg.muted">{t("profile.gameStats.since", { date: formatDateLong(stats.since) })}</Text>
        : null
    const legacyBlock = stats.legacy && stats.legacy.global.games > 0
        ? <LegacyStatsBlock legacy={stats.legacy} plural={plural} t={t} />
        : null

    // Empty state: no games played yet
    // Bot games are practice and live outside `stats.global` (§8.1), so a
    // player who has only played bots still gets the detailed half.
    if (stats.global.games === 0 && !(details && details.vsBots.games > 0)) {
        return (
            <Card.Root variant="outline" rounded="l3" /* was xl */ borderColor="border.emphasized" shadow="sm">
                <Card.Body p={{ base: "4", md: "5" }}>
                    <VStack align="stretch" gap="3">
                        <Heading textStyle="heading" fontSize="lg" /* was size="md" */>{t("profile.gameStats.title")}</Heading>
                        {sinceLine}
                        <Box
                            borderWidth="1px"
                            borderColor="border.emphasized"
                            borderStyle="dashed"
                            rounded="l2" /* was md */
                            py="6"
                            px="4"
                            textAlign="center"
                        >
                            <Text color="fg.muted" fontSize="sm">
                                {t("profile.gameStats.emptyNoGames")}
                            </Text>
                        </Box>
                        {legacyBlock}
                    </VStack>
                </Card.Body>
            </Card.Root>
        )
    }

    const categories = (
        <CategoryGrid byTargetScore={stats.byTargetScore} compact={!!details} plural={plural} t={t} />
    )
    // 2026-10-29, owner: on a tablet the discipline cards move beside the
    // activity calendar (GameStatsDetails `aside`).
    const sideCategories = tablet && !!details

    return (
        <Card.Root variant="outline" rounded="l3" /* was xl */ borderColor="border.emphasized" shadow="sm">
            <Card.Body p={{ base: "4", md: "5" }}>
                <VStack align="stretch" gap="4">
                    <Heading textStyle="heading" fontSize="lg" /* was size="md" */>{t("profile.gameStats.title")}</Heading>
                    {sinceLine}

                    {details
                        ? <GameStatsDetails details={details} aside={sideCategories ? categories : undefined} />
                        : <GlobalStatsRow stats={stats.global} plural={plural} t={t} />}

                    {reliability && (
                        <VStack align="stretch" gap="1">
                            <HStack gap="4" wrap="wrap">
                                <StatTile
                                    label={t("profile.gameStats.karma")}
                                    value={`${reliability.karma}/${reliability.maxKarma}`}
                                    accent={reliability.karma < reliability.maxKarma ? "orange" : "teal"}
                                />
                                {/* Lifetime count — the "lifetime line" from the
                                    karma redesign (KARMA-CONTRACT.md), already a
                                    label + bare number like every other tile
                                    here, so it needs no plural family. */}
                                <StatTile label={t("profile.gameStats.abandons")} value={reliability.abandons} />
                            </HStack>
                            {/* Rolling-window line (2026-09-21 karma redesign) —
                                same "X od Y u zadnjih Z dana" the room's karma
                                popover shows, mirrored here under `profile.*`
                                because this page never loads the `game` lazy
                                namespace. Optional-chained: an older backend
                                that hasn't shipped `recentAbandons`/`recentGames`/
                                `windowDays` yet just skips this line rather than
                                rendering `undefined`. */}
                            {reliability.recentAbandons != null && reliability.recentGames != null && reliability.windowDays != null && (
                                <Text fontSize="xs" color="fg.muted">
                                    {reliability.recentAbandons > 0
                                        ? t("profile.gameStats.abandonedLine", {
                                            abandoned: reliability.recentAbandons,
                                            games: plural("profile.gameStats.gamesOf", reliability.recentAbandons + reliability.recentGames),
                                            window: plural("profile.gameStats.lastDays", reliability.windowDays),
                                        })
                                        : t("profile.gameStats.noAbandonsLine", {
                                            window: plural("profile.gameStats.lastDays", reliability.windowDays),
                                        })}
                                </Text>
                            )}
                            {/* The rule in one line: a number nobody can explain
                                is the reason this was reworked (2026-09-20). */}
                            <Text fontSize="xs" color="fg.muted">
                                {t("profile.gameStats.karmaHint", {
                                    max: reliability.maxKarma,
                                    window: plural("profile.gameStats.daysDuration", reliability.windowDays ?? 30),
                                })}
                            </Text>
                        </VStack>
                    )}

                    {!sideCategories && categories}
                    {legacyBlock}
                </VStack>
            </Card.Body>
        </Card.Root>
    )
}

/**
 * "Stara statistika" — the statistics before 1 Jan 2027, same markup as the
 * current totals (global row + discipline grid), under a divider.
 */
function LegacyStatsBlock({
    legacy,
    plural,
    t,
}: {
    legacy: NonNullable<GameStatsDto["legacy"]>
    plural: (baseKey: string, n: number, params?: Record<string, string | number>) => string
    t: (key: string, params?: Record<string, string | number>) => string
}) {
    return (
        <VStack align="stretch" gap="3" pt="4" borderTopWidth="1px" borderColor="border.subtle">
            <VStack align="stretch" gap="0.5">
                <Heading textStyle="heading" fontSize="md">{t("profile.gameStats.legacy.title")}</Heading>
                <Text fontSize="xs" color="fg.muted">{t("profile.gameStats.legacy.until", { date: formatDateLong(legacy.until) })}</Text>
            </VStack>
            <GlobalStatsRow stats={legacy.global} plural={plural} t={t} />
            <CategoryGrid byTargetScore={legacy.byTargetScore} compact={false} plural={plural} t={t} />
        </VStack>
    )
}

/**
 * Per discipline (163 / 501 / 701 / 1001) — a small card each, the rate as a
 * headline with a meter, like the cards above (2026-10-28, owner: "bolje
 * prikaži"). Renders nothing when there is no discipline data.
 */
function CategoryGrid({
    byTargetScore,
    compact,
    plural,
    t,
}: {
    byTargetScore?: Partial<Record<"163" | "501" | "701" | "1001", GameStatCategory>> | Record<string, GameStatCategory>
    compact: boolean
    plural: (baseKey: string, n: number, params?: Record<string, string | number>) => string
    t: (key: string, params?: Record<string, string | number>) => string
}) {
    if (!byTargetScore || Object.keys(byTargetScore).length === 0) return null
    return (
        <VStack align="stretch" gap="2">
            <Text fontSize="sm" fontWeight="semibold">{t("profile.gameStats.byCategory")}</Text>
            <SimpleGrid columns={{ base: 2, md: 4 }} gap="3" css={compact ? { [TABLET]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" } } : undefined}>
                {(["163", "501", "701", "1001"] as const).map((score) => {
                    const category = byTargetScore[score]
                    if (!category) return null
                    return <CategoryRow key={score} targetScore={score} stats={category} plural={plural} t={t} />
                })}
            </SimpleGrid>
        </VStack>
    )
}

/**
 * Global stats display row showing games, wins, losses, and win rate.
 */
function GlobalStatsRow({
    stats,
    plural,
    t,
}: {
    stats: { games: number; wins: number; losses: number; winRate: number }
    plural: (baseKey: string, n: number, params?: Record<string, string | number>) => string
    t: (key: string) => string
}) {
    const winRatePercent = (stats.winRate * 100).toFixed(1)

    return (
        <HStack gap="4" wrap="wrap">
            <StatTile
                label={plural("profile.gameStats.games", stats.games)}
                value={stats.games}
            />
            <StatTile
                label={plural("profile.gameStats.wins", stats.wins)}
                value={stats.wins}
                accent="teal"
            />
            <StatTile
                label={plural("profile.gameStats.losses", stats.losses)}
                value={stats.losses}
            />
            <StatTile
                label={t("profile.gameStats.winRate")}
                value={`${winRatePercent}%`}
            />
        </HStack>
    )
}

/** One discipline: name, win rate with a meter, wins out of games. */
function CategoryRow({
    targetScore,
    stats,
    plural,
    t,
}: {
    targetScore: "163" | "501" | "701" | "1001"
    stats: { games: number; wins: number; losses: number; winRate: number }
    plural: (baseKey: string, n: number, params?: Record<string, string | number>) => string
    t: (key: string, params?: Record<string, string | number>) => string
}) {
    const percent = Math.round(stats.winRate * 100)
    return (
        <Box bg="bg.subtle" rounded="l2" p="3" borderWidth="1px" borderColor="border.subtle" minW="0">
            <Text fontSize="xs" color="fg.muted" fontWeight="semibold">{t(`profile.gameStats.targetScore.${targetScore}`)}</Text>
            <Text fontSize="2xl" fontWeight="bold" fontFamily="mono" lineHeight="1.15" mt="0.5">{percent}%</Text>
            <Box h="5px" bg="bg.muted" rounded="full" mt="1.5" overflow="hidden" aria-hidden="true">
                <Box h="full" bg="brand.solid" rounded="full" style={{ width: `${percent}%` }} />
            </Box>
            <Text fontSize="xs" color="fg.muted" mt="1.5">
                {plural("profile.gameStats.categoryStats", stats.games, { wins: stats.wins })}
            </Text>
        </Box>
    )
}

/**
 * Individual stat tile component.
 */
function StatTile({
    label,
    value,
    accent,
}: {
    label: string
    value: string | number
    accent?: string
}) {
    return (
        <VStack gap="0.5" align="start" flex="1" minW="80px">
            <Text fontSize="xs" color="fg.muted" textTransform="uppercase" fontWeight="semibold">
                {label}
            </Text>
            <Text fontSize="lg" fontWeight="bold" color={accent ? `${accent}.fg` : "fg.emphasis"} fontFamily="mono" fontVariantNumeric="tabular-nums">
                {value}
            </Text>
        </VStack>
    )
}
