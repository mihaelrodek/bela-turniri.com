import { useEffect, useMemo, useState } from "react"
import { Box, Button, chakra, HStack, SimpleGrid, Text, VStack } from "@chakra-ui/react"
import { FiCheck, FiShuffle } from "react-icons/fi"
import { keyframes } from "@emotion/react"

import { useTranslation } from "../../../i18n"
import { usePrefersReducedMotion } from "../../../game/hooks/usePrefersReducedMotion"
import type { PairShort } from "../../../types/pairs"
import { groupLabel, shuffleIntoGroups } from "../../../utils/groupStage"

/* "Ždrijeb grupa" (2026-12-12, owner): who plays in which group, before the
   first matchday exists. The board opens on the random draw the server made
   at start; the organiser may leave it, draw again ("Izvuci nasumično"), or
   move pairs by hand — drag a pair onto another group with a mouse, or tap
   the pair and then the group on a touch screen (one gesture set for both:
   a tap always works). "Potvrdi grupe" stores the groups and draws the
   first matchday; every later one follows by itself.

   Nothing is saved until the confirm: the board is local state, re-seeded
   from the server's groups whenever the set of pairs changes.

   "Izvuci nasumično" is shown as a draw (2026-12-12, owner): the groups
   empty, then the pairs come out one at a time — the name in the drum, then
   its chip dropping into the group, A, B, C … in turn, the order a real draw
   from a hat fills groups in. The result is decided before the first frame;
   the animation only reveals it, so it can be skipped (and is, with reduced
   motion) without changing anything. About 2.5 s whatever the pair count. */

/* Module scope, one iteration each (game/DESIGN.md: nested `@keyframes` in a
   `css` prop do not always register). */
const CHIP_IN = keyframes({
    from: { opacity: 0, transform: "translate3d(0, -14px, 0) scale(0.88)" },
    to: { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
})
const DRUM_IN = keyframes({
    from: { opacity: 0, transform: "translate3d(0, 6px, 0)" },
    to: { opacity: 1, transform: "translate3d(0, 0, 0)" },
})

/** The whole draw takes about this long; one pair never faster / slower than the bounds. */
const DRAW_TOTAL_MS = 2500
const DRAW_STEP_MIN_MS = 70
const DRAW_STEP_MAX_MS = 260

export type GroupAssignment = { pairId: number; groupNo: number }

export default function GroupDrawBoard({ pairs, groupCount, advance, busy, onConfirm }: {
    /** The pairs in play (with their server-side group). */
    pairs: PairShort[]
    groupCount: number
    /** How many pairs of each group go through — a group may not be smaller. */
    advance: number
    busy: boolean
    onConfirm: (assignments: GroupAssignment[]) => void
}) {
    const { t: tr } = useTranslation()

    const inPlay = useMemo(
        () => pairs.filter((p): p is PairShort & { id: number } =>
            typeof p.id === "number" && p.id > 0 && !p.isEliminated && !p.pendingApproval),
        [pairs],
    )
    // Re-seed when a pair comes or goes, not on every poll of the same list.
    const seedKey = inPlay.map((p) => `${p.id}:${p.groupNo ?? "-"}`).join(",")
    const [groupOf, setGroupOf] = useState<Map<number, number>>(new Map())
    const [selected, setSelected] = useState<number | null>(null)
    const [dragOver, setDragOver] = useState<number | null>(null)
    /** The pair last moved by hand: its chip settles into the new group. */
    const [moved, setMoved] = useState<number | null>(null)
    /** A draw being shown: `order` = the pairs in the order they come out, `shown` = how many are out. */
    const [draw, setDraw] = useState<{ order: number[]; shown: number } | null>(null)
    const reducedMotion = usePrefersReducedMotion()

    useEffect(() => {
        const ids = inPlay.map((p) => p.id)
        const known = inPlay.every((p) => p.groupNo != null && p.groupNo < groupCount)
        setGroupOf(known
            ? new Map(inPlay.map((p) => [p.id, p.groupNo as number]))
            : shuffleIntoGroups(ids, groupCount))
        setSelected(null)
        // eslint-disable-next-line react-hooks/exhaustive-deps -- seedKey stands for inPlay
    }, [seedKey, groupCount])

    // One pair out per step; a short hold on the full board, then done.
    useEffect(() => {
        if (!draw) return
        const done = draw.shown >= draw.order.length
        const step = Math.min(DRAW_STEP_MAX_MS, Math.max(DRAW_STEP_MIN_MS, DRAW_TOTAL_MS / Math.max(1, draw.order.length)))
        const timer = window.setTimeout(
            () => setDraw((d) => (!d || done ? null : { ...d, shown: d.shown + 1 })),
            done ? 400 : step,
        )
        return () => window.clearTimeout(timer)
    }, [draw])

    const drawing = draw != null
    const lastOut = draw && draw.shown > 0 ? draw.order[draw.shown - 1] : null

    const groups = useMemo(() => {
        const waiting = draw ? new Set(draw.order.slice(draw.shown)) : null
        const position = draw ? new Map(draw.order.map((id, i) => [id, i])) : null
        const out: (PairShort & { id: number })[][] = Array.from({ length: groupCount }, () => [])
        for (const p of inPlay) {
            const g = groupOf.get(p.id)
            if (g != null && g < groupCount && !waiting?.has(p.id)) out[g].push(p)
        }
        // While the draw runs a group fills in the order its pairs came out.
        if (position) for (const g of out) g.sort((a, b) => (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0))
        return out
    }, [inPlay, groupOf, groupCount, draw])

    const startDraw = () => {
        const next = shuffleIntoGroups(inPlay.map((p) => p.id), groupCount)
        setGroupOf(next)
        setSelected(null)
        // Map order = the order the shuffle dealt the pairs in.
        setDraw(reducedMotion || next.size === 0 ? null : { order: [...next.keys()], shown: 0 })
    }

    const minSize = Math.max(2, advance)
    const tooSmall = !drawing && groups.some((g) => g.length < minSize)
    const unplaced = inPlay.some((p) => !groupOf.has(p.id))

    const move = (pairId: number, groupNo: number) => {
        setGroupOf((prev) => new Map(prev).set(pairId, groupNo))
        setSelected(null)
        setMoved(pairId)
    }

    const selectedPair = selected == null ? null : inPlay.find((p) => p.id === selected) ?? null
    const locked = busy || drawing
    const lastOutPair = lastOut == null ? null : inPlay.find((p) => p.id === lastOut) ?? null

    const chipMotion = (id: number) => {
        // The draw's chips drop in; a chip moved by hand only settles (≤ 160 ms).
        if (drawing) return `${CHIP_IN} 260ms cubic-bezier(0.2, 0.9, 0.3, 1.2)`
        if (moved === id) return `${CHIP_IN} 160ms ease-out`
        return undefined
    }

    return (
        <Box as="section" aria-busy={drawing}>
            <HStack gap="3" mb="3" align="flex-start" justify="space-between" wrap="wrap">
                <Box minW="0" flex="1 1 16rem">
                    <Text textStyle="heading" fontSize="lg">{tr("tournament.groups.draw.title")}</Text>
                    <Text fontSize="sm" color="fg.muted">{tr("tournament.groups.draw.hint")}</Text>
                </Box>
                <Button size="sm" variant="outline" disabled={locked} onClick={startDraw}>
                    <FiShuffle /> {tr("tournament.groups.draw.shuffle")}
                </Button>
            </HStack>

            {/* The drum: who just came out, and how far the draw is. A tap skips to the end. */}
            {draw && (
                <chakra.button
                    type="button"
                    onClick={() => setDraw(null)}
                    aria-label={tr("tournament.drawReveal.skip")}
                    display="flex"
                    w="100%"
                    alignItems="center"
                    justifyContent="space-between"
                    gap="3"
                    mb="3"
                    px="3"
                    minH="52px"
                    rounded="l2"
                    bg="brand.subtle"
                    color="brand.fg"
                    cursor="pointer"
                >
                    <Text
                        key={lastOut ?? "start"}
                        fontWeight="bold"
                        truncate
                        minW="0"
                        css={{ animation: `${DRUM_IN} 160ms ease-out`, "@media (prefers-reduced-motion: reduce)": { animation: "none" } }}
                    >
                        {lastOutPair && lastOut != null
                            ? tr("tournament.groups.draw.drawnInto", {
                                pair: lastOutPair.name,
                                group: tr("tournament.groups.groupName", { name: groupLabel(groupOf.get(lastOut) ?? 0) }),
                            })
                            : tr("tournament.groups.draw.drawing")}
                    </Text>
                    <Text fontFamily="mono" fontVariantNumeric="tabular-nums" flexShrink={0}>
                        {draw.shown}/{draw.order.length}
                    </Text>
                </chakra.button>
            )}

            <SimpleGrid columns={{ base: 1, sm: 2, xl: Math.min(4, groupCount) }} gap="3">
                {groups.map((members, g) => {
                    const isTarget = selectedPair != null && groupOf.get(selectedPair.id) !== g
                    const short = !drawing && members.length < minSize
                    const over = dragOver === g
                    return (
                        <Box
                            key={g}
                            borderWidth="1px"
                            borderStyle={over || isTarget ? "dashed" : "solid"}
                            borderColor={over || isTarget ? "brand.solid" : short ? "border.error" : "border.subtle"}
                            rounded="l3"
                            bg={over ? "brand.subtle" : "bg.panel"}
                            p="2.5"
                            transition="background-color 120ms ease-out, border-color 120ms ease-out"
                            onDragOver={(e) => { e.preventDefault(); setDragOver(g) }}
                            onDragLeave={() => setDragOver((cur) => (cur === g ? null : cur))}
                            onDrop={(e) => {
                                e.preventDefault()
                                setDragOver(null)
                                const id = Number(e.dataTransfer.getData("text/plain"))
                                if (Number.isFinite(id) && id > 0) move(id, g)
                            }}
                        >
                            <HStack justify="space-between" align="baseline" px="1" mb="2">
                                <Text textStyle="heading" fontSize="md">
                                    {tr("tournament.groups.groupName", { name: groupLabel(g) })}
                                </Text>
                                <Text fontFamily="mono" fontVariantNumeric="tabular-nums" fontSize="sm" color={short ? "fg.error" : "fg.muted"}>
                                    {members.length}
                                </Text>
                            </HStack>
                            <VStack align="stretch" gap="1.5" minH="44px">
                                {members.map((p) => {
                                    const on = selected === p.id || (drawing && lastOut === p.id)
                                    return (
                                        <chakra.button
                                            key={p.id}
                                            type="button"
                                            draggable={!locked}
                                            disabled={locked}
                                            aria-pressed={on}
                                            onClick={() => setSelected(on ? null : p.id)}
                                            onDragStart={(e) => {
                                                e.dataTransfer.setData("text/plain", String(p.id))
                                                e.dataTransfer.effectAllowed = "move"
                                            }}
                                            // Mounted as it comes out of the drum (or lands in its
                                            // new group), so the animation plays once per arrival.
                                            css={{
                                                animation: chipMotion(p.id),
                                                "@media (prefers-reduced-motion: reduce)": { animation: "none" },
                                            }}
                                            textAlign="left"
                                            px="3"
                                            minH="44px"
                                            rounded="l2"
                                            bg={on ? "brand.subtle" : "bg.muted"}
                                            color={on ? "brand.fg" : "fg.ink"}
                                            fontWeight={on ? "semibold" : "normal"}
                                            outline={on ? "2px solid" : "none"}
                                            outlineColor="brand.solid"
                                            outlineOffset="-2px"
                                            cursor={locked ? "default" : "grab"}
                                            transition="background-color 120ms ease-out"
                                            _hover={{ bg: on ? "brand.subtle" : "bg.emphasized" }}
                                            _disabled={{ opacity: 1 }}
                                        >
                                            <Text truncate>{p.name}</Text>
                                        </chakra.button>
                                    )
                                })}
                            </VStack>
                            {isTarget && (
                                <Button
                                    mt="2"
                                    size="sm"
                                    variant="outline"
                                    colorPalette="brand"
                                    w="100%"
                                    disabled={locked}
                                    onClick={() => move(selectedPair.id, g)}
                                >
                                    {tr("tournament.groups.draw.moveHere")}
                                </Button>
                            )}
                        </Box>
                    )
                })}
            </SimpleGrid>

            <HStack mt="3" gap="3" align="center" justify="space-between" wrap="wrap">
                <Text flex="1 1 16rem" minW="0" fontSize="sm" color={tooSmall ? "fg.error" : "fg.muted"} aria-live="polite">
                    {selectedPair
                        ? tr("tournament.groups.draw.selected", { pair: selectedPair.name })
                        : tooSmall
                            ? tr("tournament.groups.draw.tooSmall", { n: minSize })
                            : tr("tournament.groups.draw.autoNote")}
                </Text>
                <Button
                    size="md"
                    colorPalette="brand"
                    loading={busy}
                    disabled={locked || tooSmall || unplaced}
                    onClick={() => onConfirm(inPlay.map((p) => ({ pairId: p.id, groupNo: groupOf.get(p.id) as number })))}
                >
                    <FiCheck /> {tr("tournament.groups.draw.confirm")}
                </Button>
            </HStack>
        </Box>
    )
}
