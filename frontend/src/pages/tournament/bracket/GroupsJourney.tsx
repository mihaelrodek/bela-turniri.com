import { useMemo } from "react"
import { Box, Button, HStack, Text } from "@chakra-ui/react"
import { FiCheck } from "react-icons/fi"

import { useTranslation } from "../../../i18n"
import type { PairShort } from "../../../types/pairs"
import type { RoundLocal } from "../../../utils/tournamentMatch"
import {
    groupMatchdayTotal, groupsPhaseOf, groupStageProgress, groupTables, isGroupRound, KNOCKOUT_STAGE_KEY,
    knockoutStageOf, withdrawnIds, type GroupsPhase,
} from "../../../utils/groupStage"

/* "Put turnira" (2026-12-12, owner: the groups workflow, made plain): where a
   "po grupama" tournament stands and what happens next, in one place at the
   top of the Ždrijeb tab, for everyone.

   Four stations — group draw, groups, knockout, final — because the format
   really is that sequence, so the numbers on the marks carry information.
   Colour follows DESIGN-PRINCIPLES §2: what is done is felt (`brand`, the
   progress colour), what is being played is `live`, what is ahead is muted.

   Under the rail: ONE sentence about now, and — for the organiser, only when
   the next step is theirs — ONE button. Everything else in the group stage
   happens by itself, and the sentence says so. The only motion is the rail
   filling in when the tournament moves on (one moment, one animation). */

const STATIONS = ["draw", "groups", "knockout", "final"] as const
type Station = typeof STATIONS[number]

const STATION_LABEL: Record<Station, string> = {
    draw: "tournament.journey.step.draw",
    groups: "tournament.journey.step.groups",
    knockout: "tournament.journey.step.knockout",
    final: "tournament.journey.step.final",
}

/** How far along the rail a phase is: stations before it are done. */
const REACHED: Record<GroupsPhase, number> = { draw: 0, groups: 1, knockout: 2, final: 3, done: 4 }

export default function GroupsJourney({ pairs, rounds, finished, canEdit, knockoutDue, stalled = false, busy, onStartKnockout }: {
    pairs: PairShort[]
    rounds: RoundLocal[]
    finished: boolean
    canEdit: boolean
    /** The groups are played out and nothing is drawn yet: the organiser's click. */
    knockoutDue: boolean
    /** Every matchday is finished but a group still owes matches and nothing
     *  drew the next one (a reset matchday): the organiser draws it by hand. */
    stalled?: boolean
    /** The bracket board is open or a draw is running. */
    busy: boolean
    onStartKnockout: () => void
}) {
    const { t: tr } = useTranslation()

    const phase = groupsPhaseOf(rounds, finished)
    const reached = REACHED[phase]

    const tables = useMemo(
        () => groupTables(pairs.filter((p): p is PairShort & { id: number } => typeof p.id === "number"), rounds),
        [pairs, rounds],
    )
    const matchdayNow = rounds.filter(isGroupRound).length
    // A pair that left owes no more matches (2026-12-19, review: the bar
    // stopped short of the end once a pair was withdrawn).
    const left = useMemo(() => withdrawnIds(pairs), [pairs])
    const matchdayTotal = Math.max(groupMatchdayTotal(tables, left), matchdayNow)
    const progress = groupStageProgress(tables, rounds, left)
    const stage = rounds.length > 0 ? knockoutStageOf(rounds[rounds.length - 1]) : null

    /* What the two lines under the rail say. `lead` is the fact, `note` the
       consequence; a viewer never gets an instruction they cannot follow. */
    let lead: string
    let note: string | null = null
    if (phase === "draw") {
        lead = tr(canEdit ? "tournament.journey.draw.owner" : "tournament.journey.draw.viewer")
    } else if (phase === "groups" && knockoutDue) {
        lead = tr("tournament.journey.due.lead")
        note = tr(canEdit ? "tournament.journey.due.owner" : "tournament.journey.due.viewer")
    } else if (phase === "groups") {
        lead = tr("tournament.journey.groups.matchday", { n: matchdayNow, total: matchdayTotal })
        note = tr(stalled ? "tournament.journey.groups.stalled" : "tournament.journey.groups.auto")
    } else if (phase === "knockout") {
        lead = stage ? tr(KNOCKOUT_STAGE_KEY[stage]) : tr("tournament.journey.step.knockout")
        note = tr("tournament.journey.knockout.note")
    } else if (phase === "final") {
        lead = tr("tournament.bracket.finalRoundTitle")
        note = tr("tournament.journey.final.note")
    } else {
        lead = tr("tournament.journey.done")
    }

    const showProgress = phase === "groups" && progress.total > 0
    const showAction = canEdit && knockoutDue && phase === "groups"

    return (
        <Box
            as="section"
            aria-label={tr("tournament.journey.aria")}
            borderWidth="1px"
            borderColor="border.subtle"
            rounded="l3"
            bg="bg.panel"
            px={{ base: "3", md: "5" }}
            py={{ base: "3", md: "4" }}
        >
            {/* ── the rail ── */}
            <Box as="ol" display="grid" gridTemplateColumns="repeat(4, minmax(0, 1fr))" listStyleType="none" m="0" p="0">
                {STATIONS.map((station, i) => {
                    const done = i < reached
                    const current = i === reached
                    const sub = station === "groups" && phase === "groups"
                        ? `${matchdayNow}/${matchdayTotal}`
                        : null
                    return (
                        <Box
                            as="li"
                            key={station}
                            position="relative"
                            display="flex"
                            flexDirection="column"
                            alignItems="center"
                            gap="1.5"
                            minW="0"
                            aria-current={current ? "step" : undefined}
                        >
                            {/* The stretch of rail that leads here: felt once it has been walked. */}
                            {i > 0 && (
                                <Box
                                    aria-hidden="true"
                                    position="absolute"
                                    top="13px"
                                    right="50%"
                                    w="100%"
                                    h="2px"
                                    bg={i <= reached ? "brand.solid" : "border.emphasized"}
                                    transition="background-color 400ms ease-out"
                                />
                            )}
                            <Box
                                position="relative"
                                display="grid"
                                placeItems="center"
                                boxSize="7"
                                rounded="full"
                                borderWidth="2px"
                                borderColor={done ? "brand.solid" : current ? "orange.solid" : "border.emphasized"}
                                bg={done ? "brand.solid" : current ? "orange.solid" : "bg.panel"}
                                color={done ? "brand.contrast" : current ? "orange.contrast" : "fg.muted"}
                                fontFamily="mono"
                                fontSize="xs"
                                fontWeight="bold"
                                transition="background-color 400ms ease-out, border-color 400ms ease-out"
                            >
                                {done ? <FiCheck size={14} aria-hidden="true" /> : i + 1}
                            </Box>
                            <Text
                                fontSize={{ base: "xs", md: "sm" }}
                                fontWeight={current ? "semibold" : "normal"}
                                color={current || done ? "fg.ink" : "fg.muted"}
                                textAlign="center"
                                lineHeight="short"
                                px="1"
                                truncate
                                maxW="100%"
                            >
                                {tr(STATION_LABEL[station])}
                            </Text>
                            {sub && (
                                <Text mt="-1" fontFamily="mono" fontSize="xs" fontVariantNumeric="tabular-nums" color="fg.muted">
                                    {sub}
                                </Text>
                            )}
                        </Box>
                    )
                })}
            </Box>

            {/* ── now, and the one next step ── */}
            <HStack mt="4" gap="3" align="center" justify="space-between" wrap="wrap">
                <Box minW="0" flex="1 1 16rem" aria-live="polite">
                    <Text textStyle="heading" fontSize="md">{lead}</Text>
                    {note && <Text fontSize="sm" color="fg.muted">{note}</Text>}
                </Box>
                {showProgress && (
                    <Text
                        flexShrink={0}
                        fontFamily="mono"
                        fontVariantNumeric="tabular-nums"
                        fontSize="sm"
                        color="fg.muted"
                        aria-label={tr("tournament.groups.playedOf", { played: progress.played, total: progress.total })}
                    >
                        {progress.played}/{progress.total}
                    </Text>
                )}
                {showAction && (
                    <Button colorPalette="brand" size="md" disabled={busy} onClick={onStartKnockout}>
                        {tr("tournament.groups.startKnockout")}
                    </Button>
                )}
            </HStack>
            {showProgress && (
                <Box mt="2.5" h="3px" rounded="full" bg="bg.muted" overflow="hidden" aria-hidden="true">
                    <Box
                        h="100%"
                        bg="brand.solid"
                        rounded="full"
                        w={`${Math.round((progress.played / progress.total) * 100)}%`}
                        transition="width 400ms ease-out"
                    />
                </Box>
            )}
        </Box>
    )
}
