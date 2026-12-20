package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.dtos.PodiumRequest;
import hr.mrodek.apps.bela_turniri.enums.ScoreEntryMode;
import hr.mrodek.apps.bela_turniri.enums.TournamentFormat;
import hr.mrodek.apps.bela_turniri.enums.TournamentStatus;
import hr.mrodek.apps.bela_turniri.errors.ApiCodes;
import hr.mrodek.apps.bela_turniri.model.Tournaments;
import hr.mrodek.apps.bela_turniri.repository.MatchesRepository;
import hr.mrodek.apps.bela_turniri.repository.PairsRepository;
import hr.mrodek.apps.bela_turniri.repository.RoundsRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import com.fasterxml.jackson.databind.node.ObjectNode;

import java.time.OffsetDateTime;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * DRAFT → STARTED → FINISHED, plus the podium and the reset-to-draft
 * escape hatch.
 *
 * <p>The guard clauses answer with bare code strings
 * ({@code UNPAID_REQUIRED}, {@code INSUFFICIENT_PAIRS}, …) because the SPA
 * compares the raw response body against those literals to pick which
 * Croatian explanation to show; see {@link ApiCodes}.
 *
 * <p>See {@link TournamentPairService} for why this service is not
 * {@code @Transactional} — it runs inside the caller's transaction and
 * mutates the managed entity it is handed.
 */
@ApplicationScoped
public class TournamentLifecycleService {

    @Inject PairsRepository pairRepo;
    @Inject RoundsRepository roundsRepo;
    @Inject MatchesRepository matchesRepo;
    @Inject RoundService roundService;
    @Inject hr.mrodek.apps.bela_turniri.repository.RepassagePurchaseRepository repassageRepo;

    @Inject hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster live;
    @Inject MessageService messages;
    @Inject TournamentSnapshotService snapshots;
    @Inject TournamentAuditService audit;

    /**
     * Ping every open tournament page that something changed. The send is
     * deferred until the caller's transaction commits (see LiveBroadcaster).
     */
    private void broadcast(Tournaments t, String scope) {
        if (t == null || t.getUuid() == null) return;
        live.notifyTournament(t.getUuid().toString(), scope);
    }

    /**
     * Move the tournament to STARTED.
     *
     * <p>Needs at least two pairs that have actually paid. Pending
     * self-registrations are excluded from that count — the organiser must
     * approve them first, otherwise anyone could start a tournament by
     * self-registering two bogus pairs. Idempotent once STARTED.
     */
    public Tournaments start(Tournaments t) {
        return start(t, null);
    }

    /**
     * {@link #start(Tournaments)} with the organiser's choice of how results
     * are entered. {@code scoreEntry} null keeps the stored mode; otherwise it
     * is applied once every guard has passed, so a refused start changes
     * nothing. Also applied on the idempotent STARTED → STARTED call.
     */
    public Tournaments start(Tournaments t, ScoreEntryMode scoreEntry) {
        return start(t, scoreEntry, null, null, null);
    }

    /**
     * … and of the format (2026-12-12): {@code format} null keeps the stored
     * one. It is applied only on the move into STARTED and while no round
     * exists; otherwise the argument is ignored. With {@code GROUPS} the pairs are put into
     * {@code groupCount} groups right here, at random, so the groups are on
     * the page before the first round is drawn. Refusals (bare codes, see
     * {@link ApiCodes}): 400 {@code GROUPS_INVALID}, 409
     * {@code GROUPS_TOO_FEW_PAIRS} (a group needs two pairs), 409
     * {@code GROUPS_ADVANCE_TOO_MANY} (more go through than the smallest
     * group holds).
     */
    public Tournaments start(Tournaments t, ScoreEntryMode scoreEntry, TournamentFormat format,
                             Integer groupCount, Integer advancePerGroup) {
        return start(t, scoreEntry, format, groupCount, advancePerGroup, false);
    }

    /**
     * {@code allowUnpaid} (2026-12-19, owner): the organiser confirmed twice
     * that the tournament starts although some pairs have no entry fee
     * marked. Those pairs play like everyone else and the fee can be marked
     * later. Two paid, approved pairs are still the minimum, and a pair
     * still waiting for approval still blocks the start (409
     * {@code PENDING_PAIRS}) — unpaid is the organiser's call, an unanswered
     * registration is not a pair yet.
     */
    public Tournaments start(Tournaments t, ScoreEntryMode scoreEntry, TournamentFormat format,
                             Integer groupCount, Integer advancePerGroup, boolean allowUnpaid) {
        // The same row lock as a round draw: two starts, or a start and a
        // "Potvrdi grupe", are served one after the other.
        pairRepo.getEntityManager().lock(t, jakarta.persistence.LockModeType.PESSIMISTIC_WRITE);
        if (t.getStatus() == TournamentStatus.FINISHED) {
            throw ApiCodes.conflict("ALREADY_FINISHED");
        }

        var roster = pairRepo.findByTournament_Id(t.getId());
        long paidApprovedCount = roster.stream()
                .filter(p -> p.isPaid() && !p.isPendingApproval())
                .count();
        if (paidApprovedCount < 2) {
            throw ApiCodes.conflict("INSUFFICIENT_PAIRS");
        }

        if (allowUnpaid) {
            if (roster.stream().anyMatch(p -> p.isPendingApproval())) {
                throw ApiCodes.conflict("PENDING_PAIRS");
            }
        } else if (pairRepo.existsByTournament_IdAndPaidFalse(t.getId())) {
            // Block if at least one pair hasn't paid
            throw ApiCodes.conflict("UNPAID_REQUIRED");
        }

        // Only on the move INTO started: a second start of a running
        // tournament (a stale dialog in another tab) must not redraw the
        // groups or switch the format behind the organiser's back.
        if (format != null && t.getStatus() != TournamentStatus.STARTED
                && roundsRepo.findByTournament_Id(t.getId()).isEmpty()) {
            // The group limits follow the pairs that will be seated: with
            // allowUnpaid that is every approved pair (none is pending by
            // then), otherwise all of them are paid anyway.
            long seated = allowUnpaid
                    ? roster.stream().filter(p -> !p.isPendingApproval()).count()
                    : paidApprovedCount;
            applyFormat(t, format, groupCount, advancePerGroup, seated);
        }

        boolean modeChanged = scoreEntry != null && scoreEntry != t.getScoreEntry();
        ScoreEntryMode previousMode = t.getScoreEntry();
        if (modeChanged) {
            t.setScoreEntry(scoreEntry);
        }

        if (t.getStatus() != TournamentStatus.STARTED) {
            TournamentStatus previousStatus = t.getStatus();
            t.setStatus(TournamentStatus.STARTED);
            t.setStartedAt(OffsetDateTime.now());
            t.setUpdatedAt(OffsetDateTime.now());
            broadcast(t, hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster.SCOPE_TOURNAMENT);
            audit.log(t, TournamentAuditActions.TOURNAMENT_STARTED, d -> {
                TournamentAuditService.putValue(d, "previousStatus", previousStatus);
                TournamentAuditService.putValue(d, "scoreEntry", t.getScoreEntry());
                TournamentAuditService.putValue(d, "format", t.getFormat());
                if (t.getFormat() == TournamentFormat.GROUPS) {
                    d.put("groupCount", t.getGroupCount());
                    d.put("advancePerGroup", t.getAdvancePerGroup());
                }
                if (modeChanged) TournamentAuditService.putValue(d, "previousScoreEntry", previousMode);
                d.put("pairsPaidApproved", paidApprovedCount);
            });
        } else if (modeChanged) {
            t.setUpdatedAt(OffsetDateTime.now());
            broadcast(t, hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster.SCOPE_TOURNAMENT);
            audit.log(t, TournamentAuditActions.TOURNAMENT_SCORE_ENTRY_CHANGED, d ->
                    TournamentAuditService.change(d.putObject("changes"), "scoreEntry", previousMode, scoreEntry));
        }
        return t;
    }

    /**
     * Switch how results are entered ({@code PATCH …/score-entry}), in DRAFT
     * or mid-tournament. A FINISHED tournament is read-only: 409. Only the
     * mode changes — stored matches keep whatever they were saved with, so a
     * tournament can hold scored and winner-only matches side by side.
     */
    public Tournaments setScoreEntry(Tournaments t, ScoreEntryMode scoreEntry) {
        if (t.getStatus() == TournamentStatus.FINISHED) {
            throw new IllegalStateException(messages.t("tournament.scoreEntry.finished"));
        }
        if (scoreEntry != null && scoreEntry != t.getScoreEntry()) {
            ScoreEntryMode previous = t.getScoreEntry();
            t.setScoreEntry(scoreEntry);
            t.setUpdatedAt(OffsetDateTime.now());
            audit.log(t, TournamentAuditActions.TOURNAMENT_SCORE_ENTRY_CHANGED, d ->
                    TournamentAuditService.change(d.putObject("changes"), "scoreEntry", previous, scoreEntry));
        }
        // Broadcast even on a no-op: cheap, and it resyncs a second organiser
        // tab that may be showing the other mode.
        broadcast(t, hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster.SCOPE_TOURNAMENT);
        return t;
    }

    /**
     * Move the tournament to FINISHED and crown the single surviving pair.
     * Idempotent: finishing an already-finished tournament is a no-op 200,
     * not a conflict.
     */
    public Tournaments finish(Tournaments t) {
        if (t.getStatus() == TournamentStatus.FINISHED) {
            return t;
        }
        // "Po grupama": a pair added after the bracket was drawn has no place
        // in it and must not count as still in play.
        roundService.sweepKnockoutStrays(t);

        var allPairs = pairRepo.findByTournament_Id(t.getId());
        var active = allPairs.stream().filter(p -> !p.isEliminated()).toList();
        if (active.size() != 1) {
            throw ApiCodes.conflict("EXACTLY_ONE_ACTIVE_PAIR_REQUIRED");
        }
        var winner = active.get(0);

        // Ensure elimination flags reflect the final state
        for (var p : allPairs) {
            boolean shouldBeEliminated = !Objects.equals(p.getId(), winner.getId());
            if (p.isEliminated() != shouldBeEliminated) {
                p.setEliminated(shouldBeEliminated);
            }
        }

        TournamentStatus previousStatus = t.getStatus();
        t.setStatus(TournamentStatus.FINISHED);
        t.setWinnerName(winner.getName());
        autoFillPodium(t, winner.getId(), allPairs);
        t.setUpdatedAt(OffsetDateTime.now());
        broadcast(t, hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster.SCOPE_TOURNAMENT);
        audit.log(t, TournamentAuditActions.TOURNAMENT_FINISHED, d -> {
            TournamentAuditService.putValue(d, "previousStatus", previousStatus);
            TournamentAuditService.putPair(d, "winner", winner);
            d.put("secondPlaceName", TournamentAuditService.text(t.getSecondPlaceName()));
            d.put("thirdPlaceName", TournamentAuditService.text(t.getThirdPlaceName()));
        });
        return t;
    }

    /**
     * Podium on a normal finish (2026-12-06, owner: "Automatski upiši"):
     * 2nd/3rd from {@link BracketStage#podium} — the final's loser and the
     * third-place winner (or the playoff loser), the round-robin table, or
     * else the pairs eliminated last, when unambiguous. Only EMPTY slots are
     * filled, never a name the organiser already set, and never a name that
     * is already on the podium. A third-place match finished later fills 3rd
     * then (RoundService#fillThirdPlaceAfterFinish). The organiser can change
     * both in the podium editor as before.
     */
    private void autoFillPodium(Tournaments t, Long championId, java.util.List<hr.mrodek.apps.bela_turniri.model.Pairs> allPairs) {
        String[] names = podiumNames(t, championId, t.getWinnerName(), allPairs);
        t.setSecondPlaceName(names[0]);
        t.setThirdPlaceName(names[1]);
    }

    /**
     * 2nd and 3rd as a finish would leave them: a name already stored stays,
     * an empty slot takes {@link BracketStage#podium}'s answer. Reads only —
     * shared by the finish itself and by {@link #finishPreview}.
     */
    private String[] podiumNames(Tournaments t, Long championId, String winnerName,
                                 java.util.List<hr.mrodek.apps.bela_turniri.model.Pairs> allPairs) {
        var rows = matchesRepo.findByTournament_Id(t.getId()).stream()
                .map(RoundService::toM)
                .toList();
        Set<Long> eliminated = allPairs.stream()
                .filter(p -> p.isEliminated())
                .map(p -> p.getId())
                .collect(Collectors.toSet());
        BracketStage.Podium podium = BracketStage.podium(rows, championId, eliminated);
        java.util.Map<Long, String> names = new java.util.HashMap<>();
        for (var p : allPairs) names.put(p.getId(), p.getName());

        String second = t.getSecondPlaceName();
        String third = t.getThirdPlaceName();
        if (isBlank(second) && podium.second() != null) {
            String n = names.get(podium.second());
            if (!isBlank(n) && !sameName(n, winnerName) && !sameName(n, third)) {
                second = n.trim();
            }
        }
        if (isBlank(third) && podium.third() != null) {
            String n = names.get(podium.third());
            if (!isBlank(n) && !sameName(n, winnerName) && !sameName(n, second)) {
                third = n.trim();
            }
        }
        return new String[] { second, third };
    }

    /**
     * The podium "Završi turnir" would store, for the confirm dialog
     * (2026-12-20, owner: the organiser checks the top three before closing).
     * Changes nothing. {@code first} is null while the tournament cannot be
     * finished (not exactly one pair in play); on a FINISHED tournament the
     * stored podium is returned.
     */
    public hr.mrodek.apps.bela_turniri.dtos.FinishPreviewResponse finishPreview(Tournaments t) {
        if (t.getStatus() == TournamentStatus.FINISHED) {
            return new hr.mrodek.apps.bela_turniri.dtos.FinishPreviewResponse(
                    t.getWinnerName(), t.getSecondPlaceName(), t.getThirdPlaceName());
        }
        var allPairs = pairRepo.findByTournament_Id(t.getId());
        var active = allPairs.stream().filter(p -> !p.isEliminated()).toList();
        if (active.size() != 1) {
            return new hr.mrodek.apps.bela_turniri.dtos.FinishPreviewResponse(
                    null, t.getSecondPlaceName(), t.getThirdPlaceName());
        }
        var winner = active.get(0);
        String[] names = podiumNames(t, winner.getId(), winner.getName(), allPairs);
        return new hr.mrodek.apps.bela_turniri.dtos.FinishPreviewResponse(winner.getName(), names[0], names[1]);
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    private static boolean sameName(String a, String b) {
        return a != null && b != null && a.trim().equalsIgnoreCase(b.trim());
    }

    /**
     * Set (or clear) the silver + bronze names.
     *
     * <p>Both fields are nullable: a null/blank value clears that column so
     * the organiser can remove a wrongly-set position. Each non-blank name
     * is matched case-insensitively against the tournament's own pair names
     * — an unknown name is a 400 rather than silently persisted garbage the
     * SPA cannot highlight on the Parovi tab.
     *
     * <p>Deliberately not gated on status: most organisers fill the podium
     * right after finishing, but pre-filling while STARTED does no harm.
     */
    public Tournaments setPodium(Tournaments t, PodiumRequest req) {
        PodiumRequest body = (req == null) ? new PodiumRequest(null, null) : req;

        // One pass over the pair names serves both inputs.
        Set<String> pairNames = pairRepo.findByTournament_Id(t.getId()).stream()
                .map(p -> p.getName() == null ? null : p.getName().trim().toLowerCase(Locale.ROOT))
                .filter(s -> s != null && !s.isEmpty())
                .collect(Collectors.toSet());

        String second = normalisePodiumName(body.secondPlaceName());
        String third = normalisePodiumName(body.thirdPlaceName());

        if (second != null && !pairNames.contains(second.toLowerCase(Locale.ROOT))) {
            throw ApiCodes.badRequest("SECOND_PLACE_PAIR_NOT_FOUND");
        }
        if (third != null && !pairNames.contains(third.toLowerCase(Locale.ROOT))) {
            throw ApiCodes.badRequest("THIRD_PLACE_PAIR_NOT_FOUND");
        }
        if (second != null && third != null && second.equalsIgnoreCase(third)) {
            throw ApiCodes.badRequest("SAME_PAIR_FOR_SECOND_AND_THIRD");
        }
        // A single pair can't be 1st AND (2nd|3rd) at the same time.
        if (t.getWinnerName() != null) {
            String winner = t.getWinnerName().trim();
            if (second != null && winner.equalsIgnoreCase(second)) {
                throw ApiCodes.badRequest("SECOND_PLACE_EQUALS_WINNER");
            }
            if (third != null && winner.equalsIgnoreCase(third)) {
                throw ApiCodes.badRequest("THIRD_PLACE_EQUALS_WINNER");
            }
        }

        String previousSecond = t.getSecondPlaceName();
        String previousThird = t.getThirdPlaceName();
        t.setSecondPlaceName(second);
        t.setThirdPlaceName(third);
        t.setUpdatedAt(OffsetDateTime.now());
        audit.log(t, TournamentAuditActions.TOURNAMENT_PODIUM_CHANGED, d -> {
            ObjectNode changes = d.putObject("changes");
            TournamentAuditService.change(changes, "secondPlaceName", previousSecond, second);
            TournamentAuditService.change(changes, "thirdPlaceName", previousThird, third);
        });
        broadcast(t, hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster.SCOPE_TOURNAMENT);
        return t;
    }

    /**
     * Wipe the bracket and return the tournament to DRAFT. Pair rows
     * survive with their stats zeroed and their elimination cleared.
     *
     * <p>Bought lives go too (2026-12-05, owner; they used to be kept):
     * with no rounds left there is no loss a life could belong to, and a
     * pair still flagged {@code extraLife} could never be sold one again
     * ({@code repassage.alreadyPurchased}). The purchase rows are deleted
     * with the flag, so the repasaž takings start from zero as well. The
     * podium is cleared for the same reason the winner is.
     */
    /** See {@link #start(Tournaments, ScoreEntryMode, TournamentFormat, Integer, Integer)}. */
    private void applyFormat(Tournaments t, TournamentFormat format, Integer groupCount,
                             Integer advancePerGroup, long pairCount) {
        var pairs = pairRepo.findByTournament_Id(t.getId());
        if (format == TournamentFormat.GROUPS) {
            int groups = groupCount == null ? 2 : groupCount;
            int advance = advancePerGroup == null ? 2 : advancePerGroup;
            if (groups < 2 || advance < 1 || (long) groups * advance > GroupStage.MAX_QUALIFIERS) {
                throw ApiCodes.badRequest("GROUPS_INVALID");
            }
            if (pairCount < 2L * groups) throw ApiCodes.conflict("GROUPS_TOO_FEW_PAIRS");
            if (advance > pairCount / groups) throw ApiCodes.conflict("GROUPS_ADVANCE_TOO_MANY");
            t.setGroupCount(groups);
            t.setAdvancePerGroup(advance);
        } else {
            t.setGroupCount(null);
            t.setAdvancePerGroup(null);
        }
        t.setFormat(format);
        // A fresh draw every time the format is (re)applied.
        for (var p : pairs) {
            p.setGroupNo(null);
            p.setGroupOut(false);
        }
        if (format == TournamentFormat.GROUPS) roundService.assignGroups(t, pairs);
    }

    public Tournaments reset(Tournaments t) {
        // Keep a full copy of what is about to be deleted (2026-12-06).
        var snapshot = snapshots.capture(t, TournamentSnapshotService.TOURNAMENT_RESET, null);
        TournamentStatus previousStatus = t.getStatus();
        String previousWinner = t.getWinnerName();
        String previousSecond = t.getSecondPlaceName();
        String previousThird = t.getThirdPlaceName();

        // Matches first, then rounds — the FK points that way.
        matchesRepo.deleteByTournament(t);
        roundsRepo.deleteByTournament(t);
        repassageRepo.deleteByTournament(t);

        for (var p : pairRepo.findByTournament_Id(t.getId())) {
            p.setWins(0);
            p.setLosses(0);
            // Withdrawals go with the bracket: nothing is left to have left.
            p.setWithdrawnAt(null);
            p.setWithdrawnRound(null);
            // … and so do the groups: the next start draws them again.
            p.setGroupNo(null);
            p.setGroupOut(false);
            p.setEliminated(false);
            p.changeExtraLives(0);
        }

        t.setStatus(TournamentStatus.DRAFT);
        t.setStartedAt(null);
        t.setWinnerName(null);
        t.setSecondPlaceName(null);
        t.setThirdPlaceName(null);
        t.setUpdatedAt(OffsetDateTime.now());
        broadcast(t, hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster.SCOPE_TOURNAMENT);
        audit.log(t, TournamentAuditActions.TOURNAMENT_RESET, d -> {
            TournamentAuditService.putValue(d, "previousStatus", previousStatus);
            d.put("previousWinnerName", TournamentAuditService.text(previousWinner));
            d.put("previousSecondPlaceName", TournamentAuditService.text(previousSecond));
            d.put("previousThirdPlaceName", TournamentAuditService.text(previousThird));
            if (snapshot != null) {
                d.put("snapshotId", snapshot.getId());
                if (snapshot.getPayload() != null && snapshot.getPayload().has("rounds")) {
                    d.put("roundsDeleted", snapshot.getPayload().get("rounds").size());
                }
            } else {
                d.putNull("snapshotId");
            }
        });
        return t;
    }

    /** Trim + null-out empty strings so the DB stores a clean null. */
    private static String normalisePodiumName(String s) {
        if (s == null) return null;
        String trimmed = s.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
