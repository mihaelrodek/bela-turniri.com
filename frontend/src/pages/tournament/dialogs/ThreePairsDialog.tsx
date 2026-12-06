import { useState } from "react"
import { NativeSelect, RadioGroup, Stack, Text } from "@chakra-ui/react"

import ConfirmDialog from "../../../components/ConfirmDialog"
import { useTranslation } from "../../../i18n"
import type { ThreePairsChoice } from "../../../api/round"

type Mode = ThreePairsChoice["threePairs"]

/**
 * Exactly three pairs left (2026-12-06): "Generiraj rundu" asks how to go on.
 * Opened when the server refuses the draw with `THREE_PAIRS_CHOICE_REQUIRED`
 * — the server stays the one that counts the active pairs.
 *
 *   - "Svaki sa svakim": one round, three matches played one after another;
 *     the league table decides (wins, then score difference).
 *   - "Jedan direktno u finale": one pair waits in the final, the other two
 *     play for the other place; the loser of that match is 3rd. The pair
 *     can be picked here, or left to the fair draw (fewest byes so far).
 */
export default function ThreePairsDialog({ open, busy, pairs, onCancel, onConfirm }: {
    open: boolean
    busy: boolean
    /** The three active pairs. */
    pairs: { id: number; name: string }[]
    onCancel: () => void
    onConfirm: (choice: ThreePairsChoice) => void
}) {
    const { t: tr } = useTranslation()
    const [mode, setMode] = useState<Mode>("ROUND_ROBIN")
    const [bye, setBye] = useState("")
    // A pair that left the active set while the dialog was open is not sent.
    const chosenBye = pairs.some((p) => String(p.id) === bye) ? bye : ""

    return (
        <ConfirmDialog
            open={open}
            wide
            title={tr("tournament.threePairs.title")}
            confirmLabel={tr("tournament.threePairs.confirm")}
            busy={busy}
            onCancel={onCancel}
            onConfirm={() => onConfirm(mode === "BYE_TO_FINAL"
                ? { threePairs: mode, byePairId: chosenBye === "" ? null : Number(chosenBye) }
                : { threePairs: mode })}
            description={
                <Stack gap="3">
                    <Text color="fg.muted">{tr("tournament.threePairs.body")}</Text>
                    <RadioGroup.Root
                        value={mode}
                        onValueChange={(e) => { if (e.value) setMode(e.value as Mode) }}
                        disabled={busy}
                    >
                        <Stack gap="3">
                            {(["ROUND_ROBIN", "BYE_TO_FINAL"] as const).map((m) => (
                                <RadioGroup.Item key={m} value={m} alignItems="flex-start">
                                    <RadioGroup.ItemHiddenInput />
                                    <RadioGroup.ItemControl mt="0.5" />
                                    <Stack gap="0.5">
                                        <RadioGroup.ItemText fontWeight="semibold">
                                            {tr(m === "ROUND_ROBIN"
                                                ? "tournament.threePairs.roundRobin"
                                                : "tournament.threePairs.byeToFinal")}
                                        </RadioGroup.ItemText>
                                        <Text fontSize="sm" color="fg.muted">
                                            {tr(m === "ROUND_ROBIN"
                                                ? "tournament.threePairs.roundRobinHint"
                                                : "tournament.threePairs.byeToFinalHint")}
                                        </Text>
                                    </Stack>
                                </RadioGroup.Item>
                            ))}
                        </Stack>
                    </RadioGroup.Root>
                    {mode === "BYE_TO_FINAL" && pairs.length > 0 && (
                        <Stack gap="1">
                            <Text fontSize="sm" fontWeight="medium">{tr("tournament.threePairs.byePairLabel")}</Text>
                            <NativeSelect.Root size="md" disabled={busy}>
                                <NativeSelect.Field
                                    aria-label={tr("tournament.threePairs.byePairLabel")}
                                    value={chosenBye}
                                    onChange={(e) => setBye(e.currentTarget.value)}
                                >
                                    <option value="">{tr("tournament.threePairs.byePairFair")}</option>
                                    {pairs.map((p) => (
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
