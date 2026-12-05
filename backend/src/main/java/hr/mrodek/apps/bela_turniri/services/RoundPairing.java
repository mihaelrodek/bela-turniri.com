package hr.mrodek.apps.bela_turniri.services;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Random;
import java.util.Set;

/**
 * The round-draw algorithm, extracted out of {@code RoundService} so it can
 * be reasoned about (and unit-tested) without Panache, CDI or a database.
 *
 * <p>Everything here is a pure static function over <b>pair ids</b>. Entities
 * are mapped to ids at the boundary in {@code RoundService}; nothing in this
 * class knows what a {@code Pairs} row looks like.
 *
 * <h2>Rules, in priority order</h2>
 * <ol>
 *   <li><b>BYE ("slobodan par")</b>, odd count only. A pair that sat out the
 *       immediately preceding round is never given the BYE again (owner's
 *       rule, 2026-12-05). Among the rest, the BYE goes to a pair with the
 *       FEWEST byes so far in this tournament, chosen at random among those.
 *       Fallback: if every remaining pair sat out the previous round (only
 *       possible after a hand-made round with several BYE rows), the
 *       previous-round rule is dropped and the fewest-byes rule alone
 *       decides.</li>
 *   <li><b>Repeat opponents</b>, only with {@code preserveMatchmaking}: the
 *       pairing with the fewest repeats is chosen (zero whenever one
 *       exists). When several BYE candidates are equally entitled, the one
 *       whose absence allows the fewest repeats is taken.</li>
 *   <li><b>Table 1</b>: the pair that had the BYE in the previous round
 *       plays at table 1 (owner's rule, 2026-12-05). Its matchup is listed
 *       first and the pair is pair1 of it.</li>
 * </ol>
 *
 * <h2>Determinism</h2>
 * <p>The draw is deliberately random: {@link #plan} shuffles its working copy
 * of the pool, shuffles the BYE candidates, and shuffles the opponent
 * candidates at every backtracking level. All of that randomness comes from
 * the {@link Random} the caller hands in — the class never creates one — so
 * the same input order plus the same seeded {@code Random} always produces
 * the same plan, which is what makes the unit tests possible.
 *
 * <h2>Cost</h2>
 * <p>The repeat-avoiding search is an exhaustive backtracking (so "no
 * repeat-free pairing found" really means none exists), capped by a global
 * step budget ({@link #STEP_LIMIT}) so a pathological history can never hang
 * the request. If the budget runs out the best pairing found so far is used,
 * or, with none found yet, a greedy pass that takes a new opponent whenever
 * one is left (few repeats, but not guaranteed the fewest).
 */
public final class RoundPairing {

    private RoundPairing() {}

    /** Upper bound on backtracking calls for one whole draw. */
    static final long STEP_LIMIT = 1_000_000L;

    /** One scheduled table: two pair ids, in the order the algorithm chose them. */
    public record Matchup(long pair1Id, long pair2Id) {}

    /**
     * The outcome of a draw.
     *
     * @param byeId  the pair sitting this round out, or {@code null} when the
     *               active count is even
     * @param pairs  the matchups, in table order (table 1 first)
     */
    public record Plan(Long byeId, List<Matchup> pairs) {}

    /** A pairing of a pool plus how many of its matchups are repeats. */
    private record Pairing(int repeats, List<Matchup> pairs) {}

    /** Shared countdown over every search one {@link #plan} call runs. */
    static final class Budget {
        private long left;

        Budget(long limit) { this.left = limit; }

        boolean spend() { return --left >= 0; }

        boolean exhausted() { return left <= 0; }
    }

    /**
     * Legacy shape: every id in {@code byeRecipients} counts as one previous
     * BYE, and nobody sat out "the previous round".
     */
    public static Plan plan(
            List<Long> activeIds,
            Set<String> playedKeys,
            Set<Long> byeRecipients,
            boolean preserveMatchmaking,
            Random rnd
    ) {
        Map<Long, Integer> counts = new HashMap<>();
        for (Long id : byeRecipients) counts.put(id, 1);
        return plan(activeIds, playedKeys, counts, Set.of(), preserveMatchmaking, rnd);
    }

    /**
     * Draw one round.
     *
     * @param activeIds           ids of the pairs still in the tournament
     *                            (shuffled internally)
     * @param playedKeys          {@link #pairKey} of every matchup that already
     *                            happened (BYEs excluded)
     * @param byeCounts           how many BYEs each pair has had so far
     *                            (missing = 0)
     * @param lastRoundByeIds     pairs that had a BYE in the immediately
     *                            preceding round (usually zero or one)
     * @param preserveMatchmaking when true, minimise repeat opponents; when
     *                            false, pair the shuffled pool adjacently
     * @param rnd                 source of all randomness (never null)
     */
    public static Plan plan(
            List<Long> activeIds,
            Set<String> playedKeys,
            Map<Long, Integer> byeCounts,
            Set<Long> lastRoundByeIds,
            boolean preserveMatchmaking,
            Random rnd
    ) {
        List<Long> pool = new ArrayList<>(activeIds);
        Collections.shuffle(pool, rnd);
        Budget budget = new Budget(STEP_LIMIT);

        Long bye = null;
        List<Matchup> chosen;

        if (pool.size() % 2 == 0) {
            chosen = pairUp(pool, playedKeys, preserveMatchmaking, budget, rnd);
        } else {
            List<Long> candidates = byeCandidates(pool, byeCounts, lastRoundByeIds);
            Collections.shuffle(candidates, rnd);

            if (!preserveMatchmaking) {
                bye = candidates.get(0);
                chosen = adjacent(without(pool, bye));
            } else {
                // Every candidate is equally entitled to the BYE; prefer the
                // one whose absence leaves the fewest repeat opponents.
                Pairing best = null;
                Long bestBye = null;
                for (Long c : candidates) {
                    int cap = best == null ? Integer.MAX_VALUE : best.repeats() - 1;
                    Pairing p = fewestRepeats(without(pool, c), playedKeys, cap, budget, rnd);
                    if (p != null) {
                        best = p;
                        bestBye = c;
                        if (p.repeats() == 0) break;
                    }
                    if (budget.exhausted()) break;
                }
                if (best == null) {
                    bestBye = candidates.get(0);
                    chosen = greedy(without(pool, bestBye), playedKeys, rnd);
                } else {
                    chosen = best.pairs();
                }
                bye = bestBye;
            }
        }

        return new Plan(bye, List.copyOf(seatFirst(chosen, lastRoundByeIds)));
    }

    /** Unordered key for a pairing — {@code min#max}, so a#b == b#a. */
    public static String pairKey(long a, long b) {
        long x = Math.min(a, b), y = Math.max(a, b);
        return x + "#" + y;
    }

    /**
     * Who may get the BYE: not a pair that had it in the previous round
     * (unless that leaves nobody), and among those only the pairs with the
     * fewest byes so far. Returned in pool order (the caller shuffles).
     */
    static List<Long> byeCandidates(List<Long> pool, Map<Long, Integer> byeCounts, Set<Long> lastRoundByeIds) {
        List<Long> tier = new ArrayList<>();
        for (Long id : pool) {
            if (!lastRoundByeIds.contains(id)) tier.add(id);
        }
        if (tier.isEmpty()) tier.addAll(pool); // fallback, see class doc

        int min = Integer.MAX_VALUE;
        for (Long id : tier) min = Math.min(min, byeCounts.getOrDefault(id, 0));
        final int fewest = min;
        tier.removeIf(id -> byeCounts.getOrDefault(id, 0) != fewest);
        return tier;
    }

    /**
     * Move the matchup of a pair that had the previous round's BYE to table 1,
     * with that pair as pair1. Everything else keeps its relative order.
     */
    static List<Matchup> seatFirst(List<Matchup> matchups, Set<Long> lastRoundByeIds) {
        if (lastRoundByeIds.isEmpty()) return matchups;
        for (int i = 0; i < matchups.size(); i++) {
            Matchup m = matchups.get(i);
            boolean first = lastRoundByeIds.contains(m.pair1Id());
            boolean second = !first && lastRoundByeIds.contains(m.pair2Id());
            if (!first && !second) continue;
            List<Matchup> out = new ArrayList<>(matchups.size());
            out.add(first ? m : new Matchup(m.pair2Id(), m.pair1Id()));
            for (int j = 0; j < matchups.size(); j++) {
                if (j != i) out.add(matchups.get(j));
            }
            return out;
        }
        return matchups;
    }

    private static List<Matchup> pairUp(List<Long> pool, Set<String> played, boolean preserve,
                                        Budget budget, Random rnd) {
        if (!preserve) return adjacent(pool);
        Pairing p = fewestRepeats(pool, played, Integer.MAX_VALUE, budget, rnd);
        return p != null ? p.pairs() : greedy(pool, played, rnd);
    }

    /**
     * Step-budget fallback: one pass that takes a new opponent whenever one is
     * left and a repeat only when none is. With an unlimited repeat budget the
     * search never backtracks, so this is linear in the number of tables.
     */
    private static List<Matchup> greedy(List<Long> pool, Set<String> played, Random rnd) {
        boolean[][] seen = playedMatrix(pool, played);
        List<int[]> out = new ArrayList<>();
        search(pool.size(), new boolean[pool.size()], seen, pool.size() / 2, out, rnd, null);
        List<Matchup> matchups = new ArrayList<>(out.size());
        for (int[] ab : out) matchups.add(new Matchup(pool.get(ab[0]), pool.get(ab[1])));
        return matchups;
    }

    /**
     * The pairing of {@code pool} with the fewest repeats, trying repeat
     * budgets 0, 1, 2, … up to {@code cap}. Because each budget is searched
     * exhaustively, the first budget that succeeds is the minimum. Null when
     * nothing within {@code cap} exists or the step budget ran out.
     */
    private static Pairing fewestRepeats(List<Long> pool, Set<String> played, int cap,
                                         Budget budget, Random rnd) {
        int maxPairs = pool.size() / 2;
        boolean[][] seen = playedMatrix(pool, played);
        for (int k = 0; k <= Math.min(cap, maxPairs); k++) {
            List<int[]> out = new ArrayList<>();
            if (search(pool.size(), new boolean[pool.size()], seen, k, out, rnd, budget)) {
                List<Matchup> matchups = new ArrayList<>(out.size());
                int repeats = 0;
                for (int[] ab : out) {
                    matchups.add(new Matchup(pool.get(ab[0]), pool.get(ab[1])));
                    if (seen[ab[0]][ab[1]]) repeats++;
                }
                return new Pairing(repeats, matchups);
            }
            if (budget.exhausted()) return null;
        }
        return null;
    }

    private static boolean[][] playedMatrix(List<Long> pool, Set<String> played) {
        int n = pool.size();
        boolean[][] seen = new boolean[n][n];
        for (int a = 0; a < n; a++) {
            for (int b = a + 1; b < n; b++) {
                boolean p = played.contains(pairKey(pool.get(a), pool.get(b)));
                seen[a][b] = p;
                seen[b][a] = p;
            }
        }
        return seen;
    }

    private static List<Long> without(List<Long> pool, Long id) {
        List<Long> out = new ArrayList<>(pool);
        out.removeIf(x -> Objects.equals(x, id));
        return out;
    }

    /** Pair the pool as it stands: 0-1, 2-3, … A trailing odd element is dropped. */
    private static List<Matchup> adjacent(List<Long> pool) {
        List<Matchup> out = new ArrayList<>();
        for (int i = 0; i + 1 < pool.size(); i += 2) {
            out.add(new Matchup(pool.get(i), pool.get(i + 1)));
        }
        return out;
    }

    /**
     * Backtracking over pool indices. Pairs the first unused index with every
     * possible partner (new opponents first, then — while the repeat budget
     * allows — old ones), recursing until all are paired. Exhaustive within
     * the repeat budget unless the step budget runs out, in which case it
     * unwinds and returns false.
     */
    private static boolean search(int n, boolean[] used, boolean[][] seen, int repeatsLeft,
                                  List<int[]> out, Random rnd, Budget budget) {
        if (budget != null && !budget.spend()) return false;

        int i = -1;
        for (int k = 0; k < n; k++) {
            if (!used[k]) { i = k; break; }
        }
        if (i == -1) return true; // all paired

        used[i] = true;
        List<Integer> fresh = new ArrayList<>();
        List<Integer> repeat = new ArrayList<>();
        for (int j = i + 1; j < n; j++) {
            if (used[j]) continue;
            if (seen[i][j]) repeat.add(j); else fresh.add(j);
        }
        Collections.shuffle(fresh, rnd);
        Collections.shuffle(repeat, rnd);

        for (int j : fresh) {
            used[j] = true;
            out.add(new int[]{i, j});
            if (search(n, used, seen, repeatsLeft, out, rnd, budget)) return true;
            out.remove(out.size() - 1);
            used[j] = false;
        }
        if (repeatsLeft > 0) {
            for (int j : repeat) {
                used[j] = true;
                out.add(new int[]{i, j});
                if (search(n, used, seen, repeatsLeft - 1, out, rnd, budget)) return true;
                out.remove(out.size() - 1);
                used[j] = false;
            }
        }
        used[i] = false;
        return false;
    }

    /**
     * One repeat budget, no step limit, over pair ids — kept for the unit
     * test that checks a failed search unwinds completely.
     */
    static boolean pairBacktrack(
            List<Long> pool,
            boolean[] used,
            Set<String> played,
            int repeatsLeft,
            List<Matchup> out,
            Random rnd
    ) {
        List<int[]> idx = new ArrayList<>();
        boolean ok = search(pool.size(), used, playedMatrix(pool, played), repeatsLeft, idx, rnd, null);
        if (ok) {
            for (int[] ab : idx) out.add(new Matchup(pool.get(ab[0]), pool.get(ab[1])));
        }
        return ok;
    }

    /** Number of matchups in {@code pairs} that already happened. Test helper. */
    static int countRepeats(List<Matchup> pairs, Set<String> played) {
        int n = 0;
        for (Matchup m : pairs) {
            if (played.contains(pairKey(m.pair1Id(), m.pair2Id()))) n++;
        }
        return n;
    }
}
