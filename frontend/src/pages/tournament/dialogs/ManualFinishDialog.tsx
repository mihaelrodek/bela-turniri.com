import { useState } from "react"
import { NativeSelect, Stack, Text } from "@chakra-ui/react"

import ConfirmDialog from "../../../components/ConfirmDialog"
import { useTranslation } from "../../../i18n"
import type { PairShort } from "../../../types/pairs"

/**
 * "Završi ručno" — the organiser closes the tournament by hand, whatever the
 * bracket looks like (played on paper, called off, last round never entered).
 * The winner is optional: no choice finishes it without one.
 *
 * Mounted at the page root like the other confirmations, because the action
 * is offered both before the start and in the bracket toolbar.
 */
export default function ManualFinishDialog({ open, busy, pairs, onCancel, onConfirm }: {
    open: boolean
    busy: boolean
    pairs: PairShort[]
    onCancel: () => void
    /** `null` = finish without a winner. */
    onConfirm: (winnerPairId: number | null) => void
}) {
    const { t: tr } = useTranslation()
    const [winner, setWinner] = useState("")
    // A pair still waiting for the organiser's approval cannot win.
    const candidates = pairs.filter((p) => !p.pendingApproval)
    // A pair removed while the dialog was open must not be sent.
    const chosen = candidates.some((p) => String(p.id) === winner) ? winner : ""

    return (
        <ConfirmDialog
            open={open}
            wide
            title={tr("tournament.finish.manualTitle")}
            confirmLabel={tr("tournament.finish.manualConfirm")}
            busy={busy}
            onCancel={onCancel}
            onConfirm={() => onConfirm(chosen === "" ? null : Number(chosen))}
            description={
                <Stack gap="3">
                    <Text color="fg.muted" whiteSpace="pre-line">{tr("tournament.finish.manualBody")}</Text>
                    {candidates.length > 0 && (
                        <Stack gap="1">
                            <Text fontSize="sm" fontWeight="medium">{tr("tournament.finish.manualWinnerLabel")}</Text>
                            <NativeSelect.Root size="md" disabled={busy}>
                                <NativeSelect.Field
                                    aria-label={tr("tournament.finish.manualWinnerLabel")}
                                    value={chosen}
                                    onChange={(e) => setWinner(e.currentTarget.value)}
                                >
                                    <option value="">{tr("tournament.finish.manualNoWinner")}</option>
                                    {candidates.map((p) => (
                                        <option key={p.id} value={String(p.id)}>{p.name}</option>
                                    ))}
                                </NativeSelect.Field>
                                <NativeSelect.Indicator />
                            </NativeSelect.Root>
                        </Stack>
                    )}
                </Stack>
            }
        />
    )
}
