// src/main/java/hr/mrodek/apps/bela_turniri/services/RoundService.java
package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.dtos.DrawRoundRequest;
import hr.mrodek.apps.bela_turniri.dtos.GroupDrawRequest;
import hr.mrodek.apps.bela_turniri.dtos.KnockoutPreviewDto;
import hr.mrodek.apps.bela_turniri.dtos.ManualRoundRequest;
import hr.mrodek.apps.bela_turniri.dtos.MatchDto;
import hr.mrodek.apps.bela_turniri.dtos.RoundDto;
import hr.mrodek.apps.bela_turniri.dtos.UpdateMatchRequest;
import hr.mrodek.apps.bela_turniri.enums.MatchKind;
import hr.mrodek.apps.bela_turniri.enums.MatchStatus;
import hr.mrodek.apps.bela_turniri.enums.RoundStatus;
import hr.mrodek.apps.bela_turniri.enums.ThreePairsMode;
import hr.mrodek.apps.bela_turniri.enums.TournamentFormat;
import hr.mrodek.apps.bela_turniri.enums.TournamentStatus;
import hr.mrodek.apps.bela_turniri.errors.ApiCodes;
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
    TournamentSnapshotService snapshots;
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
    @Inject
    TournamentAuditService audit;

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
        return drawNextRound(uuid, null);
    }

    /**
     * Automatic draw ("Generiraj rundu"). On top of the random pairing
     * (2026-12-06, owner; rules in {@link BracketStage}):
     * <ul>
     *   <li>two active pairs right after a semifinal (or after a three-pair
     *       "straight to the final" round) → the final round, with the
     *       third-place match after a semifinal;</li>
     *   <li>exactly three active pairs → the organiser must choose
     *       ({@code req.threePairs}): 409 {@code THREE_PAIRS_CHOICE_REQUIRED}
     *       without a choice.</li>
     * </ul>
     */
    @Transactional
    public RoundDto drawNextRound(String uuid, DrawRoundRequest req) {
        Tournaments t = requireTournament(uuid);
        lockAndAssertDrawable(t);
        // Before the active pairs are read: see the method's doc.
        sweepKnockoutStrays(t);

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

        Map<Long, Pairs> activeById = new HashMap<>();
        for (Pairs p : active) activeById.put(p.getId(), p);

        // ===== End stage (2026-12-06) =====
        if (active.size() == 2 && previousRoundId != null) {
            List<BracketStage.M> prev = history.stream()
                    .filter(m -> m.getRound() != null && Objects.equals(m.getRound().getId(), previousRoundId))
                    .map(RoundService::toM)
                    .toList();
            BracketStage.FinalRound fr = BracketStage.autoFinal(prev, activeById.keySet());
            if (fr != null) {
                Map<Long, Pairs> everyone = new HashMap<>();
                for (Pairs p : pairsRepo.findByTournament_Id(t.getId())) everyone.put(p.getId(), p);
                Rounds round = newRound(t, nextNumber);
                List<Matches> rows = new ArrayList<>();
                Matches fin = newMatch(t, round, 1, everyone.get(fr.fin().pair1Id()), everyone.get(fr.fin().pair2Id()));
                fin.setKind(MatchKind.FINAL);
                rows.add(fin);
                // No third-place table for a pair that left ("Izbaci par"):
                // the match could never be played, and 3rd stays for the
                // organiser's podium editor.
                boolean thirdPlayable = fr.thirdPlace() != null
                        && everyone.get(fr.thirdPlace().pair1Id()).getWithdrawnAt() == null
                        && everyone.get(fr.thirdPlace().pair2Id()).getWithdrawnAt() == null;
                if (thirdPlayable) {
                    // Both semifinal losers are eliminated and stay so: this
                    // match never touches the pairs (see MatchKind).
                    Matches third = newMatch(t, round, 2,
                            everyone.get(fr.thirdPlace().pair1Id()), everyone.get(fr.thirdPlace().pair2Id()));
                    third.setKind(MatchKind.THIRD_PLACE);
                    rows.add(third);
                }
                return persistDrawn(t, round, rows, "FINAL", null);
            }
        }
        // ===== "Po grupama" (2026-12-12): nothing below is a random draw =====
        if (t.getFormat() == TournamentFormat.GROUPS) {
            return drawGroupsFormat(t, nextNumber, active, history, previousRoundId,
                    req == null ? null : req.knockout());
        }
        if (active.size() == 3) {
            ThreePairsMode mode = (req == null || req.threePairs() == null)
                    ? null : ThreePairsMode.valueOf(req.threePairs());
            if (mode == null) {
                throw ApiCodes.conflict("THREE_PAIRS_CHOICE_REQUIRED");
            }
            return drawThreePairs(t, nextNumber, active, activeById, history, previousRoundId, mode,
                    req.byePairId());
        }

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

        return persistDrawn(t, round, toSave, "RANDOM", null);
    }

    /**
     * "Generiraj rundu" in the "po grupama" format (2026-12-12; rules in
     * {@link GroupStage}). One of three things, decided by what was played:
     * <ol>
     *   <li>a group still has matches to play → the next matchday: one round
     *       with every group's tables, all {@link MatchKind#GROUP};</li>
     *   <li>the groups are played out and no knockout round exists → the
     *       group tables decide who goes through, everyone else is marked
     *       {@code groupOut} (eliminated), and round one of the bracket is
     *       drawn;</li>
     *   <li>the knockout is running → the next bracket round from the
     *       previous one's winners. (After a semifinal the final + third
     *       place round was already made by {@link BracketStage#autoFinal}
     *       above.)</li>
     * </ol>
     */
    private RoundDto drawGroupsFormat(Tournaments t, int nextNumber, List<Pairs> active,
                                      List<Matches> history, Long previousRoundId,
                                      List<DrawRoundRequest.KnockoutSeat> manual) {
        List<Pairs> everyone = pairsRepo.findByTournament_Id(t.getId());
        Map<Long, Pairs> byId = new HashMap<>();
        for (Pairs p : everyone) byId.put(p.getId(), p);
        boolean knockoutRunning = history.stream().anyMatch(m -> m.getKind() != MatchKind.GROUP);

        if (!knockoutRunning) {
            // A bracket was sent but the groups are not done (a pair added
            // since the board was opened): say so, rather than answer the
            // organiser's bracket with a group matchday.
            if (manual != null && !manual.isEmpty() && groupMatchdayDue(t, everyone, history)) {
                throw ApiCodes.conflict("GROUP_STAGE_NOT_COMPLETE");
            }
            RoundDto matchday = drawGroupMatchday(t, nextNumber, everyone, history);
            if (matchday != null) return matchday;

            // The groups are played out: who goes through.
            List<GroupStage.Qualifier> through = groupQualifiers(t, everyone, history);
            if (through.size() < 2) {
                throw new IllegalStateException(messages.t("round.draw.notEnoughPairs"));
            }
            // The organiser's own bracket ("A1 – D2 …"), or the system's.
            List<Long[]> roundOne = manual == null || manual.isEmpty()
                    ? systemRoundOne(t, through)
                    : manualRoundOne(through, manual);

            Set<Long> throughIds = through.stream().map(GroupStage.Qualifier::pairId).collect(Collectors.toSet());
            for (Pairs p : everyone) {
                if (throughIds.contains(p.getId())) continue;
                p.setGroupOut(true);
                p.setEliminated(true);
            }
            pairsRepo.saveAll(everyone);
            broadcast(t, LiveBroadcaster.SCOPE_PAIRS);

            Rounds round = newRound(t, nextNumber);
            List<Matches> toSave = knockoutRows(t, round, roundOne, byId, through.size() == 2);
            return persistDrawn(t, round, toSave, manual == null || manual.isEmpty() ? "KNOCKOUT" : "KNOCKOUT_MANUAL", null);
        }

        List<BracketStage.M> prev = history.stream()
                .filter(m -> m.getRound() != null && Objects.equals(m.getRound().getId(), previousRoundId))
                .map(RoundService::toM)
                .toList();
        Set<Long> activeIds = active.stream().map(Pairs::getId).collect(Collectors.toSet());
        List<Long[]> next = GroupStage.nextKnockoutRound(prev, activeIds);
        if (next.stream().noneMatch(ab -> ab[1] != null)) {
            throw new IllegalStateException(messages.t("round.draw.notEnoughPairs"));
        }
        Rounds round = newRound(t, nextNumber);
        return persistDrawn(t, round, knockoutRows(t, round, next, byId, active.size() == 2), "KNOCKOUT", null);
    }

    /**
     * The next group matchday as a new round, or null when every group has
     * played everyone. {@code everyone} = every pair of the tournament,
     * {@code history} = every match drawn so far.
     */
    private RoundDto drawGroupMatchday(Tournaments t, int nextNumber, List<Pairs> everyone, List<Matches> history) {
        // A pair added after the start has no group yet.
        assignGroups(t, everyone);

        Map<Long, Pairs> byId = new HashMap<>();
        Map<Integer, List<Long>> members = new TreeMap<>();
        for (Pairs p : everyone) {
            byId.put(p.getId(), p);
            if (!p.isEliminated() && p.getGroupNo() != null) {
                members.computeIfAbsent(p.getGroupNo(), g -> new ArrayList<>()).add(p.getId());
            }
        }
        Set<String> played = new HashSet<>();
        for (Matches m : history) {
            if (m.getPair1() != null && m.getPair2() != null) {
                played.add(GroupStage.key(m.getPair1().getId(), m.getPair2().getId()));
            }
        }
        List<GroupStage.GroupSeat> seats = GroupStage.nextMatchday(members, played);
        if (seats.isEmpty()) return null;

        Rounds round = newRound(t, nextNumber);
        List<Matches> rows = new ArrayList<>();
        int tableNo = 1;
        for (GroupStage.GroupSeat s : seats) {
            Matches m = newMatch(t, round, tableNo++, byId.get(s.pair1Id()), byId.get(s.pair2Id()));
            m.setKind(MatchKind.GROUP);
            rows.add(m);
        }
        return persistDrawn(t, round, rows, "GROUP", null);
    }

    /**
     * "Potvrdi grupe" (2026-12-12, owner): the organiser's own distribution
     * of the pairs into groups — the board starts from the random draw made
     * at start and lets every pair be moved — and, with it, the first
     * matchday. Only while no round exists. A pair in play that the body
     * does not list keeps the group it has.
     *
     * <p>Refusals (bare codes): 409 {@code NOT_GROUPS_FORMAT}, 409
     * {@code GROUPS_ALREADY_DRAWN}, 400 {@code GROUPS_INVALID} (unknown pair,
     * a pair twice, a group that does not exist), 409
     * {@code GROUPS_TOO_FEW_PAIRS} (a group with fewer than two pairs), 409
     * {@code GROUPS_ADVANCE_TOO_MANY} (a group smaller than the number that
     * goes through).
     */
    @Transactional
    public RoundDto confirmGroups(String uuid, GroupDrawRequest req) {
        Tournaments t = requireTournament(uuid);
        if (t.getFormat() != TournamentFormat.GROUPS) throw ApiCodes.conflict("NOT_GROUPS_FORMAT");
        // Lock first, then the bare code BEFORE the drawable check: right
        // after a confirm matchday 1 is open, and a second confirm (another
        // device) must hear GROUPS_ALREADY_DRAWN, not "round in progress".
        tournamentsRepo.getEntityManager().lock(t, LockModeType.PESSIMISTIC_WRITE);
        if (!roundsRepo.findByTournament_Id(t.getId()).isEmpty()) throw ApiCodes.conflict("GROUPS_ALREADY_DRAWN");
        lockAndAssertDrawable(t);

        int groupCount = t.getGroupCount() == null ? 2 : t.getGroupCount();
        int advance = t.getAdvancePerGroup() == null ? 2 : t.getAdvancePerGroup();
        List<Pairs> everyone = pairsRepo.findByTournament_Id(t.getId());
        Map<Long, Pairs> inPlay = new HashMap<>();
        for (Pairs p : everyone) if (!p.isEliminated()) inPlay.put(p.getId(), p);

        Set<Long> seen = new HashSet<>();
        if (req != null && req.assignments() != null) {
            for (GroupDrawRequest.Assignment a : req.assignments()) {
                Pairs p = inPlay.get(a.pairId());
                if (p == null || !seen.add(a.pairId()) || a.groupNo() >= groupCount) {
                    throw ApiCodes.badRequest("GROUPS_INVALID");
                }
                p.setGroupNo(a.groupNo());
            }
        }
        // Whoever is still without a group (not listed, added meanwhile).
        assignGroups(t, everyone);

        int[] size = new int[groupCount];
        for (Pairs p : inPlay.values()) size[p.getGroupNo()]++;
        for (int n : size) {
            if (n < 2) throw ApiCodes.conflict("GROUPS_TOO_FEW_PAIRS");
            if (n < advance) throw ApiCodes.conflict("GROUPS_ADVANCE_TOO_MANY");
        }
        pairsRepo.saveAll(everyone);
        broadcast(t, LiveBroadcaster.SCOPE_PAIRS);

        RoundDto first = drawGroupMatchday(t, nextRoundNumber(t), everyone, List.of());
        if (first == null) throw new IllegalStateException(messages.t("round.draw.notEnoughPairs"));
        return first;
    }

    /**
     * "Po grupama": the next matchday draws itself (2026-12-12, owner — no
     * "Generiraj rundu" in the group stage). Called whenever a round has
     * just become COMPLETED: when it is the newest round, a group round, no
     * other round is open and a group still has matches to play, the next
     * matchday is created (and announced like any drawn round). The step
     * into the knockout stays the organiser's click: it puts pairs out.
     */
    /**
     * "Po grupama": takes the tournament row lock BEFORE a method writes any
     * match, round or pair row (2026-12-19, review). The draws lock the
     * tournament first and write those rows after; a result save that
     * flushed its match row and only then asked for this lock was the
     * opposite order and could deadlock against a draw, "Završi rundu" or a
     * round reset on another device. Every method that writes results in
     * this format therefore starts here. Re-locking later in the same
     * transaction is a no-op.
     */
    private void lockGroupsTournament(Tournaments t) {
        if (t.getFormat() == TournamentFormat.GROUPS) {
            tournamentsRepo.getEntityManager().lock(t, LockModeType.PESSIMISTIC_WRITE);
        }
    }

    private void autoNextGroupMatchday(Tournaments t, Rounds completed) {
        if (t.getFormat() != TournamentFormat.GROUPS || t.getStatus() != TournamentStatus.STARTED) return;
        // Same lock as a draw: two last results saved at once make one round.
        tournamentsRepo.getEntityManager().lock(t, LockModeType.PESSIMISTIC_WRITE);
        List<Rounds> rounds = roundsRepo.findByTournament_Id(t.getId());
        int newest = rounds.stream().mapToInt(Rounds::getNumber).max().orElse(0);
        if (completed.getNumber() != newest) return;
        if (rounds.stream().anyMatch(x -> x.getStatus() != RoundStatus.COMPLETED)) return;
        List<Matches> history = matchesRepo.findByTournament_Id(t.getId());
        if (history.stream().anyMatch(m -> m.getKind() != MatchKind.GROUP)) {
            // The knockout is running: nothing to draw, but a pair without a
            // place in the bracket must not keep the tournament open.
            sweepKnockoutStrays(t);
            return;
        }
        drawGroupMatchday(t, newest + 1, pairsRepo.findByTournament_Id(t.getId()), history);
    }

    /**
     * Who goes through from the groups, in seed order ({@link GroupStage#qualifiers}):
     * every group is ranked with everyone it played, then without the pairs
     * that left the tournament.
     */
    private List<GroupStage.Qualifier> groupQualifiers(Tournaments t, List<Pairs> everyone, List<Matches> history) {
        List<BracketStage.M> rows = history.stream().map(RoundService::toM).toList();
        Map<Long, Pairs> byId = new HashMap<>();
        Map<Integer, List<Long>> members = new TreeMap<>();
        for (Pairs p : everyone) {
            byId.put(p.getId(), p);
            if (p.getGroupNo() != null) {
                members.computeIfAbsent(p.getGroupNo(), g -> new ArrayList<>()).add(p.getId());
            }
        }
        Map<Integer, List<GroupStage.Row>> tables = new TreeMap<>();
        for (var e : members.entrySet()) {
            tables.put(e.getKey(), GroupStage.standings(e.getValue(), rows).stream()
                    .filter(r -> byId.get(r.pairId()).getWithdrawnAt() == null)
                    .toList());
        }
        int advance = t.getAdvancePerGroup() == null ? 2 : t.getAdvancePerGroup();
        List<GroupStage.Qualifier> through = GroupStage.qualifiers(tables, advance);
        // Fewer than two by the rule means every group but one has left the
        // tournament. Group matches eliminate nobody, so without a knockout
        // the tournament could never finish: the next best of what is left
        // go through until there are two.
        int largest = tables.values().stream().mapToInt(List::size).max().orElse(0);
        while (through.size() < 2 && advance < largest) {
            through = GroupStage.qualifiers(tables, ++advance);
        }
        return through;
    }

    /** The system's round one; two qualifiers are simply the final (they may share a group). */
    private static List<Long[]> systemRoundOne(Tournaments t, List<GroupStage.Qualifier> through) {
        if (through.size() == 2) {
            return List.<Long[]>of(new Long[]{through.get(0).pairId(), through.get(1).pairId()});
        }
        return GroupStage.knockoutRoundOne(through, t.getAdvancePerGroup() == null ? 2 : t.getAdvancePerGroup());
    }

    /**
     * True while the group stage still owes a matchday: a pair in play has no
     * group yet (added after the draw — the next matchday gives it one), or
     * two pairs of a group have not met.
     */
    private static boolean groupMatchdayDue(Tournaments t, List<Pairs> everyone, List<Matches> history) {
        int groupCount = t.getGroupCount() == null ? 2 : t.getGroupCount();
        Map<Integer, List<Long>> members = new TreeMap<>();
        for (Pairs p : everyone) {
            if (p.isEliminated()) continue;
            if (p.getGroupNo() == null || p.getGroupNo() >= groupCount) return true;
            members.computeIfAbsent(p.getGroupNo(), g -> new ArrayList<>()).add(p.getId());
        }
        Set<String> played = new HashSet<>();
        for (Matches m : history) {
            if (m.getPair1() != null && m.getPair2() != null) {
                played.add(GroupStage.key(m.getPair1().getId(), m.getPair2().getId()));
            }
        }
        return !GroupStage.nextMatchday(members, played).isEmpty();
    }

    /**
     * The organiser's own round one of the knockout, checked: as many tables
     * as the bracket has ({@code nextPowerOfTwo(qualifiers) / 2}), every
     * qualifier exactly once, nobody else, no table without a pair. A table
     * with one pair is a BYE. Table order is bracket order (tables 1+2 feed
     * one match of the next round). 400 {@code KNOCKOUT_INVALID} otherwise.
     */
    private static List<Long[]> manualRoundOne(List<GroupStage.Qualifier> through,
                                               List<DrawRoundRequest.KnockoutSeat> manual) {
        Set<Long> expected = through.stream().map(GroupStage.Qualifier::pairId).collect(Collectors.toSet());
        if (manual.size() != GroupStage.nextPowerOfTwo(through.size()) / 2) throw ApiCodes.badRequest("KNOCKOUT_INVALID");
        Set<Long> seen = new HashSet<>();
        List<Long[]> out = new ArrayList<>();
        for (DrawRoundRequest.KnockoutSeat seat : manual) {
            Long a = seat == null ? null : seat.pair1Id();
            Long b = seat == null ? null : seat.pair2Id();
            if (a == null && b == null) throw ApiCodes.badRequest("KNOCKOUT_INVALID");
            for (Long id : new Long[]{a, b}) {
                if (id != null && (!expected.contains(id) || !seen.add(id))) throw ApiCodes.badRequest("KNOCKOUT_INVALID");
            }
            out.add(a != null ? new Long[]{a, b} : new Long[]{b, null});
        }
        if (seen.size() != expected.size()) throw ApiCodes.badRequest("KNOCKOUT_INVALID");
        return out;
    }

    /**
     * "Započni eliminaciju", before anything is drawn: who goes through and
     * the round one the system would draw, for the organiser's bracket board.
     * 409 {@code NOT_GROUPS_FORMAT}; 409 {@code GROUP_STAGE_NOT_COMPLETE}
     * while a round is open, a group still has matches to play, or the
     * knockout already runs.
     */
    @Transactional
    public KnockoutPreviewDto knockoutPreview(String uuid) {
        Tournaments t = requireTournament(uuid);
        if (t.getFormat() != TournamentFormat.GROUPS) throw ApiCodes.conflict("NOT_GROUPS_FORMAT");
        List<Matches> history = matchesRepo.findByTournament_Id(t.getId());
        List<Pairs> everyone = pairsRepo.findByTournament_Id(t.getId());
        boolean open = roundsRepo.findByTournament_Id(t.getId()).stream()
                .anyMatch(r -> r.getStatus() != RoundStatus.COMPLETED);
        if (open || history.isEmpty() || history.stream().anyMatch(m -> m.getKind() != MatchKind.GROUP)
                || groupMatchdayDue(t, everyone, history)) {
            throw ApiCodes.conflict("GROUP_STAGE_NOT_COMPLETE");
        }
        List<GroupStage.Qualifier> through = groupQualifiers(t, everyone, history);
        if (through.size() < 2) throw new IllegalStateException(messages.t("round.draw.notEnoughPairs"));
        Map<Long, String> names = everyone.stream().collect(Collectors.toMap(Pairs::getId, Pairs::getName));
        return new KnockoutPreviewDto(
                through.stream()
                        .map(q -> new KnockoutPreviewDto.Qualifier(q.pairId(), names.get(q.pairId()), q.group(), q.place()))
                        .toList(),
                systemRoundOne(t, through).stream()
                        .map(ab -> new DrawRoundRequest.KnockoutSeat(ab[0], ab[1]))
                        .toList());
    }

    /**
     * "Po grupama", knockout running: a pair that has no place in the
     * bracket (added after the groups were decided) can never be seated, so
     * it would stay "in play" for ever and block the final and the finish.
     * Such a pair — active, with no knockout row at all — is marked
     * {@code groupOut}. Returns true when anything changed.
     */
    public boolean sweepKnockoutStrays(Tournaments t) {
        if (t.getFormat() != TournamentFormat.GROUPS) return false;
        Set<Long> seated = new HashSet<>();
        for (Matches m : matchesRepo.findByTournament_Id(t.getId())) {
            if (m.getKind() == MatchKind.GROUP) continue;
            if (m.getPair1() != null) seated.add(m.getPair1().getId());
            if (m.getPair2() != null) seated.add(m.getPair2().getId());
        }
        if (seated.isEmpty()) return false; // still the group stage
        boolean changed = false;
        for (Pairs p : pairsRepo.findByTournament_Id(t.getId())) {
            if (p.isEliminated() || seated.contains(p.getId())) continue;
            p.setGroupOut(true);
            p.setEliminated(true);
            changed = true;
        }
        if (changed) broadcast(t, LiveBroadcaster.SCOPE_PAIRS);
        return changed;
    }

    /** Bracket tables in order; {@code pair2 == null} = BYE. A lone real match of the last two pairs is the final. */
    private static List<Matches> knockoutRows(Tournaments t, Rounds round, List<Long[]> seats,
                                              Map<Long, Pairs> byId, boolean lastTwo) {
        List<Matches> rows = new ArrayList<>();
        int tableNo = 1;
        for (Long[] ab : seats) {
            Matches m = newMatch(t, round, tableNo++, byId.get(ab[0]), ab[1] == null ? null : byId.get(ab[1]));
            if (lastTwo && ab[1] != null && seats.size() == 1) m.setKind(MatchKind.FINAL);
            rows.add(m);
        }
        return rows;
    }

    /**
     * "Po grupama": give every pair in play that has no group one — at
     * random, always into the smallest group ({@link GroupStage#assign}).
     * Called at start (so the groups are on the page before the first round)
     * and again before every group matchday, for pairs added meanwhile.
     */
    void assignGroups(Tournaments t, List<Pairs> everyone) {
        int groupCount = t.getGroupCount() == null ? 2 : t.getGroupCount();
        Map<Integer, Integer> sizes = new HashMap<>();
        List<Long> unassigned = new ArrayList<>();
        Map<Long, Pairs> byId = new HashMap<>();
        for (Pairs p : everyone) {
            if (p.isEliminated()) continue;
            byId.put(p.getId(), p);
            if (p.getGroupNo() == null || p.getGroupNo() >= groupCount) unassigned.add(p.getId());
            else sizes.merge(p.getGroupNo(), 1, Integer::sum);
        }
        if (unassigned.isEmpty()) return;
        Collections.sort(unassigned);
        // A pair added while the groups are being played never goes into a
        // group nobody is left in (every pair of it withdrew): alone there it
        // would owe no match, the draw that was asked for a matchday would
        // find none and step into the knockout on its own, past the
        // organiser's bracket board (2026-12-19, review). Such a group is
        // made to look full, so the smallest LIVE group takes the pair.
        if (!sizes.isEmpty()) {
            for (int g = 0; g < groupCount; g++) sizes.putIfAbsent(g, Integer.MAX_VALUE / 2);
        }
        GroupStage.assign(unassigned, sizes, groupCount, new Random())
                .forEach((id, g) -> byId.get(id).setGroupNo(g));
        pairsRepo.saveAll(new ArrayList<>(byId.values()));
    }

    /**
     * Save the drawn rows, notify the players, ping the pages, answer the
     * round. {@code drawKind} / {@code threePairs} only go into the audit row.
     */
    private RoundDto persistDrawn(Tournaments t, Rounds round, List<Matches> rows,
                                  String drawKind, ThreePairsMode threePairs) {
        var saved = matchesRepo.saveAll(rows);

        logDrawn(t, round, saved, TournamentAuditActions.ROUND_DRAWN, d -> {
            d.put("drawKind", drawKind);
            if (threePairs != null) d.put("threePairs", threePairs.name());
            d.put("preserveMatchmaking", t.isPreserveMatchmaking());
        });

        notifier.notifyMatches(t, round, saved);

        broadcast(t, LiveBroadcaster.SCOPE_ROUND);

        var dto = mapper.toRoundDto(round);
        return new RoundDto(dto.id(), dto.number(), dto.status(), mapper.toMatchDtoList(saved));
    }

    /**
     * Three active pairs, the organiser's choice (2026-12-06):
     * <ul>
     *   <li>{@code ROUND_ROBIN}: ONE round with the three league matches,
     *       tables 1–3 = the order they are played in (one pair always
     *       plays twice in a row). Nobody wins, loses or goes out per match;
     *       once all three are decided the league table eliminates everyone
     *       but a clear leader ({@link #applyLeague}).</li>
     *   <li>{@code BYE_TO_FINAL}: one {@code PLAYOFF} match at table 1 and
     *       the BYE row at table 2. The BYE pair is {@code byePairId} when
     *       given (must be one of the three, else 400), otherwise the fair
     *       BYE rule of {@link RoundPairing#byeCandidates}. The next
     *       automatic draw then makes the final ({@link BracketStage#autoFinal}).</li>
     * </ul>
     */
    private RoundDto drawThreePairs(Tournaments t, int nextNumber, List<Pairs> active,
                                    Map<Long, Pairs> activeById, List<Matches> history,
                                    Long previousRoundId, ThreePairsMode mode, Long byePairId) {
        List<Long> ids = new ArrayList<>(active.stream().map(Pairs::getId).toList());
        Random rnd = new Random();
        Rounds round;
        List<Matches> rows = new ArrayList<>();
        if (mode == ThreePairsMode.ROUND_ROBIN) {
            Collections.shuffle(ids, rnd);
            round = newRound(t, nextNumber);
            int tableNo = 1;
            for (BracketStage.Seat s : BracketStage.roundRobin(ids.get(0), ids.get(1), ids.get(2))) {
                Matches m = newMatch(t, round, tableNo++, activeById.get(s.pair1Id()), activeById.get(s.pair2Id()));
                m.setKind(MatchKind.ROUND_ROBIN);
                rows.add(m);
            }
            return persistDrawn(t, round, rows, "THREE_PAIRS", mode);
        }

        Long bye;
        if (byePairId != null) {
            if (!activeById.containsKey(byePairId)) {
                throw new IllegalArgumentException(messages.t("round.draw.byePairInvalid"));
            }
            bye = byePairId;
        } else {
            Map<Long, Integer> byeCounts = new HashMap<>();
            Set<Long> lastRoundByes = new HashSet<>();
            for (Matches m : history) {
                if (m.getPair1() != null && m.getPair2() != null) continue;
                Pairs alone = m.getPair1() != null ? m.getPair1() : m.getPair2();
                if (alone == null) continue;
                byeCounts.merge(alone.getId(), 1, Integer::sum);
                if (previousRoundId != null && m.getRound() != null
                        && Objects.equals(m.getRound().getId(), previousRoundId)) {
                    lastRoundByes.add(alone.getId());
                }
            }
            List<Long> candidates = RoundPairing.byeCandidates(ids, byeCounts, lastRoundByes);
            Collections.shuffle(candidates, rnd);
            bye = candidates.get(0);
        }
        List<Long> rest = new ArrayList<>(ids);
        rest.remove(bye);
        Collections.shuffle(rest, rnd);
        round = newRound(t, nextNumber);
        Matches playoff = newMatch(t, round, 1, activeById.get(rest.get(0)), activeById.get(rest.get(1)));
        playoff.setKind(MatchKind.PLAYOFF);
        rows.add(playoff);
        rows.add(newMatch(t, round, 2, activeById.get(bye), null));
        return persistDrawn(t, round, rows, byePairId != null ? "THREE_PAIRS_BYE_CHOSEN" : "THREE_PAIRS", mode);
    }

    /** Entity → {@link BracketStage.M}. */
    static BracketStage.M toM(Matches m) {
        return new BracketStage.M(
                m.getId() == null ? 0L : m.getId(),
                m.getRound() == null ? 0 : m.getRound().getNumber(),
                m.getTableNo(),
                m.getPair1() == null ? null : m.getPair1().getId(),
                m.getPair2() == null ? null : m.getPair2().getId(),
                m.getWinnerPair() == null ? null : m.getWinnerPair().getId(),
                m.getStatus() == MatchStatus.FINISHED,
                m.getKind(),
                m.getScore1(),
                m.getScore2());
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

        // "Po grupama" draws every round from the tables or the bracket; a
        // hand-made round would count as a knockout round. The SPA hides the
        // button.
        if (t.getFormat() == TournamentFormat.GROUPS) {
            throw ApiCodes.conflict("MANUAL_ROUND_NOT_IN_GROUPS");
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

        logDrawn(t, round, saved, TournamentAuditActions.ROUND_DRAWN_MANUALLY, null);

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
        lockGroupsTournament(t);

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
        // Old result for the audit row — fields of the row already loaded.
        var oldState = TournamentAuditService.matchState(
                m.getScore1(), m.getScore2(), m.getWinnerPair(), m.getStatus());

        if (req.wantsWinnerOnly()) {
            applyWinnerOnly(m, req.winnerPairId());
        } else {
            applyScore(m, req.score1(), req.score2());
        }

        matchesRepo.save(m);

        String action = !req.wantsWinnerOnly() ? TournamentAuditActions.MATCH_SCORE_SAVED
                : req.winnerPairId() == null ? TournamentAuditActions.MATCH_RESULT_CLEARED
                : TournamentAuditActions.MATCH_WINNER_SAVED;
        logMatch(t, r, m, action, oldState);

        if (introducesNewLoss(m, wasFinished, prevWinnerId)) {
            notifier.notifyLoser(t, m);
        }

        // If every match finished -> mark round completed
        boolean allFinished;
        if (t.getFormat() == TournamentFormat.GROUPS) {
            // "Po grupama": the next matchday hangs on this round completing.
            // Two last results saved at the same moment would each see the
            // other's table as still open and nobody would complete the
            // round — so they are served one after the other on the
            // tournament row (locked at the top of this method), and the
            // open tables are counted in the database (rows already in this
            // context could be stale).
            var em = tournamentsRepo.getEntityManager();
            em.flush();
            allFinished = em.createQuery(
                            "select count(x) from Matches x where x.round = :round and x.status <> :done", Long.class)
                    .setParameter("round", r)
                    .setParameter("done", MatchStatus.FINISHED)
                    .getSingleResult() == 0;
        } else {
            allFinished = matchesRepo.findByRound(r).stream()
                    .allMatch(x -> x.getStatus() == MatchStatus.FINISHED);
        }
        if (allFinished) {
            boolean justCompleted = r.getStatus() != RoundStatus.COMPLETED;
            r.setStatus(RoundStatus.COMPLETED);
            r.setCompletedAt(OffsetDateTime.now());
            roundsRepo.save(r);
            if (justCompleted) autoNextGroupMatchday(t, r);
        } else if (r.getStatus() == RoundStatus.COMPLETED) {
            // someone changed score back -> reopen round
            r.setStatus(RoundStatus.IN_PROGRESS);
            r.setCompletedAt(null);
            roundsRepo.save(r);
        }

        if (m.getKind() == MatchKind.ROUND_ROBIN) {
            applyLeague(r);
            broadcast(t, LiveBroadcaster.SCOPE_PAIRS);
        }
        if (fillThirdPlaceAfterFinish(t, m)) {
            broadcast(t, LiveBroadcaster.SCOPE_TOURNAMENT);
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
        lockGroupsTournament(t);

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

        // 0b) Keep a full copy of the tournament as it stands (2026-12-06).
        var snapshot = snapshots.capture(t, TournamentSnapshotService.ROUND_RESET, r.getNumber());
        int resetNumber = r.getNumber();
        Long resetRoundId = r.getId();
        var resetStatus = r.getStatus();

        // 1) Delete this round's matches, then the round itself
        matchesRepo.deleteByRound(r);
        roundsRepo.delete(r);

        // 1b) Lives bought after a loss in THIS round go with it (2026-12-05,
        //     owner): the loss is gone, and a pair left flagged extraLife
        //     could never be sold a life again. Lives from earlier rounds
        //     stay — those losses still stand. Before the recompute, which
        //     reads extraLife for the elimination rule.
        List<String> livesRemoved = new ArrayList<>();
        for (var rp : repassageRepo.findByTournamentAndRoundNumber(t, r.getNumber())) {
            // One life per purchase row: a second life bought in this round
            // goes, the first one (an earlier round's) stays.
            rp.getPair().changeExtraLives(rp.getPair().getExtraLives() - 1);
            livesRemoved.add(rp.getPair().getName());
            repassageRepo.delete(rp);
        }

        // 1c) "Po grupama": with the first knockout round gone, nobody is
        //     "out of the group" any more — the next draw decides it again
        //     from the tables. Before the recompute, which reads groupOut.
        if (t.getFormat() == TournamentFormat.GROUPS
                && matchesRepo.findByTournament_Id(t.getId()).stream()
                        .allMatch(m -> m.getKind() == MatchKind.GROUP)) {
            for (Pairs p : pairsRepo.findByTournament_Id(t.getId())) p.setGroupOut(false);
        }

        // 2) Recompute ALL pairs' wins/losses/elimination from the remaining
        //    FINISHED matches. BYEs contribute nothing here — a walkover is
        //    not a win the standings should show after a reset.
        recomputePairStats(t.getId());

        // 3) Touch tournament
        t.setUpdatedAt(OffsetDateTime.now());
        tournamentsRepo.save(t);

        audit.log(t, TournamentAuditActions.ROUND_RESET, d -> {
            d.put("roundId", resetRoundId);
            d.put("roundNumber", resetNumber);
            d.put("roundStatus", resetStatus == null ? null : resetStatus.name());
            d.put("snapshotId", snapshot == null ? null : snapshot.getId());
            var lives = d.putArray("extraLivesRemoved");
            livesRemoved.forEach(n -> lives.add(TournamentAuditService.text(n)));
        });

        broadcast(t, LiveBroadcaster.SCOPE_ROUND);
    }

    @Transactional
    public RoundDto finishRound(String uuid, Long roundId) {
        Tournaments t = requireTournament(uuid);
        lockGroupsTournament(t);

        Rounds r = roundsRepo.findByIdOptional(roundId)
                .filter(x -> Objects.equals(x.getTournament().getId(), t.getId()))
                .orElseThrow(() -> new NoSuchElementException(messages.t("round.notFound")));

        var matches = matchesRepo.findByRound(r);
        // Matches this call decides (not the ones already finished before).
        List<Matches> decidedHere = new ArrayList<>();

        // Validate & apply missing finals
        for (var m : matches) {
            // BYE
            if (m.getPair2() == null) {
                // Just mark finished; do NOT change wins/losses for BYE
                if (m.getStatus() != MatchStatus.FINISHED) decidedHere.add(m);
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
            decidedHere.add(m);

            if (MatchKind.skipsStats(m.getKind())) {
                // Third place / round robin: never a win or loss on the pair.
                notifier.notifyLoser(t, m);
                fillThirdPlaceAfterFinish(t, m);
                continue;
            }

            // Update stats
            winner.setWins(winner.getWins() + 1);
            loser.setLosses(loser.getLosses() + 1);
            // Out unless a bought life still covers this loss (Pairs#outWith).
            loser.setEliminated(loser.outWith(loser.getLosses()));
            pairsRepo.save(winner);
            pairsRepo.save(loser);

            // Fresh finish via "Završi rundu" — notify the new loser with
            // the table's bill total.
            notifier.notifyLoser(t, m);
        }

        // Mark round completed
        var previousRoundStatus = r.getStatus();
        r.setStatus(RoundStatus.COMPLETED);
        r.setCompletedAt(OffsetDateTime.now());
        roundsRepo.save(r);

        applyLeague(r);
        // "Po grupama": the next matchday follows by itself.
        if (previousRoundStatus != RoundStatus.COMPLETED) autoNextGroupMatchday(t, r);

        audit.log(t, TournamentAuditActions.ROUND_FINISHED, d -> {
            d.put("roundId", r.getId());
            d.put("roundNumber", r.getNumber());
            d.put("previousRoundStatus", previousRoundStatus == null ? null : previousRoundStatus.name());
            var arr = d.putArray("decidedByFinish");
            for (Matches m : decidedHere) {
                var x = arr.addObject();
                x.put("matchId", m.getId());
                x.put("tableNo", m.getTableNo());
                x.put("score1", m.getScore1());
                x.put("score2", m.getScore2());
                TournamentAuditService.putPair(x, "winner", m.getWinnerPair());
            }
        });

        broadcast(t, LiveBroadcaster.SCOPE_ROUND);

        // Return fresh DTO with current matches
        var savedMatches = matchesRepo.findByRound(r);
        var dto = mapper.toRoundDto(r);
        return new RoundDto(dto.id(), dto.number(), dto.status(), mapper.toMatchDtoList(savedMatches));
    }

    @Transactional
    public RoundDto overrideMatchScore(String uuid, Long roundId, Long matchId, UpdateMatchRequest req) {
        var tournament = requireTournament(uuid);
        lockGroupsTournament(tournament);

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
        var oldState = TournamentAuditService.matchState(
                match.getScore1(), match.getScore2(), match.getWinnerPair(), match.getStatus());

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

        logMatch(tournament, round, match, TournamentAuditActions.MATCH_SCORE_OVERRIDDEN, oldState);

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

        if (fillThirdPlaceAfterFinish(tournament, match)) {
            broadcast(tournament, LiveBroadcaster.SCOPE_TOURNAMENT);
        }

        broadcast(tournament, LiveBroadcaster.SCOPE_MATCH);

        // 4) Return updated RoundDto (with ordered matches)
        var base = mapper.toRoundDto(round);
        var matchDtos = toMatchDtos(matchesInRound);
        return new RoundDto(base.id(), base.number(), base.status(), matchDtos);
    }

    /* ===================== helpers ===================== */

    /** One ROUND_DRAWN(_MANUALLY) row: the round and every table as drawn. */
    private void logDrawn(Tournaments t, Rounds round, List<Matches> saved, String action,
                          java.util.function.Consumer<com.fasterxml.jackson.databind.node.ObjectNode> extra) {
        audit.log(t, action, d -> {
            d.put("roundId", round.getId());
            d.put("roundNumber", round.getNumber());
            var arr = d.putArray("matches");
            for (Matches m : saved) {
                var x = arr.addObject();
                x.put("matchId", m.getId());
                x.put("tableNo", m.getTableNo());
                if (m.getKind() != null) x.put("kind", m.getKind().name());
                TournamentAuditService.putPair(x, "pair1", m.getPair1());
                TournamentAuditService.putPair(x, "pair2", m.getPair2());
            }
            if (extra != null) extra.accept(d);
        });
    }

    /**
     * One audit row for a result write: which match (ids, table, both pair
     * names) and the result before and after. Built purely from rows this
     * method already holds — the hottest write gets one INSERT, no SELECT.
     */
    private void logMatch(Tournaments t, Rounds r, Matches m, String action,
                          com.fasterxml.jackson.databind.node.ObjectNode oldState) {
        audit.log(t, action, d -> {
            TournamentAuditService.putMatch(d, m);
            d.put("roundNumber", r.getNumber());
            d.set("old", oldState);
            d.set("new", TournamentAuditService.matchState(
                    m.getScore1(), m.getScore2(), m.getWinnerPair(), m.getStatus()));
        });
    }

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

            if (MatchKind.skipsStats(m.getKind())) {
                // Third place / round robin: the result, never the stats.
                m.setWinnerPair(winner);
                m.setStatus(MatchStatus.FINISHED);
                return;
            }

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

        if (MatchKind.skipsStats(m.getKind())) {
            // Third place / round robin: the result, never the stats.
            m.setWinnerPair(winner);
            m.setStatus(winner != null ? MatchStatus.FINISHED : MatchStatus.SCHEDULED);
            return;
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
                || m.getPair1() == null || m.getPair2() == null
                || MatchKind.skipsStats(m.getKind())) {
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
        prevLoser.setEliminated(prevLoser.outWith(losses));
        pairsRepo.save(prevWinner);
        pairsRepo.save(prevLoser);
    }

    /** Finish {@code m} for {@code winner} and credit the win and the loss. */
    private void applyWin(Matches m, Pairs winner, Pairs loser) {
        m.setWinnerPair(winner);
        m.setStatus(MatchStatus.FINISHED);

        winner.setWins(winner.getWins() + 1);
        loser.setLosses(loser.getLosses() + 1);
        // Out unless a bought life still covers this loss (Pairs#outWith).
        loser.setEliminated(loser.outWith(loser.getLosses()));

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
        // This round is drawn without the withdrawn pairs, so none of them may
        // be put back into it. "Vrati u turnir" compares round NUMBERS, and a
        // round reset and drawn again reuses its number — without this a pair
        // withdrawn in round N could return into a redrawn round N it has no
        // table in.
        for (Pairs p : pairsRepo.findByTournament_Id(t.getId())) {
            if (p.getWithdrawnAt() != null
                    && (p.getWithdrawnRound() == null || p.getWithdrawnRound() >= number)) {
                p.setWithdrawnRound(number - 1);
            }
        }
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
            if (MatchKind.skipsStats(m.getKind())) continue; // third place / round robin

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

        // Elimination rule: more losses than lives bought (Pairs#outWith)
        for (var p : pairs) {
            int losses = p.getLosses();
            p.setEliminated(p.outWith(losses));
        }
        // A finished three-pair league eliminates on its table, not per match.
        List<Matches> league = finished.stream()
                .filter(m -> m.getKind() == MatchKind.ROUND_ROBIN)
                .toList();
        if (!league.isEmpty()) {
            int lastLeague = league.stream().mapToInt(m -> m.getRound().getNumber()).max().orElse(0);
            List<Matches> rows = matchesRepo.findByTournament_Id(tournamentId).stream()
                    .filter(m -> m.getKind() == MatchKind.ROUND_ROBIN
                            && m.getRound() != null && m.getRound().getNumber() == lastLeague)
                    .toList();
            overlayLeague(rows, byId);
        }
        pairsRepo.saveAll(pairs);
    }

    /**
     * After any change to a round-robin round: re-derive the elimination of
     * its three pairs (2026-12-06). Complete league with a clear leader →
     * the leader stays in, the other two are out. Otherwise (still playing,
     * or a tie at the top, which another round settles) each
     * pair gets back the elimination its own losses give it — they were all
     * active when the league was drawn, so that is "in". No-op for any other
     * round.
     */
    private void applyLeague(Rounds r) {
        List<Matches> rows = matchesRepo.findByRound(r).stream()
                .filter(m -> m.getKind() == MatchKind.ROUND_ROBIN)
                .toList();
        if (rows.isEmpty()) return;
        Map<Long, Pairs> byId = new HashMap<>();
        for (Matches m : rows) {
            if (m.getPair1() != null) byId.put(m.getPair1().getId(), m.getPair1());
            if (m.getPair2() != null) byId.put(m.getPair2().getId(), m.getPair2());
        }
        overlayLeague(rows, byId);
        pairsRepo.saveAll(new ArrayList<>(byId.values()));
    }

    private static void overlayLeague(List<Matches> rows, Map<Long, Pairs> byId) {
        BracketStage.LeagueOutcome o = BracketStage.league(rows.stream().map(RoundService::toM).toList());
        Set<Long> inLeague = new HashSet<>();
        for (Matches m : rows) {
            if (m.getPair1() != null) inLeague.add(m.getPair1().getId());
            if (m.getPair2() != null) inLeague.add(m.getPair2().getId());
        }
        for (Long id : inLeague) {
            Pairs p = byId.get(id);
            if (p == null) continue;
            Pairs leader = o.first() == null ? null : byId.get(o.first());
            // A leader that was withdrawn decides nothing: the other two keep
            // what their own losses give them and play on, instead of all
            // three going out and leaving nobody in play.
            if (o.complete() && leader != null && leader.getWithdrawnAt() == null) {
                p.setEliminated(p.getWithdrawnAt() != null || !Objects.equals(id, o.first()));
            } else {
                int losses = p.getLosses();
                p.setEliminated(p.outWith(losses));
            }
        }
    }

    /**
     * Third place decided AFTER the tournament was finished (2026-12-06):
     * the third-place match's winner goes onto the podium if the 3rd slot
     * is still empty and the name is not already 1st or 2nd. Returns true
     * when the podium changed.
     */
    private boolean fillThirdPlaceAfterFinish(Tournaments t, Matches m) {
        if (t.getStatus() != TournamentStatus.FINISHED) return false;
        if (m.getKind() != MatchKind.THIRD_PLACE) return false;
        if (m.getStatus() != MatchStatus.FINISHED || m.getWinnerPair() == null) return false;
        if (t.getThirdPlaceName() != null && !t.getThirdPlaceName().isBlank()) return false;
        String name = m.getWinnerPair().getName();
        if (name == null || name.isBlank()) return false;
        if (name.equalsIgnoreCase(Objects.toString(t.getWinnerName(), "").trim())
                || name.equalsIgnoreCase(Objects.toString(t.getSecondPlaceName(), "").trim())) {
            return false;
        }
        t.setThirdPlaceName(name.trim());
        t.setUpdatedAt(OffsetDateTime.now());
        return true;
    }
}
