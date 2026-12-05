import { useEffect, useState } from "react"
import { Box, chakra, Stack, Text } from "@chakra-ui/react"
import { FiAward, FiEdit3 } from "react-icons/fi"
import type { IconType } from "react-icons"

import ConfirmDialog from "../../../components/ConfirmDialog"
import { useTranslation } from "../../../i18n"
import type { ScoreEntryMode } from "../../../types/tournaments"

const OPTIONS: { mode: ScoreEntryMode; icon: IconType; title: string; hint: string }[] = [
    {
        mode: "WINNER",
        icon: FiAward,
        title: "tournament.scoreEntry.winner.title",
        hint: "tournament.scoreEntry.winner.hint",
    },
    {
        mode: "SCORE",
        icon: FiEdit3,
        title: "tournament.scoreEntry.score.title",
        hint: "tournament.scoreEntry.score.hint",
    },
]

/**
 * "Kako želiš upisivati rezultate?" — two options, the winner-only one
 * preselected on start. The same dialog serves the start button (`start`,
 * confirm = "Startaj turnir") and the toolbar menu (`change`, confirm =
 * "Spremi", preselects the mode currently in force and says that existing
 * results stay as they are). Mounted at the page root like ManualFinishDialog.
 */
export default function ScoreEntryDialog({ kind, current, busy, onCancel, onConfirm }: {
    /** null = closed. */
    kind: "start" | "change" | null
    /** The mode in force (used by `change`). */
    current: ScoreEntryMode
    busy: boolean
    onCancel: () => void
    onConfirm: (mode: ScoreEntryMode) => void
}) {
    const { t: tr } = useTranslation()
    const [mode, setMode] = useState<ScoreEntryMode>("WINNER")
    // Re-seeded on every open: the default on start, the live mode on change.
    useEffect(() => {
        if (kind != null) setMode(kind === "start" ? "WINNER" : current)
    }, [kind, current])

    return (
        <ConfirmDialog
            open={kind != null}
            wide
            title={tr(kind === "change" ? "tournament.scoreEntry.changeTitle" : "tournament.scoreEntry.title")}
            confirmLabel={tr(kind === "change" ? "common.save" : "tournament.start.button")}
            busy={busy}
            onCancel={onCancel}
            onConfirm={() => onConfirm(mode)}
            description={
                <Stack gap="2">
                    <Stack gap="2" role="radiogroup" aria-label={tr("tournament.scoreEntry.title")}>
                        {OPTIONS.map((o) => {
                            const selected = mode === o.mode
                            const Icon = o.icon
                            return (
                                <chakra.button
                                    key={o.mode}
                                    type="button"
                                    role="radio"
                                    aria-checked={selected}
                                    tabIndex={selected ? 0 : -1}
                                    disabled={busy}
                                    onClick={() => setMode(o.mode)}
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
                    {kind === "change" && (
                        <Text fontSize="sm" color="fg.muted">{tr("tournament.scoreEntry.changeNote")}</Text>
                    )}
                </Stack>
            }
        />
    )
}
