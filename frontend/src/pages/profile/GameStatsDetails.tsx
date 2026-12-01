import { Box, Flex, HStack, SimpleGrid, Text, VStack } from "@chakra-ui/react"
import { FiAward, FiCpu, FiLayers, FiUsers, FiZap } from "react-icons/fi"
import type { GameStatsDetailsDto } from "../../api/userMe"
import { usePlural, useTranslation } from "../../i18n"
import { formatDate } from "../../utils/format"
import ActivityCalendar from "./ActivityCalendar"
import { TABLET } from "../../utils/tablet"

/* ──────────────────────────────────────────────────────────────────────────
   GameStatsDetails — the bela.fun-style half of "Statistika igranja"
   (2026-10-28, owner).

   Kept strictly apart, like the backend keeps them (game/README.md §8.1):
     • "Protiv ljudi" — the ranked record, the only one with streaks and form;
     • "Protiv botova" — practice, shown so a solo player sees their games,
       but never mixed into the ranked rate or karma;
     • activity and deals — how much someone plays, every recorded game.

   Win rate is a headline number with a meter, not a ring: one value per
   card reads faster as a number. Activity is its own component
   (ActivityCalendar: month or year, paged with arrows).
   ────────────────────────────────────────────────────────────────────── */


function RateCard({ icon, title, hint, bucket }: {
    icon: React.ReactNode
    title: string
    hint: string
    bucket: GameStatsDetailsDto["vsHumans"]
}) {
    const plural = usePlural()
    const percent = Math.round(bucket.winRate * 100)
    return (
        <Box bg="bg.subtle" rounded="l2" p="3" borderWidth="1px" borderColor="border.subtle">
            <HStack gap="1.5" color="fg.muted" fontSize="xs" fontWeight="semibold" textTransform="uppercase" letterSpacing="wide">
                {icon}
                <Text>{title}</Text>
            </HStack>
            <Text fontSize="3xl" fontWeight="bold" fontFamily="mono" lineHeight="1.1" mt="1">
                {bucket.games === 0 ? "—" : `${percent}%`}
            </Text>
            <Box h="6px" bg="bg.muted" rounded="full" mt="2" overflow="hidden" aria-hidden="true">
                <Box h="full" bg="brand.solid" rounded="full" style={{ width: `${bucket.games === 0 ? 0 : percent}%` }} />
            </Box>
            <Text fontSize="xs" color="fg.muted" mt="1.5">
                {bucket.games === 0
                    ? hint
                    : `${plural("profile.gameStats.wins", bucket.wins)} · ${plural("profile.gameStats.games", bucket.games)}`}
            </Text>
        </Box>
    )
}

function Tile({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
    return (
        <Box bg="bg.subtle" rounded="l2" p="3" borderWidth="1px" borderColor="border.subtle" minW="0">
            <Box color="fg.muted" fontSize="md">{icon}</Box>
            <Text fontSize="2xl" fontWeight="bold" fontFamily="mono" lineHeight="1.15" mt="1">{value}</Text>
            <Text fontSize="xs" color="fg.muted">{label}</Text>
            {sub && <Text fontSize="xs" color="fg.subtle" truncate>{sub}</Text>}
        </Box>
    )
}

export default function GameStatsDetails({ details, aside }: { details: GameStatsDetailsDto; aside?: React.ReactNode }) {
    const { t } = useTranslation()
    const plural = usePlural()
    const big = details.biggestWin

    return (
        <VStack align="stretch" gap="4">
            <SimpleGrid columns={{ base: 1, sm: 2 }} gap="3" css={{ [TABLET]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" } }}>
                <RateCard icon={<FiUsers />} title={t("profile.gameStats.vsHumans")} hint={t("profile.gameStats.vsHumansHint")} bucket={details.vsHumans} />
                <RateCard icon={<FiCpu />} title={t("profile.gameStats.vsBots")} hint={t("profile.gameStats.vsBotsHint")} bucket={details.vsBots} />
            </SimpleGrid>

            <SimpleGrid columns={{ base: 2, md: 4 }} gap="3" css={{ [TABLET]: { gridTemplateColumns: "repeat(4, minmax(0, 1fr))" } }}>
                <Tile icon={<FiZap />} label={t("profile.gameStats.currentStreak")} value={String(details.currentStreak)} />
                <Tile icon={<FiAward />} label={t("profile.gameStats.bestStreak")} value={String(details.bestStreak)} />
                <Tile icon={<FiLayers />} label={t("profile.gameStats.dealsPlayed")} value={String(details.dealsPlayed)} />
                <Tile
                    icon={<FiAward />}
                    label={t("profile.gameStats.biggestWin")}
                    value={big ? `+${big.ourScore - big.theirScore}` : "—"}
                    sub={big ? `${big.ourScore} : ${big.theirScore} · ${formatDate(big.playedAt)}` : undefined}
                />
            </SimpleGrid>

            {details.recentForm.length > 0 && (
                <VStack align="stretch" gap="2">
                    <Text fontSize="sm" fontWeight="semibold">{t("profile.gameStats.recentForm")}</Text>
                    <HStack gap={{ base: "1", sm: "1.5" }} wrap="wrap" role="list" aria-label={t("profile.gameStats.recentForm")}>
                        {/* Oldest on the left, newest on the right — the way a
                            run is read. A letter in every dot, so the result
                            is never colour-only. */}
                        {[...details.recentForm].reverse().map((g) => {
                            const label = `${g.won ? t("profile.gameStats.formWin") : t("profile.gameStats.formLoss")} · ${formatDate(g.playedAt)} · ${g.targetScore}`
                            return (
                                <Flex
                                    key={g.playedAt}
                                    role="listitem"
                                    aria-label={label}
                                    title={label}
                                    // Small enough that all ten fit one row on a
                                    // 360 px phone (owner, 2026-10-28).
                                    w={{ base: "6", sm: "7" }}
                                    h={{ base: "6", sm: "7" }}
                                    flexShrink={0}
                                    rounded="full"
                                    align="center"
                                    justify="center"
                                    fontSize={{ base: "2xs", sm: "xs" }}
                                    fontWeight="bold"
                                    // Owner, 2026-10-28: a win green, a loss red.
                                    // The letter stays, so it is not colour-only.
                                    bg={g.won ? "brand.solid" : "red.solid"}
                                    color={g.won ? "brand.contrast" : "red.contrast"}
                                >
                                    {g.won ? t("profile.gameStats.formWinShort") : t("profile.gameStats.formLossShort")}
                                </Flex>
                            )
                        })}
                    </HStack>
                    <Text fontSize="xs" color="fg.muted">
                        {t("profile.gameStats.recentFormHint", {
                            games: plural("profile.gameStats.games", details.recentForm.length),
                        })}
                    </Text>
                </VStack>
            )}

            {/* 2026-10-29, owner: on a tablet the calendar (3fr) sits beside
                the discipline cards (2fr) the parent hands in as `aside`. */}
            <Box
                display="grid"
                gap="4"
                gridTemplateColumns="minmax(0, 1fr)"
                alignItems="start"
                css={{ [TABLET]: { gridTemplateColumns: aside ? "minmax(0, 3fr) minmax(0, 2fr)" : "minmax(0, 1fr)" } }}
            >
                <Box minW="0"><ActivityCalendar activity={details.activity} /></Box>
                {aside && <Box minW="0">{aside}</Box>}
            </Box>
        </VStack>
    )
}
