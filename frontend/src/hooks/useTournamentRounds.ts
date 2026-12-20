import { useCallback, useMemo, useRef, useState } from "react"
import type { Dispatch, SetStateAction } from "react"

import {
    fetchTournamentDetails,
    fetchTournamentPairs,
    finishTournament,
    resetTournament as apiResetTournament,
    setAllowRepeats as apiSetAllowRepeats,
    setScoreEntry as apiSetScoreEntry,
    startTournament,
} from "../api/tournaments"
import {
    drawRound,
    confirmGroups,
    fetchRounds,
    finishRound,
    hardResetRound,
    overrideMatchScore,
    updateMatchScore,
} from "../api/round"
import type { ThreePairsChoice } from "../api/round"
import { showError } from "../toaster"
import { t as tStatic, useTranslation } from "../i18n"
import { errorMessage } from "../utils/apiError"
import { invalidateTournamentLists } from "../pages/tournament/cache"
import {
    type MatchLocal,
    type RoundLocal,
    scoreEntryOf,
    toRoundLocal,
    winnerOf,
} from "../utils/tournamentMatch"
import type { RoundDto, KnockoutSeat } from "../types/round"
import type { PairShort } from "../types/pairs"
import type { ScoreEntryMode, StartChoice, TournamentDetails } from "../types/tournaments"

/** The one queue kind this hook pushes — see hooks/useOfflineQueue. */
type EnqueueMatchScore = (
    kind: "matchScore",
    payload: {
        roundId: number
        matchId: number
        score1: number | null
        score2: number | null
        winnerOnly?: boolean
        winnerPairId?: number | null
    },
) => unknown

type Args = {
    uuid: string | undefined
    t: TournamentDetails | null
    setT: Dispatch<SetStateAction<TournamentDetails | null>>
    rounds: RoundLocal[]
    setRounds: Dispatch<SetStateAction<RoundLocal[]>>
    setPairs: Dispatch<SetStateAction<PairShort[]>>
    setCollapsedRounds: Dispatch<SetStateAction<Record<number, boolean>>>
    allowRepeats: boolean
    setAllowRepeats: Dispatch<SetStateAction<boolean>>
    /** Discards fetches already in flight, so one that STARTED before an
     *  optimistic write can't land after it and repaint the row. */
    cancelInFlight: () => void
    /** Still-queued ops — "Završi rundu" refuses while any are outstanding. */
    pendingOpsRef: { current: readonly unknown[] }
    requireOnlineFor: (title: string) => boolean
    enqueueOp: EnqueueMatchScore
    refreshAll: () => Promise<void>
}

/**
 * The ždrijeb's whole write side: score entry (queued), round lifecycle
 * (draw / finish / hard reset) and tournament lifecycle (start / finish /
 * reset), plus the confirmation-dialog state each of the destructive ones
 * routes through.
 *
 * The structural operations here are deliberately NOT queued — they reorder
 * global state (who plays whom, who is eliminated) and replaying them onto a
 * server that has moved on would need real conflict resolution, not a replay
 * marker. Offline they refuse through `requireOnlineFor`.
 */
export function useTournamentRounds({
    uuid,
    t,
    setT,
    rounds,
    setRounds,
    setPairs,
    setCollapsedRounds,
    allowRepeats,
    setAllowRepeats,
    cancelInFlight,
    pendingOpsRef,
    requireOnlineFor,
    enqueueOp,
    refreshAll,
}: Args) {
    const { t: tr } = useTranslation()

    /* ---------- In-flight guards ----------
       Every one of these gates a button so a double tap (or an impatient
       second click on a slow connection) can't fire the same mutation
       twice. They also collectively pause the live poll — a poll response
       landing mid-save would overwrite the optimistic local state the save
       is about to confirm. */
    const [creatingRound, setCreatingRound] = useState(false)
    const [finishingRoundId, setFinishingRoundId] = useState<number | null>(null)
    const [savingMatchId, setSavingMatchId] = useState<number | null>(null)
    const [savingPM, setSavingPM] = useState(false)
    // Lifecycle transitions. Both are one-way and expensive to undo, so the
    // button must lock the moment it is pressed rather than a render later.
    const [startingTournament, setStartingTournament] = useState(false)
    const [finishingTournament, setFinishingTournament] = useState(false)
    const [resettingTournament, setResettingTournament] = useState(false)
    const [hardResettingRound, setHardResettingRound] = useState(false)

    // Two-phase confirmations that replaced window.confirm().
    const [resetTournamentOpen, setResetTournamentOpen] = useState(false)
    // "Kako želiš upisivati rezultate?" — asked on start, reopened from the
    // toolbar menu to change the mode mid-tournament.
    const [scoreEntryDialog, setScoreEntryDialog] = useState<null | "start" | "change">(null)
    const [savingScoreEntry, setSavingScoreEntry] = useState(false)
    const [pendingHardResetRound, setPendingHardResetRound] = useState<number | null>(null)
    const [unpaidOpen, setUnpaidOpen] = useState(false)
    const allowUnpaidRef = useRef(false)
    // Manual round generation — for the late-bracket stage.
    const [manualRoundOpen, setManualRoundOpen] = useState(false)
    const [manualConfirmOpen, setManualConfirmOpen] = useState(false)
    // Exactly three pairs left (2026-12-06): the server refuses a draw
    // without the organiser's choice, and this dialog asks for it.
    const [threePairsOpen, setThreePairsOpen] = useState(false)
    /** The round just drawn by "Generiraj rundu", while its reveal is on screen. */
    const [drawReveal, setDrawReveal] = useState<RoundDto | null>(null)

    /* ---------- Per-match local editing ---------- */

    const enterEdit = useCallback((roundId: number, matchId: number) => {
        setRounds(rs =>
            rs.map(r =>
                r.id !== roundId ? r : {
                    ...r,
                    matches: r.matches.map(m =>
                        m.id !== matchId ? m : {
                            ...m,
                            _editing: true,
                            _winnerPick: m.winnerPairId ?? null,
                            _score1: m.score1 != null ? String(m.score1) : "",
                            _score2: m.score2 != null ? String(m.score2) : "",
                            _dirty: true,
                        }
                    )
                }
            )
        )
    }, [setRounds])

    const cancelEdit = useCallback((roundId: number, matchId: number) => {
        setRounds(rs =>
            rs.map(r =>
                r.id !== roundId ? r : {
                    ...r,
                    matches: r.matches.map(m =>
                        m.id !== matchId ? m : {
                            ...m,
                            _editing: false,
                            _winnerPick: undefined,
                            _score1: m.score1 != null ? String(m.score1) : "",
                            _score2: m.score2 != null ? String(m.score2) : "",
                            _dirty: false,
                        }
                    )
                }
            )
        )
    }, [setRounds])

    const setLocalMatchScore = useCallback((
        roundId: number,
        matchId: number,
        which: "A" | "B",
        raw: string,
    ) => {
        const v = raw.replace(/[^\d]/g, "")
        setRounds((rs): RoundLocal[] =>
            rs.map((r) =>
                r.id !== roundId
                    ? r
                    : {
                        ...r,
                        matches: r.matches.map((m): MatchLocal =>
                            m.id !== matchId
                                ? m
                                : {
                                    ...m,
                                    _score1: which === "A" ? v : m._score1,
                                    _score2: which === "B" ? v : m._score2,
                                    _dirty: true,
                                }
                        ),
                    }
            )
        )
    }, [setRounds])

    /**
     * Patch just one match's `paidAt` after the bill dialog wrote it, so the
     * badge updates without a full rounds refetch. Stable, so the memoised
     * match row doesn't re-render the whole round for it.
     */
    const patchMatchPaidAt = useCallback((
        roundId: number,
        matchId: number,
        paidAt: string | null,
    ) => {
        setRounds((rs) =>
            rs.map((rr) =>
                rr.id !== roundId
                    ? rr
                    : {
                        ...rr,
                        matches: rr.matches.map((mx) =>
                            mx.id !== matchId ? mx : { ...mx, paidAt },
                        ),
                    },
            ),
        )
    }, [setRounds])

    /**
     * Save one table's result.
     *
     * The write does NOT go straight down the wire: it goes into the offline
     * queue, which sends it immediately when there is a connection and holds
     * it (in localStorage, across reloads) when there isn't. A score typed in
     * a hall with no signal must survive, and the retry that follows must not
     * apply it twice — which the queue's per-op X-Client-Op-Id guarantees.
     *
     * The row is marked `_pending` rather than `_dirty`: the organiser is done
     * with it, so the Spremi button goes quiet, but the poll and the websocket
     * refresh still know not to repaint it (withPendingScores).
     */
    const saveMatch = useCallback(async (roundId: number, m: MatchLocal) => {
        if (!uuid) return
        const n1 = m._score1 && m._score1.trim() !== "" ? Number(m._score1) : undefined
        const n2 = m._score2 && m._score2.trim() !== "" ? Number(m._score2) : undefined
        if (n1 !== undefined && !Number.isFinite(n1)) return
        if (n2 !== undefined && !Number.isFinite(n2)) return

        // One box left empty counts as 0 (2026-12-07, owner); both empty, or
        // 0–0, still means "not played" and clears the result.
        const oneFilled = (n1 === undefined) !== (n2 === undefined)
        const v1 = oneFilled ? (n1 ?? 0) : n1
        const v2 = oneFilled ? (n2 ?? 0) : n2
        const notPlayed = (v1 === undefined && v2 === undefined) || (v1 === 0 && v2 === 0)
        // A match cannot end level: refuse it and leave the row as typed.
        if (!notPlayed && m.pair1Id && m.pair2Id && v1 === v2) {
            showError(
                tStatic("tournament.match.invalidScoreTitle"),
                tStatic("tournament.match.invalidScoreDescription"),
            )
            return
        }

        const score1 = notPlayed ? null : (v1 ?? null)
        const score2 = notPlayed ? null : (v2 ?? null)
        enqueueOp("matchScore", { roundId, matchId: m.id, score1, score2 })

        setRounds((rs): RoundLocal[] =>
            rs.map((r) =>
                r.id !== roundId
                    ? r
                    : {
                        ...r,
                        matches: r.matches.map((mx) =>
                            mx.id !== m.id ? mx : {
                                ...mx,
                                score1,
                                score2,
                                _score1: score1 != null ? String(score1) : "",
                                _score2: score2 != null ? String(score2) : "",
                                _dirty: false,
                                _editing: false,
                                _pending: true,
                            }
                        ),
                    }
            )
        )

        // Any fetch that started before this write is now stale — drop it
        // rather than let it repaint the score we just saved.
        cancelInFlight()
    }, [uuid, enqueueOp, setRounds, cancelInFlight])

    /**
     * "Samo pobjednik": a tap on one of the two pair names.
     *
     * Not editing: marks that pair as the winner at once (same queue, same
     * `_pending` row as a score save — offline it queues, polls and socket
     * refreshes leave it alone). Tapping the pair that is already the winner
     * clears the result; tapping the other one switches it. The queue sends
     * in order and the row shows the LAST tap, so two quick taps on one table
     * end in the state of the second; an earlier answer never repaints the
     * row while a later op is still queued (see useTournamentData). A rejected
     * op resyncs the page, which is the revert.
     *
     * Editing a finished match (completed round): only records the pick; the
     * save button sends it through override-score (`saveEditedMatch`).
     */
    const pickWinner = useCallback((roundId: number, m: MatchLocal, pairId: number) => {
        if (!uuid) return
        if (!m.pair1Id || !m.pair2Id) return
        if (pairId !== m.pair1Id && pairId !== m.pair2Id) return

        if (m._editing) {
            setRounds((rs): RoundLocal[] =>
                rs.map((r) =>
                    r.id !== roundId ? r : {
                        ...r,
                        matches: r.matches.map((mx) =>
                            mx.id !== m.id ? mx : { ...mx, _winnerPick: pairId, _dirty: true }
                        ),
                    }
                )
            )
            return
        }

        const next = winnerOf(m) === pairId ? null : pairId
        enqueueOp("matchScore", {
            roundId,
            matchId: m.id,
            score1: null,
            score2: null,
            winnerOnly: true,
            winnerPairId: next,
        })
        setRounds((rs): RoundLocal[] =>
            rs.map((r) =>
                r.id !== roundId ? r : {
                    ...r,
                    matches: r.matches.map((mx): MatchLocal =>
                        mx.id !== m.id ? mx : {
                            ...mx,
                            score1: null,
                            score2: null,
                            winnerPairId: next ?? undefined,
                            status: next != null ? "FINISHED" : "SCHEDULED",
                            _score1: "",
                            _score2: "",
                            _dirty: false,
                            _editing: false,
                            _winnerPick: undefined,
                            _pending: true,
                        }
                    ),
                }
            )
        )
        // A fetch that started before this tap must not repaint the old winner.
        cancelInFlight()
    }, [uuid, enqueueOp, setRounds, cancelInFlight])

    const winnerMode = scoreEntryOf(t) === "WINNER"

    const saveEditedMatch = useCallback(async (roundId: number, m: MatchLocal) => {
        if (!uuid) return

        if (winnerMode) {
            // No score boxes in this mode: the edited result is the picked
            // pair, and override-score needs one (it cannot clear).
            const pick = m._winnerPick
            if (m.pair1Id && m.pair2Id && (pick == null || (pick !== m.pair1Id && pick !== m.pair2Id))) {
                showError(
                    tStatic("tournament.match.invalidScoreTitle"),
                    tStatic("tournament.match.winnerRequiredDescription"),
                )
                return
            }
            if (savingMatchId != null) return
            setSavingMatchId(m.id)
            try {
                const updatedRound = await overrideMatchScore(uuid, roundId, m.id, {
                    score1: null,
                    score2: null,
                    winnerOnly: true,
                    winnerPairId: pick ?? null,
                })
                setRounds(rs => rs.map(r => r.id !== updatedRound.id ? r : toRoundLocal(updatedRound)))
                const [pairList, details] = await Promise.all([
                    fetchTournamentPairs(uuid),
                    fetchTournamentDetails(uuid),
                ])
                setPairs(pairList)
                setT(details)
            } catch (e) {
                console.warn("Spremanje ispravljenog pobjednika nije uspjelo", e)
            } finally {
                setSavingMatchId(null)
            }
            return
        }

        const raw1 = m._score1 && m._score1.trim() !== "" ? Number(m._score1) : null
        const raw2 = m._score2 && m._score2.trim() !== "" ? Number(m._score2) : null
        // One box left empty counts as 0 (2026-12-07, owner).
        const oneFilled = (raw1 == null) !== (raw2 == null)
        const n1 = oneFilled ? (raw1 ?? 0) : raw1
        const n2 = oneFilled ? (raw2 ?? 0) : raw2
        /* Clearing both fields, or explicitly entering 0–0, means the match
           was not played. Normalise both forms to null so the server removes
           the winner and rebuilds standings from the remaining results. */
        const clearsResult = (n1 == null && n2 == null) || (n1 === 0 && n2 === 0)

        if (m.pair1Id && m.pair2Id) {
            if (!clearsResult && (n1 == null || n2 == null || !Number.isFinite(n1) || !Number.isFinite(n2) || n1 === n2)) {
                // `tStatic` — this callback's dependency array stays as it is.
                showError(
                    tStatic("tournament.match.invalidScoreTitle"),
                    tStatic("tournament.match.invalidScoreDescription"),
                )
                return
            }
        }

        if (savingMatchId != null) return
        setSavingMatchId(m.id)
        try {
            const updatedRound = await overrideMatchScore(uuid, roundId, m.id, {
                score1: clearsResult ? null : n1,
                score2: clearsResult ? null : n2,
            })

            setRounds(rs =>
                rs.map(r =>
                    r.id !== updatedRound.id ? r : toRoundLocal(updatedRound)
                )
            )

            // Overriding a finished score can flip a winner, which rolls
            // wins/losses/elimination back on the server and can even clear
            // the tournament's stored winner — so both pairs and details
            // have to be re-read. Fired in parallel, not one after the other.
            const [pairList, details] = await Promise.all([
                fetchTournamentPairs(uuid),
                fetchTournamentDetails(uuid),
            ])
            setPairs(pairList)
            setT(details)
        } catch (e) {
            // Leave the row in edit mode with the typed scores intact so the
            // organiser can correct and retry; interceptor already toasted.
            console.warn("Spremanje ispravljenog rezultata nije uspjelo", e)
        } finally {
            setSavingMatchId(null)
        }
    }, [uuid, winnerMode, savingMatchId, setRounds, setPairs, setT])

    /* ---------- Rounds ---------- */

    /**
     * Append a server-returned RoundDto to our local rounds state with
     * the extra editor fields the UI tracks per-match.
     */
    function appendRoundLocally(created: RoundDto) {
        setRounds((rs) => [...rs, toRoundLocal(created)])
    }

    /**
     * Resolves true when whoever asked can put its own UI away: the round was
     * drawn, or (bracket board) the group stage turned out to be still open.
     */
    async function onCreateRound(choice?: ThreePairsChoice, knockout?: KnockoutSeat[]): Promise<boolean> {
        if (!uuid) return false
        if (creatingRound) return false
        // Structural: the draw decides who plays whom. Never queued.
        if (!requireOnlineFor(tr("tournament.round.notGeneratedTitle"))) return false
        setCreatingRound(true)
        try {
            const created = await drawRound(uuid, choice, knockout) // persisted on server
            appendRoundLocally(created)
            setThreePairsOpen(false)
            // Show the draw happening (dialogs/DrawRevealDialog) — the round
            // itself is already stored and listed.
            setDrawReveal(created)
            return true
        } catch (e) {
            // Nothing was appended locally, so state is already consistent
            // with the server. drawRound silences 409s for us: three pairs
            // left → ask how to continue; any other 409 is toasted here.
            const res = (e as { response?: { status?: number; data?: unknown } })?.response
            if (res?.status === 409 && res?.data === "THREE_PAIRS_CHOICE_REQUIRED") {
                setThreePairsOpen(true)
                return false
            }
            if (knockout && res?.data === "GROUP_STAGE_NOT_COMPLETE") {
                // A pair joined while the bracket board was open: the stage
                // owes a matchday again. Say so, bring the page up to date
                // (pairs and rounds) and let the board close — the same
                // bracket would only be refused again.
                showError(tr("tournament.round.notGeneratedTitle"), tr("tournament.knockout.stageOpen"))
                try {
                    await refreshAll()
                } catch (refreshError) {
                    console.warn("Osvježavanje nakon odbijenog ždrijeba nije uspjelo", refreshError)
                }
                return true
            }
            if (knockout && res?.status === 400) {
                // The group tables moved since the bracket board was opened.
                showError(tr("tournament.round.notGeneratedTitle"), tr("tournament.knockout.invalid"))
                return false
            }
            if (res?.status === 409) {
                showError(tr("tournament.round.notGeneratedTitle"), errorMessage(e))
                return false
            }
            console.warn("Generiranje runde nije uspjelo", e)
            return false
        } finally {
            setCreatingRound(false)
        }
    }

    /** "Potvrdi grupe" (po grupama): stores the groups, draws the first matchday. */
    async function onConfirmGroups(assignments: { pairId: number; groupNo: number }[]) {
        if (!uuid) return
        if (creatingRound) return
        if (!requireOnlineFor(tr("tournament.round.notGeneratedTitle"))) return
        setCreatingRound(true)
        try {
            const created = await confirmGroups(uuid, assignments)
            appendRoundLocally(created)
            setPairs(await fetchTournamentPairs(uuid))
        } catch (e) {
            const res = (e as { response?: { status?: number; data?: unknown } })?.response
            if (res?.status === 409 && res?.data === "GROUPS_ALREADY_DRAWN") {
                // Someone else confirmed meanwhile: show what is there.
                try {
                    setRounds((await fetchRounds(uuid)).map(toRoundLocal))
                    setPairs(await fetchTournamentPairs(uuid))
                } catch { /* toaster handles it */ }
                return
            }
            if (res?.status === 409) {
                const code = res?.data
                showError(
                    tr("tournament.round.notGeneratedTitle"),
                    code === "GROUPS_TOO_FEW_PAIRS" ? tr("tournament.start.groupsTooFewPairs")
                        : code === "GROUPS_ADVANCE_TOO_MANY" ? tr("tournament.start.groupsAdvanceTooMany")
                            : errorMessage(e),
                )
                return
            }
            console.warn("Potvrda grupa nije uspjela", e)
        } finally {
            setCreatingRound(false)
        }
    }

    function onClickManualRound() {
        // Confirmation step — the organiser said they want to be sure before
        // opening the bigger form, since this skips the random draw and they
        // are committing to a specific bracket layout.
        setManualConfirmOpen(true)
    }

    function onConfirmManualRound() {
        // Structural, like the auto-draw: refuse before opening the form
        // rather than letting the organiser build a whole bracket and then
        // lose it to a failed POST.
        if (!requireOnlineFor(tr("tournament.round.notGeneratedTitle"))) return
        setManualConfirmOpen(false)
        setManualRoundOpen(true)
    }

    function onManualRoundCreated() {
        // Re-fetch the canonical rounds list rather than trying to derive it
        // from a single dialog response. Keeps display state honest when the
        // dialog ran multiple persistence steps.
        if (!uuid) return
        fetchTournamentDetails(uuid).then(setT).catch(() => {})
        ;(async () => {
            try {
                const fresh = await fetchRounds(uuid)
                setRounds(fresh.map(toRoundLocal))
            } catch { /* toaster handles it */ }
        })()
    }

    /** Runs after the organiser confirms in the round-reset ConfirmDialog. */
    async function hardReset(roundId: number) {
        // Both refusals below used to `return` silently, leaving the
        // ConfirmDialog open on a spinner-less "Potvrdi" the organiser could
        // keep pressing with no idea why nothing happened.
        if (!uuid) {
            setPendingHardResetRound(null)
            showError(tr("tournament.round.cannotResetTitle"), tr("tournament.round.notLoaded"))
            return
        }
        const round = rounds.find(r => r.id === roundId)
        // Only the last round may be reset once completed (later rounds were
        // drawn from its results) — the backend enforces the same rule.
        const isLast = round != null && rounds.every(r => r.number <= round.number)
        if (round?.status === "COMPLETED" && !isLast) {
            setPendingHardResetRound(null)
            showError(
                tr("tournament.round.cannotResetTitle"),
                tr("tournament.round.completedCannotReset"),
            )
            return
        }
        if (hardResettingRound) return
        if (!requireOnlineFor(tr("tournament.round.cannotResetTitle"))) {
            setPendingHardResetRound(null)
            return
        }
        setHardResettingRound(true)
        try {
            await hardResetRound(uuid, roundId)
            await refreshAll()
            setPendingHardResetRound(null)
        } catch (e) {
            console.warn("Resetiranje runde nije uspjelo", e)
        } finally {
            setHardResettingRound(false)
        }
    }

    async function finishWholeRound(r: RoundLocal) {
        if (!uuid) return
        if (finishingRoundId != null) return
        // Finishing a round eliminates pairs and reshapes the bracket, so it
        // is never queued — offline it refuses outright.
        if (!requireOnlineFor(tr("tournament.round.notFinishedTitle"))) return
        // It also must not overtake scores that are still queued: those are
        // saves the organiser already made, and closing the round without
        // them would compute standings from a stale board.
        if (pendingOpsRef.current.length > 0) {
            showError(
                tr("tournament.round.notFinishedTitle"),
                tr("tournament.round.pendingOps"),
            )
            return
        }
        setFinishingRoundId(r.id)
        try {
            // Flush every unsaved score at once.
            //
            // allSettled, not all: with Promise.all one failed table rejects
            // immediately and the nine that DID save keep their _dirty flag,
            // so pressing "Završi rundu" again re-sent scores the server had
            // already accepted. Now every result is inspected: saved tables
            // are marked clean, failed ones stay dirty and are named in one
            // toast, and the round is NOT finished while any table is missing
            // its score. `silent: true` on each call keeps the interceptor
            // from stacking one toast per table.
            const dirty = r.matches.filter((m) => m.pair1Id && m.pair2Id && m._dirty)
            const results = await Promise.allSettled(dirty.map((m) => updateMatchScore(uuid, r.id, m.id, {
                score1: m._score1 && m._score1 !== "" ? Number(m._score1) : null,
                score2: m._score2 && m._score2 !== "" ? Number(m._score2) : null,
            }, { silent: true })))

            const savedIds = new Set<number>()
            const failedTables: string[] = []
            results.forEach((res, i) => {
                const m = dirty[i]
                if (res.status === "fulfilled") savedIds.add(m.id)
                else failedTables.push(String(m.tableNo))
            })

            // Clear _dirty on the tables that did land, so a retry only
            // re-sends what actually failed.
            if (savedIds.size > 0) {
                setRounds((rs): RoundLocal[] =>
                    rs.map((x) =>
                        x.id !== r.id ? x : {
                            ...x,
                            matches: x.matches.map((mx) =>
                                savedIds.has(mx.id) ? { ...mx, _dirty: false } : mx
                            ),
                        }
                    )
                )
            }

            if (failedTables.length > 0) {
                showError(
                    tr("tournament.round.someScoresFailedTitle"),
                    tr("tournament.round.someScoresFailedDescription", {
                        tables: failedTables.join(", "),
                    }),
                )
                return
            }

            const updated = await finishRound(uuid, r.id)

            setRounds(rs => rs.map(x => (x.id === r.id ? toRoundLocal(updated) : x)))

            cancelInFlight()

            // One refetch at the end — finishing a round eliminates losers
            // and bumps wins/losses on every pair that played.
            const refreshedPairs = await fetchTournamentPairs(uuid)
            setPairs(refreshedPairs)
            // "Po grupama": finishing a group matchday makes the server draw
            // the next one — read it now instead of waiting for the ping.
            if (updated.matches.some((m) => m.kind === "GROUP")) {
                setRounds((await fetchRounds(uuid)).map(toRoundLocal))
            }
        } catch (e) {
            // Scores stay _dirty locally so nothing the organiser typed is
            // lost and "Završi rundu" can simply be pressed again.
            console.warn("Završavanje runde nije uspjelo", e)
        } finally {
            setFinishingRoundId(null)
        }
    }

    const toggleRoundCollapsed = useCallback((id: number) =>
        setCollapsedRounds((cr) => ({ ...cr, [id]: !cr[id] })), [setCollapsedRounds])

    /* ---------- Tournament lifecycle ---------- */

    /** Opens the "how do you want to enter results" question; the start itself
     *  runs from its confirm button (`onStartTournament`). */
    function onAskStartTournament(opts?: { allowUnpaid?: boolean }) {
        // Set by the page after its two "start although not everyone paid"
        // confirmations; rides along with the choice made in the dialog.
        allowUnpaidRef.current = !!opts?.allowUnpaid
        setScoreEntryDialog("start")
    }

    async function onStartTournament(choice: StartChoice) {
        if (!uuid) return
        if (startingTournament) return
        if (!requireOnlineFor(tr("tournament.start.notStartedTitle"))) {
            setScoreEntryDialog(null)
            return
        }
        setStartingTournament(true)
        try {
            const updated = await startTournament(uuid, { ...choice, allowUnpaid: allowUnpaidRef.current })
            setT(updated)
            setScoreEntryDialog(null)
            invalidateTournamentLists()
            // "Po grupama" draws the groups at start: they are on the pairs.
            if (choice.format === "GROUPS") setPairs(await fetchTournamentPairs(uuid))
        } catch (err) {
            setScoreEntryDialog(null)
            // startTournament passes silentErrorStatuses:[409], so the 409
            // branches below MUST surface their own message — nothing else
            // will. Non-409 failures were already toasted by the interceptor.
            const res = (err as { response?: { status?: number; data?: unknown } })?.response
            if (res?.status === 409 && res?.data === "UNPAID_REQUIRED") {
                setUnpaidOpen(true) // open modal
                return
            }
            if (res?.status === 409 && res?.data === "PENDING_PAIRS") {
                showError(tr("tournament.start.cannotStartTitle"), tr("tournament.start.pendingPairs"))
                return
            }
            if (res?.status === 409 && res?.data === "INSUFFICIENT_PAIRS") {
                showError(
                    tr("tournament.start.cannotStartTitle"),
                    tr("tournament.start.insufficientPairs"),
                )
                return
            }
            if (res?.status === 409 && res?.data === "ALREADY_FINISHED") {
                showError(tr("tournament.finish.alreadyFinished"))
                return
            }
            // The dialog keeps the two counts inside these limits; they are
            // reached only when the pairs changed while it was open.
            if (res?.status === 409 && res?.data === "GROUPS_TOO_FEW_PAIRS") {
                showError(tr("tournament.start.cannotStartTitle"), tr("tournament.start.groupsTooFewPairs"))
                return
            }
            if (res?.status === 409 && res?.data === "GROUPS_ADVANCE_TOO_MANY") {
                showError(tr("tournament.start.cannotStartTitle"), tr("tournament.start.groupsAdvanceTooMany"))
                return
            }
            if (res?.status === 409) {
                showError(tr("tournament.start.cannotStartTitle"), errorMessage(err))
                return
            }
            console.warn("Pokretanje turnira nije uspjelo", err)
        } finally {
            setStartingTournament(false)
        }
    }

    async function onFinishTournament() {
        if (!uuid) return
        if (finishingTournament) return
        if (!requireOnlineFor(tr("tournament.finish.notFinishedTitle"))) return
        setFinishingTournament(true)
        try {
            const updated = await finishTournament(uuid)
            setT(updated)
            invalidateTournamentLists()

            setCollapsedRounds(() => {
                const next: Record<number, boolean> = {}
                rounds.forEach(r => {
                    // A third-place match still to be played stays in view:
                    // its result can be entered after the finish (2026-12-06).
                    next[r.id] = !r.matches.some(m => m.kind === "THIRD_PLACE" && m.status !== "FINISHED")
                })
                return next
            })
        } catch (err) {
            // finishTournament passes silentErrorStatuses:[409], so the bare
            // backend codes below MUST be translated here — nothing else will
            // toast them. Non-409 failures were handled by the interceptor.
            const res = (err as { response?: { status?: number; data?: unknown } })?.response
            if (res?.status === 409) {
                const code = typeof res.data === "string" ? res.data : ""
                if (code === "ALREADY_FINISHED") {
                    showError(tr("tournament.finish.alreadyFinished"))
                } else if (code === "ROUND_IN_PROGRESS") {
                    showError(
                        tr("tournament.finish.cannotFinishTitle"),
                        tr("tournament.finish.roundInProgress"),
                    )
                } else {
                    showError(tr("tournament.finish.cannotFinishTitle"), errorMessage(err))
                }
                return
            }
            // Tournament stays STARTED locally, which is what the server
            // still thinks too.
            console.warn("Završavanje turnira nije uspjelo", err)
        } finally {
            setFinishingTournament(false)
        }
    }

    /**
     * Reset the tournament: delete every round, back to DRAFT. Confirmation
     * is the ConfirmDialog mounted at the page root; this only runs once the
     * organiser has clicked "Potvrdi".
     */
    async function onResetTournament() {
        if (!uuid) return
        if (resettingTournament) return
        if (!requireOnlineFor(tr("tournament.reset.notResetTitle"))) return
        setResettingTournament(true)
        try {
            const updated = await apiResetTournament(uuid)
            // No refreshAll() here: the reset response IS the canonical
            // tournament, and every other piece of state we care about is
            // being cleared on the next three lines anyway.
            setT(updated)
            setRounds([])
            setCollapsedRounds({})
            setResetTournamentOpen(false)
            invalidateTournamentLists()
        } catch (e) {
            // Rounds untouched locally = still in sync with the server.
            console.warn("Reset turnira nije uspio", e)
        } finally {
            setResettingTournament(false)
        }
    }

    /** Switches the entry mode mid-tournament. Never rewrites matches. */
    async function onChangeScoreEntry(next: ScoreEntryMode) {
        if (!uuid) return
        if (savingScoreEntry) return
        if (next === scoreEntryOf(t)) {
            setScoreEntryDialog(null)
            return
        }
        if (!requireOnlineFor(tr("tournament.scoreEntry.menuItem"))) {
            setScoreEntryDialog(null)
            return
        }
        setSavingScoreEntry(true)
        try {
            const updated = await apiSetScoreEntry(uuid, next)
            setT(updated)
            setScoreEntryDialog(null)
        } catch (e) {
            // Mode untouched locally; the interceptor toasted (409 = finished).
            console.warn("Promjena načina unosa rezultata nije uspjela", e)
        } finally {
            setSavingScoreEntry(false)
        }
    }

    async function onToggleAllowRepeats(next: boolean) {
        if (!uuid) return
        const prev = allowRepeats
        setAllowRepeats(next)
        setSavingPM(true)
        try {
            const res = await apiSetAllowRepeats(uuid, next)
            setT(res)
        } catch (e) {
            // Revert the optimistic switch; interceptor already toasted.
            setAllowRepeats(prev)
            console.warn("Spremanje postavke ponavljanja nije uspjelo", e)
        } finally {
            setSavingPM(false)
        }
    }

    /* ---------- Derivations the toolbar reads ---------- */

    /**
     * Matches of every round, pre-sorted by table number. Both the round list
     * and the fullscreen dialog used to run `[...r.matches].sort()` inline on
     * every render — i.e. a fresh array + sort per round on every keystroke in
     * a score input.
     */
    const sortedMatchesByRound = useMemo(() => {
        const byRound = new Map<number, MatchLocal[]>()
        for (const r of rounds) {
            byRound.set(r.id, [...r.matches].sort((a, b) => a.tableNo - b.tableNo))
        }
        return byRound
    }, [rounds])

    const hasOngoingRound = rounds.some((r) => r.status !== "COMPLETED")
    const tournamentStarted = (t?.status === "STARTED") || rounds.length > 0
    // Whenever there is something to reset (2026-12-05, owner; it was only
    // before the second round). The dialog asks twice — ConfirmDialog `ackLabel`.
    const showResetTournament = tournamentStarted

    return {
        // in-flight
        creatingRound, finishingRoundId, savingMatchId, savingPM,
        startingTournament, finishingTournament, resettingTournament, hardResettingRound,
        // dialogs
        resetTournamentOpen, setResetTournamentOpen,
        scoreEntryDialog, setScoreEntryDialog, savingScoreEntry,
        pendingHardResetRound, setPendingHardResetRound,
        unpaidOpen, setUnpaidOpen,
        manualRoundOpen, setManualRoundOpen,
        manualConfirmOpen, setManualConfirmOpen,
        threePairsOpen, setThreePairsOpen,
        drawReveal, setDrawReveal,
        // per-match
        enterEdit, cancelEdit, setLocalMatchScore, pickWinner, saveMatch, saveEditedMatch, patchMatchPaidAt,
        // rounds
        onCreateRound, onConfirmGroups, onClickManualRound, onConfirmManualRound, onManualRoundCreated,
        hardReset, finishWholeRound, toggleRoundCollapsed,
        // tournament
        onAskStartTournament, onStartTournament, onChangeScoreEntry, onFinishTournament, onResetTournament, onToggleAllowRepeats,
        // derived
        sortedMatchesByRound, hasOngoingRound, tournamentStarted, showResetTournament,
    }
}

export default useTournamentRounds
