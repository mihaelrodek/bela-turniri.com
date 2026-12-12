import { Fragment, useEffect, useMemo, useState } from "react"
import { Box, Button, chakra, HStack, SimpleGrid, Spinner, Text, VStack } from "@chakra-ui/react"
import { FiCheck, FiGitMerge, FiRotateCcw, FiShuffle } from "react-icons/fi"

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
            <Box borderWidth="1px" borderColor="border.emphasized" rounded="l3" bg="bg.panel" p="4">
                <Text color="fg.error" mb="3">{tr("tournament.knockout.loadFailed")}</Text>
                <Button size="sm" variant="outline" onClick={onCancel}>{tr("common.cancel")}</Button>
            </Box>
        )
    }
    if (!preview) {
        return (
            <HStack borderWidth="1px" borderColor="border.emphasized" rounded="l3" bg="bg.panel" p="4" gap="3">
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
                borderWidth="2px"
                borderStyle={q == null || over ? "dashed" : "solid"}
                borderColor={on || over ? "brand.solid" : "border.subtle"}
                bg={on || over ? "brand.subtle" : q == null ? "transparent" : "bg.panel"}
                color={q == null ? "fg.muted" : "fg.ink"}
                cursor={busy ? "default" : q == null ? "pointer" : "grab"}
                _hover={{ borderColor: on ? "brand.solid" : "border.emphasized" }}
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
                            bg="brand.subtle"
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
        <Box borderWidth="1px" borderColor="border.emphasized" rounded="l3" bg="bg.panel" p={{ base: "3", md: "4" }}>
            <HStack gap="2" mb="1" color="fg.muted">
                <FiGitMerge size={16} aria-hidden="true" />
                <Text fontWeight="semibold" color="fg.ink">{tr("tournament.knockout.title")}</Text>
            </HStack>
            <Text fontSize="sm" color="fg.muted" mb="3">{tr("tournament.knockout.hint")}</Text>

            <SimpleGrid columns={{ base: 1, md: seats.length > 1 ? 2 : 1 }} gap="3">
                {seats.map((_, i) => (i % 2 === 0 ? (
                    /* Two tables whose winners meet next: one box. */
                    <VStack key={i} align="stretch" gap="2" p="2" rounded="l2" bg="bg.muted">
                        {[i, i + 1].filter((table) => table < seats.length).map((table) => (
                            <Fragment key={table}>
                                <HStack gap="2" align="center">
                                    <Text
                                        flexShrink={0}
                                        w="14"
                                        fontSize="xs"
                                        fontWeight="semibold"
                                        color="fg.muted"
                                        textTransform="uppercase"
                                    >
                                        {tr("tournament.table", { n: table + 1 })}
                                    </Text>
                                    <Box
                                        flex="1"
                                        minW="0"
                                        display="grid"
                                        gridTemplateColumns={{ base: "1fr", sm: "1fr auto 1fr" }}
                                        gap="1.5"
                                        alignItems="center"
                                    >
                                        {slot({ table, side: 1 })}
                                        <Text display={{ base: "none", sm: "block" }} fontSize="xs" color="fg.muted">vs</Text>
                                        {slot({ table, side: 2 })}
                                    </Box>
                                </HStack>
                            </Fragment>
                        ))}
                    </VStack>
                ) : null))}
            </SimpleGrid>

            <Text fontSize="sm" mt="3" color="fg.muted" aria-live="polite" minH="1.5em">
                {selectedPair ? tr("tournament.knockout.selected", { pair: selectedPair.name }) : tr("tournament.knockout.nextNote")}
            </Text>

            <HStack mt="3" gap="2" wrap="wrap" justify="flex-end">
                <Button size="sm" variant="ghost" disabled={busy} onClick={onCancel}>
                    {tr("common.cancel")}
                </Button>
                <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => { setSeats(preview.pairs); setSelected(null) }}
                >
                    <FiRotateCcw /> {tr("tournament.knockout.proposed")}
                </Button>
                <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => { setSeats(randomKnockout(preview.qualifiers)); setSelected(null) }}
                >
                    <FiShuffle /> {tr("tournament.groups.draw.shuffle")}
                </Button>
                <Button
                    size="sm"
                    colorPalette="brand"
                    loading={busy}
                    disabled={busy || seats.length === 0}
                    onClick={() => onConfirm(seats.map((s) =>
                        (s.pair1Id != null ? s : { pair1Id: s.pair2Id, pair2Id: null })))}
                >
                    <FiCheck /> {tr("tournament.groups.startKnockout")}
                </Button>
            </HStack>
        </Box>
    )
}
