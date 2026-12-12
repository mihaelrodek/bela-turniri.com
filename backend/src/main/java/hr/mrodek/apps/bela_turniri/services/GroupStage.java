package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.enums.MatchKind;
import hr.mrodek.apps.bela_turniri.services.BracketStage.M;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Random;
import java.util.Set;
import java.util.TreeMap;

/**
 * The "po grupama" format (2026-12-12, owner): round-robin groups, then a
 * knockout bracket seeded from the group tables. Pure static functions over
 * ids and {@link M} snapshots, like {@link BracketStage} and
 * {@link RoundPairing}; {@code RoundService} maps entities at the boundary.
 * The algorithms are ported from the sibling futsal app
 * ({@code GroupStageService} / {@code KnockoutService}), with a win in place
 * of the three points and no draws — a bela match always has a winner. The
 * SPA mirrors {@link #standings} in {@code utils/groupStage.ts}.
 *
 * <h2>How it sits in the round model</h2>
 * Nothing new is stored per match but its {@code kind}:
 * <ul>
 *   <li>a group matchday is ONE round holding every group's tables, each row
 *       {@link MatchKind#GROUP} — no wins, losses or elimination per match;
 *       the group of a row is its pairs' {@code group_no};</li>
 *   <li>when every group has played everyone, the next draw decides who goes
 *       through ({@link #qualifiers}); everyone else gets
 *       {@code pairs.group_out} and is eliminated;</li>
 *   <li>the knockout is ordinary rounds (no kind, a loss eliminates), drawn
 *       from the bracket instead of at random: round one by
 *       {@link #knockoutRoundOne}, each later one by
 *       {@link #nextKnockoutRound} (winners of tables 1+2, 3+4, …). The
 *       semifinal → final + third place step is {@link BracketStage#autoFinal},
 *       unchanged.</li>
 * </ul>
 *
 * <h2>Group table</h2>
 * Wins; then, among the pairs level on wins, the wins in the matches between
 * them only (repeated on every smaller circle that splits off); then the
 * overall point difference; then the points scored. With winner-only results
 * there are no points, so a circle that head-to-head cannot split keeps the
 * order it had — the lower pair id first.
 */
public final class GroupStage {

    private GroupStage() {}

    /** The largest bracket the stage names (and the tests) cover. */
    public static final int MAX_QUALIFIERS = 32;

    /** One line of a group table. */
    public record Row(long pairId, int played, int wins, int losses, int scored, int conceded) {
        public int diff() { return scored - conceded; }
    }

    /** Two pairs of one group to seat at a table. */
    public record GroupSeat(int group, long pair1Id, long pair2Id) {}

    /** A pair that goes through: its group and its 0-based place in it. */
    public record Qualifier(long pairId, int group, int place, Row row) {}

    /** "A", "B", … "Z", "AA" … */
    public static String label(int groupNo) {
        StringBuilder sb = new StringBuilder();
        int n = groupNo;
        do {
            sb.insert(0, (char) ('A' + (n % 26)));
            n = n / 26 - 1;
        } while (n >= 0);
        return sb.toString();
    }

    /* ============================== the draw ============================== */

    /**
     * Put the pairs that have no group yet into groups: shuffled, then one at
     * a time into the group that is smallest at that moment (the lowest
     * number on a tie), so sizes never differ by more than one. {@code sizes}
     * = how many pairs each group already holds. Returns pair id → group.
     */
    public static Map<Long, Integer> assign(List<Long> unassigned, Map<Integer, Integer> sizes,
                                            int groupCount, Random rnd) {
        int[] size = new int[groupCount];
        for (int g = 0; g < groupCount; g++) size[g] = sizes.getOrDefault(g, 0);
        List<Long> order = new ArrayList<>(unassigned);
        Collections.shuffle(order, rnd);
        Map<Long, Integer> out = new HashMap<>();
        for (Long id : order) {
            int best = 0;
            for (int g = 1; g < groupCount; g++) if (size[g] < size[best]) best = g;
            out.put(id, best);
            size[best]++;
        }
        return out;
    }

    /* ============================ the schedule ============================ */

    static String key(long a, long b) {
        return a < b ? a + ":" + b : b + ":" + a;
    }

    /** Circle method: every day of a single round robin; an odd count rests one pair a day. */
    static List<List<long[]>> roundRobin(List<Long> members) {
        List<Long> arr = new ArrayList<>(members);
        if (arr.size() % 2 != 0) arr.add(null);
        int n = arr.size();
        List<List<long[]>> days = new ArrayList<>();
        if (n < 2) return days;
        List<Long> rot = new ArrayList<>(arr);
        for (int d = 0; d < n - 1; d++) {
            List<long[]> day = new ArrayList<>();
            for (int i = 0; i < n / 2; i++) {
                Long a = rot.get(i);
                Long b = rot.get(n - 1 - i);
                if (a != null && b != null) day.add(new long[]{a, b});
            }
            days.add(day);
            // The first stays, everything else moves one step.
            List<Long> next = new ArrayList<>();
            next.add(rot.get(0));
            next.add(rot.get(n - 1));
            for (int i = 1; i < n - 1; i++) next.add(rot.get(i));
            rot = next;
        }
        return days;
    }

    /**
     * The next matchday: for every group the day of its round robin with the
     * most matches still to play (the earliest on a tie), without the ones
     * already played. With a group whose members never change that is simply
     * day 1, 2, 3 …; it also stays correct when a pair joins a group late or
     * leaves ("Izbaci par" — pass only the pairs still in play). Tables are
     * numbered group by group (all of A, then all of B …), the way the page
     * lists them. Empty = the group stage is played out.
     *
     * @param members group number → its pairs still in play
     * @param played  {@link #key} of every group match already drawn
     */
    public static List<GroupSeat> nextMatchday(Map<Integer, List<Long>> members, Set<String> played) {
        Map<Integer, List<long[]>> perGroup = new TreeMap<>();
        for (Map.Entry<Integer, List<Long>> e : new TreeMap<>(members).entrySet()) {
            List<Long> sorted = new ArrayList<>(e.getValue());
            Collections.sort(sorted);
            List<long[]> best = List.of();
            for (List<long[]> day : roundRobin(sorted)) {
                List<long[]> open = new ArrayList<>();
                for (long[] ab : day) if (!played.contains(key(ab[0], ab[1]))) open.add(ab);
                if (open.size() > best.size()) best = open;
            }
            if (!best.isEmpty()) perGroup.put(e.getKey(), best);
        }
        List<GroupSeat> out = new ArrayList<>();
        for (Map.Entry<Integer, List<long[]>> e : perGroup.entrySet()) {
            for (long[] ab : e.getValue()) out.add(new GroupSeat(e.getKey(), ab[0], ab[1]));
        }
        return out;
    }

    /* ============================= the table ============================= */

    /**
     * The table of one group, best first. {@code matches} may hold any rows:
     * only decided {@link MatchKind#GROUP} matches between two members count.
     */
    public static List<Row> standings(List<Long> members, List<M> matches) {
        Set<Long> ids = new HashSet<>(members);
        List<M> decided = new ArrayList<>();
        for (M m : matches) {
            if (m.kind() != MatchKind.GROUP || !m.decided()) continue;
            if (!ids.contains(m.p1()) || !ids.contains(m.p2())) continue;
            decided.add(m);
        }
        List<Long> sorted = new ArrayList<>(members);
        Collections.sort(sorted);
        List<Row> rows = new ArrayList<>();
        for (Long id : sorted) {
            int played = 0, wins = 0, scored = 0, conceded = 0;
            for (M m : decided) {
                boolean first = Objects.equals(m.p1(), id);
                if (!first && !Objects.equals(m.p2(), id)) continue;
                played++;
                if (Objects.equals(m.winner(), id)) wins++;
                if (m.hasScores()) {
                    scored += first ? m.s1() : m.s2();
                    conceded += first ? m.s2() : m.s1();
                }
            }
            rows.add(new Row(id, played, wins, played - wins, scored, conceded));
        }
        // Stable sorts throughout: pairs nothing separates stay in id order.
        rows.sort(Comparator.comparingInt(Row::wins).reversed());
        int i = 0;
        while (i < rows.size()) {
            int j = i + 1;
            while (j < rows.size() && rows.get(j).wins() == rows.get(i).wins()) j++;
            if (j - i > 1) {
                List<Row> ordered = breakTie(new ArrayList<>(rows.subList(i, j)), decided);
                for (int k = 0; k < ordered.size(); k++) rows.set(i + k, ordered.get(k));
            }
            i = j;
        }
        return rows;
    }

    private static List<Row> breakTie(List<Row> tied, List<M> decided) {
        if (tied.size() <= 1) return tied;
        Set<Long> ids = new HashSet<>();
        for (Row r : tied) ids.add(r.pairId());
        // Wins in the matches of THIS circle only.
        Map<Long, Integer> h2h = new HashMap<>();
        for (Long id : ids) h2h.put(id, 0);
        for (M m : decided) {
            if (ids.contains(m.p1()) && ids.contains(m.p2())) h2h.merge(m.winner(), 1, Integer::sum);
        }
        tied.sort((a, b) -> Integer.compare(h2h.get(b.pairId()), h2h.get(a.pairId())));
        List<Row> result = new ArrayList<>();
        int k = 0;
        while (k < tied.size()) {
            int l = k + 1;
            int wk = h2h.get(tied.get(k).pairId());
            while (l < tied.size() && h2h.get(tied.get(l).pairId()) == wk) l++;
            List<Row> block = new ArrayList<>(tied.subList(k, l));
            if (block.size() == 1) {
                result.add(block.get(0));
            } else if (block.size() == tied.size()) {
                // Head to head cannot split the circle: overall points.
                block.sort(CROSS_GROUP_RANK);
                result.addAll(block);
            } else {
                result.addAll(breakTie(block, decided));
            }
            k = l;
        }
        return result;
    }

    /** Point difference, then points scored. Also ranks pairs of different groups (with wins first). */
    private static final Comparator<Row> CROSS_GROUP_RANK = Comparator
            .comparingInt(Row::diff).reversed()
            .thenComparing(Comparator.comparingInt(Row::scored).reversed());

    private static final Comparator<Qualifier> SEED_RANK = Comparator
            .comparing(Qualifier::row, Comparator.comparingInt(Row::wins).reversed().thenComparing(CROSS_GROUP_RANK))
            .thenComparingInt(Qualifier::group);

    /* =========================== who goes through =========================== */

    /**
     * The pairs that go through, in seed order: every group winner first
     * (ranked among themselves by wins, point difference, points scored),
     * then every runner-up, and so on down to {@code advance} per group.
     *
     * @param tables group number → its table, best first, WITHOUT the pairs
     *               that left the tournament
     */
    public static List<Qualifier> qualifiers(Map<Integer, List<Row>> tables, int advance) {
        List<Qualifier> out = new ArrayList<>();
        Map<Integer, List<Row>> ordered = new TreeMap<>(tables);
        for (int place = 0; place < advance; place++) {
            List<Qualifier> tier = new ArrayList<>();
            for (Map.Entry<Integer, List<Row>> e : ordered.entrySet()) {
                if (e.getValue().size() > place) {
                    Row r = e.getValue().get(place);
                    tier.add(new Qualifier(r.pairId(), e.getKey(), place, r));
                }
            }
            tier.sort(SEED_RANK);
            out.addAll(tier);
        }
        return out;
    }

    /* ============================ the bracket ============================ */

    static int nextPowerOfTwo(int n) {
        int p = 2;
        while (p < n) p <<= 1;
        return p;
    }

    /** Bracket positions of the seeds: n = 8 → [1,8,4,5,2,7,3,6]. */
    static int[] seedSlots(int n) {
        int[] order = {1};
        while (order.length < n) {
            int size = order.length * 2;
            int[] next = new int[size];
            for (int i = 0; i < order.length; i++) {
                next[2 * i] = order[i];
                next[2 * i + 1] = size + 1 - order[i];
            }
            order = next;
        }
        return order;
    }

    /**
     * Round one of the knockout, in bracket order: {@code [pair1, pair2]} per
     * table, {@code pair2 == null} = a BYE (the pair goes straight to the
     * next round). Tables 1+2 feed the same match of the next round, 3+4 the
     * next one, and so on — {@link #nextKnockoutRound} relies on that order.
     *
     * <ul>
     *   <li>two through per group and 2, 4, 8 … full groups: the classic
     *       cross — the winner of a group against the runner-up of the group
     *       mirrored to it (A1–D2, C1–B2 | B1–C2, D1–A2), so two pairs of
     *       one group can meet again only in the final;</li>
     *   <li>anything else: standard seeding (1 v last, BYEs to the top
     *       seeds), with pairs moved only among those that finished on the
     *       same place so that two pairs of one group meet as late as the
     *       bracket allows.</li>
     * </ul>
     */
    public static List<Long[]> knockoutRoundOne(List<Qualifier> qs, int advance) {
        int q = qs.size();
        if (q < 2) throw new IllegalArgumentException("at least two qualifiers");
        if (q > MAX_QUALIFIERS) throw new IllegalArgumentException("too many qualifiers");
        int n = nextPowerOfTwo(q);

        List<Long[]> classic = classicCross(qs, advance, n);
        if (classic != null) return classic;

        List<Qualifier> seeded = constraintSeed(qs, n);
        int[] slots = seedSlots(n);
        List<Long[]> pairs = new ArrayList<>();
        for (int i = 0; i < n / 2; i++) {
            int a = slots[2 * i], b = slots[2 * i + 1];
            Long first = a <= q ? seeded.get(a - 1).pairId() : null;
            Long second = b <= q ? seeded.get(b - 1).pairId() : null;
            // The BYE row holds its pair at pair1.
            pairs.add(first != null ? new Long[]{first, second} : new Long[]{second, null});
        }
        return pairs;
    }

    private static List<Long[]> classicCross(List<Qualifier> qs, int advance, int n) {
        if (advance != 2 || qs.size() != n) return null;
        Map<Integer, Long[]> byGroup = new TreeMap<>();
        for (Qualifier x : qs) {
            if (x.place() > 1) return null;
            byGroup.computeIfAbsent(x.group(), g -> new Long[2])[x.place()] = x.pairId();
        }
        int g = byGroup.size();
        if (g < 2 || 2 * g != n) return null;
        List<Long[]> groups = new ArrayList<>(byGroup.values());
        for (Long[] wr : groups) if (wr[0] == null || wr[1] == null) return null;
        List<Integer> idx = new ArrayList<>();
        for (int i = 0; i < g; i++) idx.add(i);
        List<Long[]> out = new ArrayList<>();
        for (int i : interleave(idx)) {
            out.add(new Long[]{groups.get(i)[0], groups.get(g - 1 - i)[1]});
        }
        return out;
    }

    /** 4 → [0,2,1,3]; 8 → [0,4,2,6,1,5,3,7]: neighbours land in opposite halves. */
    private static List<Integer> interleave(List<Integer> in) {
        if (in.size() <= 1) return in;
        List<Integer> evens = new ArrayList<>(), odds = new ArrayList<>();
        for (int k = 0; k < in.size(); k++) (k % 2 == 0 ? evens : odds).add(in.get(k));
        List<Integer> out = new ArrayList<>(interleave(evens));
        out.addAll(interleave(odds));
        return out;
    }

    /**
     * Reorder the seeds — only among pairs that finished on the same place —
     * so that two pairs of one group sit as far apart in the bracket as it
     * allows. Depth-first with a node budget; each failed pass lets every
     * group meet one round earlier, down to "no constraint", which always
     * succeeds with the input order.
     */
    private static List<Qualifier> constraintSeed(List<Qualifier> qs, int n) {
        int q = qs.size();
        int[] slots = seedSlots(n);
        int[] posOfSeed = new int[n + 1];
        for (int i = 0; i < n; i++) posOfSeed[slots[i]] = i;
        int rounds = Integer.numberOfTrailingZeros(n);
        Map<Integer, Integer> counts = new HashMap<>();
        for (Qualifier x : qs) counts.merge(x.group(), 1, Integer::sum);
        Map<Integer, Integer> minMeet = new HashMap<>();
        for (Map.Entry<Integer, Integer> e : counts.entrySet()) {
            int spread = 32 - Integer.numberOfLeadingZeros(e.getValue() - 1); // ceil(log2)
            minMeet.put(e.getKey(), Math.min(rounds, Math.max(2, rounds - spread + 1)));
        }
        while (true) {
            Qualifier[] out = new Qualifier[q];
            int[] budget = {200_000};
            if (place(0, qs, posOfSeed, minMeet, out, new boolean[q], budget)) {
                return new ArrayList<>(Arrays.asList(out));
            }
            boolean relaxed = false;
            for (Map.Entry<Integer, Integer> e : minMeet.entrySet()) {
                if (e.getValue() > 1) {
                    e.setValue(e.getValue() - 1);
                    relaxed = true;
                }
            }
            if (!relaxed) return qs;
        }
    }

    private static boolean place(int i, List<Qualifier> qs, int[] posOfSeed, Map<Integer, Integer> minMeet,
                                 Qualifier[] out, boolean[] used, int[] budget) {
        if (i == qs.size()) return true;
        if (--budget[0] < 0) return false;
        for (int j = 0; j < qs.size(); j++) {
            if (used[j] || qs.get(j).place() != qs.get(i).place()) continue;
            Qualifier cand = qs.get(j);
            int need = minMeet.getOrDefault(cand.group(), 1);
            boolean ok = true;
            for (int k = 0; k < i && ok; k++) {
                if (out[k].group() == cand.group()
                        && meetRound(posOfSeed[i + 1], posOfSeed[k + 1]) < need) ok = false;
            }
            if (!ok) continue;
            used[j] = true;
            out[i] = cand;
            if (place(i + 1, qs, posOfSeed, minMeet, out, used, budget)) return true;
            used[j] = false;
            out[i] = null;
        }
        return false;
    }

    /** The round (1 = the first) in which two bracket positions can meet. */
    static int meetRound(int p1, int p2) {
        int k = 1;
        while ((p1 >> k) != (p2 >> k)) k++;
        return k;
    }

    /**
     * The next knockout round from the previous one: the pairs that came
     * through tables 1 and 2 meet, then 3 and 4, and so on (a BYE row's pair
     * came through). A pair that is not active any more (it left the
     * tournament) gives its opponent a BYE; a table nobody came through from
     * on either side is dropped. {@code pair2 == null} = BYE.
     */
    public static List<Long[]> nextKnockoutRound(List<M> previousRound, Set<Long> activeIds) {
        List<Long> through = new ArrayList<>();
        for (M m : BracketStage.sortedByTable(previousRound)) {
            if (m.kind() == MatchKind.THIRD_PLACE || m.kind() == MatchKind.GROUP) continue;
            Long w = m.isBye() ? (m.p1() != null ? m.p1() : m.p2()) : (m.decided() ? m.winner() : null);
            through.add(w != null && activeIds.contains(w) ? w : null);
        }
        List<Long[]> out = new ArrayList<>();
        for (int i = 0; i < through.size(); i += 2) {
            Long a = through.get(i);
            Long b = i + 1 < through.size() ? through.get(i + 1) : null;
            if (a == null && b == null) continue;
            out.add(a != null ? new Long[]{a, b} : new Long[]{b, null});
        }
        return out;
    }
}
