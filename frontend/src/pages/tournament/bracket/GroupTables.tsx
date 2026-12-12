import { useMemo } from "react"
import { Box, HStack, SimpleGrid, Text } from "@chakra-ui/react"
import { FiGrid } from "react-icons/fi"

import { usePlural, useTranslation } from "../../../i18n"
import type { PairShort } from "../../../types/pairs"
import type { RoundLocal } from "../../../utils/tournamentMatch"
import { groupLabel, groupTables } from "../../../utils/groupStage"

/* The group tables of a "po grupama" tournament (2026-12-12), above the
   rounds. One card per group, best pair first; the places that go through
   are marked — by the place while the groups are played, and by what the
   server decided (`groupOut`) once the knockout is drawn, so a pair that
   left and gave its place to the next one reads correctly. Read-only: the
   table follows the results entered in the rounds below. */

const COL = "34px"

export default function GroupTables({ pairs, rounds, advance }: {
    pairs: PairShort[]
    rounds: RoundLocal[]
    /** How many pairs of each group go through. */
    advance: number
}) {
    const { t: tr } = useTranslation()
    const plural = usePlural()

    const withId = useMemo(
        () => pairs.filter((p): p is PairShort & { id: number } => typeof p.id === "number" && p.id > 0),
        [pairs],
    )
    const tables = useMemo(() => groupTables(withId, rounds), [withId, rounds])
    const byId = useMemo(() => new Map(withId.map((p) => [p.id, p])), [withId])
    // A hidden roster leaves visitors without the pair list; the matches
    // still carry the names (and the groups — see `groupTables`).
    const nameFromMatches = useMemo(() => {
        const names = new Map<number, string>()
        for (const r of rounds) {
            for (const m of r.matches) {
                if (m.pair1Id && m.pair1Name) names.set(m.pair1Id, m.pair1Name)
                if (m.pair2Id && m.pair2Name) names.set(m.pair2Id, m.pair2Name)
            }
        }
        return names
    }, [rounds])
    const knockoutDrawn = withId.some((p) => p.groupOut)
    const anyScores = tables.some((g) => g.rows.some((r) => r.scored > 0 || r.conceded > 0))

    if (tables.length === 0) return null

    return (
        <Box>
            <HStack gap="2" mb="2" color="fg.muted">
                <FiGrid size={16} aria-hidden="true" />
                <Text fontWeight="semibold" color="fg.ink">{tr("tournament.groups.title")}</Text>
                <Text fontSize="sm">· {plural("tournament.groups.advanceNote", advance, { n: advance })}</Text>
            </HStack>
            <SimpleGrid columns={{ base: 1, md: 2, xl: 3 }} gap="3">
                {tables.map((g) => (
                    <Box
                        key={g.groupNo}
                        role="table"
                        aria-label={tr("tournament.groups.groupName", { name: groupLabel(g.groupNo) })}
                        borderWidth="1px"
                        borderColor="border.subtle"
                        rounded="l3"
                        bg="bg.panel"
                        overflow="hidden"
                    >
                        <HStack role="row" px="3" py="2" gap="2" bg="bg.muted" fontSize="xs" color="fg.muted" fontWeight="semibold">
                            <Text role="columnheader" flex="1" minW="0" color="fg.ink" fontSize="sm">
                                {tr("tournament.groups.groupName", { name: groupLabel(g.groupNo) })}
                            </Text>
                            <Text role="columnheader" w={COL} textAlign="center">{tr("tournament.groups.col.wins")}</Text>
                            <Text role="columnheader" w={COL} textAlign="center">{tr("tournament.groups.col.losses")}</Text>
                            {anyScores && (
                                <Text role="columnheader" w="48px" textAlign="center">{tr("tournament.groups.col.diff")}</Text>
                            )}
                        </HStack>
                        {(() => {
                            // Places among the pairs still in the tournament.
                            let place = 0
                            return g.rows.map((r, idx) => {
                                const p = byId.get(r.pairId)
                                const left = !!p?.withdrawnAt
                                if (!left) place++
                                const through = knockoutDrawn ? !!p && !p.groupOut && !left : !left && place <= advance
                                const diff = r.scored - r.conceded
                                return (
                                    <HStack
                                        key={r.pairId}
                                        role="row"
                                        px="3"
                                        py="2"
                                        gap="2"
                                        borderTopWidth="1px"
                                        borderColor="border.subtle"
                                        bg={through ? "brand.subtle" : undefined}
                                        opacity={left ? 0.55 : 1}
                                    >
                                        <Text
                                            role="cell"
                                            w="5"
                                            flexShrink={0}
                                            fontFamily="mono"
                                            fontSize="sm"
                                            color={through ? "brand.fg" : "fg.muted"}
                                            fontWeight={through ? "bold" : "normal"}
                                        >
                                            {idx + 1}.
                                        </Text>
                                        <Text
                                            role="cell"
                                            flex="1"
                                            minW="0"
                                            truncate
                                            fontWeight={through ? "semibold" : "normal"}
                                            textDecoration={left ? "line-through" : undefined}
                                        >
                                            {p?.name ?? nameFromMatches.get(r.pairId) ?? "—"}
                                        </Text>
                                        <Text role="cell" w={COL} textAlign="center" fontFamily="mono" fontVariantNumeric="tabular-nums" fontWeight="semibold">
                                            {r.wins}
                                        </Text>
                                        <Text role="cell" w={COL} textAlign="center" fontFamily="mono" fontVariantNumeric="tabular-nums" color="fg.muted">
                                            {r.losses}
                                        </Text>
                                        {anyScores && (
                                            <Text role="cell" w="48px" textAlign="center" fontFamily="mono" fontVariantNumeric="tabular-nums" color="fg.muted">
                                                {diff > 0 ? `+${diff}` : diff}
                                            </Text>
                                        )}
                                    </HStack>
                                )
                            })
                        })()}
                    </Box>
                ))}
            </SimpleGrid>
        </Box>
    )
}
