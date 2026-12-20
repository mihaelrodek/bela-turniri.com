import { useEffect, useMemo, useState } from "react"
import { Box, Button, chakra, HStack, SimpleGrid, Spinner, Text } from "@chakra-ui/react"
import { FiCheck, FiRotateCcw, FiShuffle } from "react-icons/fi"
import { keyframes } from "@emotion/react"

import { useTranslation } from "../../../i18n"
import { fetchKnockoutPreview } from "../../../api/round"
import type { KnockoutPreview, KnockoutSeat } from "../../../types/round"
import { randomKnockout, seedLabel, swapKnockoutSlots, type SeatSlot } from "../../../utils/groupStage"

/* "Raspored eliminacije" (2026-12-12, owner): who meets whom in round one of
   the knockout, decided before anything is drawn. The board opens on the
   system's bracket (A1 – B2 …); the organiser may keep it, draw at random
   ("Izvuci nasumično", same-group pairs kept apart where possible), or set it
   by hand — tap one place and then another to exchange them, or drag one
   onto the other. Every place shows the seed ("D2") next to the name.

   Table order is the bracket: the winners of tables 1 and 2 meet in the next
   round, 3 and 4 likewise — which is why the tables are drawn in twos.

   Nothing is stored until "Započni eliminaciju": the server checks the
   bracket against the tables as they are THEN (400 `KNOCKOUT_INVALID`), so a
   board left open over a corrected result cannot draw a stale bracket. */

/* A new draw is dealt onto the board: the places fill one after another,
   top to bottom (one moment, one animation; nothing with reduced motion). */
const SLOT_IN = keyframes({
    from: { opacity: 0, transform: "translate3d(0, -8px, 0) scale(0.94)" },
    to: { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
})
const SLOT_STAGGER_MS = 45

export default function KnockoutDrawBoard({ tournamentRef, busy, onCancel, onConfirm }: {
    tournamentRef: string
    busy: boolean
    onCancel: () => void
    onConfirm: (seats: KnockoutSeat[]) => void
}) {
    const { t: tr } = useTranslation()
    const [preview, setPreview] = useState<KnockoutPreview | null>(null)
    const [failed, setFailed] = useState(false)
    const [seats, setSeats] = useState<KnockoutSeat[]>([])
    const [selected, setSelected] = useState<SeatSlot | null>(null)
    const [dragOver, setDragOver] = useState<string | null>(null)
    /** Counts the draws dealt on the board; 0 = nothing to animate yet. */
    const [deal, setDeal] = useState(0)

    useEffect(() => {
        let alive = true
        setFailed(false)
        fetchKnockoutPreview(tournamentRef)
            .then((p) => {
                if (!alive) return
                setPreview(p)
                setSeats(p.pairs)
            })
            .catch(() => { if (alive) setFailed(true) })
        return () => { alive = false }
    }, [tournamentRef])

    const byId = useMemo(
        () => new Map((preview?.qualifiers ?? []).map((q) => [q.pairId, q])),
        [preview],
    )

    const slotKey = (s: SeatSlot) => `${s.table}:${s.side}`
    const idAt = (s: SeatSlot) => (s.side === 1 ? seats[s.table]?.pair1Id : seats[s.table]?.pair2Id) ?? null

    const exchange = (a: SeatSlot, b: SeatSlot) => {
        setSelected(null)
        if (slotKey(a) === slotKey(b)) return
        const next = swapKnockoutSlots(seats, a, b)
        if (next) setSeats(next)
    }

    if (failed) {
        return (
            <Box borderWidth="1px" borderColor="border.subtle" rounded="l3" bg="bg.panel" p="4">
                <Text color="fg.error" mb="3">{tr("tournament.knockout.loadFailed")}</Text>
                <Button size="sm" variant="outline" onClick={onCancel}>{tr("common.cancel")}</Button>
            </Box>
        )
    }
    if (!preview) {
        return (
            <HStack borderWidth="1px" borderColor="border.subtle" rounded="l3" bg="bg.panel" p="4" gap="3">
                <Spinner size="sm" />
                <Text color="fg.muted">{tr("tournament.knockout.loading")}</Text>
            </HStack>
        )
    }

    const selectedId = selected ? idAt(selected) : null
    const selectedPair = selectedId == null ? null : byId.get(selectedId) ?? null

    const slot = (s: SeatSlot) => {
        const id = idAt(s)
        const q = id == null ? null : byId.get(id) ?? null
        const key = slotKey(s)
        const on = selected != null && slotKey(selected) === key
        const over = dragOver === key
        return (
            <chakra.button
                // Remounted by a new draw, so the deal-in plays once per draw.
                key={`${deal}:${key}`}
                css={deal > 0 ? {
                    animation: `${SLOT_IN} 220ms cubic-bezier(0.2, 0.9, 0.3, 1.1) backwards`,
                    animationDelay: `${(s.table * 2 + s.side - 1) * SLOT_STAGGER_MS}ms`,
                    "@media (prefers-reduced-motion: reduce)": { animation: "none" },
                } : undefined}
                type="button"
                disabled={busy}
                draggable={!busy && q != null}
                aria-pressed={on}
                onClick={() => {
                    if (selected == null) {
                        // An empty place can only receive.
                        if (q != null) setSelected(s)
                    } else {
                        exchange(selected, s)
                    }
                }}
                onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", key)
                    e.dataTransfer.effectAllowed = "move"
                }}
                onDragOver={(e) => { e.preventDefault(); setDragOver(key) }}
                onDragLeave={() => setDragOver((cur) => (cur === key ? null : cur))}
                onDrop={(e) => {
                    e.preventDefault()
                    setDragOver(null)
                    const [table, side] = e.dataTransfer.getData("text/plain").split(":").map(Number)
                    if (Number.isInteger(table) && (side === 1 || side === 2)) exchange({ table, side }, s)
                }}
                display="flex"
                alignItems="center"
                gap="2"
                w="100%"
                minW="0"
                minH="44px"
                px="2.5"
                textAlign="left"
                rounded="l2"
                borderWidth={q == null ? "1px" : "0"}
                borderStyle="dashed"
                borderColor={over ? "brand.solid" : "border.emphasized"}
                bg={on || over ? "brand.subtle" : q == null ? "transparent" : "bg.muted"}
                color={q == null ? "fg.muted" : "fg.ink"}
                outline={on || over ? "2px solid" : "none"}
                outlineColor="brand.solid"
                outlineOffset="-2px"
                cursor={busy ? "default" : q == null ? "pointer" : "grab"}
                transition="background-color 120ms ease-out"
                _hover={{ bg: on || over ? "brand.subtle" : q == null ? "bg.muted" : "bg.emphasized" }}
                _disabled={{ opacity: 1 }}
            >
                {q ? (
                    <>
                        <Text
                            flexShrink={0}
                            fontFamily="mono"
                            fontSize="xs"
                            fontWeight="bold"
                            px="1.5"
                            py="0.5"
                            rounded="l1"
                            bg="bg.panel"
                            color="brand.fg"
                        >
                            {seedLabel(q)}
                        </Text>
                        <Text truncate fontWeight={on ? "semibold" : "normal"}>{q.name}</Text>
                    </>
                ) : (
                    <Text fontSize="sm">{tr("tournament.bracket.bye")}</Text>
                )}
            </chakra.button>
        )
    }

    return (
        <Box as="section">
            <HStack gap="3" mb="3" align="flex-start" justify="space-between" wrap="wrap">
                <Box minW="0" flex="1 1 16rem">
                    <Text textStyle="heading" fontSize="lg">{tr("tournament.knockout.title")}</Text>
                    <Text fontSize="sm" color="fg.muted">{tr("tournament.knockout.hint")}</Text>
                </Box>
                <HStack gap="2" wrap="wrap">
                    <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => { setSeats(preview.pairs); setSelected(null); setDeal((n) => n + 1) }}
                    >
                        <FiRotateCcw /> {tr("tournament.knockout.proposed")}
                    </Button>
                    <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => { setSeats(randomKnockout(preview.qualifiers)); setSelected(null); setDeal((n) => n + 1) }}
                    >
                        <FiShuffle /> {tr("tournament.groups.draw.shuffle")}
                    </Button>
                </HStack>
            </HStack>

            <SimpleGrid columns={{ base: 1, lg: seats.length > 2 ? 2 : 1 }} gap="3">
                {seats.map((_, i) => (i % 2 === 0 ? (
                    /* Two tables whose winners meet next: one panel, one hairline between them. */
                    <Box key={i} borderWidth="1px" borderColor="border.subtle" rounded="l3" bg="bg.panel" overflow="hidden">
                        {[i, i + 1].filter((table) => table < seats.length).map((table, row) => (
                            <HStack
                                key={table}
                                gap="2.5"
                                align="center"
                                px="2.5"
                                py="2.5"
                                borderTopWidth={row === 0 ? "0" : "1px"}
                                borderColor="border.subtle"
                            >
                                <Text
                                    flexShrink={0}
                                    w="6"
                                    textAlign="center"
                                    fontFamily="mono"
                                    fontVariantNumeric="tabular-nums"
                                    fontSize="sm"
                                    fontWeight="bold"
                                    color="fg.muted"
                                    aria-label={tr("tournament.table", { n: table + 1 })}
                                >
                                    {table + 1}
                                </Text>
                                <Box
                                    flex="1"
                                    minW="0"
                                    display="grid"
                                    gridTemplateColumns={{ base: "1fr", sm: "minmax(0, 1fr) auto minmax(0, 1fr)" }}
                                    gap="1.5"
                                    alignItems="center"
                                >
                                    {slot({ table, side: 1 })}
                                    <Text display={{ base: "none", sm: "block" }} fontSize="xs" color="fg.muted">vs</Text>
                                    {slot({ table, side: 2 })}
                                </Box>
                            </HStack>
                        ))}
                    </Box>
                ) : null))}
            </SimpleGrid>

            <HStack mt="3" gap="3" align="center" justify="space-between" wrap="wrap">
                <Text flex="1 1 16rem" minW="0" fontSize="sm" color="fg.muted" aria-live="polite">
                    {selectedPair ? tr("tournament.knockout.selected", { pair: selectedPair.name }) : tr("tournament.knockout.nextNote")}
                </Text>
                <HStack gap="2">
                    <Button size="md" variant="ghost" disabled={busy} onClick={onCancel}>
                        {tr("common.cancel")}
                    </Button>
                    <Button
                        size="md"
                        colorPalette="brand"
                        loading={busy}
                        disabled={busy || seats.length === 0}
                        onClick={() => onConfirm(seats.map((s) =>
                            (s.pair1Id != null ? s : { pair1Id: s.pair2Id, pair2Id: null })))}
                    >
                        <FiCheck /> {tr("tournament.groups.startKnockout")}
                    </Button>
                </HStack>
            </HStack>
        </Box>
    )
}
