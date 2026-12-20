import { useLayoutEffect, useMemo, useRef } from "react"
import { Box, HStack, SimpleGrid, Text } from "@chakra-ui/react"

import { usePlural, useTranslation } from "../../../i18n"
import { usePrefersReducedMotion } from "../../../game/hooks/usePrefersReducedMotion"
import type { PairShort } from "../../../types/pairs"
import type { RoundLocal } from "../../../utils/tournamentMatch"
import { groupLabel, groupProgress, groupTables, withdrawnIds } from "../../../utils/groupStage"

/* The group tables of a "po grupama" tournament (2026-12-12), above the
   rounds. One panel per group, best pair first. Read-only: a table follows
   the results entered in the rounds below.

   Who goes through is marked by a felt bar on the row and a dashed cut under
   the last such place — by the place while the groups are played, and by
   what the server decided (`groupOut`) once the knockout is drawn, so a pair
   that left and gave its place to the next one reads correctly.

   One moment, one animation (DESIGN-PRINCIPLES §6): a result that changes
   the order makes the rows slide to their new places (FLIP, once, ~320 ms).
   The header's bar is the group's progress, in the progress colour. */

const COL = "34px"

/**
 * Rows that slide to their new place when the order changes. Returns the ref
 * to put on each row; `order` is the rows' identity in display order.
 */
function useSlideOnReorder(order: string, enabled: boolean) {
    const nodes = useRef(new Map<number, HTMLElement>())
    const tops = useRef(new Map<number, number>())

    useLayoutEffect(() => {
        const next = new Map<number, number>()
        nodes.current.forEach((el, id) => next.set(id, el.offsetTop))
        if (enabled) {
            nodes.current.forEach((el, id) => {
                const before = tops.current.get(id)
                const now = next.get(id)
                if (before == null || now == null || before === now || typeof el.animate !== "function") return
                el.animate(
                    [{ transform: `translateY(${before - now}px)` }, { transform: "translateY(0)" }],
                    { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
                )
            })
        }
        tops.current = next
    }, [order, enabled])

    return (id: number) => (el: HTMLElement | null) => {
        if (el) nodes.current.set(id, el)
        else nodes.current.delete(id)
    }
}

export default function GroupTables({ pairs, rounds, advance }: {
    pairs: PairShort[]
    rounds: RoundLocal[]
    /** How many pairs of each group go through. */
    advance: number
}) {
    const { t: tr } = useTranslation()
    const plural = usePlural()
    const reducedMotion = usePrefersReducedMotion()

    const withId = useMemo(
        () => pairs.filter((p): p is PairShort & { id: number } => typeof p.id === "number" && p.id > 0),
        [pairs],
    )
    const tables = useMemo(() => groupTables(withId, rounds), [withId, rounds])
    const byId = useMemo(() => new Map(withId.map((p) => [p.id, p])), [withId])
    const left = useMemo(() => withdrawnIds(withId), [withId])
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

    const rowRef = useSlideOnReorder(
        tables.map((g) => g.rows.map((r) => r.pairId).join(",")).join("|"),
        !reducedMotion,
    )

    if (tables.length === 0) return null

    return (
        <Box as="section">
            <HStack gap="2" mb="2.5" align="baseline" wrap="wrap">
                <Text textStyle="heading" fontSize="lg">{tr("tournament.groups.title")}</Text>
                <Text fontSize="sm" color="fg.muted">{plural("tournament.groups.advanceNote", advance, { n: advance })}</Text>
            </HStack>
            <SimpleGrid columns={{ base: 1, md: 2, xl: 3 }} gap="3">
                {tables.map((g) => {
                    const { played, total } = groupProgress(g, rounds, left)
                    // Places among the pairs still in the tournament.
                    let place = 0
                    const rows = g.rows.map((r) => {
                        const p = byId.get(r.pairId)
                        const left = !!p?.withdrawnAt
                        if (!left) place++
                        const through = knockoutDrawn ? !!p && !p.groupOut && !left : !left && place <= advance
                        return { r, p, left, through }
                    })
                    const lastThrough = rows.reduce((last, row, i) => (row.through ? i : last), -1)
                    return (
                        <Box
                            key={g.groupNo}
                            role="table"
                            aria-label={tr("tournament.groups.groupName", { name: groupLabel(g.groupNo) })}
                            position="relative"
                            borderWidth="1px"
                            borderColor="border.subtle"
                            rounded="l3"
                            bg="bg.panel"
                            overflow="hidden"
                        >
                            <HStack px="3" pt="2.5" pb="2" justify="space-between" align="baseline">
                                <Text textStyle="heading" fontSize="md">
                                    {tr("tournament.groups.groupName", { name: groupLabel(g.groupNo) })}
                                </Text>
                                <Text
                                    fontFamily="mono"
                                    fontSize="xs"
                                    fontVariantNumeric="tabular-nums"
                                    color="fg.muted"
                                    aria-label={tr("tournament.groups.playedOf", { played, total })}
                                >
                                    {played}/{total}
                                </Text>
                            </HStack>
                            <Box h="2px" bg="bg.muted" aria-hidden="true">
                                <Box
                                    h="100%"
                                    bg="brand.solid"
                                    w={total > 0 ? `${Math.round((played / total) * 100)}%` : "0%"}
                                    transition="width 400ms ease-out"
                                />
                            </Box>
                            <HStack role="row" px="3" py="1.5" gap="2" fontSize="xs" color="fg.muted">
                                <Box w="5" flexShrink={0} />
                                <Box flex="1" minW="0" />
                                <Text role="columnheader" w={COL} textAlign="center">{tr("tournament.groups.col.wins")}</Text>
                                <Text role="columnheader" w={COL} textAlign="center">{tr("tournament.groups.col.losses")}</Text>
                                {anyScores && (
                                    <Text role="columnheader" w="48px" textAlign="center">{tr("tournament.groups.col.diff")}</Text>
                                )}
                            </HStack>
                            {rows.map(({ r, p, left, through }, idx) => {
                                const diff = r.scored - r.conceded
                                // The cut: under the last place that goes through, when someone is below it.
                                const cutBelow = idx === lastThrough && idx < rows.length - 1
                                return (
                                    <HStack
                                        key={r.pairId}
                                        ref={rowRef(r.pairId)}
                                        role="row"
                                        px="3"
                                        py="2"
                                        gap="2"
                                        bg="bg.panel"
                                        borderTopWidth={idx === 0 ? "1px" : "0"}
                                        borderBottomWidth={idx === rows.length - 1 ? "0" : "1px"}
                                        borderBottomStyle={cutBelow ? "dashed" : "solid"}
                                        borderColor={cutBelow ? "border.emphasized" : "border.subtle"}
                                        borderTopColor="border.subtle"
                                        boxShadow={through ? "inset 3px 0 0 var(--chakra-colors-brand-solid)" : undefined}
                                    >
                                        <Text
                                            role="cell"
                                            w="5"
                                            flexShrink={0}
                                            fontFamily="mono"
                                            fontSize="sm"
                                            fontVariantNumeric="tabular-nums"
                                            color={through ? "brand.fg" : "fg.muted"}
                                            fontWeight={through ? "bold" : "normal"}
                                        >
                                            {idx + 1}
                                        </Text>
                                        <Text
                                            role="cell"
                                            flex="1"
                                            minW="0"
                                            truncate
                                            color={left ? "fg.muted" : "fg.ink"}
                                            fontWeight={through ? "semibold" : "normal"}
                                            textDecoration={left ? "line-through" : undefined}
                                        >
                                            {p?.name ?? nameFromMatches.get(r.pairId) ?? "—"}
                                        </Text>
                                        <Text role="cell" w={COL} textAlign="center" fontFamily="mono" fontVariantNumeric="tabular-nums" fontWeight="semibold" color={left ? "fg.muted" : "fg.ink"}>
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
                            })}
                        </Box>
                    )
                })}
            </SimpleGrid>
        </Box>
    )
}
