import React from "react"
import { Badge, Box, Button, chakra, HStack, IconButton, Input, Text, VisuallyHidden } from "@chakra-ui/react"
import { FiAward, FiBookOpen, FiCheckCircle, FiCircle, FiClock, FiEdit2, FiLink, FiSave, FiX } from "react-icons/fi"

import MatchBillButton from "../../../components/MatchBillButton"
import { useTranslation } from "../../../i18n"
import Plocica from "../../../components/Plocica"
import { SITE_DESIGN } from "../../../designFlagsSite"
import {
    MATCH_ACTION_COL_W_OWNER_PHONE,
    MATCH_ACTION_COL_W_VIEWER,
    MATCH_SCORE_COL_W,
    MATCH_STATE_KEY,
    MATCH_STATE_PALETTE,
    MATCH_TABLE_COL_W,
    type MatchLocal,
    focusNextScoreInput,
    matchVisualState,
    winnerOf,
} from "../../../utils/tournamentMatch"
import type { OrganiserBlokLink } from "../../../api/blokLink"
import type { PairShort } from "../../../types/pairs"
import { useTablet } from "../../../utils/tablet"
import { MATCH_KIND_KEY } from "../../../utils/bracketStage"
import { groupLabel } from "../../../utils/groupStage"

/** Motif 1 on the phone layout: the score column sits behind one vertical
 *  rule shared by both rows, like the paper blok's MI | ONI line. */
const SCORE_RULE_PHONE = {
    pl: "2",
    borderLeftWidth: "1px",
    borderColor: "border.emphasized",
} as const

export type MatchRowProps = {
    /** Only the id and the completed flag are read — passing the whole round
     *  object would break memoisation, since the round list is a fresh array
     *  after every poll tick and every score keystroke. */
    roundId: number
    roundCompleted: boolean
    m: MatchLocal
    pairById: Map<number, PairShort>
    /** The row sits under a heading that already says what it is played for
     *  (a group's block in a group round): no kind badge on the row. */
    hideKind?: boolean
    /** `uuid ?? slug ?? ""` — what the bill endpoints are addressed by. */
    tournamentRef: string
    tournamentFinished: boolean
    canEdit: boolean
    /** The signed-in viewer, for the "is this my bill" check. */
    viewerUid?: string | null
    /** `?bill=` deep link: MatchBillButton auto-opens when this is its id. */
    autoOpenBillId: number | null
    /** False when the tournament has no price list: no per-table bill then. */
    billsEnabled?: boolean
    savingMatchId: number | null
    onSaveMatch: (roundId: number, m: MatchLocal) => void
    onSaveEditedMatch: (roundId: number, m: MatchLocal) => void
    onEnterEdit: (roundId: number, matchId: number) => void
    onCancelEdit: (roundId: number, matchId: number) => void
    onScoreChange: (roundId: number, matchId: number, which: "A" | "B", raw: string) => void
    /** "Samo pobjednik" mode: no score boxes, the pair names are the controls. */
    winnerMode?: boolean
    /** A tap on a pair name in winner mode (marks / switches / clears). */
    onPickWinner?: (roundId: number, m: MatchLocal, pairId: number) => void
    onBillChange: (roundId: number, matchId: number, paidAt: string | null) => void
    /** This match's APPROVED "Poveži blok sa stolom" link, if any (BLOK-LINK.md §4). */
    blokLink?: OrganiserBlokLink | null
    /** Opens the organiser's confirmation to end an approved link. */
    onEndBlokLink?: (link: OrganiserBlokLink) => void
}

/**
 * One row of the ždrijeb — a single match, in both the mobile scoreboard
 * layout and the dense desktop grid.
 *
 * This used to be a `useCallback` returning 360 lines of JSX from inside the
 * bracket tab's render IIFE, which meant every closure inside it was
 * re-allocated on every keystroke in a score input, for every match in every
 * expanded round. It is a real memoised component now: a round of twelve
 * tables re-renders only the row whose score actually changed.
 */
function MatchRow({
    roundId,
    roundCompleted,
    m,
    pairById,
    hideKind = false,
    tournamentRef,
    tournamentFinished,
    canEdit,
    viewerUid,
    autoOpenBillId,
    billsEnabled = true,
    savingMatchId,
    onSaveMatch,
    onSaveEditedMatch,
    onEnterEdit,
    onCancelEdit,
    onScoreChange,
    winnerMode = false,
    onPickWinner,
    onBillChange,
    blokLink,
    onEndBlokLink,
}: MatchRowProps) {
    const { t: tr } = useTranslation()
    /* 2026-10-29, owner: a tablet lays the round out as a grid of cards, so
       every row takes the phone scoreboard shell (44px controls, wrapping
       names) whatever the breakpoint says. */
    const tablet = useTablet()

    const a = m.pair1Name ?? (m.pair1Id ? pairById.get(m.pair1Id)?.name : undefined) ?? "—"
    const groupNo = m.kind !== "GROUP" ? null
        : m.groupNo ?? (m.pair1Id ? pairById.get(m.pair1Id)?.groupNo : null)
    const b = m.pair2Name ?? (m.pair2Id ? pairById.get(m.pair2Id)?.name : undefined) ?? (m.pair2Id ? "—" : "-")
    const isFinished = m.status === "FINISHED"
    const editing = !!m._editing
    /* A third-place match stays open for results after the tournament is
       finished (2026-12-06): closing the tournament does not wait for it,
       and its winner then fills 3rd on the podium. */
    /* Only until it has a result (2026-12-12, owner): once decided it is as
       closed as every other match of a finished tournament — no "Uredi". */
    const openAfterFinish = m.kind === "THIRD_PLACE" && (!isFinished || editing)
    const locked = tournamentFinished && !openAfterFinish
    const canEditNow = !locked && !!m.pair1Id && !!m.pair2Id
    const inputsEnabled =
        !!m.pair1Id && !!m.pair2Id &&
        ((!roundCompleted && !isFinished) || (isFinished && editing))

    /* While a finished match is being corrected in winner mode the pick is
       the winner on screen; otherwise it is whatever the row holds (scores,
       or the stored winner of a "samo pobjednik" result). In winner mode the
       mark does not wait for `status`: a tap shows at once. */
    /* A finished match being corrected with scores shows what the boxes say
       right now (2026-12-07, owner): both emptied = nobody won, one empty =
       0, level = nobody. Without this the stored winner stayed green while
       its result was being deleted. Same reading as saveEditedMatch. */
    const typedWinner = (): number | null => {
        const num = (v?: string | null) => (v && v.trim() !== "" ? Number(v) : null)
        const s1 = num(m._score1)
        const s2 = num(m._score2)
        if (s1 == null && s2 == null) return null
        const x = s1 ?? 0
        const y = s2 ?? 0
        if (!Number.isFinite(x) || !Number.isFinite(y) || x === y) return null
        return (x > y ? m.pair1Id : m.pair2Id) ?? null
    }
    const winnerSide = // null | pair1Id | pair2Id
        editing ? (winnerMode ? (m._winnerPick ?? null) : typedWinner()) : winnerOf(m)
    const showWinner = winnerMode || isFinished
    const aIsWinner = showWinner && winnerSide != null && winnerSide === m.pair1Id
    const bIsWinner = showWinner && winnerSide != null && winnerSide === m.pair2Id
    /* Who may tap a name: the organiser, on an open round — or on any round
       while its result is being corrected (the pencil). */
    const pickable =
        winnerMode && canEdit && !locked && !!onPickWinner && (editing || !roundCompleted)
    const hasScores = m.score1 != null || m.score2 != null

    /* One palette per state (see MATCH_STATE_PALETTE). The rail is the only
       place colour is spent — the row body stays on the panel surface so a
       score input never sits on a tint that changes colour under the caret
       while it is being typed into. */
    const state = matchVisualState(m)
    const palette = MATCH_STATE_PALETTE[state]
    const stateLabel = tr(MATCH_STATE_KEY[state])
    const shellProps = {
        borderWidth: "1px",
        borderColor: palette ? `${palette}.muted` : "border.emphasized",
        borderLeftWidth: "3px",
        borderLeftColor: palette ? `${palette}.solid` : "border.emphasized",
        rounded: "l2", // was "md"
        bg: "bg.panel",
    } as const

    /* The phone layout gives the same slot more room: its controls are 44px
       tap targets, not the desktop grid's xs icons. */
    const actionColWPhone = canEdit ? MATCH_ACTION_COL_W_OWNER_PHONE : MATCH_ACTION_COL_W_VIEWER

    // Bye — same shell, same rail, same table/action geometry as a real match
    // so it lines up in the list instead of interrupting it.
    if (!m.pair2Id) {
        return (
            <Box
                {...shellProps}
                px={{ base: "2", md: "2.5" }}
                py={{ base: "1.5", md: "2" }}
                display="flex"
                alignItems="center"
                gap="3"
                role="group"
                aria-label={`${a} — ${stateLabel}`}
            >
                {/* No Stol N chip — the pair doesn't play on a table. The
                    reserved table column carries the bye pill instead: it sits
                    on the same x as every "Stol N" chip above it, so the left
                    edge of the round reads as one column of "where this pair
                    is", and the pair name still starts where every other row's
                    does. */}
                <Box w={MATCH_TABLE_COL_W} flexShrink={0}>
                    <Badge variant="subtle" colorPalette="blue" size="sm" w="full" justifyContent="center">
                        {tr("tournament.bracket.bye")}
                    </Badge>
                </Box>
                <Text
                    fontWeight="semibold"
                    fontSize="sm"
                    lineHeight={tablet ? "1.25" : { base: "1.25", md: "normal" }}
                    flex="1"
                    minW="0"
                    overflow={tablet ? "visible" : { base: "visible", md: "hidden" }}
                    textOverflow="ellipsis"
                    whiteSpace={tablet ? "normal" : { base: "normal", md: "nowrap" }}
                    wordBreak="break-word"
                >
                    {a}
                </Text>
            </Box>
        )
    }

    /* The trailing control. Every arm below is ONE icon-sized control (or two,
       while editing), so the slot it sits in has a constant width and the
       row's geometry can't move with its state.

       The save control STAYS. The score inputs carry an `onChange` and nothing
       else — it writes `_score1`/`_score2` and `_dirty: true` into state and
       stops there. The only three paths that ever reach the server are
       `saveMatch` (this button), `saveEditedMatch` (the edit-mode twin) and
       `finishWholeRound`, which flushes whatever is still `_dirty`. There is
       no blur handler and no debounce, so a score typed without pressing this
       is lost on reload. It is a floppy icon rather than the word "Spremi"
       only so the slot stays the same width as the pencil and the pending
       clock — and it keeps a real name through aria-label + title.

       SIZE: `md` with a 44px floor on the phone layout, `xs` from md up. The
       controls are pressed at the table, one-handed, and an xs icon button is
       a ~24px target — under every tap-target guideline there is. The desktop
       grid keeps the dense original. */
    const tapSize: "md" | { base: "md"; md: "xs" } = tablet ? "md" : { base: "md", md: "xs" }
    const tapBox = tablet
        ? { minW: "44px", minH: "44px" }
        : { minW: { base: "44px", md: "auto" }, minH: { base: "44px", md: "auto" } }

    /* The word next to the save / edit icon: desktop grid only. */
    const labelDisplay = tablet ? "none" : { base: "none", md: "inline" }
    const labelPx = tablet ? "0" : { base: "0", md: "2" }
    /* One width for "Spremi", "Uredi" and "Sprema se" on the desktop grid, so
       the column reads as one control changing state. */
    const ACTION_W = "104px"
    const labelW = tablet ? undefined : { md: ACTION_W }
    const showSavingLabel = !winnerMode && !tablet

    const actionEl = (
        canEdit && editing ? (
            /* Correcting a finished match (2026-12-12, owner): on the desktop
               grid "Spremi" is a labelled button and the cancel a bordered
               one, together exactly as wide as the "Uredi" they replace (so
               the word only — the icon would not fit). Phones and tablets
               keep the two 44px icons. */
            <HStack gap="1" w={labelW}>
                <Button
                    aria-label={tr("tournament.match.saveAria")}
                    title={tr("tournament.match.saveAria")}
                    size={tapSize}
                    {...tapBox}
                    px={labelPx}
                    flex={tablet ? undefined : { md: "1" }}
                    variant="solid"
                    colorPalette="orange"
                    loading={savingMatchId === m.id}
                    disabled={savingMatchId != null}
                    onClick={() => onSaveEditedMatch(roundId, m)}
                >
                    <Box as="span" display={tablet ? "inline-flex" : { base: "inline-flex", md: "none" }}><FiSave /></Box>
                    <Box as="span" display={labelDisplay}>{tr("common.save")}</Box>
                </Button>
                <IconButton
                    aria-label={tr("common.cancel")}
                    title={tr("common.cancel")}
                    size={tapSize}
                    {...tapBox}
                    variant="outline"
                    flexShrink={0}
                    disabled={savingMatchId != null}
                    onClick={() => onCancelEdit(roundId, m.id)}
                >
                    <FiX />
                </IconButton>
            </HStack>
        ) : canEdit && m._pending ? (
            // Saved into the offline queue, not yet acknowledged. The score is
            // already on screen; this only says it hasn't landed. It clears
            // itself when the op confirms. An icon, not the old text badge, so
            // it occupies the same slot the save button did and the row
            // doesn't reflow when it saves.
            <Box
                role="img"
                aria-label={tr("tournament.pendingSave")}
                title={tr("tournament.pendingSave")}
                color="orange.fg"
                display="flex"
                alignItems="center"
                justifyContent="center"
                gap="1.5"
                // With its word, the same pill as "Spremi" / "Uredi"
                // (2026-12-07, owner); icon only where those are icons.
                {...(showSavingLabel
                    ? { w: { md: ACTION_W }, h: { md: "8" }, px: { base: "1.5", md: "2" }, rounded: { md: "l2" }, bg: { md: "orange.subtle" }, fontSize: "xs", fontWeight: "medium" }
                    : { px: "1.5" })}
            >
                <FiClock size={15} />
                {showSavingLabel && <Box as="span" display={labelDisplay}>{tr("tournament.match.saving")}</Box>}
            </Box>
        ) : canEdit && !winnerMode && !isFinished && !roundCompleted ? (
            // Labelled on the desktop grid (2026-12-07, owner); phones and
            // tablets keep the icon, there is no room for the word there.
            <Button
                aria-label={tr("tournament.match.saveAria")}
                title={tr("tournament.match.saveAria")}
                size={tapSize}
                {...tapBox}
                px={labelPx}
                w={labelW}
                variant="solid"
                colorPalette="orange"
                onClick={() => onSaveMatch(roundId, m)}
                loading={savingMatchId === m.id}
                disabled={!m._dirty || savingMatchId != null}
            >
                <FiSave />
                <Box as="span" display={labelDisplay}>{tr("common.save")}</Box>
            </Button>
        ) : canEdit && isFinished && canEditNow && (!winnerMode || roundCompleted) ? (
            <Button
                aria-label={tr("tournament.match.editTitle")}
                title={tr("tournament.match.editTitle")}
                size={tapSize}
                {...tapBox}
                px={labelPx}
                w={labelW}
                variant="outline"
                onClick={() => onEnterEdit(roundId, m.id)}
            >
                <FiEdit2 />
                <Box as="span" display={labelDisplay}>{tr("tournament.actions.edit")}</Box>
            </Button>
        ) : null
    )

    // Per-match drink-bill button.
    //   Owner: always sees it (acts as bartender).
    //   Players in this match: see it too (their bill).
    //   Everyone else: rendered as null — bills are private.
    const p1Uid = m.pair1Id ? pairById.get(m.pair1Id)?.submittedByUid : null
    const p2Uid = m.pair2Id ? pairById.get(m.pair2Id)?.submittedByUid : null
    const isParticipant = !!viewerUid && (viewerUid === p1Uid || viewerUid === p2Uid)
    const billEl = (
        <MatchBillButton
            tournamentRef={tournamentRef}
            matchId={m.id}
            isBye={!m.pair2Id}
            // No cjenik, no new bill (2026-11-03, owner) — but a table that
            // already has drinks or a paid stamp keeps its control, so an
            // unpaid bill can still be opened and settled.
            suppressed={!billsEnabled && !m.hasDrinks && !m.paidAt}
            isFinished={isFinished}
            paidAt={m.paidAt}
            canEdit={canEdit}
            isParticipant={isParticipant}
            autoOpenBillId={autoOpenBillId}
            onChange={(paidAt) => onBillChange(roundId, m.id, paidAt)}
        />
    )

    /* Fixed-width reservation for the bill chip + the trailing control.
       Right-aligned, so the control itself sits on the same x on every row of
       the round whatever state each row is in. */
    /* Winner mode on the desktop grid (2026-12-06, owner): there is no save
       button to reserve room for, so the slot shrinks to what it holds, down
       to a 24px minimum (see `minW` below) instead of the wide blank strip.
       Score mode, tablets and phones keep the fixed reservation. */
    const actionSlot = (
        <Box
            w={tablet ? actionColWPhone : { base: actionColWPhone, md: "auto" }}
            // Winner mode keeps a narrow slot on EVERY row (2026-12-07, owner):
            // hidden when empty, the "waiting to save" clock made its row's
            // pair boxes narrower than the rows around it.
            // Score mode on the desktop grid (2026-12-07, owner): the slot is
            // as wide as the "Spremi" button, not the old 150px reservation
            // that left a blank strip between the pair box and the control.
            minW={winnerMode ? "24px" : tablet ? undefined : { md: canEdit ? "104px" : "24px" }}
            flexShrink={0}
            display="flex"
            alignItems="center"
            justifyContent="flex-end"
            gap="1.5"
        >
            {billEl}
            {actionEl}
        </Box>
    )

    /* 2026-10-14, art-director pass (motif 3, `SITE_DESIGN.motifs`): the
       table number is a "pločica" — STOL over the number in mono — instead of
       a grey "Stol 7" badge. Same column width, so the row geometry holds. */
    const tableTile = SITE_DESIGN.motifs ? (
        <Plocica
            label={tr("tournament.tableLabel")}
            value={m.tableNo}
            w="full"
            aria-label={tr("tournament.table", { n: m.tableNo })}
        />
    ) : (
        <Badge variant="subtle" colorPalette="gray" size="sm" w="full" justifyContent="center">
            {tr("tournament.table", { n: m.tableNo })}
        </Badge>
    )
    const tableBadge = (
        <Box w={MATCH_TABLE_COL_W} flexShrink={0}>
            {tableTile}
        </Box>
    )

    /* Both sides get the SAME treatment: same container, same bounded width,
       same emphasis. The winner is a small award icon, not a
       differently-shaped box — the old build gave pair 1 a filled panel and
       left pair 2 as bare text, so the row read as "one highlighted thing,
       then some text" instead of "A vs B".

       OVERFLOW differs by shell, on purpose. The desktop grid truncates: its
       two name columns are `minmax(0, 1fr)` either side of a fixed score
       block, and a wrapping name there would make one row taller than its
       neighbours and break the column rhythm the whole grid exists for. The
       phone shell wraps instead — a name is one per line there, nothing is
       aligned against it, and a clipped "Marko I. / Ivan H…" is unreadable
       exactly when it matters most: finding your own pair in a round of
       fifteen tables. `lineHeight` is tightened so a wrapped second line
       costs ~17px rather than a full leading step. */
    /* Score mode: the same box as the winner-mode button, without the click
       (2026-12-07, owner) — name centred, filled while undecided, green on
       the winner, outline only on the loser. Both sides look the same. */
    // Score mode decides on the SHOWN winner: scores being typed already
    // imply one (`winnerSide`), but nothing is decided until it is saved.
    const scoreDecided = aIsWinner || bIsWinner
    const pairCell = (name: string, isWinner: boolean) => (
        <HStack
            gap="1.5"
            w="full"
            minW="0"
            minH={tablet ? "44px" : { base: "44px", md: "40px" }}
            px="3"
            py="1.5"
            justifyContent="center"
            rounded="l2"
            borderWidth="1px"
            borderColor={isWinner ? "green.solid" : scoreDecided ? "border" : "transparent"}
            bg={isWinner ? "green.subtle" : scoreDecided ? "transparent" : "bg.muted"}
        >
            {isWinner && (
                <Box color="green.fg" flexShrink={0} aria-hidden="true">
                    <FiAward size={13} />
                </Box>
            )}
            <Text
                fontWeight={isWinner ? "bold" : scoreDecided ? "normal" : "medium"}
                color={isWinner ? "green.fg" : scoreDecided ? "fg.muted" : "fg.ink"}
                fontSize="sm"
                lineHeight={tablet ? "1.25" : { base: "1.25", md: "normal" }}
                overflow={tablet ? "visible" : { base: "visible", md: "hidden" }}
                textOverflow="ellipsis"
                whiteSpace={tablet ? "normal" : { base: "normal", md: "nowrap" }}
                wordBreak="break-word"
                textAlign="center"
                minW="0"
            >
                {name}
            </Text>
        </HStack>
    )

    /* "Samo pobjednik": the pair name IS the control. A 44px-high button
       (40px on a desktop pointer) with a radio-style mark in front: an empty
       circle while undecided, a filled check on the winner, whose fill is
       tinted and whose name goes bold; the loser fades. Same container for
       both sides, like pairCell. Without `pickable` (viewers, a completed
       round) it is the same picture on a plain box. */
    const decided = winnerSide != null
    const winnerCell = (name: string, pairId: number | undefined, isWinner: boolean) => {
        const inner = (
            <>
                {/* The mark sits right before the centred name (2026-12-07,
                    owner): an empty circle while the pair can be picked, a
                    check on the winner. */}
                {(isWinner || pickable) && (
                    <Box color={isWinner ? "green.fg" : "fg.subtle"} flexShrink={0} display="flex" aria-hidden="true">
                        {isWinner ? <FiCheckCircle size={18} /> : <FiCircle size={18} />}
                    </Box>
                )}
                <Text
                    minW="0"
                    fontSize="sm"
                    fontWeight={isWinner ? "bold" : decided ? "normal" : "medium"}
                    color={isWinner ? "green.fg" : decided ? "fg.muted" : "fg.ink"}
                    lineHeight="1.25"
                    overflow={tablet ? "visible" : { base: "visible", md: "hidden" }}
                    textOverflow="ellipsis"
                    whiteSpace={tablet ? "normal" : { base: "normal", md: "nowrap" }}
                    wordBreak="break-word"
                    textAlign="center"
                >
                    {name}
                </Text>
                {isWinner && !pickable && <VisuallyHidden>{tr("tournament.history.win")}</VisuallyHidden>}
            </>
        )
        const box = {
            display: "flex",
            alignItems: "center",
            gap: "2",
            w: "full",
            minW: "0",
            minH: tablet ? "44px" : { base: "44px", md: "40px" },
            // A filled, centred block (2026-12-07, owner): both sides look
            // the same, the name sits in the middle, and an undecided pair
            // reads as a button because it is filled.
            justifyContent: "center",
            px: "3",
            py: "1.5",
            rounded: "l2",
            borderWidth: "1px",
            // The loser keeps the outline only, no fill.
            borderColor: isWinner ? "green.solid" : decided ? "border" : "transparent",
            bg: isWinner ? "green.subtle" : decided ? "transparent" : "bg.muted",
        } as const
        if (!pickable || pairId == null) return <Box {...box}>{inner}</Box>
        return (
            <chakra.button
                type="button"
                {...box}
                cursor="pointer"
                aria-pressed={isWinner}
                aria-label={tr(
                    isWinner ? "tournament.match.clearWinnerAria" : "tournament.match.pickWinnerAria",
                    { pair: name },
                )}
                title={tr(
                    isWinner ? "tournament.match.clearWinnerAria" : "tournament.match.pickWinnerAria",
                    { pair: name },
                )}
                onClick={() => onPickWinner?.(roundId, m, pairId)}
                _hover={{ bg: isWinner ? "green.subtle" : "bg.emphasized" }}
                _active={{ bg: isWinner ? "green.muted" : "bg.emphasized" }}
            >
                {inner}
            </chakra.button>
        )
    }
    /* A result that was entered with exact scores keeps showing them, read
       only, next to the winner mark. */
    const roScore = (v: number | null | undefined) => (
        <Text
            minW="28px"
            textAlign="center"
            fontFamily="mono"
            fontVariantNumeric="tabular-nums"
            fontWeight="bold"
            fontSize="sm"
            color="fg.soft"
        >
            {v ?? 0}
        </Text>
    )

    /* The hot path of the whole screen: scores typed pitchside, on a phone,
       one-handed. Big targets, numeric keypad, and Enter walks to the next box
       so a round is one continuous entry run. */
    const scoreBox = (
        which: "A" | "B",
        value: string,
        size: "sm" | "md",
        w: string,
        h?: string,
    ) => (
        <Input
            data-score-input={which}
            size={size}
            type="text"
            inputMode="numeric"
            enterKeyHint="next"
            aria-label={
                which === "A"
                    ? tr("tournament.match.scoreAria", { pair: a })
                    : tr("tournament.match.scoreAria", { pair: b })
            }
            w={w}
            h={h}
            textAlign="center"
            fontWeight="bold"
            fontFamily="mono"
            fontVariantNumeric="tabular-nums"
            value={value}
            onChange={(e) => onScoreChange(roundId, m.id, which, e.target.value)}
            onKeyDown={(e) => {
                if (e.key !== "Enter") return
                e.preventDefault()
                focusNextScoreInput(e.currentTarget)
            }}
            // Save by itself once a score is in and focus leaves the pair of
            // boxes (2026-12-07, owner); a box left empty is saved as 0. Moving between the two boxes
            // of this match is not leaving. A finished match being corrected
            // keeps its explicit save / cancel.
            onBlur={(e) => {
                if (editing || !m._dirty) return
                const next = e.relatedTarget as HTMLElement | null
                if (next?.hasAttribute("data-score-input") && next.closest(`#match-${m.id}`)) return
                // Switching window, tab or app is not "done typing".
                if (!next && !document.hasFocus()) return
                // Only a real result: a lone 0 (or 0–0) would save as "not
                // played" and wipe what was typed.
                const points = (v?: string | null) => (v && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : 0)
                if (points(m._score1) > 0 || points(m._score2) > 0) onSaveMatch(roundId, m)
            }}
            disabled={!inputsEnabled}
        />
    )

    return (
        <Box
            id={`match-${m.id}`}
            role="group"
            /* The accessible half of the colour channel. Deliberately NOT a
               `title`: a native tooltip on the row fires over the score inputs
               too, which is the last place anything should pop up while a
               result is being typed. */
            aria-label={`${a} — ${b} · ${stateLabel}`}
            {...shellProps}
            px={{ base: "2", md: "2.5" }}
            py={{ base: "1.5", md: "2" }}
        >
            {/* What the match is played for — "Finale", "Za 3. mjesto", … —
                above both layouts (2026-12-06). Ordinary matches have none. */}
            {m.kind && !hideKind && (
                <Badge
                    variant="subtle"
                    colorPalette={m.kind === "FINAL" ? "brand" : "gray"}
                    size="sm"
                    mb="1.5"
                >
                    {m.kind === "FINAL" && <FiAward size={11} />}
                    {/* A group match names its group ("Grupa B") when the pair's is known. */}
                    {m.kind === "GROUP" && groupNo != null
                        ? tr("tournament.groups.groupName", { name: groupLabel(groupNo) })
                        : tr(MATCH_KIND_KEY[m.kind])}
                </Badge>
            )}
            {/* Phone layout — scoreboard style. One pair per line with its own
                score box at the right edge, and a header bar carrying the table
                chip and the same fixed action slot the desktop grid uses.

                DENSITY: a full round is fifteen of these stacked, so every
                px here is paid fifteen times. The score inputs are `sm` with
                a 36px floor rather than a full `md` (40px) box, and the tile
                padding and inter-row gaps are each one step tighter — about
                16px off a ~152px tile, a whole extra table per screenful.
                The 44px action controls are deliberately NOT shrunk: they are
                the ones actually pressed, at speed, while a round is being
                entered. */}
            <Box display={tablet ? "flex" : { base: "flex", md: "none" }} flexDirection="column" gap="1">
                <HStack justify="space-between" align="center">
                    {tableBadge}
                    {actionSlot}
                </HStack>
                {/* Motif 1 (2026-10-14, `SITE_DESIGN.motifs`): the two
                    score boxes stand in one column behind a vertical rule,
                    the way the paper blok sets MI | ONI. */}
                {winnerMode ? (
                    <>
                        <HStack gap="2">
                            <Box flex="1" minW="0">{winnerCell(a, m.pair1Id, !!aIsWinner)}</Box>
                            {hasScores && roScore(m.score1)}
                        </HStack>
                        <HStack gap="2">
                            <Box flex="1" minW="0">{winnerCell(b, m.pair2Id, !!bIsWinner)}</Box>
                            {hasScores && roScore(m.score2)}
                        </HStack>
                    </>
                ) : (
                    <>
                        <HStack gap="2">
                            <Box flex="1" minW="0">{pairCell(a, !!aIsWinner)}</Box>
                            <Box {...(SITE_DESIGN.motifs ? SCORE_RULE_PHONE : undefined)}>
                                {scoreBox("A", m._score1 ?? "", "sm", "56px", "36px")}
                            </Box>
                        </HStack>
                        <HStack gap="2">
                            <Box flex="1" minW="0">{pairCell(b, !!bIsWinner)}</Box>
                            <Box {...(SITE_DESIGN.motifs ? SCORE_RULE_PHONE : undefined)}>
                                {scoreBox("B", m._score2 ?? "", "sm", "56px", "36px")}
                            </Box>
                        </HStack>
                    </>
                )}
            </Box>

            {/* Desktop grid. Every column but the two name columns is a FIXED
                width, so the names start and the score boxes sit on the same x
                on every row of the round — a row with a saved result and a row
                still waiting for one are the same shape. */}
            <Box
                display={tablet ? "none" : { base: "none", md: "grid" }}
                gridTemplateColumns={`${MATCH_TABLE_COL_W} minmax(0, 1fr) ${MATCH_SCORE_COL_W} minmax(0, 1fr) auto`}
                alignItems="center"
                gap="2"
            >
                {SITE_DESIGN.motifs ? (
                    <Box justifySelf="stretch">{tableTile}</Box>
                ) : (
                    <Badge variant="subtle" colorPalette="gray" size="sm" w="full" justifyContent="center" justifySelf="stretch">
                        {tr("tournament.table", { n: m.tableNo })}
                    </Badge>
                )}

                {winnerMode ? winnerCell(a, m.pair1Id, !!aIsWinner) : pairCell(a, !!aIsWinner)}

                {winnerMode ? (
                    <HStack justify="center" flexShrink={0}>
                        {hasScores ? (
                            <HStack gap="1.5">
                                {roScore(m.score1)}
                                <Text fontSize="sm" fontWeight="bold" color="fg.subtle">:</Text>
                                {roScore(m.score2)}
                            </HStack>
                        ) : (
                            <Text fontSize="xs" color="fg.subtle" textTransform="uppercase" letterSpacing="wider">
                                {tr("tournament.match.versus")}
                            </Text>
                        )}
                    </HStack>
                ) : (
                <HStack gap="1.5" justify="center" flexShrink={0}>
                    {scoreBox("A", m._score1 ?? "", "sm", "48px")}
                    {/* Motif 1: MI | ONI — a hairline column rule, not a
                        colon (was <Text … color="fg.subtle">:</Text>). */}
                    {SITE_DESIGN.motifs ? (
                        <Box w="1px" alignSelf="stretch" minH="24px" bg="border.emphasized" mx="1" aria-hidden="true" />
                    ) : (
                        <Text fontSize="sm" fontWeight="bold" color="fg.subtle">:</Text>
                    )}
                    {scoreBox("B", m._score2 ?? "", "sm", "48px")}
                </HStack>
                )}

                {winnerMode ? winnerCell(b, m.pair2Id, !!bIsWinner) : pairCell(b, !!bIsWinner)}

                {actionSlot}
            </Box>

            {/* "Poveži blok sa stolom" — an APPROVED link is visible right on
                the row it feeds, with a way to end it (BLOK-LINK.md §4). One
                slim strip under both layouts rather than a fifth grid column,
                since it only ever applies to a handful of tables at once. */}
            {blokLink && (
                <HStack
                    mt="1"
                    pt="1"
                    borderTopWidth="1px"
                    borderColor="border.subtle"
                    justify="space-between"
                    align="center"
                    gap="2"
                >
                    <HStack gap="1.5" minW="0">
                        <Box color="blue.fg" flexShrink={0} aria-hidden>
                            <FiLink size={12} />
                        </Box>
                        <Text fontSize="11px" /* was 2xs */ color="fg.muted" truncate>
                            {tr("tournament.blokLinks.linkedBadge", { name: blokLink.requestedByName })}
                        </Text>
                    </HStack>
                    {/* The linked table's logbook — every deal behind the 2:1
                        in this row (BLOK-LINK.md §6.2). A new tab, because the
                        organiser is in the middle of running a round and must
                        not lose the bracket to read a scorecard. The page is
                        public by the player's own consent, given when they
                        asked for the link; the title says so, so nobody passes
                        the URL on believing it is private.

                        The token arrives with the first score push, so this is
                        absent on a freshly approved link and appears by itself
                        with the first result. */}
                    {blokLink.shareToken && (
                        <Button
                            asChild
                            size="2xs"
                            variant="ghost"
                            colorPalette="blue"
                            flexShrink={0}
                            ml="auto"
                        >
                            <chakra.a
                                href={`/blok/z/${encodeURIComponent(blokLink.shareToken)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={tr("tournament.blokLinks.logbookTitle")}
                            >
                                <FiBookOpen size={12} /> {tr("tournament.blokLinks.logbook")}
                            </chakra.a>
                        </Button>
                    )}
                    {onEndBlokLink && (
                        <IconButton
                            aria-label={tr("tournament.blokLinks.endLink")}
                            title={tr("tournament.blokLinks.endLink")}
                            size="2xs"
                            variant="ghost"
                            colorPalette="red"
                            onClick={() => onEndBlokLink(blokLink)}
                        >
                            <FiX size={12} />
                        </IconButton>
                    )}
                </HStack>
            )}
        </Box>
    )
}

export default React.memo(MatchRow)
