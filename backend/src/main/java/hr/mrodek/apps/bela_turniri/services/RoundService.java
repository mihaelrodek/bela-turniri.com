// src/main/java/hr/mrodek/apps/bela_turniri/services/RoundService.java
package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.dtos.ManualRoundRequest;
import hr.mrodek.apps.bela_turniri.dtos.MatchDto;
import hr.mrodek.apps.bela_turniri.dtos.RoundDto;
import hr.mrodek.apps.bela_turniri.dtos.UpdateMatchRequest;
import hr.mrodek.apps.bela_turniri.enums.MatchStatus;
import hr.mrodek.apps.bela_turniri.enums.RoundStatus;
import hr.mrodek.apps.bela_turniri.enums.TournamentStatus;
import hr.mrodek.apps.bela_turniri.mappers.RoundMatchMapper;
import hr.mrodek.apps.bela_turniri.model.Matches;
import hr.mrodek.apps.bela_turniri.model.Pairs;
import hr.mrodek.apps.bela_turniri.model.Rounds;
import hr.mrodek.apps.bela_turniri.model.Tournaments;
import hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster;
import hr.mrodek.apps.bela_turniri.repository.MatchDrinkRepository;
import hr.mrodek.apps.bela_turniri.repository.MatchesRepository;
import hr.mrodek.apps.bela_turniri.repository.PairsRepository;
import hr.mrodek.apps.bela_turniri.repository.RoundsRepository;
import hr.mrodek.apps.bela_turniri.repository.TournamentsRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.LockModeType;
import jakarta.transaction.Transactional;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Persistence and orchestration for rounds and matches.
 *
 * <p>Two concerns used to live in here and now don't:
 * <ul>
 *   <li>{@link RoundPairing} — the pure draw algorithm (shuffle, BYE choice,
 *       backtracking over pair ids). Entities are mapped to ids here, at the
 *       boundary, and the {@link Random} is created here too, so the draw is
 *       exactly as random as it always was.</li>
 *   <li>{@link RoundNotifier} — every push notification, built per recipient
 *       in the recipient's own language.</li>
 * </ul>
 *
 * <p>Transaction policy is unchanged: {@code @Transactional} sits on these
 * service entry points (mirroring what the controllers expect), the loaded
 * entities are managed, and the collaborators mutate/read those same
 * instances without opening transactions of their own.
 */
@ApplicationScoped
public class RoundService {

    @Inject
    hr.mrodek.apps.bela_turniri.repository.RepassagePurchaseRepository repassageRepo;
    @Inject
    TournamentAccess access;
    @Inject
    CurrentUser currentUser;

    @Inject
    TournamentsRepository tournamentsRepo;
    @Inject
    RoundsRepository roundsRepo;
    @Inject
    MatchesRepository matchesRepo;
    @Inject
    MatchDrinkRepository drinkRepo;
    @Inject
    PairsRepository pairsRepo;
    @Inject
    RoundMatchMapper mapper;
    @Inject
    LiveBroadcaster live;
    @Inject
    RoundNotifier notifier;
    @Inject
    MessageService messages;

    /**
     * Ping every open tournament page that something changed. The uuid comes
     * off the tournament we already loaded (the caller may have passed a
     * slug); the send itself is deferred until this transaction commits.
     */
    private void broadcast(Tournaments t, String scope) {
        if (t == null || t.getUuid() == null) return;
        live.notifyTournament(t.getUuid().toString(), scope);
    }

    private Tournaments requireTournament(String uuid) {
        return tournamentsRepo.findByUuidOrSlug(uuid)
                .orElseThrow(() -> new NoSuchElementException(messages.t("tournament.notFound")));
    }

    public List<RoundDto> listByTournamentUuid(String uuid) {
        Tournaments t = tournamentsRepo.findByUuidOrSlug(uuid).orElse(null);
        if (t == null) return List.of();
        var rounds = roundsRepo.findByTournamentOrderByNumberAsc(t);

        // One query for every match of the tournament, with round and both
        // pairs fetched, then grouped in Java — instead of a query per round
        // plus two lazy pair loads per match inside the mapper.
        Map<Long, List<Matches>> byRound = matchesRepo
                .findByTournament_IdWithRoundAndPairs(t.getId())
                .stream()
                .collect(Collectors.groupingBy(
                        m -> m.getRound().getId(),
                        LinkedHashMap::new,
                        Collectors.toList()));

        // Which tables have drinks is the organiser's business: this list is
        // public, so everyone else gets hasDrinks = null (and no extra query).
        // Exception: a signed-in participant of a match (submitter or claimed
        // co-owner of either pair — the same rule the bill GET authorises)
        // gets the truth for THEIR OWN matches, so the bill control and the
        // push `?bill=` auto-open survive an emptied price list. Anonymous
        // callers have no uid, so their body (and its weak ETag) is unchanged.
        boolean withDrinks = access.canManage(t);
        Set<Long> ownMatchIds = Set.of();
        Set<Long> ownWithDrinks = Set.of();
        if (withDrinks) {
            // ONE drink query for the whole tournament, not one per round:
            // this list is polled and refetched on every live `match` ping.
            ownMatchIds = byRound.values().stream()
                    .flatMap(List::stream)
                    .map(Matches::getId)
                    .collect(Collectors.toSet());
            if (!ownMatchIds.isEmpty()) {
                ownWithDrinks = drinkRepo.matchIdsWithDrinks(ownMatchIds);
            }
        } else {
            String me = currentUser.uidOrNull();
            if (me != null && !me.isBlank()) {
                // Pairs are join-fetched above, so this is in memory; then ONE
                // drink query over just the caller's own matches.
                ownMatchIds = byRound.values().stream()
                        .flatMap(List::stream)
                        .filter(m -> MatchBillService.isParticipantOf(m, me))
                        .map(Matches::getId)
                        .collect(Collectors.toSet());
                if (!ownMatchIds.isEmpty()) {
                    ownWithDrinks = drinkRepo.matchIdsWithDrinks(ownMatchIds);
                }
            }
        }
        List<RoundDto> out = new ArrayList<>();
        for (var r : rounds) {
            var dto = mapper.toRoundDto(r);
            var matches = byRound.getOrDefault(r.getId(), List.of());
            List<MatchDto> matchDtos;
            if (ownMatchIds.isEmpty()) {
                matchDtos = mapper.toMatchDtoList(matches);
            } else {
                matchDtos = stampHasDrinks(mapper.toMatchDtoList(matches), ownMatchIds, ownWithDrinks);
            }
            out.add(new RoundDto(dto.id(), dto.number(), dto.status(), matchDtos));
        }
        return out;
    }

    /** Stamp {@code hasDrinks} only on {@code stampIds}; every other match keeps null. */
    private static List<MatchDto> stampHasDrinks(List<MatchDto> dtos, Set<Long> stampIds, Set<Long> withDrinks) {
        return dtos.stream()
                .map(d -> stampIds.contains(d.id()) ? d.withHasDrinks(withDrinks.contains(d.id())) : d)
                .toList();
    }

    @Transactional
    public RoundDto drawNextRound(String uuid) {
        Tournaments t = requireTournament(uuid);
        lockAndAssertDrawable(t);

        // The previous round, read before the new one exists: its BYE pair
        // may not sit out again and plays at table 1 (owner, 2026-12-05).
        Long previousRoundId = roundsRepo.findTopByTournamentOrderByNumberDesc(t)
                .map(Rounds::getId).orElse(null);
        int nextNumber = nextRoundNumber(t);

        // Active pairs (not eliminated). Sorted by id so the shuffle's input
        // never depends on the order the database happens to return.
        List<Pairs> active = pairsRepo.findByTournament_Id(t.getId())
                .stream().filter(p -> !p.isEliminated())
                .sorted(Comparator.comparing(Pairs::getId))
                .toList();

        if (active.size() < 2) throw new IllegalStateException(messages.t("round.draw.notEnoughPairs"));

        // History for (1) pairing repeats and (2) prior BYEs
        List<Matches> history = matchesRepo.findByTournament_Id(t.getId());

        // Unordered pairings that already happened (exclude BYEs)
        Set<String> played = new HashSet<>();
        // How many BYEs each pair has had (either side, defensive), and who
        // had one in the previous round.
        Map<Long, Integer> byeCounts = new HashMap<>();
        Set<Long> lastRoundByes = new HashSet<>();
        for (Matches m : history) {
            if (m.getPair1() != null && m.getPair2() != null) {
                played.add(RoundPairing.pairKey(m.getPair1().getId(), m.getPair2().getId()));
                continue;
            }
            Pairs alone = m.getPair1() != null ? m.getPair1() : m.getPair2();
            if (alone == null) continue;
            byeCounts.merge(alone.getId(), 1, Integer::sum);
            if (previousRoundId != null && m.getRound() != null
                    && Objects.equals(m.getRound().getId(), previousRoundId)) {
                lastRoundByes.add(alone.getId());
            }
        }

        // The algorithm works on ids only; the randomness lives here so the
        // pure part stays testable (see RoundPairing's determinism note).
        List<Long> activeIds = active.stream().map(Pairs::getId).toList();
        RoundPairing.Plan plan = RoundPairing.plan(
                activeIds, played, byeCounts, lastRoundByes, t.isPreserveMatchmaking(), new Random());

        // ===== Persist round + matches =====
        Map<Long, Pairs> byId = new HashMap<>();
        for (Pairs p : active) byId.put(p.getId(), p); // includes the BYE pick too

        Rounds round = newRound(t, nextNumber);

        // Tables 1..n in plan order — the plan already lists the previous
        // round's BYE pair first — and the BYE row, if any, last.
        int tableNo = 1;
        List<Matches> toSave = new ArrayList<>();
        for (RoundPairing.Matchup ab : plan.pairs()) {
            toSave.add(newMatch(t, round, tableNo++, byId.get(ab.pair1Id()), byId.get(ab.pair2Id())));
        }
        if (plan.byeId() != null) {
            // pair2 == null marks the BYE row
            toSave.add(newMatch(t, round, tableNo++, byId.get(plan.byeId()), null));
        }

        var saved = matchesRepo.saveAll(toSave);

        notifier.notifyMatches(t, round, saved);

        broadcast(t, LiveBroadcaster.SCOPE_ROUND);

        var dto = mapper.toRoundDto(round);
        return new RoundDto(dto.id(), dto.number(), dto.status(), mapper.toMatchDtoList(saved));
    }

    /**
     * Manually generate a round from organiser-supplied pairings.
     *
     * <p>Typical use-case: late in a small bracket (≤ 4 active pairs)
     * where the automatic draw's random pairing isn't what the organiser
     * wants. The caller provides the exact list of (pair1, pair2, tableNo)
     * tuples — we validate and persist them as a new round.
     *
     * <p>Mirrors {@link #drawNextRound(String)}'s persistence path so the
     * resulting round/matches look identical to an auto-drawn one
     * downstream (push notifications, score updates, finish-round flow).
     *
     * <p>Validation (each failure throws {@link IllegalStateException},
     * mapped to HTTP 400 by the global exception mapper):
     *   - tournament must be STARTED (not FINISHED — a finished tournament
     *     is read-only)
     *   - {@code matches} non-empty
     *   - every {@code pair1Id} must reference a pair in this tournament
     *     that is not eliminated; {@code pair2Id} (when non-null) the same
     *   - no pair may appear in more than one match
     *   - {@code pair1Id != pair2Id} (a pair can't play itself)
     */
    @Transactional
    public RoundDto drawManualRound(String uuid, ManualRoundRequest req) {
        Tournaments t = requireTournament(uuid);

        if (t.getStatus() == TournamentStatus.FINISHED) {
            throw new IllegalStateException(messages.t("round.manual.tournamentFinished"));
        }

        lockAndAssertDrawable(t);

        if (req == null || req.matches() == null || req.matches().isEmpty()) {
            throw new IllegalStateException(messages.t("round.manual.atLeastOneMatch"));
        }

        // Load every pair in the tournament once so we can validate the
        // request payload against actual DB rows in O(1) lookups.
        Map<Long, Pairs> pairsById = new HashMap<>();
        for (Pairs p : pairsRepo.findByTournament_Id(t.getId())) {
            pairsById.put(p.getId(), p);
        }

        // Track which pair IDs the request already uses — catches both
        // duplicate-in-same-match and reused-across-matches in one pass.
        Set<Long> usedIds = new HashSet<>();
        // (round_id, table_no) is unique in the database: a repeated table
        // used to surface as a 500 at commit instead of a readable 400.
        Set<Integer> usedTables = new HashSet<>();
        for (ManualRoundRequest.Match m : req.matches()) {
            if (m == null || m.pair1Id() == null || m.tableNo() == null) {
                throw new IllegalStateException(messages.t("round.manual.matchFieldsRequired"));
            }
            if (m.tableNo() < 1) {
                throw new IllegalArgumentException(messages.t("round.manual.tableInvalid"));
            }
            if (!usedTables.add(m.tableNo())) {
                throw new IllegalArgumentException(messages.t("round.manual.tableDuplicated",
                        String.valueOf(m.tableNo())));
            }
            Pairs p1 = pairsById.get(m.pair1Id());
            if (p1 == null) {
                throw new IllegalStateException(messages.t("round.manual.pair1NotInTournament",
                        String.valueOf(m.pair1Id())));
            }
            if (p1.isEliminated()) {
                throw new IllegalStateException(messages.t("round.manual.pairEliminated", p1.getName()));
            }
            if (!usedIds.add(m.pair1Id())) {
                throw new IllegalStateException(messages.t("round.manual.pairDuplicated", p1.getName()));
            }
            if (m.pair2Id() != null) {
                if (m.pair2Id().equals(m.pair1Id())) {
                    throw new IllegalStateException(messages.t("round.manual.pairAgainstItself"));
                }
                Pairs p2 = pairsById.get(m.pair2Id());
                if (p2 == null) {
                    throw new IllegalStateException(messages.t("round.manual.pair2NotInTournament",
                            String.valueOf(m.pair2Id())));
                }
                if (p2.isEliminated()) {
                    throw new IllegalStateException(messages.t("round.manual.pairEliminated", p2.getName()));
                }
                if (!usedIds.add(m.pair2Id())) {
                    throw new IllegalStateException(messages.t("round.manual.pairDuplicated", p2.getName()));
                }
            }
        }

        Rounds round = newRound(t, nextRoundNumber(t));

        List<Matches> toSave = new ArrayList<>();
        for (ManualRoundRequest.Match m : req.matches()) {
            toSave.add(newMatch(t, round, m.tableNo(),
                    pairsById.get(m.pair1Id()),
                    m.pair2Id() == null ? null : pairsById.get(m.pair2Id())));
        }

        var saved = matchesRepo.saveAll(toSave);

        // Same push-notification logic as the automatic draw — players get a
        // deep link into their match, one payload per recipient.
        notifier.notifyMatches(t, round, saved);

        broadcast(t, LiveBroadcaster.SCOPE_ROUND);

        var dto = mapper.toRoundDto(round);
        return new RoundDto(dto.id(), dto.number(), dto.status(), mapper.toMatchDtoList(saved));
    }

    @Transactional
    public MatchDto updateMatchScore(String uuid, Long roundId, Long matchId, UpdateMatchRequest req) {
        Tournaments t = requireTournament(uuid);

        Rounds r = roundsRepo.findByIdOptional(roundId)
                .filter(x -> Objects.equals(x.getTournament().getId(), t.getId()))
                .orElseThrow(() -> new NoSuchElementException(messages.t("round.notFound")));

        Matches m = matchesRepo.findByIdOptional(matchId)
                .filter(x -> Objects.equals(x.getRound().getId(), r.getId()))
                .orElseThrow(() -> new NoSuchElementException(messages.t("match.notFound")));

        // Remember the old finished/winner state so we can push the loser
        // exactly when this call introduces a NEW loss (fresh finish or
        // a re-score that flipped the winner).
        boolean wasFinished = m.getStatus() == MatchStatus.FINISHED;
        Long prevWinnerId = (m.getWinnerPair() != null) ? m.getWinnerPair().getId() : null;

        if (req.wantsWinnerOnly()) {
            applyWinnerOnly(m, req.winnerPairId());
        } else {
            applyScore(m, req.score1(), req.score2());
        }

        matchesRepo.save(m);

        if (introducesNewLoss(m, wasFinished, prevWinnerId)) {
            notifier.notifyLoser(t, m);
        }

        // If every match finished -> mark round completed
        boolean allFinished = matchesRepo.findByRound(r).stream()
                .allMatch(x -> x.getStatus() == MatchStatus.FINISHED);
        if (allFinished) {
            r.setStatus(RoundStatus.COMPLETED);
            r.setCompletedAt(OffsetDateTime.now());
            roundsRepo.save(r);
        } else if (r.getStatus() == RoundStatus.COMPLETED) {
            // someone changed score back -> reopen round
            r.setStatus(RoundStatus.IN_PROGRESS);
            r.setCompletedAt(null);
            roundsRepo.save(r);
        }

        broadcast(t, LiveBroadcaster.SCOPE_MATCH);

        // hasDrinks stays null here on purpose: a score save cannot change it and
        // this is the hottest write (one SELECT saved per save). The SPA merge
        // (useTournamentData matchScore outcome) keeps the row's existing value.
        return mapper.toMatchDto(m);
    }

    @Transactional
    public void hardResetRound(String uuid, Long roundId) {
        // 0) Load + verify
        Tournaments t = requireTournament(uuid);

        Rounds r = roundsRepo.findByIdOptional(roundId)
                .filter(x -> Objects.equals(x.getTournament().getId(), t.getId()))
                .orElseThrow(() -> new NoSuchElementException(messages.t("round.notFound")));

        // A closed tournament is reopened with the tournament reset, not by
        // pulling a round out from under its recorded result.
        if (t.getStatus() == TournamentStatus.FINISHED) {
            throw new IllegalStateException(messages.t("round.reset.tournamentFinished"));
        }
        // A completed round can be reset too (2026-12-05, owner) — but only
        // the LAST one: every later round was drawn from its results.
        if (r.getStatus() == RoundStatus.COMPLETED) {
            boolean last = roundsRepo.findTopByTournamentOrderByNumberDesc(t)
                    .map(top -> Objects.equals(top.getId(), r.getId()))
                    .orElse(true);
            if (!last) {
                throw new IllegalStateException(messages.t("round.reset.notLast"));
            }
        }

        // 1) Delete this round's matches, then the round itself
        matchesRepo.deleteByRound(r);
        roundsRepo.delete(r);

        // 1b) Lives bought after a loss in THIS round go with it (2026-12-05,
        //     owner): the loss is gone, and a pair left flagged extraLife
        //     could never be sold a life again. Lives from earlier rounds
        //     stay — those losses still stand. Before the recompute, which
        //     reads extraLife for the elimination rule.
        for (var rp : repassageRepo.findByTournamentAndRoundNumber(t, r.getNumber())) {
            rp.getPair().setExtraLife(false);
            repassageRepo.delete(rp);
        }

        // 2) Recompute ALL pairs' wins/losses/elimination from the remaining
        //    FINISHED matches. BYEs contribute nothing here — a walkover is
        //    not a win the standings should show after a reset.
        recomputePairStats(t.getId());

        // 3) Touch tournament
        t.setUpdatedAt(OffsetDateTime.now());
        tournamentsRepo.save(t);

        broadcast(t, LiveBroadcaster.SCOPE_ROUND);
    }

    @Transactional
    public RoundDto finishRound(String uuid, Long roundId) {
        Tournaments t = requireTournament(uuid);

        Rounds r = roundsRepo.findByIdOptional(roundId)
                .filter(x -> Objects.equals(x.getTournament().getId(), t.getId()))
                .orElseThrow(() -> new NoSuchElementException(messages.t("round.notFound")));

        var matches = matchesRepo.findByRound(r);

        // Validate & apply missing finals
        for (var m : matches) {
            // BYE
            if (m.getPair2() == null) {
                // Just mark finished; do NOT change wins/losses for BYE
                m.setStatus(MatchStatus.FINISHED);
                m.setWinnerPair(m.getPair1());
                matchesRepo.save(m);
                continue;
            }

            Integer s1 = m.getScore1();
            Integer s2 = m.getScore2();

            if (s1 == null || s2 == null || Objects.equals(s1, s2)) {
                // Winner-only result (2026-12-05): no scores, but decided —
                // its stats were applied when the winner was marked.
                if (m.getStatus() == MatchStatus.FINISHED && m.getWinnerPair() != null) {
                    continue;
                }
                throw new IllegalStateException(messages.t("round.finish.scoresRequired"));
            }

            // If already finished, assume stats are already accounted for (updateMatchScore handled reversals)
            if (m.getStatus() == MatchStatus.FINISHED) {
                continue;
            }

            // Finish & apply stats once
            var winner = (s1 > s2) ? m.getPair1() : m.getPair2();
            var loser = (s1 > s2) ? m.getPair2() : m.getPair1();

            m.setWinnerPair(winner);
            m.setStatus(MatchStatus.FINISHED);
            matchesRepo.save(m);

            // Update stats
            winner.setWins(winner.getWins() + 1);
            loser.setLosses(loser.getLosses() + 1);
            loser.setEliminated(true); // extra life can later revive
            pairsRepo.save(winner);
            pairsRepo.save(loser);

            // Fresh finish via "Završi rundu" — notify the new loser with
            // the table's bill total.
            notifier.notifyLoser(t, m);
        }

        // Mark round completed
        r.setStatus(RoundStatus.COMPLETED);
        r.setCompletedAt(OffsetDateTime.now());
        roundsRepo.save(r);

        broadcast(t, LiveBroadcaster.SCOPE_ROUND);

        // Return fresh DTO with current matches
        var savedMatches = matchesRepo.findByRound(r);
        var dto = mapper.toRoundDto(r);
        return new RoundDto(dto.id(), dto.number(), dto.status(), mapper.toMatchDtoList(savedMatches));
    }

    @Transactional
    public RoundDto overrideMatchScore(String uuid, Long roundId, Long matchId, UpdateMatchRequest req) {
        var tournament = requireTournament(uuid);

        var round = roundsRepo.findByIdOptional(roundId)
                .orElseThrow(() -> new NoSuchElementException(messages.t("round.notFound")));
        if (!round.getTournament().getId().equals(tournament.getId())) {
            throw new IllegalArgumentException(messages.t("round.notInTournament"));
        }

        var match = matchesRepo.findByIdOptional(matchId)
                .orElseThrow(() -> new NoSuchElementException(messages.t("match.notFound")));
        if (!match.getRound().getId().equals(round.getId())) {
            throw new IllegalArgumentException(messages.t("match.notInRound"));
        }

        // Winner-only correction of a completed round: a winner is required
        // (there is no "clear" here), and it must sit at this table. Checked
        // before anything is written.
        Pairs onlyWinner = null;
        if (req.wantsWinnerOnly()) {
            if (req.winnerPairId() == null) {
                throw new IllegalArgumentException(messages.t("match.winnerRequired"));
            }
            onlyWinner = resolveWinner(match, req.winnerPairId());
        }

        Integer s1 = req.wantsWinnerOnly() ? null : req.score1();
        Integer s2 = req.wantsWinnerOnly() ? null : req.score2();

        // Capture old state so we know whether this override actually
        // introduces a new loss for someone (vs. a no-op or unscore).
        boolean wasFinished = match.getStatus() == MatchStatus.FINISHED;
        Long prevWinnerId = (match.getWinnerPair() != null) ? match.getWinnerPair().getId() : null;

        match.setScore1(s1);
        match.setScore2(s2);

        // Decide status/winner (BYE counts as decided for pair1)
        if (match.getPair2() == null) {
            match.setStatus(MatchStatus.FINISHED);
            match.setWinnerPair(match.getPair1());
        } else if (onlyWinner != null) {
            // Stats are rebuilt from winnerPair by recomputePairStats below.
            match.setStatus(MatchStatus.FINISHED);
            match.setWinnerPair(onlyWinner);
        } else if (s1 != null && s2 != null && !s1.equals(s2)) {
            match.setStatus(MatchStatus.FINISHED);
            match.setWinnerPair(s1 > s2 ? match.getPair1() : match.getPair2());
        } else {
            match.setStatus(MatchStatus.SCHEDULED);
            match.setWinnerPair(null);
        }
        matchesRepo.save(match);

        // Loss push — same gating as updateMatchScore (fresh finish or
        // winner flip). Skip for BYE (handled inside notifyLoser).
        if (introducesNewLoss(match, wasFinished, prevWinnerId)) {
            notifier.notifyLoser(tournament, match);
        }

        // 2) Recompute ALL pairs' wins/losses for this tournament from the
        //    FINISHED matches. BYE rows are skipped, matching the live
        //    updateMatchScore path (a walkover never changes wins/losses);
        //    the override used to credit a phantom win here.
        recomputePairStats(tournament.getId());

        // 3) Update round status after the override
        var matchesInRound = matchesRepo.findByRound_IdOrderByTableNoAsc(round.getId());
        boolean allDecided = matchesInRound.stream().allMatch(mx -> {
            if (mx.getPair2() == null) return true; // BYE
            return mx.getStatus() == MatchStatus.FINISHED && mx.getWinnerPair() != null;
        });
        round.setStatus(allDecided ? RoundStatus.COMPLETED : RoundStatus.IN_PROGRESS);
        roundsRepo.save(round);

        broadcast(tournament, LiveBroadcaster.SCOPE_MATCH);

        // 4) Return updated RoundDto (with ordered matches)
        var base = mapper.toRoundDto(round);
        var matchDtos = toMatchDtos(matchesInRound);
        return new RoundDto(base.id(), base.number(), base.status(), matchDtos);
    }

    /* ===================== helpers ===================== */

    /**
     * The score path of {@link #updateMatchScore} — behaviour as before
     * winner-only entry: two different numbers on a two-pair match finish it
     * (reverting a previous result first); anything else puts it back to
     * SCHEDULED with no winner, reverting a previous result's stats too.
     */
    private void applyScore(Matches m, Integer s1, Integer s2) {
        m.setScore1(s1);
        m.setScore2(s2);

        // if both scores present & not equal -> finish and update stats
        if (s1 != null && s2 != null && !Objects.equals(s1, s2) && m.getPair1() != null && m.getPair2() != null) {
            Pairs winner = (s1 > s2) ? m.getPair1() : m.getPair2();
            Pairs loser = (s1 > s2) ? m.getPair2() : m.getPair1();

            // If previously finished with different winner, revert old stats first
            revertFinishedStats(m);
            applyWin(m, winner, loser);
        } else {
            // no decisive result -> mark scheduled & clear winner. A previous
            // result's win/loss goes with it (2026-12-05): it used to stay on
            // the pairs, so wiping or tying a finished score left a loss (and
            // an elimination) that no match accounted for.
            revertFinishedStats(m);
            m.setWinnerPair(null);
            m.setStatus(MatchStatus.SCHEDULED);
        }
    }

    /**
     * Winner-only path of {@link #updateMatchScore} (2026-12-05). Scores are
     * always stored as null.
     *
     * <ul>
     *   <li>{@code winnerPairId} set: must be pair1 or pair2 (400 otherwise).
     *       The match finishes with that winner and the stats move exactly as
     *       a score save producing the same winner would — a previous,
     *       different winner is reverted first. Re-marking the winner the
     *       match already has changes no stats (so a retry or a mode switch
     *       cannot re-eliminate a pair that bought a life since).</li>
     *   <li>{@code winnerPairId} null: the result is cleared — SCHEDULED, no
     *       winner, the previous result's stats reverted.</li>
     *   <li>BYE row (no pair2): finished for pair1 or cleared; never stats,
     *       same as everywhere else a walkover is handled.</li>
     * </ul>
     */
    private void applyWinnerOnly(Matches m, Long winnerPairId) {
        Pairs winner = resolveWinner(m, winnerPairId);

        m.setScore1(null);
        m.setScore2(null);

        if (m.getPair2() == null) {
            m.setWinnerPair(winner);
            m.setStatus(winner != null ? MatchStatus.FINISHED : MatchStatus.SCHEDULED);
            return;
        }

        if (winner != null
                && m.getStatus() == MatchStatus.FINISHED
                && m.getWinnerPair() != null
                && Objects.equals(m.getWinnerPair().getId(), winner.getId())) {
            return; // same result, only the scores were dropped
        }

        revertFinishedStats(m);
        if (winner != null) {
            Pairs loser = Objects.equals(winner.getId(), m.getPair1().getId()) ? m.getPair2() : m.getPair1();
            applyWin(m, winner, loser);
        } else {
            m.setWinnerPair(null);
            m.setStatus(MatchStatus.SCHEDULED);
        }
    }

    /**
     * The pair {@code winnerPairId} names at this table, or null for a null
     * id. Anything that is neither pair1 nor pair2 is a 400.
     */
    private Pairs resolveWinner(Matches m, Long winnerPairId) {
        if (winnerPairId == null) return null;
        if (m.getPair1() != null && Objects.equals(m.getPair1().getId(), winnerPairId)) return m.getPair1();
        if (m.getPair2() != null && Objects.equals(m.getPair2().getId(), winnerPairId)) return m.getPair2();
        throw new IllegalArgumentException(messages.t("match.winnerNotInMatch"));
    }

    /**
     * Undo the wins/losses a FINISHED two-pair match credited, before its
     * result is replaced or cleared. No-op for an unfinished match, a match
     * without a winner, or a BYE.
     */
    private void revertFinishedStats(Matches m) {
        if (m.getStatus() != MatchStatus.FINISHED || m.getWinnerPair() == null
                || m.getPair1() == null || m.getPair2() == null) {
            return;
        }
        Pairs prevWinner = m.getWinnerPair();
        Pairs prevLoser = (Objects.equals(prevWinner.getId(), m.getPair1().getId())) ? m.getPair2() : m.getPair1();
        // revert
        if (prevWinner.getWins() > 0) prevWinner.setWins(prevWinner.getWins() - 1);
        if (prevLoser.getLosses() > 0) prevLoser.setLosses(prevLoser.getLosses() - 1);
        // Elimination follows the same rule as recomputePairStats: out on two
        // losses, or on one without a bought life. (It used to clear only at
        // zero losses, so a pair with a life stayed out after its second
        // loss was taken back.)
        int losses = prevLoser.getLosses();
        prevLoser.setEliminated(losses >= 2 || (losses >= 1 && !prevLoser.isExtraLife()));
        pairsRepo.save(prevWinner);
        pairsRepo.save(prevLoser);
    }

    /** Finish {@code m} for {@code winner} and credit the win and the loss. */
    private void applyWin(Matches m, Pairs winner, Pairs loser) {
        m.setWinnerPair(winner);
        m.setStatus(MatchStatus.FINISHED);

        winner.setWins(winner.getWins() + 1);
        loser.setLosses(loser.getLosses() + 1);
        loser.setEliminated(true); // eliminated immediately after 1st loss; extra life can revive later

        pairsRepo.save(winner);
        pairsRepo.save(loser);
    }

    /**
     * Map matches and stamp {@code hasDrinks} (one query for the batch). The
     * SPA needs it to keep the bill control on a table that already has drinks
     * after the price list was emptied. Organiser/admin only: the callers are
     * the edit-gated mutations and the manager branch of the public list.
     */
    private List<MatchDto> toMatchDtos(List<Matches> matches) {
        var dtos = mapper.toMatchDtoList(matches);
        if (dtos.isEmpty()) return dtos;
        Set<Long> withDrinks = drinkRepo.matchIdsWithDrinks(matches.stream().map(Matches::getId).toList());
        return dtos.stream()
                .map(d -> d.withHasDrinks(withDrinks.contains(d.id())))
                .toList();
    }

    /**
     * Preconditions shared by the automatic and the manual draw (2026-12-05).
     *
     * <p>The tournament row is locked first ({@code SELECT … FOR UPDATE}), so
     * two organisers pressing "draw" at the same moment are served one after
     * the other: the second one then sees the round the first one created
     * and is refused below, instead of failing on the (tournament, number)
     * unique constraint with a 500 — or, a moment later, drawing a second
     * round on top of the first.
     *
     * <p>Refused (409): a FINISHED tournament, and any round that is not yet
     * COMPLETED — its winners and losers are not known, so every pair still
     * playing it would be drawn again. Mirrors the SPA's {@code
     * canCreateRound} (no ongoing round), which until now was the only guard.
     */
    private void lockAndAssertDrawable(Tournaments t) {
        tournamentsRepo.getEntityManager().lock(t, LockModeType.PESSIMISTIC_WRITE);
        if (t.getStatus() == TournamentStatus.FINISHED) {
            throw new IllegalStateException(messages.t("round.draw.tournamentFinished"));
        }
        boolean open = roundsRepo.findByTournament_Id(t.getId()).stream()
                .anyMatch(r -> r.getStatus() != RoundStatus.COMPLETED);
        if (open) {
            throw new IllegalStateException(messages.t("round.draw.roundInProgress"));
        }
    }

    private int nextRoundNumber(Tournaments t) {
        return roundsRepo.findTopByTournamentOrderByNumberDesc(t)
                .map(Rounds::getNumber).map(n -> n + 1).orElse(1);
    }

    private Rounds newRound(Tournaments t, int number) {
        Rounds round = new Rounds();
        round.setTournament(t);
        round.setNumber(number);
        round.setStatus(RoundStatus.IN_PROGRESS);
        roundsRepo.save(round);
        return round;
    }

    /** A SCHEDULED match row; {@code p2 == null} marks a BYE. */
    private static Matches newMatch(Tournaments t, Rounds round, Integer tableNo, Pairs p1, Pairs p2) {
        Matches m = new Matches();
        m.setTournament(t);
        m.setRound(round);
        m.setTableNo(tableNo);
        m.setPair1(p1);
        m.setPair2(p2);
        m.setStatus(MatchStatus.SCHEDULED);
        return m;
    }

    /**
     * Whether this write introduced a NEW loss for someone: the match is now
     * FINISHED and either it wasn't finished before (fresh decision) or the
     * winner flipped (re-score / override by the organiser). In the flip case
     * the previous loser was just reinstated as winner, so the <i>new</i>
     * loser is the one that gets the bill push.
     */
    private static boolean introducesNewLoss(Matches m, boolean wasFinished, Long prevWinnerId) {
        if (m.getStatus() != MatchStatus.FINISHED) return false;
        Long newWinnerId = (m.getWinnerPair() != null) ? m.getWinnerPair().getId() : null;
        return !wasFinished || !Objects.equals(prevWinnerId, newWinnerId);
    }

    /**
     * Rebuild wins / losses / elimination for every pair of a tournament from
     * its FINISHED matches, then persist them.
     *
     * <p>Collapses the two near-identical recomputations that used to sit
     * inline in {@link #hardResetRound} and {@link #overrideMatchScore}. BYE
     * rows are skipped: the live {@link #updateMatchScore} path never changes
     * wins/losses for a walkover, so neither does the rebuild. The
     * elimination rule (2 losses, or 1 loss without an extra life) is shared.
     */
    private void recomputePairStats(Long tournamentId) {
        var pairs = pairsRepo.findByTournament_Id(tournamentId);
        Map<Long, Pairs> byId = pairs.stream().collect(Collectors.toMap(Pairs::getId, p -> p));

        // reset
        for (var p : pairs) {
            p.setWins(0);
            p.setLosses(0);
            p.setEliminated(false);
        }

        // count from remaining finished matches only
        var finished = matchesRepo.findByTournament_IdAndStatus(tournamentId, MatchStatus.FINISHED);
        for (var m : finished) {
            if (m.getPair2() == null) continue; // BYE: no stats, see updateMatchScore

            if (m.getWinnerPair() != null) {
                Pairs winner = byId.get(m.getWinnerPair().getId());
                Pairs loser = (m.getPair1() != null
                        && Objects.equals(m.getWinnerPair().getId(), m.getPair1().getId()))
                        ? (m.getPair2() != null ? byId.get(m.getPair2().getId()) : null)
                        : (m.getPair1() != null ? byId.get(m.getPair1().getId()) : null);

                if (winner != null) winner.setWins(winner.getWins() + 1);
                if (loser != null) loser.setLosses(loser.getLosses() + 1);
            }
        }

        // Elimination rule: 2 losses OR 1 loss without extraLife
        for (var p : pairs) {
            int losses = p.getLosses();
            p.setEliminated((losses >= 2) || (losses >= 1 && !p.isExtraLife()));
        }
        pairsRepo.saveAll(pairs);
    }
}
