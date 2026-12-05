import { useState } from "react"
import { Box, HStack, NativeSelect, Text } from "@chakra-ui/react"
import { FaMedal, FaTrophy } from "react-icons/fa"
import { setPodium } from "../api/tournaments"
import { useTranslation } from "../i18n"
import type { PairShort } from "../types/pairs"
import type { TournamentDetails } from "../types/tournaments"

/**
 * Owner-only podium picker. Renders two dropdowns (2. mjesto / 3. mjesto)
 * on FINISHED tournaments and PATCHes the server on each change. Pairs
 * already at gold position (winnerName) are excluded from both lists so
 * the organiser can't accidentally set the same pair to two podium
 * slots — backend rejects this anyway, but the UI dropdown prevents
 * the round-trip.
 *
 * <p>Each dropdown clears with the "—" option, which sends null to the
 * server and unsets that podium column. Toaster surfaces backend errors
 * (rare, mostly the "name doesn't match a pair" branch which the
 * dropdown should prevent).
 */
export default function PodiumEditor({
    tournamentUuid,
    winnerName,
    secondPlaceName,
    thirdPlaceName,
    pairs,
    onUpdated,
}: {
    tournamentUuid: string
    winnerName: string | null
    secondPlaceName: string | null
    thirdPlaceName: string | null
    pairs: PairShort[]
    onUpdated: (t: TournamentDetails) => void
}) {
    const { t } = useTranslation()
    const [saving, setSaving] = useState<"second" | "third" | null>(null)

    const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase()

    // Candidate names = every pair except the gold winner. Cast to a
    // Set to dedupe in the rare case of two pairs with identical names
    // (legacy imports could produce this).
    const candidateNames = Array.from(
        new Set(
            pairs
                .map((p) => p.name?.trim())
                .filter((n): n is string => !!n && norm(n) !== norm(winnerName)),
        ),
    ).sort((a, b) => a.localeCompare(b, "hr"))

    async function changeSecond(value: string) {
        try {
            setSaving("second")
            const next = value === "" ? null : value
            const updated = await setPodium(tournamentUuid, next, thirdPlaceName)
            onUpdated(updated)
        } catch {
            /* toaster handles it */
        } finally {
            setSaving(null)
        }
    }

    async function changeThird(value: string) {
        try {
            setSaving("third")
            const next = value === "" ? null : value
            const updated = await setPodium(tournamentUuid, secondPlaceName, next)
            onUpdated(updated)
        } catch {
            /* toaster handles it */
        } finally {
            setSaving(null)
        }
    }

    const slot = (
        which: "second" | "third",
        value: string | null,
        other: string | null,
        onChange: (v: string) => void,
    ) => (
        <HStack gap="2" flex="1" minW={{ base: "full", sm: "240px" }}>
            <HStack gap="1.5" flexShrink="0" color={which === "second" ? "fg.muted" : "tan"}>
                <FaMedal size={14} />
                <Text fontSize="xs" fontWeight="semibold" color="fg" whiteSpace="nowrap">
                    {t(which === "second" ? "common.podium.second" : "common.podium.third")}
                </Text>
            </HStack>
            <NativeSelect.Root size="xs" flex="1" minW="0" disabled={saving !== null}>
                <NativeSelect.Field
                    aria-label={t(which === "second" ? "common.podium.second" : "common.podium.third")}
                    value={value ?? ""}
                    onChange={(e) => onChange(e.target.value)}
                    // An unset slot reads as a muted placeholder, a set one as a value.
                    color={value ? "fg" : "fg.muted"}
                >
                    <option value="">{t("common.podium.notSet")}</option>
                    {candidateNames
                        .filter((n) => norm(n) !== norm(other))
                        .map((n) => (
                            <option key={n} value={n}>{n}</option>
                        ))}
                </NativeSelect.Field>
                <NativeSelect.Indicator />
            </NativeSelect.Root>
        </HStack>
    )

    // One compact strip (2026-12-05, owner), the same weight as the
    // "Popis parova je javno vidljiv" strip above it: title, then the two
    // slots side by side. The long explanation moved into the title's tooltip.
    return (
        <HStack
            gap="3"
            rowGap="2"
            wrap="wrap"
            align="center"
            px="3"
            py="2"
            rounded="l2"
            bg="bg.panel"
            borderWidth="1px"
            borderColor="border.subtle"
        >
            <HStack gap="2" flexShrink="0" title={t("common.podium.description")}>
                <Box color="yellow.fg"><FaTrophy size={14} /></Box>
                <Text fontFamily="heading" fontSize="sm" fontWeight="semibold" letterSpacing="-0.015em">
                    {t("common.podium.title")}
                </Text>
            </HStack>
            {slot("second", secondPlaceName, thirdPlaceName, changeSecond)}
            {slot("third", thirdPlaceName, secondPlaceName, changeThird)}
        </HStack>
    )
}
