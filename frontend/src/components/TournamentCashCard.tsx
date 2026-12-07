import { createContext, useContext, useState, type ReactNode } from "react"
import { Box, Heading, HStack, IconButton, Text, VStack } from "@chakra-ui/react"
import { FiEye, FiEyeOff, FiLock } from "react-icons/fi"

import { useTranslation } from "../i18n"
import type { PairShort } from "../types/pairs"
import type { TournamentDetails } from "../types/tournaments"
import { formatEur } from "../utils/format"
import { livesOf, maxLivesOf } from "../utils/pairLives"
import { computePrizeFund } from "../utils/prizeFund"
import { MEDALS } from "./medals"

/* ──────────────────────────────────────────────────────────────────────────
   TournamentCashCard — "Blagajna" (2026-12-07, owner). Organiser-only.

   How much money should be in the box, and how much each podium place gets.
   Counted from what the app already knows: entry fees marked paid and the
   lives each pair has bought (first and, where the tournament sells one,
   second repassage).
   ────────────────────────────────────────────────────────────────────── */

/* The organiser often has the laptop facing the room: one tap blurs every
   figure (2026-12-07, owner). Remembered per device. */
const HIDDEN_KEY = "bela:cash:hidden"
const HiddenContext = createContext(false)

function readHidden(): boolean {
    try {
        return window.localStorage.getItem(HIDDEN_KEY) === "1"
    } catch {
        return false
    }
}

/** A figure that blurs — and leaves the accessibility tree — while hidden. */
function Figure({ children }: { children: ReactNode }) {
    const hidden = useContext(HiddenContext)
    return (
        <Box
            as="span"
            aria-hidden={hidden || undefined}
            filter={hidden ? "blur(7px)" : undefined}
            userSelect={hidden ? "none" : undefined}
            transition="filter 0.15s"
        >
            {children}
        </Box>
    )
}

function Row({ label, detail, amount, strong, tone }: {
    label: ReactNode
    detail?: ReactNode
    amount: string
    strong?: boolean
    tone?: "muted" | "danger"
}) {
    const color = tone === "danger" ? "red.fg" : tone === "muted" ? "fg.muted" : undefined
    return (
        <HStack justify="space-between" align="baseline" gap="3" color={color}>
            <HStack gap="2" minW="0" wrap="wrap" rowGap="0">
                <Text fontSize="sm" fontWeight={strong ? "semibold" : "normal"}>{label}</Text>
                {detail && <Text fontSize="xs" color="fg.muted"><Figure>{detail}</Figure></Text>}
            </HStack>
            <Text fontSize="sm" fontWeight={strong ? "semibold" : "medium"} whiteSpace="nowrap" fontVariantNumeric="tabular-nums">
                <Figure>{amount}</Figure>
            </Text>
        </HStack>
    )
}

export default function TournamentCashCard({ t, pairs, bare = false }: {
    t: TournamentDetails
    pairs: PairShort[]
    /** Inside a dialog: no frame, padding or margin of its own. */
    bare?: boolean
}) {
    const { t: tr } = useTranslation()
    const [hidden, setHidden] = useState(readHidden)
    const toggleHidden = () => {
        setHidden((cur) => {
            try {
                window.localStorage.setItem(HIDDEN_KEY, cur ? "0" : "1")
            } catch { /* private mode: the choice lasts for this page only */ }
            return !cur
        })
    }

    const approved = pairs.filter((p) => !p.pendingApproval && p.id > 0)
    const paidPairs = approved.filter((p) => p.paid).length
    const unpaidPairs = approved.length - paidPairs
    const repassages = approved.filter((p) => livesOf(p) >= 1).length
    const second = approved.filter((p) => livesOf(p) >= 2).length
    // Still shown when the price was cleared after second lives were sold.
    const hasSecond = maxLivesOf(t) > 1 || second > 0

    const fund = computePrizeFund({
        entryPrice: t.entryPrice,
        repassagePrice: t.repassagePrice,
        repassageSecondPrice: t.repassageSecondPrice,
        rewardType: t.rewardType,
        rewardFirst: t.rewardFirst,
        rewardSecond: t.rewardSecond,
        rewardThird: t.rewardThird,
        paidPairs,
        unpaidPairs,
        repassages,
        secondRepassages: second,
    })

    const times = (count: number, price?: number | null) => `${count} × ${formatEur(price ?? 0)}`
    const percent = t.rewardType === "PERCENTAGE"
    const places: { label: string; share?: number | null }[] = [
        { label: tr("tournament.place.first"), share: t.rewardFirst },
        { label: tr("tournament.place.second"), share: t.rewardSecond },
        { label: tr("tournament.place.third"), share: t.rewardThird },
    ]

    return (
        <HiddenContext.Provider value={hidden}>
        <Box
            mb={bare ? "0" : "4"}
            rounded={bare ? undefined : "l3"}
            bg={bare ? undefined : "bg.panel"}
            borderWidth={bare ? "0" : "1px"}
            borderColor="border.subtle"
            p={bare ? "0" : { base: "4", md: "5" }}
        >
            <HStack justify="space-between" align="center" gap="3" mb="3">
                <Heading as="h2" size="sm">{tr("tournament.cash.title")}</Heading>
                <HStack gap="2" color="fg.muted" fontSize="xs">
                    <FiLock /> <Text>{tr("tournament.cash.private")}</Text>
                    <IconButton
                        size="xs"
                        variant="ghost"
                        aria-pressed={hidden}
                        aria-label={tr(hidden ? "tournament.cash.show" : "tournament.cash.hide")}
                        title={tr(hidden ? "tournament.cash.show" : "tournament.cash.hide")}
                        onClick={toggleHidden}
                    >
                        {hidden ? <FiEyeOff /> : <FiEye />}
                    </IconButton>
                </HStack>
            </HStack>

            <VStack align="stretch" gap="1.5">
                <Row label={tr("tournament.tile.entryPrice")} detail={times(paidPairs, t.entryPrice)} amount={formatEur(fund.entry)} />
                {unpaidPairs > 0 && (
                    <Row tone="muted" label={tr("tournament.cash.unpaid")} detail={times(unpaidPairs, t.entryPrice)} amount={formatEur(fund.entryOutstanding)} />
                )}
                {(repassages > 0 || (t.repassagePrice ?? 0) > 0) && (
                    <Row label={tr("tournament.tile.repassage")} detail={times(repassages, t.repassagePrice)} amount={formatEur(fund.repassage)} />
                )}
                {hasSecond && (
                    <Row label={tr("tournament.tile.repassageSecond")} detail={times(second, t.repassageSecondPrice)} amount={formatEur(fund.repassageSecond)} />
                )}

                <Box borderTopWidth="1px" borderColor="border.subtle" pt="2" mt="1">
                    <Row
                        strong
                        label={tr("tournament.cash.total")}
                        detail={unpaidPairs > 0 ? tr("tournament.cash.expected", { amount: formatEur(fund.expected) }) : undefined}
                        amount={formatEur(fund.total)}
                    />
                </Box>
            </VStack>

            <Text fontSize="xs" fontWeight="semibold" color="fg.muted" textTransform="uppercase" letterSpacing="wide" mt="4" mb="1.5">
                {tr("tournament.cash.payouts")}
            </Text>
            {fund.payouts ? (
                <VStack align="stretch" gap="1.5">
                    {places.map((p, i) => (
                        <Row
                            key={p.label}
                            label={
                                <HStack as="span" gap="2" display="inline-flex">
                                    <Box as="span" boxSize="2.5" rounded="full" bg={MEDALS[i]} flexShrink={0} />
                                    {p.label}
                                </HStack>
                            }
                            detail={percent ? `${p.share ?? 0}%` : undefined}
                            amount={formatEur(fund.payouts![i])}
                        />
                    ))}
                    <Box borderTopWidth="1px" borderColor="border.subtle" pt="2" mt="1">
                        {fund.remainder >= 0 ? (
                            <Row tone="muted" label={tr("tournament.cash.remainder")} amount={formatEur(fund.remainder)} />
                        ) : (
                            <Row tone="danger" label={tr("tournament.cash.short")} amount={formatEur(-fund.remainder)} />
                        )}
                    </Box>
                </VStack>
            ) : (
                <Text fontSize="sm" color="fg.muted">{tr("tournament.cash.noRewards")}</Text>
            )}
        </Box>
        </HiddenContext.Provider>
    )
}
