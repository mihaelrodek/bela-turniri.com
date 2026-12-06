package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.enums.MatchKind;
import hr.mrodek.apps.bela_turniri.enums.RepassageUntil;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;

/**
 * The end-of-tournament rules (2026-12-06, owner): semifinal detection, the
 * automatic final + third-place round, the three-pair choices, the
 * "Repasaž do" life limit and the podium fill. Pure static functions over
 * {@link M} snapshots, like {@link RoundPairing}, so every rule is unit
 * tested without a database. {@code RoundService}, {@code RepassageService}
 * and {@code TournamentLifecycleService} map entities to {@link M} at the
 * boundary. The SPA mirrors the life rule in {@code utils/bracketStage.ts}.
 *
 * <h2>Semifinal</h2>
 * A round drawn with exactly 4 active pairs is the semifinal. Recognised from
 * what the round holds, so rounds drawn before this column existed count
 * too: exactly two rows, both real two-pair matches (no BYE), four different
 * pairs, no {@code kind}. An automatic draw seats every active pair, so for
 * it the two definitions are the same.
 *
 * <h2>Automatic final ({@link #autoFinal})</h2>
 * On an automatic draw ("Generiraj rundu") the final round is created when
 * the previous round was a semifinal, both its matches are decided, and the
 * active pairs are now EXACTLY its two winners. Then one round: table 1
 * {@code FINAL} (winner of the semifinal at the lower table first), table 2
 * {@code THIRD_PLACE} (the two losers). If a semifinal loser bought a life
 * the active set is not just the two winners, so nothing special happens:
 * the draw goes on as usual (three pairs → the three-pair choice). A loser
 * who still could buy a life but has not when the organiser draws simply
 * loses the chance: the next round exists, and the old "next round already
 * drawn" rule refuses the purchase.
 *
 * <h2>Lives ({@link #lifeRefusal})</h2>
 * On top of the existing rules (one loss, no life yet, next round not drawn):
 * <ul>
 *   <li>a loss in the final can never be bought back — a {@code FINAL}
 *       match, or any loss that left only the match's winner active (the
 *       plain last match of a bracket);</li>
 *   <li>{@code FIRST_ROUND}: only a loss in round 1;</li>
 *   <li>{@code SEMIFINALS}: not a loss in a round with 4 or fewer pairs in
 *       it (counting a BYE pair) — the semifinal or anything after it;</li>
 *   <li>{@code FINALS} or null: nothing more.</li>
 * </ul>
 * Results of {@code THIRD_PLACE} and {@code ROUND_ROBIN} matches are never
 * losses (they do not touch the pair), so they never open a life.
 */
public final class BracketStage {

    private BracketStage() {}

    /** One match row, entity-free. {@code p2 == null} is a BYE row. */
    public record M(long id, int round, Integer table, Long p1, Long p2, Long winner,
                    boolean finished, MatchKind kind, Integer s1, Integer s2) {

        boolean isBye() { return p1 == null || p2 == null; }

        boolean decided() { return finished && winner != null && !isBye(); }

        Long loser() {
            if (!decided()) return null;
            return Objects.equals(winner, p1) ? p2 : p1;
        }

        boolean hasScores() { return s1 != null && s2 != null; }
    }

    /** Two pairs to seat at one table. */
    public record Seat(long pair1Id, long pair2Id) {}

    /** The automatic final round: the final, and (after a semifinal) the third-place match. */
    public record FinalRound(Seat fin, Seat thirdPlace) {}

    /** League table of a three-pair round robin. A null place is a tie the organiser decides. */
    public record LeagueOutcome(boolean complete, Long first, Long second, Long third) {}

    /** Podium names to fill (null = leave empty), as pair ids. */
    public record Podium(Long second, Long third) {}

    /* ===================== semifinal + automatic final ===================== */

    static List<M> sortedByTable(List<M> round) {
        List<M> out = new ArrayList<>(round);
        out.sort(Comparator.comparing((M m) -> m.table() == null ? Integer.MAX_VALUE : m.table())
                .thenComparingLong(M::id));
        return out;
    }

    /** See the class doc: two two-pair matches, four different pairs, no kind. */
    public static boolean isSemifinalRound(List<M> round) {
        if (round == null || round.size() != 2) return false;
        Set<Long> ids = new HashSet<>();
        for (M m : round) {
            if (m.isBye() || m.kind() != null) return false;
            ids.add(m.p1());
            ids.add(m.p2());
        }
        return ids.size() == 4;
    }

    /**
     * The final round to create on an automatic draw, or null for a normal
     * draw. {@code previousRound} = every row of the last round;
     * {@code activeIds} = the pairs not eliminated now.
     *
     * <ul>
     *   <li>after a semifinal (see class doc): final + third place;</li>
     *   <li>after a three-pair "one straight to the final" round (a decided
     *       {@code PLAYOFF} match and a BYE row) whose BYE pair and PLAYOFF
     *       winner are now the only active pairs: the final alone, the BYE
     *       pair at pair1.</li>
     * </ul>
     */
    public static FinalRound autoFinal(List<M> previousRound, Set<Long> activeIds) {
        if (previousRound == null || previousRound.isEmpty() || activeIds == null || activeIds.size() != 2) {
            return null;
        }
        if (isSemifinalRound(previousRound)) {
            List<M> semis = sortedByTable(previousRound);
            M a = semis.get(0), b = semis.get(1);
            if (!a.decided() || !b.decided()) return null;
            if (!activeIds.equals(Set.of(a.winner(), b.winner()))) return null;
            return new FinalRound(new Seat(a.winner(), b.winner()), new Seat(a.loser(), b.loser()));
        }
        M playoff = null;
        M bye = null;
        for (M m : previousRound) {
            if (m.kind() == MatchKind.PLAYOFF && !m.isBye()) playoff = m;
            else if (m.isBye()) bye = m;
        }
        if (playoff == null || bye == null || !playoff.decided()) return null;
        Long byePair = bye.p1() != null ? bye.p1() : bye.p2();
        if (!activeIds.equals(Set.of(byePair, playoff.winner()))) return null;
        return new FinalRound(new Seat(byePair, playoff.winner()), null);
    }

    /* ===================== round robin (three pairs) ===================== */

    /**
     * The three matches of a mini-league between {@code a}, {@code b},
     * {@code c}, in playing order: a–b, c–a, b–c. Each pair plays twice, and
     * with three pairs one of them always plays two in a row (here
     * {@code a}, matches 1 and 2).
     */
    public static List<Seat> roundRobin(long a, long b, long c) {
        return List.of(new Seat(a, b), new Seat(c, a), new Seat(b, c));
    }

    /**
     * League table of one round-robin round: most wins first; a tie on wins
     * is broken by score difference (own minus opponent's, both matches)
     * only when EVERY league match has an exact score; otherwise, or when the
     * difference ties too, that place is null. Incomplete (a match not
     * decided yet) → {@code complete = false}, all places null.
     */
    public static LeagueOutcome league(List<M> rrMatches) {
        List<M> ms = rrMatches.stream().filter(m -> !m.isBye()).toList();
        if (ms.isEmpty() || ms.stream().anyMatch(m -> !m.decided())) {
            return new LeagueOutcome(false, null, null, null);
        }
        Set<Long> pairs = new LinkedHashSet<>();
        Map<Long, Integer> wins = new HashMap<>();
        Map<Long, Integer> diff = new HashMap<>();
        boolean allScored = ms.stream().allMatch(M::hasScores);
        for (M m : ms) {
            pairs.add(m.p1());
            pairs.add(m.p2());
            wins.merge(m.winner(), 1, Integer::sum);
            if (allScored) {
                diff.merge(m.p1(), m.s1() - m.s2(), Integer::sum);
                diff.merge(m.p2(), m.s2() - m.s1(), Integer::sum);
            }
        }
        // Group by (wins, diff-or-0); the groups in rank order.
        TreeMap<Long, List<Long>> groups = new TreeMap<>(Comparator.reverseOrder());
        for (Long p : pairs) {
            long w = wins.getOrDefault(p, 0);
            long d = allScored ? diff.getOrDefault(p, 0) : 0;
            long key = w * 1_000_000L + d; // diff of three bela matches never reaches 1e6
            groups.computeIfAbsent(key, k -> new ArrayList<>()).add(p);
        }
        Long[] places = new Long[3];
        int pos = 0;
        for (List<Long> g : groups.values()) {
            if (g.size() == 1 && pos < 3) places[pos] = g.get(0);
            pos += g.size();
        }
        return new LeagueOutcome(true, places[0], places[1], places[2]);
    }

    /* ===================== lives ===================== */

    /**
     * Why a life may NOT be bought for this loss, as a message key, or null
     * when the stage allows it (the caller keeps its other checks).
     *
     * @param lossMatch     the match the pair lost (its last counted loss)
     * @param lossRoundRows every row of the round that match belongs to
     * @param activeIds     pairs not eliminated now (the buyer is not among them)
     */
    public static String lifeRefusal(RepassageUntil until, M lossMatch, List<M> lossRoundRows, Set<Long> activeIds) {
        if (lossMatch == null) return null;
        boolean finalLoss = lossMatch.kind() == MatchKind.FINAL
                || (activeIds != null && activeIds.size() == 1 && activeIds.contains(lossMatch.winner()));
        if (finalLoss) return "repassage.notAfterFinal";
        RepassageUntil rule = until == null ? RepassageUntil.FINALS : until;
        switch (rule) {
            case FIRST_ROUND -> {
                if (lossMatch.round() != 1) return "repassage.untilFirstRound";
            }
            case SEMIFINALS -> {
                if (participants(lossRoundRows) <= 4) return "repassage.untilSemifinals";
            }
            case FINALS -> { /* up to the final, handled above */ }
        }
        return null;
    }

    /** Distinct pairs seated in a round (a BYE pair included). */
    public static int participants(List<M> roundRows) {
        Set<Long> ids = new HashSet<>();
        if (roundRows != null) {
            for (M m : roundRows) {
                if (m.p1() != null) ids.add(m.p1());
                if (m.p2() != null) ids.add(m.p2());
            }
        }
        return ids.size();
    }

    /* ===================== podium ===================== */

    /**
     * 2nd and 3rd place for a tournament won by {@code championId}
     * (normal finish), from every match of the tournament:
     *
     * <ol>
     *   <li>the latest {@code FINAL} won by the champion: 2nd = its loser;
     *       3rd = winner of the {@code THIRD_PLACE} match of the same round
     *       when decided, else the loser of the {@code PLAYOFF} that led to
     *       this final, else empty;</li>
     *   <li>else, when the last round is a complete round robin the champion
     *       topped: its 2nd and 3rd (a tie leaves the place empty);</li>
     *   <li>else a suggestion: 2nd = the pair eliminated last (the round of
     *       its last counted loss), 3rd = the pair eliminated just before it —
     *       each only when exactly one pair went out in that round, and 3rd
     *       only when 2nd was found.</li>
     * </ol>
     */
    public static Podium podium(List<M> all, long championId, Set<Long> eliminatedIds) {
        if (all == null || all.isEmpty()) return new Podium(null, null);

        M fin = all.stream()
                .filter(m -> m.kind() == MatchKind.FINAL && m.decided())
                .max(Comparator.comparingInt(M::round).thenComparingLong(M::id))
                .orElse(null);
        if (fin != null && Objects.equals(fin.winner(), championId)) {
            Long third = thirdFor(all, fin);
            return new Podium(fin.loser(), third);
        }

        int lastRound = all.stream().mapToInt(M::round).max().orElse(0);
        List<M> last = all.stream().filter(m -> m.round() == lastRound).toList();
        List<M> rr = last.stream().filter(m -> m.kind() == MatchKind.ROUND_ROBIN).toList();
        if (!rr.isEmpty()) {
            LeagueOutcome o = league(rr);
            if (o.complete() && Objects.equals(o.first(), championId)) {
                return new Podium(o.second(), o.second() == null ? null : o.third());
            }
            return new Podium(null, null);
        }

        // Suggestion: the round each eliminated pair took its last counted loss in.
        Map<Long, Integer> outRound = new HashMap<>();
        for (M m : all) {
            if (!m.decided() || MatchKind.skipsStats(m.kind())) continue;
            Long l = m.loser();
            if (l == null || l == championId || eliminatedIds == null || !eliminatedIds.contains(l)) continue;
            outRound.merge(l, m.round(), Math::max);
        }
        TreeMap<Integer, List<Long>> byRound = new TreeMap<>(Comparator.reverseOrder());
        outRound.forEach((p, r) -> byRound.computeIfAbsent(r, k -> new ArrayList<>()).add(p));
        List<List<Long>> ordered = new ArrayList<>(byRound.values());
        Long second = !ordered.isEmpty() && ordered.get(0).size() == 1 ? ordered.get(0).get(0) : null;
        Long third = second != null && ordered.size() > 1 && ordered.get(1).size() == 1 ? ordered.get(1).get(0) : null;
        return new Podium(second, third);
    }

    /** 3rd place belonging to {@code fin}: its round's third-place winner, else the preceding playoff's loser. */
    static Long thirdFor(List<M> all, M fin) {
        for (M m : all) {
            if (m.round() == fin.round() && m.kind() == MatchKind.THIRD_PLACE) {
                return m.decided() ? m.winner() : null;
            }
        }
        M playoff = all.stream()
                .filter(m -> m.kind() == MatchKind.PLAYOFF && m.round() < fin.round() && m.decided())
                .max(Comparator.comparingInt(M::round))
                .orElse(null);
        if (playoff != null && Objects.equals(playoff.round(), fin.round() - 1)) {
            Long l = playoff.loser();
            if (!Objects.equals(l, fin.p1()) && !Objects.equals(l, fin.p2())) return l;
        }
        return null;
    }
}
