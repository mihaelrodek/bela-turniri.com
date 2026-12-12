import { Suspense, useMemo, useState } from "react"
import { Box, Button, chakra, Dialog, Heading, HStack, Input, NativeSelect, Portal, Text, VStack } from "@chakra-ui/react"

import PairsSection from "../../../components/PairsSection"
import type { QuickAddPair, RestorePair } from "../../../components/PairsSection"
import SelfRegisterNudgeDialog from "../../../components/SelfRegisterNudgeDialog"
import { useAuth } from "../../../auth/authContextValue"
import { useTranslation } from "../../../i18n"
import { anonRegisteredPairIds } from "../../../utils/anonSelfReg"
import { PHONE_COUNTRIES, sanitizePhone } from "../../../utils/phone"
import lazyWithReload from "../../../utils/lazyWithReload"
import type { PairRequest } from "../../../api/pairRequests"
import type { UserPairPreset } from "../../../api/userPairPresets"
import type { PairShort } from "../../../types/pairs"
import type { TournamentDetails } from "../../../types/tournaments"
import { setTournamentPairsVisibility } from "../../../api/tournaments"
import EmptyState from "../../../components/EmptyState"
import ConfirmDialog from "../../../components/ConfirmDialog"
import TournamentCashCard from "../../../components/TournamentCashCard"
import { FiAward, FiDollarSign, FiEye, FiEyeOff, FiUserMinus, FiUserPlus } from "react-icons/fi"
import { showError } from "../../../toaster"
import { errorMessage } from "../../../utils/apiError"
import { useNetworkStatus } from "../../../platform/useNetworkStatus"
import { maxLivesOf } from "../../../utils/pairLives"
import { TABLET } from "../../../utils/tablet"
import { TABLET_DIALOG, TABLET_DIALOG_PART } from "../tabletCss"

/* The podium selectors only exist for the organiser, only after a tournament
   finishes — a few hundred bytes nobody else ever needs. */
const PodiumEditor = lazyWithReload(() => import("../../../components/PodiumEditor"))

/* 2026-10-29, owner: tablet roster. From lg up PairsSection is already two
   columns (list | open pair's panel). Below lg (an 834px iPad in portrait) it
   is the single list with the panel inline under its row, so there the row
   groups and the "Obrisani parovi" rows go two abreast. Selectors because
   the list markup lives in components/PairsSection. */
const PAIR_ROW_GROUP = ".fold-master-detail-single .chakra-stack:has(> [data-pair-row], > div > [data-pair-row])"
const DELETED_ROWS = ".fold-master-detail-single [data-deleted-pairs] > :nth-child(2)"
const PAIRS_TABLET_CSS = {
    [TABLET]: {
        [`& ${PAIR_ROW_GROUP}`]: {
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            alignItems: "start",
        },
        [`& ${PAIR_ROW_GROUP} > *`]: { minWidth: "0" },
        [`& ${DELETED_ROWS}`]: {
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            columnGap: "4",
        },
        [`& ${DELETED_ROWS} > *`]: { minWidth: "0" },
        [`& ${DELETED_ROWS} > [role=alert]`]: { gridColumn: "1 / -1" },
    },
}

/** What the page's `pairsView` memo hands down — see TournamentDetailsPage. */
export type PairsView = {
    activePairs: PairShort[]
    displayActivePairs: PairShort[]
    displayEliminatedPairs: PairShort[]
    paidCount: number
    secondName: string | null
    thirdName: string | null
}

export type PairsSectionContainerProps = {
    t: TournamentDetails
    uuid: string | undefined
    pairs: PairShort[]
    pairsView: PairsView
    /** Soft-deleted pairs the organiser may restore (empty for everyone else). */
    deletedPairs: PairShort[]
    restoringPairId: number | null
    onRestorePair: RestorePair
    pairRequests: PairRequest[]
    canEditTournament: boolean
    viewerUid?: string | null
    /** True when the roster is locked because the tournament is under way. */
    tournamentAlready: boolean
    savingPairs: boolean
    approvingPairId: number | null
    buyingLifePairId: number | null
    pendingPairPaid: Map<number, boolean>
    onQuickAddPair: QuickAddPair
    onChangePairName: (id: number, name: string) => void
    onPairNameBlur: (p: PairShort) => void
    onRemoveTempPair: (id: number) => void
    onRequestDeletePair: (p: PairShort) => void
    onApprovePair: (p: PairShort) => void
    onBuyExtraLife: (p: PairShort) => void
    onTogglePaid: (pairId: number, nextPaid: boolean) => void
    onStagePaid: (pairId: number, nextPaid: boolean) => void
    isLifeEligible: (p: PairShort) => boolean
    /** "Po grupama": passed through to the rows (group chip, no life chip). */
    groupsFormat?: boolean
    /** May this withdrawn pair still be put back ("Vrati u turnir")? */
    canReinstatePair: (p: PairShort) => boolean
    withdrawingPairId: number | null
    /** "Izbaci par" (true) / "Vrati u turnir" (false); resolves true on success. */
    onSetPairWithdrawn: (p: PairShort, withdraw: boolean) => Promise<boolean>
    onOpenPairInfo: (pairId: number) => void
    /** Opens the dialog — or bounces an anonymous visitor to /prijava. */
    onSelfRegisterClick: () => void
    onPodiumUpdated: (t: TournamentDetails) => void
    onVisibilityUpdated: (t: TournamentDetails) => void
    /* self-register dialog state, owned by useTournamentPairsEditor so the
       page can fold `selfRegSubmitting` into `anySaveInFlight` */
    selfRegOpen: boolean
    setSelfRegOpen: (open: boolean) => void
    presets: UserPairPreset[]
    selfRegName: string
    setSelfRegName: (name: string) => void
    selfRegSubmitting: boolean
    selfRegError: string | null
    setSelfRegError: (err: string | null) => void
    onSubmitSelfRegister: () => void
    /* anonymous registration — the nudge that precedes the form, the phone the
       organiser will call, and the claim link handed back afterwards */
    selfRegNudgeOpen: boolean
    setSelfRegNudgeOpen: (open: boolean) => void
    /** "Prijavi se" in the nudge → /prijava, owned by the page (it navigates). */
    onSelfRegisterSignIn: () => void
    selfRegPhoneCountry: string
    setSelfRegPhoneCountry: (code: string) => void
    selfRegPhone: string
    setSelfRegPhone: (phone: string) => void
    selfRegClaim: { claimUrl: string; name: string } | null
    setSelfRegClaim: (claim: { claimUrl: string; name: string } | null) => void
}

/**
 * "Parovi" — the roster view plus the self-registration dialog that feeds it.
 *
 * The gating that used to sit in a render IIFE (which re-derived it on every
 * keystroke in a pair-name input) is memoised here, and `PairsSection` itself
 * stays purely presentational.
 */
export default function PairsSectionContainer({
    t,
    uuid,
    pairs,
    pairsView,
    deletedPairs,
    restoringPairId,
    onRestorePair,
    pairRequests,
    canEditTournament,
    viewerUid,
    tournamentAlready,
    savingPairs,
    approvingPairId,
    buyingLifePairId,
    pendingPairPaid,
    onQuickAddPair,
    onChangePairName,
    onPairNameBlur,
    onRemoveTempPair,
    onRequestDeletePair,
    onApprovePair,
    onBuyExtraLife,
    onTogglePaid,
    onStagePaid,
    isLifeEligible,
    groupsFormat,
    canReinstatePair,
    withdrawingPairId,
    onSetPairWithdrawn,
    onOpenPairInfo,
    onSelfRegisterClick,
    onPodiumUpdated,
    onVisibilityUpdated,
    selfRegOpen,
    setSelfRegOpen,
    presets,
    selfRegName,
    setSelfRegName,
    selfRegSubmitting,
    selfRegError,
    setSelfRegError,
    onSubmitSelfRegister,
    selfRegNudgeOpen,
    setSelfRegNudgeOpen,
    onSelfRegisterSignIn,
    selfRegPhoneCountry,
    setSelfRegPhoneCountry,
    selfRegPhone,
    setSelfRegPhone,
    selfRegClaim,
    setSelfRegClaim,
}: PairsSectionContainerProps) {
    const { t: tr } = useTranslation()
    const { user } = useAuth()
    const [claimLinkCopied, setClaimLinkCopied] = useState(false)
    const [savingVisibility, setSavingVisibility] = useState(false)
    const [podiumOpen, setPodiumOpen] = useState(false)
    const [cashOpen, setCashOpen] = useState(false)
    /* "Izbaci par" (2026-12-12, owner): a pair that left a running tournament.
       The picker lists the pairs still in play; "" = nothing chosen yet. */
    const [withdrawOpen, setWithdrawOpen] = useState(false)
    const [withdrawId, setWithdrawId] = useState("")
    // Second step: "Izbaci" in the picker only asks; this confirms.
    const [withdrawConfirm, setWithdrawConfirm] = useState(false)
    const withdrawCandidates = useMemo(
        () => pairsView.activePairs.filter((p) => p.id > 0 && !p.pendingApproval),
        [pairsView.activePairs],
    )
    const withdrawTarget = withdrawCandidates.find((p) => String(p.id) === withdrawId) ?? null
    // Derived, not stored: if the chosen pair stops being a candidate while the
    // question is up (it lost on another device), the picker simply returns.
    const withdrawConfirmOpen = withdrawOpen && withdrawConfirm && !!withdrawTarget
    const closeWithdraw = () => {
        setWithdrawOpen(false)
        setWithdrawConfirm(false)
        setWithdrawId("")
    }
    const podiumComplete = !!t.secondPlaceName && !!t.thirdPlaceName
    const online = useNetworkStatus()
    const pairsHidden = t.pairsPublic === false && !canEditTournament

    const toggleVisibility = async () => {
        if (!uuid || savingVisibility || !canEditTournament || !online) return
        setSavingVisibility(true)
        try {
            const updated = await setTournamentPairsVisibility(uuid, t.pairsPublic === false)
            onVisibilityUpdated(updated)
        } catch (e) {
            showError(tr("tournament.pairs.visibilityFailed"), errorMessage(e, tr("tournament.pairs.visibilityFailed")))
        } finally {
            setSavingVisibility(false)
        }
    }

    const [pairRequestsCollapsed, setPairRequestsCollapsed] = useState(false)

    const tournamentLocked = t.status === "FINISHED"

    // True when the current user already has at least one pair (pending or
    // approved) in this tournament. We DON'T use this to hide the button —
    // multiple registrations are legitimate (e.g. a captain entering several
    // teams). It only relabels the button so a user who already has a pair
    // sees "Prijavi još jedan par" instead of the default.
    // For an anonymous visitor there is no uid to compare against — the server
    // deliberately does not know who filed the row — so the only evidence is
    // the receipt this device kept when it registered. Read once per pair-list
    // change; localStorage access is cheap but not free, and this runs on every
    // poll tick otherwise.
    const userAlreadyRegistered = useMemo(() => {
        if (viewerUid) return pairs.some((p) => p.submittedByUid === viewerUid)
        if (user) return false
        const mine = anonRegisteredPairIds(uuid)
        return pairs.some((p) => mine.has(p.id))
        // `pairs` is enough of a trigger: a fresh anonymous registration is
        // appended to it in the same tick the receipt is written.
    }, [viewerUid, pairs, user, uuid])

    // Self-registration is offered to everyone until the tournament starts
    // EXCEPT the organiser / admins. Owners already have a "Dodaj par"
    // affordance, and showing both to the same person was misleading — they
    // are functionally close enough that organisers hesitated over which to
    // click. Hiding the self-register button for owners + admins keeps "Dodaj
    // par" as the single canonical path.
    const showSelfRegisterButton = !tournamentAlready && !canEditTournament

    // Hide presets the current user has already submitted to *this*
    // tournament (case-insensitive), so they can't accidentally re-register
    // the same pair.
    const availablePresets = useMemo(() => {
        const alreadyRegisteredNames = new Set(
            pairs
                .filter((p) => viewerUid && p.submittedByUid === viewerUid)
                .map((p) => p.name?.trim().toLowerCase())
                .filter(Boolean) as string[],
        )
        return presets.filter((p) => !alreadyRegisteredNames.has(p.name.trim().toLowerCase()))
    }, [pairs, presets, viewerUid])

    return (
        <>
            {pairsHidden ? (
                <Box bg="bg.panel" borderWidth="1px" borderColor="border.subtle" rounded="l3" /* was xl */>
                    <EmptyState
                        icon={FiEyeOff}
                        title={tr("tournament.pairs.hiddenTitle")}
                        description={tr("tournament.pairs.totalCount", { count: t.registeredPairs ?? 0 })}
                        action={showSelfRegisterButton ? (
                            <Button onClick={onSelfRegisterClick} colorPalette="brand">
                                <FiUserPlus /> {tr("tournament.pairs.registerPair")}
                            </Button>
                        ) : undefined}
                    />
                </Box>
            ) : <Box css={PAIRS_TABLET_CSS}><PairsSection
                status={t.status}
                winnerName={t.winnerName}
                secondName={pairsView.secondName}
                thirdName={pairsView.thirdName}
                pairs={pairs}
                deletedPairs={canEditTournament && !tournamentAlready ? deletedPairs : []}
                restoringPairId={restoringPairId}
                onRestorePair={onRestorePair}
                displayActivePairs={pairsView.displayActivePairs}
                displayEliminatedPairs={pairsView.displayEliminatedPairs}
                paidCount={pairsView.paidCount}
                capacity={typeof t.maxPairs === "number" ? t.maxPairs : null}
                pairRequests={pairRequests}
                pairRequestsCollapsed={pairRequestsCollapsed}
                onTogglePairRequests={() => setPairRequestsCollapsed((v) => !v)}
                tournamentAlready={tournamentAlready}
                tournamentLocked={tournamentLocked}
                canEdit={canEditTournament}
                userAlreadyRegistered={userAlreadyRegistered}
                showSelfRegisterButton={showSelfRegisterButton}
                savingPairs={savingPairs}
                approvingPairId={approvingPairId}
                buyingLifePairId={buyingLifePairId}
                pendingPairPaid={pendingPairPaid}
                onQuickAddPair={onQuickAddPair}
                tournamentUuid={uuid}
                onChangePairName={onChangePairName}
                onPairNameBlur={onPairNameBlur}
                onRemoveTempPair={onRemoveTempPair}
                onRequestDeletePair={onRequestDeletePair}
                onApprovePair={onApprovePair}
                onBuyExtraLife={onBuyExtraLife}
                onTogglePaid={onTogglePaid}
                onStagePaid={onStagePaid}
                isLifeEligible={isLifeEligible}
                groupsFormat={groupsFormat}
                canReinstatePair={canReinstatePair}
                withdrawingPairId={withdrawingPairId}
                onReinstatePair={(p) => void onSetPairWithdrawn(p, false)}
                onOpenPairInfo={onOpenPairInfo}
                onSelfRegisterClick={onSelfRegisterClick}
                maxLives={maxLivesOf(t)}
                leadingSlot={canEditTournament ? (
                    /* Organiser's buttons at the start of the search row
                       (2026-12-07, owner); on phones PairsSection gives them
                       a row of their own, so the labels always show. */
                    <>
                        <Button
                            size="sm"
                            variant="outline"
                            flexShrink={0}
                            aria-label={tr("tournament.cash.open")}
                            title={tr("tournament.cash.open")}
                            onClick={() => setCashOpen(true)}
                        >
                            <FiDollarSign />
                            <Box as="span">{tr("tournament.cash.open")}</Box>
                        </Button>
                        {/* A pair that left mid-tournament (2026-12-12, owner). */}
                        {/* Never the last pair in play (the server refuses it too). */}
                        {t.status === "STARTED" && withdrawCandidates.length > 1 && (
                            <Button
                                size="sm"
                                variant="outline"
                                colorPalette="red"
                                flexShrink={0}
                                aria-label={tr("tournament.pairs.withdraw.button")}
                                title={tr("tournament.pairs.withdraw.title")}
                                disabled={!online}
                                onClick={() => {
                                    setWithdrawConfirm(false)
                                    setWithdrawOpen(true)
                                }}
                            >
                                <FiUserMinus />
                                <Box as="span">{tr("tournament.pairs.withdraw.button")}</Box>
                            </Button>
                        )}
                        {/* Reopens the podium editor once the podium is complete. */}
                        {tournamentLocked && pairs.length > 0 && podiumComplete && !podiumOpen && (
                            <Button
                                size="sm"
                                variant="outline"
                                flexShrink={0}
                                aria-label={tr("common.podium.edit")}
                                title={tr("common.podium.edit")}
                                onClick={() => setPodiumOpen(true)}
                            >
                                <FiAward />
                                <Box as="span">{tr("common.podium.edit")}</Box>
                            </Button>
                        )}
                    </>
                ) : undefined}
                visibilitySlot={canEditTournament ? (
                    /* Public/hidden roster switch. Lives in the search row
                       (2026-12-07, owner) instead of a strip of its own; the
                       sentence describing the current state is the tooltip.
                       Both labels are stacked in one grid cell and only the
                       current one is visible, so the button is always as wide
                       as the longer label and toggling never moves the row. */
                    <Button
                        size="sm"
                        variant="outline"
                        flexShrink={0}
                        title={tr(t.pairsPublic === false ? "tournament.pairs.visibilityHidden" : "tournament.pairs.visibilityPublic")}
                        loading={savingVisibility}
                        disabled={!online || savingVisibility || savingPairs}
                        onClick={() => void toggleVisibility()}
                    >
                        {t.pairsPublic === false ? <FiEyeOff /> : <FiEye />}
                        <Box as="span" display="inline-grid">
                            {(["showPublic", "hidePublic"] as const).map((key) => {
                                const shown = (key === "showPublic") === (t.pairsPublic === false)
                                return (
                                    <Box as="span" key={key} gridArea="1 / 1" visibility={shown ? undefined : "hidden"} aria-hidden={shown ? undefined : true}>
                                        {/* Phones get the short label ("Sakrij javno"). */}
                                        <Box as="span" display={{ base: "none", md: "inline" }}>{tr(`tournament.pairs.${key}`)}</Box>
                                        <Box as="span" display={{ base: "inline", md: "none" }}>{tr(`tournament.pairs.${key}Short`)}</Box>
                                    </Box>
                                )
                            })}
                        </Box>
                    </Button>
                ) : undefined}
                podiumSlot={
                    /* Podium selectors — visible only to the organiser, only
                       after the tournament finishes. Lets them record who came
                       2nd and 3rd so silver + bronze styling kicks in. Calls
                       PATCH /tournaments/{uuid}/podium directly on change; the
                       backend validates the names and returns the canonical
                       details. */
                    tournamentLocked && canEditTournament && pairs.length > 0 ? (
                        /* The final and the third-place match fill the podium by
                           themselves, so a complete one shows no editor — only a
                           quiet way back to it for a correction (2026-12-06,
                           owner). Still open by default whenever a place is
                           missing: a manual finish, or a bracket that ended
                           without a third-place match. */
                        /* That way back is the "Uredi postolje" button in the
                           search row (2026-12-07, owner), not a line of its own. */
                        podiumComplete && !podiumOpen ? null :
                        <Suspense fallback={null}>
                            <PodiumEditor
                                tournamentUuid={uuid ?? ""}
                                winnerName={t.winnerName ?? null}
                                secondPlaceName={t.secondPlaceName ?? null}
                                thirdPlaceName={t.thirdPlaceName ?? null}
                                pairs={pairs}
                                onUpdated={onPodiumUpdated}
                            />
                        </Suspense>
                    ) : undefined
                }
            /></Box>}

            {/* ===== Self-register pair dialog ===== */}
            {canEditTournament && (
                <Dialog.Root open={cashOpen} onOpenChange={(e) => setCashOpen(e.open)} placement="center">
                    <Portal>
                        <Dialog.Backdrop />
                        <Dialog.Positioner>
                            <Dialog.Content maxW={{ base: "92%", md: "lg" }} aria-label={tr("tournament.cash.title")} css={TABLET_DIALOG}>
                                <Dialog.Body py="5" px="5" css={TABLET_DIALOG_PART}>
                                    <TournamentCashCard t={t} pairs={pairs} bare />
                                </Dialog.Body>
                                <Dialog.Footer pt="0" css={TABLET_DIALOG_PART}>
                                    <Button size="sm" variant="outline" onClick={() => setCashOpen(false)}>{tr("common.close")}</Button>
                                </Dialog.Footer>
                            </Dialog.Content>
                        </Dialog.Positioner>
                    </Portal>
                </Dialog.Root>
            )}
            {canEditTournament && (
                <Dialog.Root
                    open={withdrawOpen && !withdrawConfirmOpen}
                    onOpenChange={(e) => {
                        if (!e.open && withdrawingPairId == null) closeWithdraw()
                    }}
                    placement="center"
                >
                    <Portal>
                        <Dialog.Backdrop />
                        <Dialog.Positioner>
                            <Dialog.Content maxW={{ base: "92%", md: "md" }} css={TABLET_DIALOG}>
                                <Dialog.Header py="3" px="4" borderBottomWidth="1px" borderColor="border.emphasized" css={TABLET_DIALOG_PART}>
                                    <Dialog.Title>{tr("tournament.pairs.withdraw.title")}</Dialog.Title>
                                </Dialog.Header>
                                <Dialog.Body py="4" px="4" css={TABLET_DIALOG_PART}>
                                    <VStack align="stretch" gap="3">
                                        <Text fontSize="sm" color="fg.muted">
                                            {tr("tournament.pairs.withdraw.description")}
                                        </Text>
                                        <NativeSelect.Root size="md">
                                            <NativeSelect.Field
                                                aria-label={tr("tournament.pairs.withdraw.select")}
                                                value={withdrawId}
                                                onChange={(e) => setWithdrawId((e.target as HTMLSelectElement).value)}
                                            >
                                                <option value="">{tr("tournament.pairs.withdraw.select")}</option>
                                                {withdrawCandidates.map((p) => (
                                                    <option key={p.id} value={String(p.id)}>{p.name}</option>
                                                ))}
                                            </NativeSelect.Field>
                                            <NativeSelect.Indicator />
                                        </NativeSelect.Root>
                                    </VStack>
                                </Dialog.Body>
                                <Dialog.Footer py="3" px="4" borderTopWidth="1px" borderColor="border.emphasized" css={TABLET_DIALOG_PART}>
                                    <HStack justify="flex-end" gap="2">
                                        <Button variant="ghost" onClick={closeWithdraw} disabled={withdrawingPairId != null}>
                                            {tr("common.cancel")}
                                        </Button>
                                        <Button
                                            variant="solid"
                                            colorPalette="red"
                                            disabled={!withdrawTarget}
                                            onClick={() => setWithdrawConfirm(true)}
                                        >
                                            <FiUserMinus /> {tr("tournament.pairs.withdraw.confirm")}
                                        </Button>
                                    </HStack>
                                </Dialog.Footer>
                            </Dialog.Content>
                        </Dialog.Positioner>
                    </Portal>
                </Dialog.Root>
            )}
            {canEditTournament && (
                <ConfirmDialog
                    open={withdrawConfirmOpen}
                    title={tr("tournament.pairs.withdraw.confirmTitle", { name: withdrawTarget?.name ?? "" })}
                    description={tr("tournament.pairs.withdraw.confirmDescription")}
                    confirmLabel={tr("tournament.pairs.withdraw.confirmYes")}
                    destructive
                    busy={withdrawingPairId != null}
                    onConfirm={() => {
                        if (!withdrawTarget) return
                        void onSetPairWithdrawn(withdrawTarget, true).then((ok) => {
                            if (ok) closeWithdraw()
                        })
                    }}
                    // Back to the picker, with the pair still chosen.
                    onCancel={() => setWithdrawConfirm(false)}
                />
            )}
            <Dialog.Root
                open={selfRegOpen}
                onOpenChange={(e) => {
                    if (!e.open) {
                        setSelfRegOpen(false)
                        setSelfRegError(null)
                        setSelfRegName("")
                    }
                }}
            >
                <Dialog.Backdrop />
                <Dialog.Positioner>
                    <Dialog.Content maxW="md" css={TABLET_DIALOG}>
                        <Dialog.Header py="3" px="4" borderBottomWidth="1px" borderColor="border.emphasized" css={TABLET_DIALOG_PART}>
                            <Heading textStyle="heading" /* was size="sm" */>{tr("tournament.pairs.registerPair")}</Heading>
                        </Dialog.Header>
                        <Dialog.Body py="4" px="4" css={TABLET_DIALOG_PART}>
                            <VStack align="stretch" gap="3">
                                {/* Presets are per-account; an anonymous
                                    visitor has none to offer. */}
                                {user && availablePresets.length > 0 && (
                                    <Box>
                                        <Text fontSize="xs" color="fg.muted" mb="1.5" fontWeight="medium">
                                            {tr("tournament.selfReg.savedPairs")}
                                        </Text>
                                        <HStack gap="1.5" wrap="wrap">
                                            {availablePresets.map((p) => (
                                                <Button
                                                    key={p.uuid}
                                                    size="xs"
                                                    variant={selfRegName === p.name ? "solid" : "outline"}
                                                    colorPalette={selfRegName === p.name ? "blue" : "gray"}
                                                    onClick={() => setSelfRegName(p.name)}
                                                >
                                                    {p.name}
                                                </Button>
                                            ))}
                                        </HStack>
                                    </Box>
                                )}

                                <Box>
                                    <Text fontSize="xs" color="fg.muted" mb="1.5" fontWeight="medium">
                                        {tr("tournament.pairs.nameLabel")}
                                    </Text>
                                    <Input
                                        autoFocus
                                        placeholder={tr("tournament.selfReg.namePlaceholder")}
                                        value={selfRegName}
                                        onChange={(e) => setSelfRegName(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                                e.preventDefault()
                                                onSubmitSelfRegister()
                                            }
                                        }}
                                    />
                                </Box>

                                {/* Anonymous only, and required: with no account
                                    behind the row this number is the organiser's
                                    only way to reach the pair. */}
                                {!user && (
                                    <Box>
                                        <Text fontSize="xs" color="fg.muted" mb="1.5" fontWeight="medium">
                                            {tr("tournament.selfReg.phoneLabel")}
                                        </Text>
                                        <HStack gap="2">
                                            <NativeSelect.Root size="sm" width="8.5rem" flexShrink={0}>
                                                <NativeSelect.Field
                                                    aria-label={tr("tournament.selfReg.phoneCountryLabel")}
                                                    value={selfRegPhoneCountry}
                                                    onChange={(e) =>
                                                        setSelfRegPhoneCountry((e.target as HTMLSelectElement).value)
                                                    }
                                                >
                                                    {PHONE_COUNTRIES.map((c) => (
                                                        <option key={c.value} value={c.value}>{c.label}</option>
                                                    ))}
                                                </NativeSelect.Field>
                                                <NativeSelect.Indicator />
                                            </NativeSelect.Root>
                                            <Input
                                                flex="1"
                                                size="sm"
                                                type="tel"
                                                inputMode="numeric"
                                                pattern="[0-9 ]*"
                                                placeholder={tr("tournament.selfReg.phonePlaceholder")}
                                                value={selfRegPhone}
                                                onChange={(e) => setSelfRegPhone(sanitizePhone(e.target.value))}
                                            />
                                        </HStack>
                                        <Text fontSize="xs" color="fg.muted" mt="1.5">
                                            {tr("tournament.selfReg.phoneHint")}
                                        </Text>
                                    </Box>
                                )}

                                <Text fontSize="xs" color="fg.muted">
                                    {tr("tournament.selfReg.pendingNote.before")} <chakra.b color="yellow.fg">{tr("tournament.selfReg.pendingNote.bold")}</chakra.b> {tr("tournament.selfReg.pendingNote.after")}
                                </Text>

                                {selfRegError && (
                                    <Box borderWidth="1px" borderColor="red.muted" bg="red.subtle" rounded="l2" /* was md */ p="2">
                                        <Text fontSize="sm" color="red.fg">{selfRegError}</Text>
                                    </Box>
                                )}
                            </VStack>
                        </Dialog.Body>
                        <Dialog.Footer py="3" px="4" borderTopWidth="1px" borderColor="border.emphasized" css={TABLET_DIALOG_PART}>
                            <HStack justify="flex-end" gap="2">
                                <Button
                                    variant="ghost"
                                    onClick={() => setSelfRegOpen(false)}
                                    disabled={selfRegSubmitting}
                                >
                                    {tr("common.cancel")}
                                </Button>
                                <Button
                                    variant="solid"
                                    colorPalette="blue"
                                    loading={selfRegSubmitting}
                                    disabled={
                                        !selfRegName.trim()
                                        || selfRegSubmitting
                                        || (!user && !selfRegPhone.trim())
                                    }
                                    onClick={onSubmitSelfRegister}
                                >
                                    {tr("tournament.selfReg.submit")}
                                </Button>
                            </HStack>
                        </Dialog.Footer>
                    </Dialog.Content>
                </Dialog.Positioner>
            </Dialog.Root>

            {/* ===== "Signing in is better, but not required" ===== */}
            <SelfRegisterNudgeDialog
                open={selfRegNudgeOpen}
                onSignIn={onSelfRegisterSignIn}
                onContinue={() => {
                    setSelfRegNudgeOpen(false)
                    setSelfRegOpen(true)
                }}
                onClose={() => setSelfRegNudgeOpen(false)}
            />

            {/* ===== Claim link, after an anonymous registration =====
                A dialog and not a toast: this link is the ONLY way the visitor
                can later attach the registration to an account, and a toast
                that auto-dismisses would take it with it. */}
            <Dialog.Root
                open={!!selfRegClaim}
                onOpenChange={(e) => {
                    if (!e.open) {
                        setSelfRegClaim(null)
                        setClaimLinkCopied(false)
                    }
                }}
                placement="center"
            >
                <Portal>
                    <Dialog.Backdrop />
                    <Dialog.Positioner>
                        <Dialog.Content maxW={{ base: "92%", md: "md" }} css={TABLET_DIALOG}>
                            <Dialog.Header>
                                <Dialog.Title>{tr("tournament.selfReg.claim.title")}</Dialog.Title>
                            </Dialog.Header>
                            <Dialog.Body>
                                <Dialog.Description asChild>
                                    <VStack align="stretch" gap="3">
                                        <Text fontSize="sm">
                                            {tr("tournament.selfReg.claim.pending", {
                                                name: selfRegClaim?.name ?? "",
                                            })}
                                        </Text>
                                        <Text fontSize="sm" color="fg.muted">
                                            {tr("tournament.selfReg.claim.saveLink")}
                                        </Text>
                                        <Box
                                            borderWidth="1px"
                                            borderColor="border.subtle"
                                            bg="bg.subtle"
                                            rounded="l2" /* was md */
                                            p="2"
                                        >
                                            <Text fontSize="xs" wordBreak="break-all" fontFamily="mono">
                                                {selfRegClaim?.claimUrl}
                                            </Text>
                                        </Box>
                                    </VStack>
                                </Dialog.Description>
                            </Dialog.Body>
                            <Dialog.Footer gap="2">
                                <Button
                                    variant="outline"
                                    onClick={async () => {
                                        if (!selfRegClaim) return
                                        try {
                                            await navigator.clipboard.writeText(selfRegClaim.claimUrl)
                                            setClaimLinkCopied(true)
                                        } catch {
                                            // Older Safari / non-secure context: the
                                            // link is on screen and selectable, so
                                            // there is nothing to recover from.
                                            setClaimLinkCopied(false)
                                        }
                                    }}
                                >
                                    {claimLinkCopied
                                        ? tr("tournament.selfReg.claim.copied")
                                        : tr("tournament.selfReg.claim.copy")}
                                </Button>
                                <Button
                                    variant="solid"
                                    colorPalette="brand"
                                    onClick={() => {
                                        setSelfRegClaim(null)
                                        setClaimLinkCopied(false)
                                    }}
                                >
                                    {tr("common.close")}
                                </Button>
                            </Dialog.Footer>
                        </Dialog.Content>
                    </Dialog.Positioner>
                </Portal>
            </Dialog.Root>
        </>
    )
}
