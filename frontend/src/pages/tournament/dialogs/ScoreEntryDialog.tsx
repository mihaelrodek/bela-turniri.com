import { useEffect, useState } from "react"
import type { ReactNode } from "react"
import { Box, chakra, HStack, IconButton, Stack, Text } from "@chakra-ui/react"
import { FiAward, FiEdit3, FiGrid, FiLayers, FiMinus, FiPlus } from "react-icons/fi"
import type { IconType } from "react-icons"

import ConfirmDialog from "../../../components/ConfirmDialog"
import { useTranslation } from "../../../i18n"
import type { ScoreEntryMode, StartChoice, TournamentFormat } from "../../../types/tournaments"
import { maxAdvance, maxGroupCount } from "../../../utils/groupStage"

/* The question asked before "Startaj turnir" — and, later, behind the
   "Način unosa rezultata" button (2026-12-05).

   Before the start it asks two things (2026-12-12, owner): HOW the tournament
   is played — po kolima (the default) or po grupama, with the number of
   groups and how many pairs of each go through — and how results are
   entered. Changing later (`kind="change"`) is about the result entry only:
   the format is fixed once the tournament runs.

   Radio cards, 64 px tall, the whole card is the target. "Samo pobjednik" and
   "Po kolima" are preselected on start; on a change the current mode is. */

const ENTRY_OPTIONS: { value: ScoreEntryMode; icon: IconType; title: string; hint: string }[] = [
    { value: "WINNER", icon: FiAward, title: "tournament.scoreEntry.winner.title", hint: "tournament.scoreEntry.winner.hint" },
    { value: "SCORE", icon: FiEdit3, title: "tournament.scoreEntry.score.title", hint: "tournament.scoreEntry.score.hint" },
]

const FORMAT_OPTIONS: { value: TournamentFormat; icon: IconType; title: string; hint: string }[] = [
    { value: "ROUNDS", icon: FiLayers, title: "tournament.format.rounds.title", hint: "tournament.format.rounds.hint" },
    { value: "GROUPS", icon: FiGrid, title: "tournament.format.groups.title", hint: "tournament.format.groups.hint" },
]

function RadioCards<T extends string>({ label, options, value, disabled, isDisabled, onChange, tr }: {
    label: string
    options: { value: T; icon: IconType; title: string; hint: string }[]
    value: T
    disabled: boolean
    isDisabled?: (v: T) => boolean
    onChange: (v: T) => void
    tr: (key: string) => string
}) {
    return (
        <Stack gap="2" role="radiogroup" aria-label={label}>
            {options.map((o) => {
                const selected = value === o.value
                const off = disabled || !!isDisabled?.(o.value)
                const Icon = o.icon
                return (
                    <chakra.button
                        key={o.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        tabIndex={selected ? 0 : -1}
                        disabled={off}
                        onClick={() => onChange(o.value)}
                        display="flex"
                        gap="3"
                        alignItems="center"
                        textAlign="left"
                        minH="64px"
                        px="3"
                        py="2.5"
                        rounded="l2"
                        borderWidth="2px"
                        borderColor={selected ? "brand.solid" : "border.emphasized"}
                        bg={selected ? "brand.subtle" : "bg.panel"}
                        cursor="pointer"
                        _hover={{ bg: selected ? "brand.subtle" : "bg.muted" }}
                        _disabled={{ opacity: 0.55, cursor: "not-allowed" }}
                    >
                        <Box color={selected ? "brand.fg" : "fg.muted"} flexShrink={0} aria-hidden="true">
                            <Icon size={22} />
                        </Box>
                        <Box flex="1" minW="0">
                            <Text fontWeight="semibold" color="fg.ink">{tr(o.title)}</Text>
                            <Text fontSize="sm" color="fg.muted">{tr(o.hint)}</Text>
                        </Box>
                        <Box
                            boxSize="5"
                            rounded="full"
                            borderWidth="2px"
                            borderColor={selected ? "brand.solid" : "border.emphasized"}
                            display="grid"
                            placeItems="center"
                            flexShrink={0}
                            aria-hidden="true"
                        >
                            {selected && <Box boxSize="2.5" rounded="full" bg="brand.solid" />}
                        </Box>
                    </chakra.button>
                )
            })}
        </Stack>
    )
}

function Stepper({ label, value, min, max, disabled, onChange, tr }: {
    label: string
    value: number
    min: number
    max: number
    disabled: boolean
    onChange: (v: number) => void
    tr: (key: string) => string
}) {
    return (
        <HStack justify="space-between" gap="3">
            <Text fontWeight="medium" color="fg.ink">{label}</Text>
            <HStack gap="1" role="group" aria-label={label}>
                <IconButton
                    size="sm"
                    variant="outline"
                    aria-label={tr("tournament.format.decrease")}
                    disabled={disabled || value <= min}
                    onClick={() => onChange(value - 1)}
                >
                    <FiMinus />
                </IconButton>
                <Text
                    minW="9"
                    textAlign="center"
                    fontFamily="mono"
                    fontWeight="semibold"
                    fontVariantNumeric="tabular-nums"
                    aria-live="polite"
                >
                    {value}
                </Text>
                <IconButton
                    size="sm"
                    variant="outline"
                    aria-label={tr("tournament.format.increase")}
                    disabled={disabled || value >= max}
                    onClick={() => onChange(value + 1)}
                >
                    <FiPlus />
                </IconButton>
            </HStack>
        </HStack>
    )
}

function SectionLabel({ children }: { children: ReactNode }) {
    return <Text fontSize="sm" fontWeight="semibold" color="fg.muted">{children}</Text>
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export default function ScoreEntryDialog({ kind, current, pairCount, busy, onCancel, onConfirm }: {
    /** null = closed. */
    kind: "start" | "change" | null
    current: ScoreEntryMode
    /** Pairs that will play — the limits of the groups come from it. */
    pairCount: number
    busy: boolean
    onCancel: () => void
    /** `choice.format` is always "ROUNDS" for `kind="change"` and ignored there. */
    onConfirm: (choice: StartChoice) => void
}) {
    const { t: tr } = useTranslation()
    const [mode, setMode] = useState<ScoreEntryMode>("WINNER")
    const [format, setFormat] = useState<TournamentFormat>("ROUNDS")
    const [groups, setGroups] = useState(2)
    const [advance, setAdvance] = useState(2)

    // Fresh choice every time the dialog opens.
    useEffect(() => {
        if (kind == null) return
        setMode(kind === "start" ? "WINNER" : current)
        setFormat("ROUNDS")
        setGroups(2)
        setAdvance(2)
    }, [kind, current])

    const maxGroups = maxGroupCount(pairCount)
    const groupsPossible = maxGroups >= 2
    const groupCount = groupsPossible ? clamp(groups, 2, maxGroups) : 2
    const maxThrough = Math.max(1, maxAdvance(pairCount, groupCount))
    const advancePerGroup = clamp(advance, 1, maxThrough)
    const smallest = Math.floor(pairCount / groupCount)
    const largest = Math.ceil(pairCount / groupCount)
    const asksFormat = kind !== "change"

    return (
        <ConfirmDialog
            open={kind != null}
            wide
            title={tr(kind === "change" ? "tournament.scoreEntry.changeTitle" : "tournament.start.dialogTitle")}
            confirmLabel={tr(kind === "change" ? "common.save" : "tournament.start.button")}
            busy={busy}
            onCancel={onCancel}
            onConfirm={() => onConfirm(
                asksFormat && format === "GROUPS" && groupsPossible
                    ? { scoreEntry: mode, format: "GROUPS", groupCount, advancePerGroup }
                    : { scoreEntry: mode, format: "ROUNDS" },
            )}
            description={
                <Stack gap="4">
                    {asksFormat && (
                        <Stack gap="2">
                            <SectionLabel>{tr("tournament.format.title")}</SectionLabel>
                            <RadioCards
                                label={tr("tournament.format.title")}
                                options={FORMAT_OPTIONS}
                                value={format}
                                disabled={busy}
                                isDisabled={(v) => v === "GROUPS" && !groupsPossible}
                                onChange={setFormat}
                                tr={tr}
                            />
                            {!groupsPossible && (
                                <Text fontSize="sm" color="fg.muted">{tr("tournament.format.groups.tooFew")}</Text>
                            )}
                            {format === "GROUPS" && groupsPossible && (
                                <Stack gap="2.5" px="3" py="3" rounded="l2" bg="bg.muted">
                                    <Stepper
                                        label={tr("tournament.format.groupCount")}
                                        value={groupCount}
                                        min={2}
                                        max={maxGroups}
                                        disabled={busy}
                                        onChange={setGroups}
                                        tr={tr}
                                    />
                                    <Stepper
                                        label={tr("tournament.format.advance")}
                                        value={advancePerGroup}
                                        min={1}
                                        max={maxThrough}
                                        disabled={busy}
                                        onChange={setAdvance}
                                        tr={tr}
                                    />
                                    <Text fontSize="sm" color="fg.muted">
                                        {tr("tournament.format.summary", {
                                            size: smallest === largest ? String(smallest) : `${smallest}–${largest}`,
                                            n: groupCount * advancePerGroup,
                                        })}
                                    </Text>
                                    <Text fontSize="sm" color="fg.muted">{tr("tournament.format.noLives")}</Text>
                                </Stack>
                            )}
                        </Stack>
                    )}
                    <Stack gap="2">
                        {asksFormat && <SectionLabel>{tr("tournament.scoreEntry.title")}</SectionLabel>}
                        <RadioCards
                            label={tr("tournament.scoreEntry.title")}
                            options={ENTRY_OPTIONS}
                            value={mode}
                            disabled={busy}
                            onChange={setMode}
                            tr={tr}
                        />
                        {kind === "change" && (
                            <Text fontSize="sm" color="fg.muted">{tr("tournament.scoreEntry.changeNote")}</Text>
                        )}
                    </Stack>
                </Stack>
            }
        />
    )
}
