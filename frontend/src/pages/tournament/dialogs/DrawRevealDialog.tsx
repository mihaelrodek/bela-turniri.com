import { useEffect, useMemo, useRef, useState } from "react"
import { Box, Button, Dialog, HStack, Portal, Text } from "@chakra-ui/react"
import { FiCheckCircle, FiShuffle } from "react-icons/fi"

import { useTranslation } from "../../../i18n"
import type { MatchDto, RoundDto } from "../../../types/round"
import { MATCH_KIND_KEY } from "../../../utils/bracketStage"
import { fsMetrics } from "../bracket/fullscreenSize"

/** How long the whole show may take, whatever the number of tables. */
const TOTAL_MS = 18000
/** Per-table bounds: slow enough to read with four tables, quick with thirty. */
const MIN_STEP_MS = 550
const MAX_STEP_MS = 2200
/** How often the spinning names change. */
const SPIN_MS = 70

/**
 * "Izvlačenje parova" (2026-12-06, owner): after "Generiraj rundu" the new
 * round is shown being drawn, full screen and in the look of the fullscreen
 * round board (`bracket/FullscreenRoundBoard`): every table is a card with its
 * "STOL n" badge, the pairs wait in a pool on top, and table by table the two
 * name lines spin through the pool and land on the real pairing — the pair's
 * chip leaves the pool as it is seated.
 *
 * Purely a presentation of a draw the server has ALREADY made and stored: the
 * round is in the list behind this overlay the whole time, so closing or
 * skipping loses nothing. Only the organiser who pressed the button sees it.
 * With reduced motion every table is shown seated at once.
 */
export default function DrawRevealDialog({ round, onClose }: {
    /** The round the server just drew, or null when there is nothing to show. */
    round: RoundDto | null
    onClose: () => void
}) {
    const { t: tr } = useTranslation()
    const z = fsMetrics("smaller")
    const matches = useMemo(
        () => [...(round?.matches ?? [])].sort((a, b) => a.tableNo - b.tableNo),
        [round],
    )
    const [revealed, setRevealed] = useState(0)
    const [spin, setSpin] = useState<[string, string]>(["", ""])
    const currentRef = useRef<HTMLDivElement | null>(null)
    const done = revealed >= matches.length

    // The pool on top: every pair not seated yet, in a stable shuffled order
    // (the draw order would give the pairings away before they are drawn).
    const poolOrder = useMemo(() => {
        const all = matches.flatMap((m) => [
            { id: m.pair1Id, name: m.pair1Name },
            { id: m.pair2Id, name: m.pair2Name },
        ]).filter((p): p is { id: number; name: string } => p.id != null && !!p.name)
        return all
            .map((p) => ({ p, k: Math.random() }))
            .sort((a, b) => a.k - b.k)
            .map((x) => x.p)
    }, [matches])
    const seatedIds = useMemo(() => {
        const s = new Set<number>()
        for (const m of matches.slice(0, revealed)) {
            if (m.pair1Id != null) s.add(m.pair1Id)
            if (m.pair2Id != null) s.add(m.pair2Id)
        }
        return s
    }, [matches, revealed])
    const waiting = poolOrder.filter((p) => !seatedIds.has(p.id))

    // A new round starts the show from the first table.
    useEffect(() => {
        if (!round) return
        const reduce = typeof window !== "undefined"
            && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        setRevealed(reduce ? round.matches.length : 0)
    }, [round])

    useEffect(() => {
        if (!round || done) return
        const names = waiting.map((p) => p.name)
        if (names.length === 0) return
        const step = Math.min(MAX_STEP_MS, Math.max(MIN_STEP_MS, TOTAL_MS / matches.length))
        const pick = () => names[Math.floor(Math.random() * names.length)]
        setSpin([pick(), pick()])
        const spinner = window.setInterval(() => setSpin([pick(), pick()]), SPIN_MS)
        const land = window.setTimeout(() => setRevealed((n) => n + 1), step)
        return () => {
            window.clearInterval(spinner)
            window.clearTimeout(land)
        }
        // `waiting` is derived from `revealed`; listing it would restart the
        // step on every render.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [round, revealed, done, matches.length])

    // Keep the table being drawn in view on a long round.
    useEffect(() => {
        currentRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" })
    }, [revealed])

    const nameSize = `${z.name}px`
    const labelSize = `${z.label}px`

    const nameLine = (text: string | undefined, state: "seated" | "spinning" | "empty") => (
        <Text
            fontSize={nameSize}
            fontWeight={state === "seated" ? "bold" : "medium"}
            color={state === "seated" ? "fg.ink" : state === "spinning" ? "brand.fg" : "fg.subtle"}
            lineHeight="1.2"
            minH="1.2em"
            lineClamp={2}
            wordBreak="break-word"
            filter={state === "spinning" ? "blur(0.7px)" : undefined}
        >
            {state === "empty" ? "· · ·" : text}
        </Text>
    )

    const card = (m: MatchDto, i: number) => {
        const seated = i < revealed
        const current = i === revealed
        const state = seated ? "seated" : current ? "spinning" : "empty"
        const isBye = m.pair2Id == null
        return (
            <Box
                key={m.id}
                ref={current ? currentRef : undefined}
                // Room for the pinned pool, so "scroll into view" never
                // parks the table being drawn underneath it.
                scrollMarginTop="36dvh"
                scrollMarginBottom="16px"
                display="flex"
                flexDirection="column"
                gap={`${z.rowGap}px`}
                minW="0"
                rounded="l3"
                borderWidth={current ? "2px" : "1px"}
                borderColor={current ? "brand.solid" : isBye ? "blue.muted" : seated ? "border.emphasized" : "border.subtle"}
                bg={seated || current ? "bg.panel" : "bg.subtle"}
                shadow={seated ? "card" : undefined}
                opacity={seated || current ? 1 : 0.7}
                px={`${z.padX}px`}
                py={`${z.padY}px`}
                transition="border-color 0.2s, background 0.2s, opacity 0.2s"
                css={seated ? {
                    animation: "bela-draw-land 0.4s cubic-bezier(0.22, 1, 0.36, 1)",
                    "@keyframes bela-draw-land": {
                        "0%": { transform: "scale(1.06)" },
                        "100%": { transform: "scale(1)" },
                    },
                    "@media (prefers-reduced-motion: reduce)": { animation: "none" },
                } : undefined}
            >
                {/* Same chip as the fullscreen board: "STOL n", or "SLOBODNI". */}
                <HStack
                    alignSelf="flex-start"
                    align="baseline"
                    gap={`${Math.round(z.rowGap * 0.75)}px`}
                    rounded="l2"
                    px={`${Math.round(z.padX * 0.6)}px`}
                    py={`${Math.max(2, Math.round(z.padY * 0.3))}px`}
                    bg={isBye ? "blue.subtle" : "brand.solid"}
                    color={isBye ? "blue.fg" : "brand.contrast"}
                >
                    {isBye ? (
                        <>
                            <Box fontSize={labelSize} display="flex" alignSelf="center" aria-hidden="true">
                                <FiCheckCircle />
                            </Box>
                            <Text fontSize={labelSize} fontWeight="bold" letterSpacing="wider" textTransform="uppercase" lineHeight="1.2">
                                {tr("tournament.bracket.bye")}
                            </Text>
                        </>
                    ) : (
                        <>
                            <Text fontSize={labelSize} fontWeight="semibold" letterSpacing="wider" textTransform="uppercase" lineHeight="1.2" opacity={0.9}>
                                {tr("tournament.tableLabel")}
                            </Text>
                            <Text fontSize={`${z.tableNo}px`} fontWeight="bold" lineHeight="1.1" fontFamily="mono" fontVariantNumeric="tabular-nums">
                                {m.tableNo}
                            </Text>
                        </>
                    )}
                </HStack>
                {seated && m.kind && (
                    <Text
                        fontSize={labelSize}
                        fontWeight="bold"
                        letterSpacing="wider"
                        textTransform="uppercase"
                        lineHeight="1.2"
                        color={m.kind === "FINAL" ? "brand.fg" : "fg.muted"}
                    >
                        {tr(MATCH_KIND_KEY[m.kind])}
                    </Text>
                )}
                {nameLine(seated ? m.pair1Name : spin[0], state)}
                {!isBye && (
                    <>
                        <Box h="1px" bg="border.subtle" flexShrink={0} />
                        {nameLine(seated ? m.pair2Name : spin[1], state)}
                    </>
                )}
            </Box>
        )
    }

    return (
        <Dialog.Root
            open={round != null}
            onOpenChange={(e) => { if (!e.open) onClose() }}
            size="full"
            scrollBehavior="inside"
        >
            <Portal>
                <Dialog.Positioner>
                    <Dialog.Content bg="bg.canvas" rounded="0">
                        <Dialog.Header
                            borderBottomWidth="1px"
                            borderColor="border.subtle"
                            bg="bg.panel"
                            py="3"
                            pt="calc(var(--safe-top, 0px) + 12px)"
                        >
                            <HStack gap="3" w="full" justify="space-between">
                                <HStack gap="2.5" minW="0">
                                    <Box
                                        color="brand.fg"
                                        display="inline-flex"
                                        css={done ? undefined : {
                                            animation: "bela-draw-shuffle 0.9s ease-in-out infinite",
                                            "@keyframes bela-draw-shuffle": {
                                                "0%, 100%": { transform: "rotate(-12deg)" },
                                                "50%": { transform: "rotate(12deg)" },
                                            },
                                            "@media (prefers-reduced-motion: reduce)": { animation: "none" },
                                        }}
                                    >
                                        <FiShuffle size={20} />
                                    </Box>
                                    <Dialog.Title truncate>
                                        {tr("tournament.drawReveal.title", { n: round?.number ?? "" })}
                                    </Dialog.Title>
                                </HStack>
                                {done ? (
                                    <Button colorPalette="brand" onClick={onClose} flexShrink={0}>
                                        {tr("tournament.drawReveal.done")}
                                    </Button>
                                ) : (
                                    <Button variant="outline" onClick={() => setRevealed(matches.length)} flexShrink={0}>
                                        {tr("tournament.drawReveal.skip")}
                                    </Button>
                                )}
                            </HStack>
                        </Dialog.Header>
                        <Dialog.Body px="4" pt="0" pb="4" aria-live="polite">
                            {/* The pool: pairs still waiting for a table. It
                                empties as they are seated and then folds away. */}
                            {/* Pinned to the top of the scrolling board, so on a
                                long round the pairs still to be drawn stay in
                                sight while the tables below scroll. */}
                            <Box
                                position="sticky"
                                top="0"
                                zIndex={2}
                                mx="-4"
                                px="4"
                                bg="bg.canvas"
                                pt="4"
                                pb={waiting.length > 0 ? "3" : "0"}
                                mb={waiting.length > 0 ? "2" : "0"}
                                borderBottomWidth={waiting.length > 0 ? "1px" : "0"}
                                borderColor="border.subtle"
                                maxH={waiting.length > 0 ? "34dvh" : "16px"}
                                overflow="hidden"
                                transition="max-height 0.4s ease, margin 0.4s ease, padding 0.4s ease"
                            >
                                <Text
                                    fontSize="11px"
                                    fontWeight="semibold"
                                    letterSpacing="wider"
                                    textTransform="uppercase"
                                    color="fg.muted"
                                    mb="2"
                                >
                                    {tr("tournament.drawReveal.waiting", { n: waiting.length })}
                                </Text>
                                <HStack gap="1.5" wrap="wrap">
                                    {waiting.map((p) => (
                                        <Box
                                            key={p.id}
                                            px="2.5"
                                            py="1"
                                            rounded="full"
                                            borderWidth="1px"
                                            borderColor="border.subtle"
                                            bg="bg.panel"
                                            fontSize="sm"
                                            fontWeight="medium"
                                            maxW="220px"
                                            truncate
                                        >
                                            {p.name}
                                        </Box>
                                    ))}
                                </HStack>
                            </Box>
                            <Box
                                display="grid"
                                gridTemplateColumns={`repeat(auto-fill, minmax(min(${z.minCol}px, 100%), 1fr))`}
                                gridAutoRows="auto"
                                alignContent="start"
                                gap={`${z.gap}px`}
                            >
                                {matches.map(card)}
                            </Box>
                        </Dialog.Body>
                    </Dialog.Content>
                </Dialog.Positioner>
            </Portal>
        </Dialog.Root>
    )
}
