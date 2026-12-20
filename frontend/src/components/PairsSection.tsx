import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { ReactNode, RefObject } from "react"
import {
    Badge,
    Box,
    Button,
    Card,
    Checkbox,
    HStack,
    IconButton,
    Input,
    InputGroup,
    Text,
    VStack,
    chakra,
} from "@chakra-ui/react"
import {
    FiCheck,
    FiChevronDown,
    FiChevronRight,
    FiDollarSign,
    FiEdit2,
    FiHeart,
    FiInfo,
    FiPhone,
    FiPlus,
    FiRotateCcw,
    FiSearch,
    FiTrash2,
    FiUser,
    FiUserMinus,
    FiUserPlus,
    FiX,
} from "react-icons/fi"
import { FaMedal, FaTrophy } from "react-icons/fa"

import type { PairShort } from "../types/pairs"
import type { PairRequest } from "../api/pairRequests"
import EmptyState from "./EmptyState"
import SyncIndicator from "./SyncIndicator"
import { CONTENT_STICKY_TOP, NAVBAR_TOP } from "./navChrome"
import { usePlural, useTranslation } from "../i18n"
import { groupLabel } from "../utils/groupStage"
import { formatDateTime } from "../utils/format"
import { livesOf } from "../utils/pairLives"
import { matchesQuery } from "../utils/search"

/* ──────────────────────────────────────────────────────────────────────────
   "Parovi" — the tournament's pair roster as a master/detail.

   LEFT (lg+) is a scannable list column: one card per pair carrying an
   initials avatar, the name, one small status line, a chevron, a kotizacija
   toggle and the match-history button. Cards are grouped by the state a pair
   is actually in — ČEKAJU ODOBRENJE (self-registrations the organiser has not
   approved yet), then the active pairs, then ELIMINIRANI (out, muted, showing
   the record they went out on). The first and last carry a heading because
   neither is self-evident from the rows; the active block does not, since it
   is the default bucket and its count is a chip in the header strip.
   RIGHT is a detail panel: an empty "Odaberi par"
   state until a card is clicked, then that pair's identity plus every
   per-pair action the organiser has over it (rename, approve, kotizacija,
   život, delete).

   Below lg the two panes never sit side by side — a 390px phone cannot carry
   a list and a panel at once, and a bottom sheet would fight both the pinned
   section band at the top and MobileTabBar at the bottom.

   2026-09-22: the phone layout used to REPLACE the list with the panel
   (push-to-detail, back arrow). That hid the roster behind every single
   tap — an organiser checking off kotizacija at the door paid a screen
   change per pair and lost their place in the list each time. The panel now
   EXPANDS IN PLACE under its own row (accordion, one open at a time, the
   chevron rotates and the row carries aria-expanded), so the surrounding
   pairs stay on screen and a second tap closes it. The back arrow is gone
   with the mode it belonged to. lg+ keeps the real side-by-side split: it
   has the width for it, and a list that stays put next to a pinned panel is
   strictly better than an accordion that reflows the column under the
   pointer.

   2026-10-03: "Dodaj par" no longer creates an empty row that is then named
   in the panel. A QUICK-ADD field sits permanently above the roster: type a
   name, Enter, and the pair is persisted at once (see QuickAddBar and the
   page's quickAddPair), flashed and scrolled to at the top of the active
   block, with the caret kept in the field for the next one. The "Dodaj par"
   buttons only focus that field. From 8 pairs on a search box sits above the
   list; it filters what is LISTED, never what is counted.

   2026-10-03 (layout): the three counter chips left the top strip. At lg+ they
   sit in the right column under the detail panel; below lg they sit between
   the quick-add card and the first row. The strip keeps only the
   self-registration button, so the organiser's tab starts at the quick-add card.

   2026-10-03 (soft delete): a removed pair is kept server-side and listed in
   "Obrisani parovi" directly after the roster, with a "Vrati" button, until
   the tournament starts.

   This component is presentation only. Every mutation is a prop: the page
   owns the pair state, the offline write queue, the poll/socket refresh and
   the temp-row (negative id) convention, none of which this file knows about.
   ────────────────────────────────────────────────────────────────────── */

/** Where the pinned panes come to rest — navbar + the Container's py={6}. */
/** Viewport left for a pinned pane, minus a 16px breathing gap. The split
 *  only exists at lg+, where the navbar is always at its `md` height. */
/** Height of the pinned quick-add card (measured, see `qaRef`), CSS var set on the root. */
const QA_H = "var(--pairs-qa-h, 0px)"
/** Height of the tournament page's pinned mobile band (title + section pills),
 *  measured into a CSS var; 0 on lg+, where it is display:none. */
const BAND_H = "var(--pairs-band-h, 0px)"
// Phone: everything pinned here must sit BELOW that band, not just the navbar —
// flush against it (no gap), so the list cannot show through between the two;
// the breathing room is the pinned card's own opaque top padding.
const QA_TOP = { base: `calc(${NAVBAR_TOP.base} + ${BAND_H})`, lg: CONTENT_STICKY_TOP.md }
const PANE_TOP_BELOW_QA = {
    base: `calc(${NAVBAR_TOP.base} + ${BAND_H} + ${QA_H})`,
    md: `calc(${CONTENT_STICKY_TOP.md} + ${QA_H})`,
}

/** Avatar with initials, used by the pair cards, the panel and the info dialog. */
export function PairAvatar({ name, eliminated }: { name: string; eliminated?: boolean }) {
    // Bela pairs are almost always named "Marko & Pero", so the separator has
    // to be dropped or every second avatar reads "M&" instead of "MP".
    const initials = (name || "?")
        .split(/\s+/)
        .filter((s) => /[\p{L}\p{N}]/u.test(s))
        .slice(0, 2)
        .map((s) => s[0]?.toUpperCase())
        .join("") || "?"
    return (
        <Box
            w="34px"
            h="34px"
            rounded="full"
            bg={eliminated ? "bg.muted" : "blue.subtle"}
            color={eliminated ? "fg.muted" : "blue.fg"}
            display="flex"
            alignItems="center"
            justifyContent="center"
            fontWeight="semibold"
            fontSize="xs"
            flexShrink={0}
        >
            {initials}
        </Box>
    )
}

/** Small uppercase group header with its count, e.g. "ELIMINIRANI · 4 para". */
function GroupHeading({ label, count, big = false }: {
    label: string
    count: number
    /** A column title (2026-12-05, owner): larger and centred over its column. */
    big?: boolean
}) {
    const plural = usePlural()
    return (
        <HStack mb={big ? "3" : "2"} gap="2" align="baseline" justify={big ? "center" : "flex-start"}>
            <Text
                fontSize={big ? "md" : "11px"} /* was 2xs */
                color="fg.muted"
                fontWeight="semibold"
                letterSpacing="wider"
                textTransform="uppercase"
            >
                {label}
            </Text>
            <Text fontSize={big ? "sm" : "xs"} color="fg.muted">
                {plural("tournament.pairs.groupCount", count)}
            </Text>
        </HStack>
    )
}

/** One counter in the header strip: an icon, the number, and its unit.
 *
 *  This replaces the old full-width card of 2xl numerals. The information is
 *  identical — how many pairs, against what cap, how many paid — but a chip
 *  the height of a Badge sits on one line next to the roster buttons instead
 *  of claiming a band of its own above them, which is what "make it denser"
 *  actually means here. `palette` tints the whole chip (yellow over capacity,
 *  green once everyone has paid) rather than colouring the numeral alone.
 *
 *  `size="xs"` is the mobile chip-row variant (see the base/sm header strip
 *  below): tighter padding and a smaller numeral so three chips plus a scroll
 *  affordance fit a 320px-wide phone without wrapping.
 *
 *  Exported because the Cjenik tab — the other editable tab on this page —
 *  carries the same header strip and should not grow a private copy of it. */
export function CounterChip({
    icon,
    value,
    label,
    palette,
    size = "sm",
    fill = false,
}: {
    icon: ReactNode
    value: number
    label: string
    palette?: "green" | "yellow"
    size?: "sm" | "xs"
    /** Share the row's width equally with the other chips, content centred. */
    fill?: boolean
}) {
    const dense = size === "xs"
    return (
        <HStack
            gap={dense ? "1" : "1.5"}
            px={dense ? "2" : "2.5"}
            py={dense ? "0.5" : "1"}
            rounded="full"
            borderWidth="1px"
            borderColor={palette ? `${palette}.muted` : "border.subtle"}
            bg={palette ? `${palette}.subtle` : "bg.subtle"}
            color={palette ? `${palette}.fg` : "fg.muted"}
            minW="0"
            flexShrink={fill ? 1 : 0}
            flex={fill ? "1 1 auto" : undefined}
            justifyContent={fill ? "center" : undefined}
        >
            <Box flexShrink={0} display="flex" aria-hidden>
                {icon}
            </Box>
            <Text
                fontSize={dense ? "xs" : "sm"}
                fontWeight="bold"
                fontFamily="mono"
                fontVariantNumeric="tabular-nums"
                lineHeight="1.2"
                flexShrink={0}
            >
                {value}
            </Text>
            <Text fontSize="xs" lineHeight="1.2" truncate>
                {label}
            </Text>
        </HStack>
    )
}

type PodiumRank = "first" | "second" | "third" | null

/** Result of persisting a quick-added pair — `id` 0 means "saved, row not
 *  located". On failure `error` is already user-facing text. */
export type QuickAddResult = { ok: true; id: number } | { ok: false; error: string }
export type QuickAddPair = (name: string, paid: boolean) => Promise<QuickAddResult>

/** Restore a soft-deleted pair; on failure `error` is already user-facing text
 *  (the roster-full / already-started 409s are mapped by the editor hook). */
export type RestorePair = (
    pairId: number,
) => Promise<{ ok: true; pair: PairShort } | { ok: false; error: string }>

/** Case/diacritics-insensitive, whitespace-collapsed comparison key. Used by
 *  the duplicate warning and the roster search. */
function fold(v: string | null | undefined): string {
    return (v ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/gi, "d")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim()
}

/** The search is shown from the first pair on (2026-12-07, owner); it used
 *  to wait for a roster long enough to scroll (8). */
const SEARCH_MIN_PAIRS = 1
const PAIR_NAME_MAX = 200
/** How long a freshly added row stays highlighted. */
const FLASH_MS = 1500

function readQuickPaid(key: string): boolean {
    try {
        return localStorage.getItem(key) === "1"
    } catch {
        return false
    }
}
function writeQuickPaid(key: string, v: boolean) {
    try {
        localStorage.setItem(key, v ? "1" : "0")
    } catch {
        /* storage blocked — the choice just is not remembered */
    }
}

/* The permanent quick-add row. Enter adds; a duplicate name asks first.
   The input is never disabled while a save is in flight (a disabled input
   drops focus and, on iOS, the keyboard) — submits are just ignored. A real,
   already-mounted input also means "Dodaj par" can focus it inside the tap
   gesture, which is all iOS needs, so the old off-screen keyboard proxy is
   gone. */
function QuickAddBar({
    inputRef,
    storageKey,
    existingNames,
    disabled,
    disabledTitle,
    fullMessage,
    onQuickAddPair,
    onAdded,
}: {
    inputRef: RefObject<HTMLInputElement | null>
    storageKey: string
    existingNames: string[]
    disabled: boolean
    disabledTitle: string
    /** Short message shown instead of the hint when the roster is full. */
    fullMessage: string | null
    onQuickAddPair: QuickAddPair
    onAdded: (id: number) => void
}) {
    const { t: tr } = useTranslation()
    const [value, setValue] = useState("")
    const [paid, setPaid] = useState(() => readQuickPaid(storageKey))
    const [dup, setDup] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [announce, setAnnounce] = useState("")
    const busyRef = useRef(false)

    const name = value.replace(/\s+/g, " ").trim()

    async function submit(force: boolean) {
        if (busyRef.current || disabled || !name) return
        if (!force && existingNames.some((n) => fold(n) === fold(name))) {
            setDup(true)
            return
        }
        busyRef.current = true
        setBusy(true)
        setError(null)
        setDup(false)
        const res = await onQuickAddPair(name, paid)
        busyRef.current = false
        setBusy(false)
        if (res.ok) {
            setValue("")
            setAnnounce(tr("tournament.pairs.quickAdded", { name }))
            if (res.id) onAdded(res.id)
        } else {
            setError(res.error)
        }
        inputRef.current?.focus({ preventScroll: true })
    }

    const hasError = !!error
    return (
        // A card of its own (2026-10-03, owner): the field, the "Označi plaćeno"
        // switch and the button read as one control instead of loose parts.
        <VStack
            align="stretch"
            gap="1.5"
            data-tour="quick-add-pair"
            bg="bg.panel"
            borderWidth="1px"
            borderColor="border.emphasized"
            rounded="l3" /* was xl */
            shadow="sm"
            p={{ base: "3", md: "3.5" }}
        >
            <Box
                display="flex"
                flexWrap={{ base: "wrap", md: "nowrap" }}
                alignItems="center"
                gap="2"
            >
                <InputGroup
                    startElement={<FiUserPlus />}
                    w="auto"
                    flex={{ base: "1 1 100%", md: "1 1 0" }}
                    minW="0"
                >
                    <Input
                        ref={inputRef}
                        value={value}
                        onChange={(e) => {
                            setValue(e.target.value)
                            if (dup) setDup(false)
                            if (error) setError(null)
                        }}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                e.preventDefault()
                                // While the duplicate warning is up, Enter must
                                // not silently confirm it — use the buttons.
                                if (!dup) void submit(false)
                            } else if (e.key === "Escape" && dup) {
                                e.preventDefault()
                                setDup(false)
                            }
                        }}
                        placeholder={tr("tournament.pairs.quickPlaceholder")}
                        aria-label={tr("tournament.pairs.quickLabel")}
                        aria-invalid={hasError || undefined}
                        maxLength={PAIR_NAME_MAX}
                        enterKeyHint="done"
                        autoComplete="off"
                        // 16px minimum: iOS zooms the page on focus below it.
                        fontSize="16px"
                        bg="bg.panel"
                        disabled={disabled}
                        title={disabled ? disabledTitle : undefined}
                    />
                </InputGroup>
                <Checkbox.Root
                    checked={paid}
                    onCheckedChange={(e) => {
                        const v = e.checked === true
                        setPaid(v)
                        writeQuickPaid(storageKey, v)
                    }}
                    disabled={disabled}
                    flexShrink={0}
                    px="3"
                    py="2"
                    rounded="l2" /* was lg */
                    borderWidth="1px"
                    borderColor="border.subtle"
                    bg="bg.subtle"
                >
                    <Checkbox.HiddenInput />
                    <Checkbox.Control />
                    <Checkbox.Label fontSize="sm" fontWeight="normal">
                        {tr("tournament.pairs.quickPaid")}
                    </Checkbox.Label>
                </Checkbox.Root>
                <Button
                    size="sm"
                    colorPalette="blue"
                    onClick={() => void submit(false)}
                    disabled={disabled || !name || dup}
                    loading={busy}
                    flexShrink={0}
                    ml={{ base: "auto", md: "0" }}
                    minH="40px"
                >
                    <FiPlus /> {tr("tournament.pairs.quickAdd")}
                </Button>
            </Box>
            <Box aria-live="polite" role="status">
                {dup && (
                    <HStack gap="2" wrap="wrap" color="yellow.fg" fontSize="sm">
                        <Text>{tr("tournament.pairs.quickDuplicate")}</Text>
                        <Button size="xs" variant="outline" colorPalette="yellow" onClick={() => void submit(true)}>
                            {tr("tournament.pairs.quickDuplicateAnyway")}
                        </Button>
                        <Button
                            size="xs"
                            variant="ghost"
                            onClick={() => {
                                setDup(false)
                                inputRef.current?.focus({ preventScroll: true })
                            }}
                        >
                            {tr("tournament.pairs.quickCancel")}
                        </Button>
                    </HStack>
                )}
                {error && (
                    <Text fontSize="sm" color="red.fg">
                        {error}
                    </Text>
                )}
                {!error && !dup && disabled && fullMessage && (
                    <Text fontSize="sm" color="fg.muted">
                        {fullMessage}
                    </Text>
                )}
            </Box>
            {/* Screen-reader-only confirmation; the highlight is the visual one. */}
            <Box
                aria-live="polite"
                role="status"
                position="absolute"
                w="1px"
                h="1px"
                overflow="hidden"
                clipPath="inset(50%)"
                whiteSpace="nowrap"
            >
                {announce}
            </Box>
        </VStack>
    )
}
export type PairsSectionProps = {
    /** Tournament status drives the podium marks and every lock below. */
    status: string | null | undefined
    winnerName?: string | null
    secondName: string | null
    thirdName: string | null
    /** Keys the remembered "Odmah plaćeno" choice per tournament. */
    tournamentUuid?: string
    /** The whole roster — used for the counters only. */
    pairs: PairShort[]
    /** Soft-deleted pairs ("Obrisani parovi"); the container passes [] unless
     *  the viewer may restore them (organiser/admin, tournament not started). */
    deletedPairs: PairShort[]
    restoringPairId: number | null
    onRestorePair: RestorePair
    /** Already bucketed + podium-ordered by the page's `pairsView` memo. */
    displayActivePairs: PairShort[]
    displayEliminatedPairs: PairShort[]
    paidCount: number
    capacity: number | null
    /** Open "looking for a partner" ads, shown above the split. */
    pairRequests: PairRequest[]
    pairRequestsCollapsed: boolean
    onTogglePairRequests: () => void
    /** True once the tournament is under way — pair editing is frozen. */
    tournamentAlready: boolean
    /** True once FINISHED — everything is frozen. */
    tournamentLocked: boolean
    canEdit: boolean
    /** Whether the current visitor already registered a pair here. */
    userAlreadyRegistered: boolean
    showSelfRegisterButton: boolean
    savingPairs: boolean
    approvingPairId: number | null
    buyingLifePairId: number | null
    /** Pair ids whose paid flag is still sitting in the offline queue. */
    pendingPairPaid: Map<number, boolean>
    /** Persists a brand-new named pair at once (quick-add field). */
    onQuickAddPair: QuickAddPair
    onChangePairName: (id: number, name: string) => void
    onPairNameBlur: (p: PairShort) => void
    /** Drops an unsaved row outright; saved pairs go through the dialog. */
    onRemoveTempPair: (id: number) => void
    onRequestDeletePair: (p: PairShort) => void
    onApprovePair: (p: PairShort) => void
    onBuyExtraLife: (p: PairShort) => void
    onTogglePaid: (pairId: number, nextPaid: boolean) => void
    /** Stamps the intended paid value BEFORE the name input's blur fires. */
    onStagePaid: (pairId: number, nextPaid: boolean) => void
    /** May this pair still buy a repasaž life right now? */
    isLifeEligible: (p: PairShort) => boolean
    /** "Po grupama" (2026-12-12): rows carry the pair's group instead of the
     *  "ima život" chip — the format sells no lives. */
    groupsFormat?: boolean
    /** May this withdrawn pair still be put back ("Vrati u turnir")? */
    canReinstatePair: (p: PairShort) => boolean
    /** The pair whose withdraw / reinstate request is in flight. */
    withdrawingPairId: number | null
    onReinstatePair: (p: PairShort) => void
    onOpenPairInfo: (id: number) => void
    onSelfRegisterClick: () => void
    /** PodiumEditor, rendered by the page only when it applies. */
    podiumSlot?: ReactNode
    /** Organiser's public/hidden roster switch, shown at the end of the search row. */
    visibilitySlot?: ReactNode
    /** Organiser's action at the START of the search row (the cash-box button). */
    leadingSlot?: ReactNode
    /** Lives one pair may buy in this tournament: 1, or 2 with a second repassage. */
    maxLives?: number
}

export default function PairsSection(props: PairsSectionProps) {
    const { t: tr } = useTranslation()
    const {
        status,
        winnerName,
        secondName,
        thirdName,
        pairs,
        deletedPairs,
        restoringPairId,
        onRestorePair,
        displayActivePairs,
        displayEliminatedPairs,
        capacity,
        pairRequests,
        pairRequestsCollapsed,
        onTogglePairRequests,
        tournamentAlready,
        tournamentLocked,
        canEdit,
        userAlreadyRegistered,
        showSelfRegisterButton,
        savingPairs,
        approvingPairId,
        buyingLifePairId,
        pendingPairPaid,
        onQuickAddPair,
        tournamentUuid,
        onChangePairName,
        onPairNameBlur,
        onRemoveTempPair,
        onRequestDeletePair,
        onApprovePair,
        onBuyExtraLife,
        onTogglePaid,
        onStagePaid,
        isLifeEligible,
        groupsFormat = false,
        canReinstatePair,
        withdrawingPairId,
        onReinstatePair,
        onOpenPairInfo,
        onSelfRegisterClick,
        podiumSlot,
        visibilitySlot,
        leadingSlot,
        maxLives = 1,
    } = props

    const finished = status === "FINISHED"
    // "Kupi život" just pressed for this pair: once it shows up among the
    // pairs in play, its row slides in from the right-hand (eliminated) column
    // — see `.bela-revive` in index.css. Cleared when the animation is over.
    const [reviveId, setReviveId] = useState<number | null>(null)
    useEffect(() => {
        if (reviveId == null) return
        const back = pairs.some((x) => x.id === reviveId && !x.isEliminated)
        // Not back yet: give the purchase a while, then forget it (refused, offline).
        const timer = window.setTimeout(() => setReviveId(null), back ? 900 : 8000)
        return () => window.clearTimeout(timer)
    }, [reviveId, pairs])
    // The pair whose name is being edited in its row (pencil next to the name).
    const [editingNameId, setEditingNameId] = useState<number | null>(null)
    // Quick add is hidden once the tournament has started (owner, 2026-12-05): no new pairs after the start.
    const showQuickAdd = canEdit && !tournamentLocked && status !== "STARTED"
    const atCapacity = capacity != null && pairs.length >= capacity

    const norm = (v: string | null | undefined) => (v ?? "").trim().toLowerCase()
    const podiumRankOf = (p: PairShort): PodiumRank => {
        if (!finished || !p.name) return null
        if (winnerName && norm(p.name) === norm(winnerName)) return "first"
        if (secondName && norm(p.name) === norm(secondName)) return "second"
        if (thirdName && norm(p.name) === norm(thirdName)) return "third"
        return null
    }

    /* Bela's three buckets. `displayActivePairs` / `displayEliminatedPairs`
       arrive already podium-ordered from the page; pending self-registrations
       are lifted out of both so the organiser's queue is the first thing the
       column shows. */
    const pendingPairs = useMemo(
        () => [...displayActivePairs, ...displayEliminatedPairs].filter((p) => !!p.pendingApproval),
        [displayActivePairs, displayEliminatedPairs],
    )
    // Pairs quick-added in this visit go FIRST (newest on top), so the row the
    // organiser just typed is where the eye already is instead of at the
    // bottom of a long roster. Unsaved (temp id) rows follow, then the rest in
    // the page's own order.
    const [recentIds, setRecentIds] = useState<number[]>([])
    const activeRows = useMemo(() => {
        const rows = displayActivePairs.filter((p) => !p.pendingApproval)
        const recent = recentIds
            .map((id) => rows.find((p) => p.id === id))
            .filter((p): p is PairShort => !!p)
        const rest = rows.filter((p) => !recentIds.includes(p.id))
        return [...recent, ...rest.filter((p) => p.id < 0), ...rest.filter((p) => p.id >= 0)]
    }, [displayActivePairs, recentIds])
    const eliminatedRows = useMemo(
        () => displayEliminatedPairs.filter((p) => !p.pendingApproval),
        [displayEliminatedPairs],
    )

    /* ── Master/detail selection ───────────────────────────────────────────
       A brand-new row is a temp id (negative) that the blur save swaps for a
       real one, which would otherwise close the panel the organiser is still
       working in. `lastSelectedName` remembers what was selected so the
       re-keyed row can be picked back up; if the pair genuinely went away
       (deleted) nothing matches and the selection clears, which is right. */
    const [selectedPairId, setSelectedPairId] = useState<number | null>(null)
    const lastSelectedNameRef = useRef<string>("")

    const selectedPair = useMemo(
        () => pairs.find((p) => p.id === selectedPairId) ?? null,
        [pairs, selectedPairId],
    )

    useEffect(() => {
        if (selectedPair) lastSelectedNameRef.current = selectedPair.name
    }, [selectedPair])

    useEffect(() => {
        if (selectedPairId == null) return
        if (pairs.some((p) => p.id === selectedPairId)) {
            return
        }
        // Only a TEMP row can come back under a new id. A saved pair that
        // disappeared was deleted, and re-selecting a namesake (two pairs may
        // legitimately share a name) would be the wrong guess.
        const wanted = selectedPairId < 0 ? norm(lastSelectedNameRef.current) : ""
        const reborn = wanted ? pairs.find((p) => norm(p.name) === wanted) : undefined
        setSelectedPairId(reborn ? reborn.id : null)
    }, [pairs, selectedPairId])

    /* ── Quick add + search ─────────────────────────────────────────── */
    const quickInputRef = useRef<HTMLInputElement | null>(null)
    const [flashId, setFlashId] = useState<number | null>(null)
    const flashTimerRef = useRef<number | undefined>(undefined)
    const scrolledFlashRef = useRef<number | null>(null)
    const [query, setQuery] = useState("")

    const handleAdded = useCallback((id: number) => {
        setRecentIds((r) => [id, ...r.filter((x) => x !== id)])
        setFlashId(id)
        scrolledFlashRef.current = null
        window.clearTimeout(flashTimerRef.current)
        flashTimerRef.current = window.setTimeout(() => setFlashId(null), FLASH_MS)
    }, [])
    useEffect(() => () => window.clearTimeout(flashTimerRef.current), [])

    /* "Obrisani parovi": collapsed by default from 4 rows up, open below that.
       The choice is lifted here because the list is mounted twice (lg+ pane
       and the single column) and both copies must agree. */
    const [deletedOpenChoice, setDeletedOpenChoice] = useState<boolean | null>(null)
    const [restoreError, setRestoreError] = useState<string | null>(null)
    // Collapsed by default (owner, 2026-10-03); opens only when the organiser asks.
    const deletedOpen = deletedOpenChoice ?? false
    const showDeleted = canEdit && !tournamentAlready && !tournamentLocked && deletedPairs.length > 0
    async function handleRestore(p: PairShort) {
        setRestoreError(null)
        const r = await onRestorePair(p.id)
        if (r.ok) handleAdded(r.pair.id)
        else setRestoreError(r.error)
    }

    // Scroll the new row into view once it exists in the DOM. The pairs prop
    // can lag the add by a render (react-query notifies asynchronously), so
    // this re-runs on `pairs` until the row is found. Both list copies are
    // mounted; the hidden one has no offsetParent.
    useEffect(() => {
        if (flashId == null || scrolledFlashRef.current === flashId) return
        const nodes = Array.from(document.querySelectorAll<HTMLElement>(`[data-pair-row="${flashId}"]`))
        const el = nodes.find((n) => n.offsetParent !== null)
        if (!el) return
        scrolledFlashRef.current = flashId
        const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        el.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" })
    }, [flashId, pairs, activeRows])

    const showSearch = pairs.length >= SEARCH_MIN_PAIRS || query !== ""
    const foldedQuery = fold(query)
    // The selected pair always stays listed: filtering must never yank the row
    // whose panel (or accordion) the organiser has open.
    const matches = (p: PairShort) =>
        !foldedQuery || p.id === selectedPairId || matchesQuery(query, p.name)
    const visiblePending = pendingPairs.filter(matches)
    const visibleActive = activeRows.filter(matches)
    const visibleEliminated = eliminatedRows.filter(matches)
    const noResults =
        foldedQuery !== "" &&
        visiblePending.length + visibleActive.length + visibleEliminated.length === 0

    // The quick-add card is pinned under the navbar; the panes and the search
    // pin BELOW it, so its measured height goes into a CSS variable on the root.
    const rootRef = useRef<HTMLDivElement>(null)
    const qaRef = useRef<HTMLDivElement>(null)
    useEffect(() => {
        const el = qaRef.current
        const root = rootRef.current
        const band = document.querySelector<HTMLElement>("[data-tournament-band]")
        if (!root) return
        const apply = () => {
            root.style.setProperty("--pairs-qa-h", el ? `${Math.ceil(el.getBoundingClientRect().height)}px` : "0px")
            root.style.setProperty("--pairs-band-h", band ? `${Math.ceil(band.getBoundingClientRect().height)}px` : "0px")
        }
        apply()
        const ro = new ResizeObserver(apply)
        if (el) ro.observe(el)
        if (band) ro.observe(band)
        window.addEventListener("resize", apply)
        return () => {
            ro.disconnect()
            window.removeEventListener("resize", apply)
        }
    }, [canEdit, tournamentLocked, showQuickAdd])

    const searchBox = showSearch ? (
        <InputGroup
            startElement={<FiSearch />}
            endElement={
                query ? (
                    <IconButton
                        aria-label={tr("tournament.pairs.searchClear")}
                        size="2xs"
                        variant="ghost"
                        onClick={() => setQuery("")}
                    >
                        <FiX />
                    </IconButton>
                ) : undefined
            }
            w="full"
            flexShrink={0}
        >
            <Input
                size="sm"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === "Escape" && query) setQuery("")
                }}
                placeholder={tr("tournament.pairs.searchPlaceholder")}
                aria-label={tr("tournament.pairs.searchPlaceholder")}
                fontSize="16px"
                bg="bg.panel"
            />
        </InputGroup>
    ) : null

    /** Playing on the last life the tournament sells — nothing more to buy. */
    const lastLifeInUse = (p: PairShort) => livesOf(p) > 0 && livesOf(p) >= maxLives

    /* Search and the visibility switch share one row; with too few pairs for a
       search the switch sits alone at the row's end. On phones the organiser's
       buttons (cash box, podium, "Izbaci par") drop to a row of their own
       under the search (2026-12-12, owner), where they have room for labels. */
    const toolbar = searchBox || visibilitySlot || leadingSlot ? (
        <HStack gap="2" align="center" wrap={{ base: "wrap", md: "nowrap" }}>
            {leadingSlot && (
                <HStack
                    gap="2"
                    order={{ base: 1, md: 0 }}
                    w={{ base: "full", md: "auto" }}
                    flexShrink={0}
                    // Zero basis: equal halves whatever the labels' lengths.
                    css={{ "& > *": { flex: { base: "1 1 0", md: "initial" }, minWidth: { base: "0", md: "auto" } } }}
                >
                    {leadingSlot}
                </HStack>
            )}
            {/* Phones: search and the switch split the row in two, lining up
                with the buttons under them (2026-12-12, owner). */}
            <Box flex={{ base: "1 1 0", md: "1" }} minW="0">{searchBox}</Box>
            {visibilitySlot && (
                <Box
                    flex={{ base: "1 1 0", md: "initial" }}
                    minW="0"
                    flexShrink={{ md: 0 }}
                    css={{ "& > *": { width: { base: "100%", md: "auto" } } }}
                >
                    {visibilitySlot}
                </Box>
            )}
        </HStack>
    ) : null

    /* Removing a pair — the one destructive action, shared by the panel's
       "Ukloni" and the inline reject on a pending row. An unsaved (temp id)
       row is dropped outright; a saved one goes through the page's
       ConfirmDialog, exactly as before. */
    function handleDeletePair(p: PairShort) {
        if (p.id <= 0) {
            onRemoveTempPair(p.id)
            setSelectedPairId((cur) => (cur === p.id ? null : cur))
            return
        }
        onRequestDeletePair(p)
    }

    /* The guided tour anchors on "a pair card": whichever row renders first,
       so the step still finds a target when every pair is pending or out. */
    const tourAnchorId = (pendingPairs[0] ?? activeRows[0] ?? eliminatedRows[0])?.id ?? null

    /* ---------- One card in the LEFT list ----------
       `inline` is the below-lg accordion mode: the row renders its own detail
       panel underneath itself when it is the selected one. The lg+ split
       passes false — there the panel lives in the right-hand pane. */
    function renderPairRow(p: PairShort, eliminated: boolean, tourAnchor: boolean) {
        const hasServerId = typeof p.id === "number" && p.id > 0
        const isPending = !!p.pendingApproval
        // "Board" mode (2026-12-05, owner): once the tournament has started
        // there is no detail panel any more — the row carries the record, the
        // life chip and the "Kupi život" action itself, and a tap opens the
        // pair's match history. Before the start the row still selects the
        // pair for the panel (kotizacija, rename, remove live there).
        const board = tournamentAlready
        const selected = !board && p.id === selectedPairId
        const flashing = p.id === flashId
        const rank = podiumRankOf(p)
        const isPodium = rank != null
        const paid = !!p.paid
        // Kotizacija is only a thing before the tournament starts, only for an
        // approved pair, and only for whoever can edit the roster — the same
        // gate the panel's "Plati" sits behind.
        const canPayInRow = canEdit && !tournamentLocked && !tournamentAlready && !isPending
        // A tournament started with unpaid pairs (allowUnpaid): the fee is
        // marked from the board row. Only towards "paid" — nothing to undo
        // a stray tap there, and an unpaid mark mid-tournament has no use.
        const canPayOnBoard = board && canEdit && !tournamentLocked && !isPending && hasServerId && !paid
        // Approve / reject, right in the pending row — same gate as the two
        // buttons in the panel ("Odobri" is canEdit + pending; "Ukloni" is
        // canEdit + not-yet-started), so nothing becomes reachable here that
        // was not reachable one tap deeper.
        const canApproveInRow = canEdit && isPending
        const canRejectInRow = canEdit && isPending && !tournamentAlready
        const canRename = canEdit && !tournamentAlready && !tournamentLocked
        // Out for good (2026-12-05, owner): eliminated and no life can be
        // bought any more — a second loss, the next round already drawn, or
        // the tournament over. The others on the right can still come back.
        const withdrawn = !!p.withdrawnAt
        const reinstatable = board && canEdit && !tournamentLocked && eliminated
            && withdrawn && hasServerId && canReinstatePair(p)
        // A withdrawn pair that can still be put back is not "out for good":
        // its row must not be dimmed under the "Vrati u turnir" button.
        const outForGood = board && eliminated && !isPodium && !isPending && !reinstatable
            && (tournamentLocked || !isLifeEligible(p))
        const reviving = p.id === reviveId && !eliminated
        // Same gate as the panel's "Život" button, but only offered when it
        // can actually be pressed — a row has no room for a disabled one.
        const lifeBuyable = board && canEdit && !tournamentLocked && !isPending
            && hasServerId && isLifeEligible(p)

        // One status line under the name. Whatever the organiser is scanning
        // for at that moment: the approval queue first, then the running
        // record once matches exist, and the kotizacija state before that —
        // which is the thing they are literally checking at the door.
        const statusLine = isPending
            ? { text: tr("tournament.pairs.pendingApproval"), color: "yellow.fg" }
            : tournamentAlready
                ? {
                    text: eliminated
                        ? `${tr("tournament.pairs.winLoss", { wins: p.wins ?? 0, losses: p.losses ?? 0 })} · ${tr("tournament.pairs.eliminated")}`
                        : lastLifeInUse(p) && !finished
                            ? `${tr("tournament.pairs.winLoss", { wins: p.wins ?? 0, losses: p.losses ?? 0 })} · ${tr("tournament.pairs.noLife")}`
                            : tr("tournament.pairs.winLoss", { wins: p.wins ?? 0, losses: p.losses ?? 0 }),
                    color: "fg.muted",
                }
                : {
                    text: paid ? tr("tournament.pairs.paid") : tr("tournament.pairs.unpaid"),
                    color: paid ? "green.fg" : "red.fg",
                }

        // Accordion semantics: a second tap on the open row closes it again.
        // On lg+ that reads as "deselect", which is the same gesture.
        const toggle = () => {
            if (board) {
                if (hasServerId) onOpenPairInfo(p.id)
                return
            }
        }

        const row = (
            <Box
                key={p.id}
                // A tap opens the match history once the tournament runs;
                // before that the row is not a control at all (2026-12-05,
                // owner: nothing to expand — the actions are in the row).
                role={board ? "button" : undefined}
                tabIndex={board ? 0 : undefined}
                title={board ? tr("tournament.pairs.matchHistory") : undefined}
                data-tour={tourAnchor ? "detail-first-pair" : undefined}
                data-pair-row={p.id}
                onClick={toggle}
                onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        toggle()
                    }
                }}
                cursor={board ? "pointer" : "default"}
                borderWidth={selected || flashing || isPodium || isPending ? "2px" : "1px"}
                borderColor={
                    selected ? "blue.solid"
                        : flashing ? "green.solid"
                        : rank === "first" ? "yellow.solid"
                        : rank === "second" ? "border.emphasized"
                        : rank === "third" ? "tan"
                        : isPending ? "yellow.solid"
                        : "border.subtle"
                }
                rounded="l3" /* was xl */
                px="3"
                py="2.5"
                bg={
                    selected ? "blue.subtle"
                        : flashing ? "green.subtle"
                        : rank === "first" ? "yellow.subtle"
                        : rank === "third" ? "tan.subtle"
                        : isPending ? "yellow.subtle"
                        : eliminated ? "bg.subtle"
                        : "bg.panel"
                }
                className={reviving ? "bela-revive" : undefined}
                opacity={outForGood ? 0.55 : reinstatable ? 1 : !isPodium && eliminated ? 0.85 : 1}
                transition={flashing ? "border-color 0.12s, background 0.12s" : "border-color 0.6s, background 0.6s"}
                css={{ "@media (prefers-reduced-motion: reduce)": { transition: "none" } }}
            >
                <HStack gap="2.5" align="center">
                    <PairAvatar name={p.name} eliminated={eliminated && !isPodium} />
                    {rank === "first" && (
                        <Box color="yellow.fg" flexShrink={0} title={tr("tournament.place.first")}>
                            <FaTrophy size={18} />
                        </Box>
                    )}
                    {rank === "second" && (
                        <Box color="fg.muted" flexShrink={0} title={tr("tournament.place.second")}>
                            <FaMedal size={18} />
                        </Box>
                    )}
                    {rank === "third" && (
                        <Box color="tan" flexShrink={0} title={tr("tournament.place.third")}>
                            <FaMedal size={18} />
                        </Box>
                    )}
                    <Box flex="1" minW="0">
                        {canRename && (editingNameId === p.id || p.id < 0) ? (
                            <Input
                                size="xs"
                                variant="flushed"
                                autoFocus
                                maxLength={PAIR_NAME_MAX}
                                value={p.name}
                                onChange={(e) => onChangePairName(p.id, e.target.value)}
                                onBlur={() => {
                                    setEditingNameId(null)
                                    onPairNameBlur(p)
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur()
                                }}
                                onClick={(e) => e.stopPropagation()}
                                placeholder={tr("tournament.pairs.nameLabel")}
                                aria-label={tr("tournament.pairs.nameLabel")}
                                fontSize="sm"
                                fontWeight="medium"
                            />
                        ) : (
                            <HStack gap="1" minW="0">
                                {/* Rename, before the start only (2026-12-05,
                                    owner) — the panel that held the name field
                                    is gone. Saves on blur / Enter through the
                                    same props the panel used. */}
                                {canRename && (
                                    <IconButton
                                        aria-label={tr("tournament.pairs.editName")}
                                        title={tr("tournament.pairs.editName")}
                                        size="2xs"
                                        variant="ghost"
                                        color="fg.muted"
                                        flexShrink={0}
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            setEditingNameId(p.id)
                                        }}
                                    >
                                        <FiEdit2 />
                                    </IconButton>
                                )}
                                <Text
                                    fontSize="sm"
                                    fontWeight={isPodium ? "bold" : "medium"}
                                    color="fg.ink"
                                    textDecoration={outForGood ? "line-through" : undefined}
                                    truncate
                                >
                                    {p.name?.trim() ? p.name : tr("tournament.pairs.noName")}
                                </Text>
                            </HStack>
                        )}
                        {board && !isPending ? (
                            <HStack gap="1.5" mt="1" wrap="wrap">
                                <Badge size="sm" variant="subtle" colorPalette="gray" fontFamily="mono">
                                    {tr("tournament.pairs.winLoss", { wins: p.wins ?? 0, losses: p.losses ?? 0 })}
                                </Badge>
                                {/* Same three states as the old panel: still on
                                    the first life, the bought life in use, out. */}
                                {groupsFormat && p.groupNo != null && (
                                    <Badge size="sm" variant="subtle" colorPalette="brand">
                                        {tr("tournament.groups.groupName", { name: groupLabel(p.groupNo) })}
                                    </Badge>
                                )}
                                {!groupsFormat && !eliminated && (p.losses ?? 0) === 0 && (
                                    <Badge size="sm" variant="subtle" colorPalette="green">
                                        <FiHeart size={10} /> {tr("tournament.pairs.hasLife")}
                                    </Badge>
                                )}
                                {/* Over once the tournament is: nobody buys a life then
                                    (2026-12-06, owner). */}
                                {!finished && !eliminated && lastLifeInUse(p) && (
                                    <Badge size="sm" variant="subtle" colorPalette="red">
                                        <FiHeart size={10} /> {tr("tournament.pairs.noLife")}
                                    </Badge>
                                )}
                                {/* Left the tournament ("Izbaci par", 2026-12-12): its
                                    own chip, and the way back while the round lasts. */}
                                {eliminated && !isPodium && withdrawn && (
                                    <Badge size="sm" variant="solid" colorPalette="gray">
                                        <FiUserMinus size={10} /> {tr("tournament.pairs.withdraw.badge")}
                                    </Badge>
                                )}
                                {reinstatable && (
                                    <Button
                                        size="xs"
                                        h="6"
                                        px="2"
                                        variant="solid"
                                        colorPalette="green"
                                        loading={withdrawingPairId === p.id}
                                        disabled={withdrawingPairId != null}
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            setReviveId(p.id)
                                            onReinstatePair(p)
                                        }}
                                    >
                                        <FiRotateCcw /> {tr("tournament.pairs.withdraw.reinstate")}
                                    </Button>
                                )}
                                {eliminated && !isPodium && !withdrawn && (outForGood ? (
                                    <Badge size="sm" variant="solid" colorPalette="gray">
                                        <FiX size={10} /> {tr("tournament.pairs.eliminatedFinal")}
                                    </Badge>
                                ) : (
                                    <Badge size="sm" variant="subtle" colorPalette="gray">
                                        {tr("tournament.pairs.eliminated")}
                                    </Badge>
                                ))}
                                {/* Started with the entry fee still owed
                                    (2026-12-19, review): the start dialog
                                    promises it can be marked later, so the
                                    row says so and carries the button. Gone
                                    once paid — a paid pair shows nothing. */}
                                {!paid && !isPending && (
                                    <Badge size="sm" variant="subtle" colorPalette="red">
                                        <FiX size={10} /> {tr("tournament.pairs.unpaid")}
                                    </Badge>
                                )}
                                {canPayOnBoard && (
                                    <Button
                                        size="xs"
                                        h="6"
                                        px="2"
                                        variant="solid"
                                        colorPalette="red"
                                        loading={pendingPairPaid.has(p.id)}
                                        title={tr("tournament.pairs.markPaidTitle")}
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            onTogglePaid(p.id, true)
                                        }}
                                    >
                                        <FiDollarSign /> {tr("tournament.pairs.markPaid")}
                                    </Button>
                                )}
                                {lifeBuyable && (
                                    <Button
                                        size="xs"
                                        h="6"
                                        px="2"
                                        variant="solid"
                                        colorPalette="green"
                                        loading={buyingLifePairId === p.id}
                                        disabled={buyingLifePairId != null}
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            setReviveId(p.id)
                                            onBuyExtraLife(p)
                                        }}
                                    >
                                        <FiHeart /> {tr(livesOf(p) > 0 ? "tournament.pairs.life.buySecond" : "tournament.pairs.life.buy")}
                                    </Button>
                                )}
                            </HStack>
                        ) : !board && !isPending ? (
                            /* Before the start (2026-12-05, owner): the panel's
                               "Nije plaćeno · Plati · Ukloni" sits right under
                               the name. Same props and gates as the panel's
                               buttons, so the offline queue and the confirm
                               on "Ukloni" behave identically. */
                            <HStack gap="1.5" mt="1" wrap={{ base: "wrap", md: "nowrap" }}>
                                {/* Fixed widths: "Plaćeno" and "Nije plaćeno",
                                    and the two button labels, differ in length —
                                    every row lines up whatever its state. */}
                                <Badge
                                    size="sm"
                                    variant="subtle"
                                    colorPalette={paid ? "green" : "red"}
                                    minW="100px"
                                    justifyContent="center"
                                    flexShrink={0}
                                >
                                    {paid ? <FiCheck size={10} /> : <FiX size={10} />}
                                    {paid ? tr("tournament.pairs.paid") : tr("tournament.pairs.unpaid")}
                                </Badge>
                                {canPayInRow && (
                                    <Button
                                        size="xs"
                                        h="6"
                                        px="2"
                                        // One width for both labels, so the row does
                                        // not reflow when the state flips.
                                        minW="150px"
                                        flexShrink={0}
                                        variant={paid ? "outline" : "solid"}
                                        colorPalette={paid ? "green" : "red"}
                                        // Same mousedown-before-blur trick as the panel: on a
                                        // temp row the intended paid value has to be staged
                                        // before the name input's blur save reads it.
                                        onMouseDown={() => {
                                            if (p.id < 0) onStagePaid(p.id, !paid)
                                        }}
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            onTogglePaid(p.id, !paid)
                                        }}
                                        loading={pendingPairPaid.has(p.id) || (savingPairs && p.id < 0)}
                                        disabled={savingPairs}
                                        title={paid
                                            ? tr("tournament.pairs.markUnpaidTitle")
                                            : tr("tournament.pairs.markPaidTitle")}
                                    >
                                        <FiDollarSign />{" "}
                                        {paid ? tr("tournament.pairs.markUnpaid") : tr("tournament.pairs.markPaid")}
                                    </Button>
                                )}
                                {/* "Ukloni" as an icon-only chip, the same height
                                    as its neighbours (2026-12-05, owner): with its
                                    label the chips broke onto a second line. Still
                                    confirmed by the dialog. */}
                                {canEdit && (
                                    <IconButton
                                        aria-label={tr("tournament.pairs.removePair")}
                                        title={tr("tournament.pairs.removePair")}
                                        size="xs"
                                        h="6"
                                        minW="8"
                                        variant="outline"
                                        colorPalette="red"
                                        flexShrink={0}
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            handleDeletePair(p)
                                        }}
                                    >
                                        <FiTrash2 />
                                    </IconButton>
                                )}
                            </HStack>
                        ) : (
                            <Text fontSize="11px" /* was 2xs */ color={statusLine.color} fontWeight={600} lineHeight="1.35" truncate>
                                {statusLine.text}
                            </Text>
                        )}
                    </Box>
                    {/* Approve / reject without opening the pair. The queue
                        an organiser works through at the door is ČEKAJU
                        ODOBRENJE, and every decision there used to cost a
                        detail screen. Both stop the row's own click so the
                        accordion does not toggle underneath the tap, and both
                        call exactly the props the panel's buttons call —
                        onApprovePair and the shared handleDeletePair, which
                        keeps the ConfirmDialog on the destructive one.
                        Approve is not confirmed: it is trivially reversible
                        with "Ukloni", a reject is not. */}
                    {canApproveInRow && (
                        <IconButton
                            aria-label={tr("tournament.pairs.approveTitle")}
                            title={tr("tournament.pairs.approveTitle")}
                            size="xs"
                            variant="solid"
                            colorPalette="green"
                            rounded="full"
                            boxSize={{ base: "40px", md: "28px" }}
                            minW={{ base: "40px", md: "28px" }}
                            onClick={(e) => {
                                e.stopPropagation()
                                onApprovePair(p)
                            }}
                            loading={approvingPairId === p.id}
                            disabled={approvingPairId != null || !hasServerId}
                            flexShrink={0}
                        >
                            <FiCheck />
                        </IconButton>
                    )}
                    {canRejectInRow && (
                        <IconButton
                            aria-label={tr("tournament.pairs.rejectTitle")}
                            title={tr("tournament.pairs.rejectTitle")}
                            size="xs"
                            variant="outline"
                            colorPalette="red"
                            rounded="full"
                            boxSize={{ base: "40px", md: "28px" }}
                            minW={{ base: "40px", md: "28px" }}
                            onClick={(e) => {
                                e.stopPropagation()
                                handleDeletePair(p)
                            }}
                            disabled={approvingPairId === p.id}
                            flexShrink={0}
                        >
                            <FiX />
                        </IconButton>
                    )}
                    {/* On a pending row below md the two 40px decision buttons
                        need the width, and "Povijest mečeva" is empty anyway
                        for a pair that has not been approved, let alone
                        played — so that is what gives way, not the chevron
                        the accordion depends on. It comes back at md+. */}
                    <IconButton
                        aria-label={tr("tournament.pairs.matchHistory")}
                        size="xs"
                        variant="ghost"
                        onClick={(e) => {
                            e.stopPropagation()
                            onOpenPairInfo(p.id)
                        }}
                        disabled={!hasServerId}
                        title={tr("tournament.pairs.matchHistory")}
                        flexShrink={0}
                        display={
                            canApproveInRow || canRejectInRow
                                ? { base: "none", md: "inline-flex" }
                                : "inline-flex"
                        }
                    >
                        <FiInfo />
                    </IconButton>
                </HStack>
            </Box>
        )

        return row
    }

    /* ---------- The LEFT column ----------
       `inline` is threaded straight through to the rows: the below-lg copy
       renders the open pair's panel under its own row, the lg+ copy does not
       (its panel is the right-hand pane). Both copies stay mounted and are
       toggled by `display`, exactly as before. */
    const renderList = () =>
        pairs.length > 0 && noResults ? (
            <Box
                borderWidth="1px"
                borderColor="border.subtle"
                borderStyle="dashed"
                rounded="l3" /* was xl */
                bg="bg.panel"
            >
                <EmptyState
                    compact
                    icon={FiSearch}
                    title={tr("tournament.pairs.searchNoResults")}
                    description={tr("tournament.pairs.searchNoResultsDescription")}
                    action={
                        <Button size="xs" variant="outline" onClick={() => setQuery("")}>
                            {tr("tournament.pairs.searchClearFilter")}
                        </Button>
                    }
                />
            </Box>
        ) : pairs.length === 0 ? (
            <Box
                borderWidth="1px"
                borderColor="border.subtle"
                borderStyle="dashed"
                rounded="l3" /* was xl */
                bg="bg.panel"
            >
                <EmptyState
                    icon={FiUser}
                    title={tr(
                        finished
                            ? "tournament.pairs.finishedEmptyTitle"
                            : "tournament.pairs.emptyTitle",
                    )}
                    description={
                        finished
                            ? tr("tournament.pairs.finishedEmptyDescription")
                            : canEdit
                                ? tr("tournament.pairs.emptyDescription")
                                : tr("tournament.pairs.emptyDescriptionReadonly")
                    }
                />
            </Box>
        ) : (
            <VStack align="stretch" gap="4">
                {visiblePending.length > 0 && (
                    <Box>
                        <GroupHeading label={tr("tournament.pairs.pendingHeading")} count={visiblePending.length} />
                        <VStack align="stretch" gap="2">
                            {visiblePending.map((p) => renderPairRow(p, !!p.isEliminated, p.id === tourAnchorId))}
                        </VStack>
                    </Box>
                )}

                {/* No heading here on purpose — see the active chip in the
                    header strip. The other two groups keep theirs. */}
                {visibleActive.length > 0 && (
                    <VStack align="stretch" gap="2">
                        {visibleActive.map((p) => renderPairRow(p, !!p.isEliminated, p.id === tourAnchorId))}
                    </VStack>
                )}

                {visibleEliminated.length > 0 && (
                    <Box>
                        <GroupHeading label={tr("tournament.pairs.eliminatedHeading")} count={visibleEliminated.length} />
                        <VStack align="stretch" gap="2">
                            {visibleEliminated.map((p) => renderPairRow(p, true, p.id === tourAnchorId))}
                        </VStack>
                    </Box>
                )}
            </VStack>
        )

    const openRequests = pairRequests.filter((r) => r.status === "OPEN")

    // The three counter chips (pairs / paid / active) are gone (2026-12-05,
    // owner): the column headings already carry the counts.
    // The organiser's sync pill ("Spremam…", "N promjena čeka", offline) is
    // part of THIS screen; hidden while idle.
    // It FLOATS (zero-height slot, pill positioned over it): in the flow it
    // took a line of its own for the second a save lasted, so every tap on
    // "Označi plaćeno" pushed the whole roster down and back up — which read
    // as the page refreshing (2026-12-06, reported).
    const syncPill = canEdit ? (
        <Box w="full" h="0" position="relative" zIndex={5} css={{ pointerEvents: "none" }}>
            <Box
                position="absolute"
                top="0"
                left="50%"
                transform="translateX(-50%)"
                rounded="full"
                bg="bg.panel"
                shadow="sm"
                css={{ pointerEvents: "auto", "&:empty": { display: "none" } }}
            >
                <SyncIndicator tournamentUuid={tournamentUuid} hideWhenIdle />
            </Box>
        </Box>
    ) : null
    const chipsWrapRow = syncPill
    const chipsScrollRow = syncPill

    /* The list column: search (from SEARCH_MIN_PAIRS pairs on) right above the
       list it filters, then the list, then — directly after it — "Obrisani
       parovi". Both mounted copies get the same pieces. */
    const deletedBlock = showDeleted ? (
        <DeletedPairsSection
            pairs={deletedPairs}
            open={deletedOpen}
            onToggle={() => setDeletedOpenChoice(!deletedOpen)}
            restoringPairId={restoringPairId}
            error={restoreError}
            onRestore={(p) => void handleRestore(p)}
        />
    ) : null
    const renderListColumn = (inline: boolean) => (
        <VStack align="stretch" gap="4" pb="4">
            {/* The search stays pinned while the pairs scroll: at the top of the
                scrolling pane on lg+, under the pinned quick-add card on phones. */}
            {toolbar && (
                <Box
                    position="sticky"
                    top={inline ? PANE_TOP_BELOW_QA : "0"}
                    zIndex={4}
                    bg="bg.canvas"
                    pb="2"
                    pt={inline ? "0" : "1"}
                >
                    {toolbar}
                </Box>
            )}
            {renderList()}
            {deletedBlock}
        </VStack>
    )

    return (
        <VStack ref={rootRef} align="stretch" gap="4">
            {/* Top strip: only what is left of it — the self-registration
                button for non-organisers. For the organiser there is nothing
                here, so the quick-add card is the first thing on the tab.
                md+ keeps the compact right-aligned button, below md it is a
                full-width primary action. */}
            {showSelfRegisterButton && (
                <>
                    <HStack justify="flex-end" display={{ base: "none", md: "flex" }}>
                        <Button size="xs" variant="solid" colorPalette="blue" onClick={onSelfRegisterClick}>
                            <FiPlus />{" "}
                            {userAlreadyRegistered
                                ? tr("tournament.pairs.registerAnother")
                                : tr("tournament.pairs.registerPair")}
                        </Button>
                    </HStack>
                    <Button
                        size="sm"
                        variant="solid"
                        colorPalette="blue"
                        w="full"
                        display={{ base: "inline-flex", md: "none" }}
                        onClick={onSelfRegisterClick}
                    >
                        <FiPlus />{" "}
                        {userAlreadyRegistered
                            ? tr("tournament.pairs.registerAnother")
                            : tr("tournament.pairs.registerPair")}
                    </Button>
                </>
            )}

            {/* Quick add: organiser only, hidden once FINISHED (same gate as the
                "Dodaj par" buttons above) and hidden once STARTED (owner, 2026-12-05).
                Locked-while-running and full rosters keep it visible but disabled,
                with the buttons' titles. */}
            {showQuickAdd && (
                <Box
                    ref={qaRef}
                    position="sticky"
                    top={QA_TOP}
                    zIndex={6}
                    bg="bg.canvas"
                    pb="3"
                    pt={{ base: "2", lg: "0" }}
                    _before={{
                        display: { base: "none", lg: "block" },
                        content: '""',
                        position: "absolute",
                        left: "0",
                        right: "0",
                        top: "-24px",
                        height: "24px",
                        bg: "bg.canvas",
                    }}
                >
                <QuickAddBar
                    inputRef={quickInputRef}
                    storageKey={`bela:pairs:quickPaid:${tournamentUuid ?? ""}`}
                    existingNames={pairs.map((p) => p.name)}
                    disabled={tournamentAlready || atCapacity}
                    disabledTitle={
                        atCapacity
                            ? tr("tournament.pairs.atCapacityTitle", { max: capacity ?? 0 })
                            : tr("tournament.pairs.addPairTitle")
                    }
                    fullMessage={atCapacity ? tr("tournament.pairs.quickFull") : null}
                    onQuickAddPair={onQuickAddPair}
                    onAdded={handleAdded}
                />
                </Box>
            )}

            {/* Below lg (and at lg+ only while there is no split to put them in):
                the counter chips between the quick-add card and the first row. */}
            <Box display={{ base: "block", lg: pairs.length === 0 ? "block" : "none" }}>
                {chipsScrollRow}
            </Box>

            {/* Open pair-finding requests — visible only before the tournament
                starts and only if at least one is OPEN. Collapsible so the
                organizer can hide them once they have a handle on who's looking. */}
            {!tournamentAlready && openRequests.length > 0 && (
                <Card.Root variant="outline" rounded="l3" /* was xl */ borderColor="blue.muted" bg="blue.subtle" shadow="sm">
                    <Card.Body py="3" px={{ base: "3", md: "4" }}>
                        <HStack justify="space-between" align="center" mb={pairRequestsCollapsed ? "0" : "3"}>
                            <HStack gap="2" align="center">
                                <Box color="blue.fg"><FiUserPlus /></Box>
                                <Text fontFamily="heading" fontWeight="semibold" fontSize="sm" letterSpacing="-0.015em">
                                    {tr("tournament.pairRequests.title")}
                                </Text>
                                <Badge
                                    variant="solid"
                                    colorPalette="blue"
                                    size="sm"
                                    fontFamily="mono"
                                    fontVariantNumeric="tabular-nums"
                                >
                                    {openRequests.length}
                                </Badge>
                            </HStack>
                            <IconButton
                                aria-label={pairRequestsCollapsed ? tr("tournament.expand") : tr("tournament.collapse")}
                                size="xs"
                                variant="ghost"
                                onClick={onTogglePairRequests}
                            >
                                {pairRequestsCollapsed ? <FiChevronRight /> : <FiChevronDown />}
                            </IconButton>
                        </HStack>
                        {!pairRequestsCollapsed && (
                            <Box
                                display="grid"
                                gridTemplateColumns={{ base: "1fr", md: "1fr 1fr", lg: "1fr 1fr" }}
                                gap="2"
                            >
                                {openRequests.map((r) => (
                                    <Box
                                        key={r.uuid}
                                        borderWidth="1px"
                                        borderColor="border.subtle"
                                        rounded="l2" /* was md */
                                        bg="bg.panel"
                                        p="2.5"
                                        display="flex"
                                        flexDirection="column"
                                        gap="1"
                                    >
                                        <HStack gap="2" align="center">
                                            <PairAvatar name={r.playerName} />
                                            <Text fontWeight="semibold" fontSize="sm" flex="1" minW="0" truncate>
                                                {r.playerName}
                                            </Text>
                                        </HStack>
                                        {r.phone && (
                                            <chakra.a
                                                href={`tel:${r.phone.replace(/\s+/g, "")}`}
                                                fontSize="xs"
                                                color="blue.fg"
                                                fontWeight="medium"
                                                display="flex"
                                                alignItems="center"
                                                gap="1.5"
                                                _hover={{ textDecoration: "underline" }}
                                            >
                                                <FiPhone size={11} /> {r.phone}
                                            </chakra.a>
                                        )}
                                        {r.note && (
                                            <Text fontSize="xs" color="fg.muted">{r.note}</Text>
                                        )}
                                    </Box>
                                ))}
                            </Box>
                        )}
                    </Card.Body>
                </Card.Root>
            )}

            {/* Podium selectors — organiser only, FINISHED only. */}
            {podiumSlot}

            {/* With no pairs at all there is nothing to select, so the split
                collapses to the single "Još nema parova" state rather than
                pairing it with a second, redundant "Odaberi par" box. */}
            {pairs.length === 0 && (
                <VStack align="stretch" gap="4">
                    {toolbar}
                    {renderList()}
                    {deletedBlock}
                </VStack>
            )}

            {/* lg+: the search centred over both columns, the counters under it. */}
            {pairs.length > 0 && (
                <VStack align="stretch" gap="3" display={{ base: "none", lg: "flex" }}>
                    {toolbar && <Box w="full" maxW="2xl" mx="auto">{toolbar}</Box>}
                    {chipsWrapRow}
                </VStack>
            )}

            {/* lg+: two columns, see below. */}
            <Box
                className={pairs.length === 0 ? undefined : "fold-master-detail"}
                display={pairs.length === 0 ? "none" : { base: "none", lg: "grid" }}
                gridTemplateColumns="repeat(2, minmax(0, 1fr))"
                gap="4"
                alignItems="start"
            >
                <>
                        {/* No detail panel at any stage (2026-12-05, owner):
                            the pairs on the left, the eliminated on the right,
                            both scrolling with the page; each row carries its
                            own chips and actions. A search with no hits spans
                            both columns. */}
                        {noResults ? (
                            <Box gridColumn="1 / -1">{renderList()}</Box>
                        ) : (
                            <>
                                <VStack align="stretch" gap="4" minW="0">
                                    {visiblePending.length > 0 && (
                                        <Box>
                                            <GroupHeading label={tr("tournament.pairs.pendingHeading")} count={visiblePending.length} />
                                            <VStack align="stretch" gap="2">
                                                {visiblePending.map((p) => renderPairRow(p, !!p.isEliminated, p.id === tourAnchorId))}
                                            </VStack>
                                        </Box>
                                    )}
                                    <Box>
                                        <GroupHeading label={tr(
                                                // Before the start nobody is "in play" yet (2026-12-07, owner).
                                                !tournamentAlready ? "tournament.pairs.registeredHeading"
                                                    : !finished ? "tournament.pairs.inPlayHeading"
                                                    : activeRows.length === 1 ? "tournament.pairs.winnerHeading"
                                                    // Closed by hand with no winner: nobody "won".
                                                    : "tournament.tab.pairs",
                                            )} count={visibleActive.length} big />
                                        <VStack align="stretch" gap="2">
                                            {visibleActive.map((p) => renderPairRow(p, !!p.isEliminated, p.id === tourAnchorId))}
                                        </VStack>
                                    </Box>
                                </VStack>
                                <Box minW="0">
                                    {/* Before the start the heading is only a spacer, so
                                        the note lines up with the first pair row. */}
                                    <Box visibility={tournamentAlready ? undefined : "hidden"} aria-hidden={tournamentAlready ? undefined : true}>
                                        <GroupHeading label={tr("tournament.pairs.eliminatedHeading")} count={visibleEliminated.length} big />
                                    </Box>
                                    {visibleEliminated.length > 0 ? (
                                        <VStack align="stretch" gap="2">
                                            {visibleEliminated.map((p) => renderPairRow(p, true, p.id === tourAnchorId))}
                                        </VStack>
                                    ) : (
                                        <Text
                                            fontSize="sm"
                                            color="fg.muted"
                                            textAlign="center"
                                            py="6"
                                            borderWidth="1px"
                                            borderStyle="dashed"
                                            borderColor="border.subtle"
                                            rounded="l3"
                                        >
                                            {tr(tournamentAlready ? "tournament.pairs.noEliminated" : "tournament.pairs.noEliminatedBeforeStart")}
                                        </Text>
                                    )}
                                </Box>
                            </>
                        )}
                    </>
            </Box>

            {/* Below lg: one column, always the list — the open pair's panel
                is expanded inside it, under its own row. */}
            <Box
                className={pairs.length === 0 ? undefined : "fold-master-detail-single"}
                display={pairs.length === 0 ? "none" : { base: "block", lg: "none" }}
            >
                {renderListColumn(true)}
            </Box>
        </VStack>
    )
}

/* ──────────────────────────────────────────────────────────────────────────
   "Obrisani parovi" — the soft-deleted pairs, right after the roster.

   A pair removed in DRAFT is only hidden server-side; this is where the
   organiser gets it back with "Vrati" (until the tournament starts — the
   container stops rendering the section then). Rows are deliberately quiet:
   avatar, muted name, when it was deleted, one button.
   ────────────────────────────────────────────────────────────────────── */
function DeletedPairsSection({
    pairs,
    open,
    onToggle,
    restoringPairId,
    error,
    onRestore,
}: {
    pairs: PairShort[]
    open: boolean
    onToggle: () => void
    restoringPairId: number | null
    error: string | null
    onRestore: (p: PairShort) => void
}) {
    const { t: tr } = useTranslation()
    return (
        <Box borderWidth="1px" borderColor="border.subtle" rounded="l3" /* was xl */ bg="bg.panel" data-deleted-pairs>
            <HStack
                as="button"
                w="full"
                px="3"
                py="2.5"
                gap="2"
                justify="space-between"
                aria-expanded={open}
                onClick={onToggle}
                cursor="pointer"
            >
                <HStack gap="2" minW="0">
                    <Box color="fg.muted" display="flex" aria-hidden>
                        {open ? <FiChevronDown /> : <FiChevronRight />}
                    </Box>
                    <Text fontSize="sm" fontWeight="semibold" color="fg.muted" truncate>
                        {tr("tournament.pairs.deleted.title")} ({pairs.length})
                    </Text>
                </HStack>
            </HStack>
            {open && (
                <VStack align="stretch" gap="0" borderTopWidth="1px" borderColor="border.subtle">
                    {error && (
                        <Box px="3" py="2" bg="red.subtle" role="alert">
                            <Text fontSize="sm" color="red.fg">{error}</Text>
                        </Box>
                    )}
                    {pairs.map((p) => (
                        <HStack
                            key={p.id}
                            px="3"
                            py="2"
                            gap="3"
                            borderBottomWidth="1px"
                            borderColor="border.subtle"
                            _last={{ borderBottomWidth: "0" }}
                        >
                            <PairAvatar name={p.name} eliminated />
                            <Box flex="1" minW="0">
                                <Text fontSize="sm" color="fg.muted" fontWeight="medium" truncate>
                                    {p.name}
                                </Text>
                                {p.deletedAt && (
                                    <Text fontSize="xs" color="fg.muted">
                                        {tr("tournament.pairs.deleted.deletedAt", {
                                            when: formatDateTime(p.deletedAt),
                                        })}
                                    </Text>
                                )}
                            </Box>
                            <Button
                                size="xs"
                                variant="outline"
                                aria-label={tr("tournament.pairs.deleted.restoreAria", { name: p.name })}
                                loading={restoringPairId === p.id}
                                disabled={restoringPairId != null}
                                onClick={() => onRestore(p)}
                            >
                                <FiRotateCcw /> {tr("tournament.pairs.deleted.restore")}
                            </Button>
                        </HStack>
                    ))}
                </VStack>
            )}
        </Box>
    )
}
