package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.enums.MatchKind;
import hr.mrodek.apps.bela_turniri.services.BracketStage.M;
import hr.mrodek.apps.bela_turniri.services.GroupStage.GroupSeat;
import hr.mrodek.apps.bela_turniri.services.GroupStage.Qualifier;
import hr.mrodek.apps.bela_turniri.services.GroupStage.Row;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.TreeMap;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Pure rules of {@link GroupStage} (2026-12-12). */
class GroupStageTest {

    private static long seq = 1;

    private static M group(long p1, long p2, long winner) {
        return new M(seq++, 1, 1, p1, p2, winner, true, MatchKind.GROUP, null, null);
    }

    private static M group(long p1, long p2, int s1, int s2) {
        return new M(seq++, 1, 1, p1, p2, s1 > s2 ? p1 : p2, true, MatchKind.GROUP, s1, s2);
    }

    private static M knockout(int table, long p1, Long p2, Long winner) {
        return new M(seq++, 5, table, p1, p2, winner, winner != null, null, null, null);
    }

    @Test
    void labels() {
        assertEquals("A", GroupStage.label(0));
        assertEquals("D", GroupStage.label(3));
        assertEquals("AA", GroupStage.label(26));
    }

    @Test
    void assignKeepsGroupSizesWithinOne() {
        List<Long> ids = new ArrayList<>();
        for (long i = 1; i <= 11; i++) ids.add(i);
        Map<Long, Integer> out = GroupStage.assign(ids, Map.of(), 3, new Random(7));
        int[] size = new int[3];
        out.values().forEach(g -> size[g]++);
        assertEquals(11, out.size());
        assertArrayEquals(new int[]{4, 4, 3}, size);
    }

    @Test
    void assignFillsTheSmallestGroupFirst() {
        Map<Long, Integer> out = GroupStage.assign(List.of(9L), Map.of(0, 3, 1, 2), 2, new Random(1));
        assertEquals(1, out.get(9L));
    }

    /** Every pair of a group meets exactly once, nobody twice on one matchday. */
    @Test
    void matchdaysPlayOutEveryGroup() {
        Map<Integer, List<Long>> members = new TreeMap<>();
        members.put(0, List.of(1L, 2L, 3L, 4L));
        members.put(1, List.of(5L, 6L, 7L, 8L, 9L));
        Set<String> played = new HashSet<>();
        int days = 0;
        while (true) {
            List<GroupSeat> day = GroupStage.nextMatchday(members, played);
            if (day.isEmpty()) break;
            days++;
            Set<Long> seated = new HashSet<>();
            for (GroupSeat s : day) {
                assertTrue(seated.add(s.pair1Id()) && seated.add(s.pair2Id()), "a pair sits twice");
                assertTrue(members.get(s.group()).contains(s.pair1Id()));
                assertTrue(members.get(s.group()).contains(s.pair2Id()));
                assertTrue(played.add(GroupStage.key(s.pair1Id(), s.pair2Id())), "a repeat");
            }
            assertTrue(days <= 10);
        }
        // 4 pairs: 3 days of 2; 5 pairs: 5 days of 2 → 6 + 10 matches, 5 matchdays.
        assertEquals(16, played.size());
        assertEquals(5, days);
    }

    @Test
    void matchdayTablesGoGroupByGroup() {
        Map<Integer, List<Long>> members = new TreeMap<>();
        members.put(0, List.of(1L, 2L, 3L, 4L));
        members.put(1, List.of(5L, 6L, 7L, 8L));
        List<GroupSeat> day = GroupStage.nextMatchday(members, Set.of());
        assertEquals(List.of(0, 0, 1, 1), day.stream().map(GroupSeat::group).toList());
    }

    /** A pair that left: its open matches are simply never drawn. */
    @Test
    void matchdaySkipsAPairNoLongerInPlay() {
        Set<String> played = new HashSet<>(Set.of(GroupStage.key(1, 4), GroupStage.key(2, 3)));
        Map<Integer, List<Long>> members = Map.of(0, List.of(1L, 2L, 3L)); // 4 left
        Set<String> rest = new HashSet<>();
        while (true) {
            List<GroupSeat> day = GroupStage.nextMatchday(members, played);
            if (day.isEmpty()) break;
            for (GroupSeat s : day) {
                String k = GroupStage.key(s.pair1Id(), s.pair2Id());
                played.add(k);
                rest.add(k);
            }
        }
        assertEquals(Set.of(GroupStage.key(1, 2), GroupStage.key(1, 3)), rest);
    }

    @Test
    void standingsByWinsThenHeadToHead() {
        // 1 beats 2, 3; 2 beats 3, 4; 4 beats 1, 3 → 1, 2, 4 on two wins;
        // among them each has one win → the circle cannot be split, id order.
        List<M> ms = List.of(group(1, 2, 1), group(1, 3, 1), group(2, 3, 2), group(2, 4, 2),
                group(4, 1, 4), group(4, 3, 4));
        List<Row> t = GroupStage.standings(List.of(1L, 2L, 3L, 4L), ms);
        assertEquals(List.of(1L, 2L, 4L, 3L), t.stream().map(Row::pairId).toList());
        assertEquals(0, t.get(3).wins());
        assertEquals(3, t.get(3).losses());
    }

    @Test
    void twoLevelOnWinsAreSplitByTheirOwnMatch() {
        // 3 beat 1; both end on two wins.
        List<M> ms = List.of(group(1, 2, 1), group(1, 4, 1), group(3, 1, 3), group(3, 2, 3),
                group(4, 3, 4), group(2, 4, 2));
        List<Row> t = GroupStage.standings(List.of(1L, 2L, 3L, 4L), ms);
        assertEquals(3L, t.get(0).pairId());
        assertEquals(1L, t.get(1).pairId());
    }

    @Test
    void anUnsplittableCircleFallsBackToPoints() {
        // 1 > 2 > 3 > 1, each one win; 3 has the best difference.
        List<M> ms = List.of(group(1, 2, 1001, 900), group(2, 3, 1001, 950), group(3, 1, 1001, 400));
        List<Row> t = GroupStage.standings(List.of(1L, 2L, 3L), ms);
        assertEquals(List.of(3L, 2L, 1L), t.stream().map(Row::pairId).toList());
    }

    @Test
    void standingsIgnoreOtherKindsAndOpenMatches() {
        List<M> ms = List.of(
                new M(seq++, 1, 1, 1L, 2L, 2L, true, null, null, null),
                new M(seq++, 1, 1, 1L, 2L, null, false, MatchKind.GROUP, null, null));
        List<Row> t = GroupStage.standings(List.of(1L, 2L), ms);
        assertEquals(0, t.get(0).played());
        assertEquals(List.of(1L, 2L), t.stream().map(Row::pairId).toList());
    }

    private static Map<Integer, List<Row>> tables(int groups, int size) {
        Map<Integer, List<Row>> out = new TreeMap<>();
        long id = 1;
        for (int g = 0; g < groups; g++) {
            List<Row> rows = new ArrayList<>();
            for (int place = 0; place < size; place++) {
                int wins = size - 1 - place;
                rows.add(new Row(id++, size - 1, wins, place, 0, 0));
            }
            out.put(g, rows);
        }
        return out;
    }

    @Test
    void qualifiersAreSeededWinnersFirst() {
        List<Qualifier> qs = GroupStage.qualifiers(tables(2, 4), 2);
        assertEquals(List.of(1L, 5L, 2L, 6L), qs.stream().map(Qualifier::pairId).toList());
        assertEquals(List.of(0, 0, 1, 1), qs.stream().map(Qualifier::place).toList());
    }

    @Test
    void twoGroupsCross() {
        // A = 1,2,…  B = 5,6,… → A1–B2, B1–A2.
        List<Long[]> r1 = GroupStage.knockoutRoundOne(GroupStage.qualifiers(tables(2, 4), 2), 2);
        assertEquals(2, r1.size());
        assertArrayEquals(new Long[]{1L, 6L}, r1.get(0));
        assertArrayEquals(new Long[]{5L, 2L}, r1.get(1));
    }

    @Test
    void fourGroupsCrossKeepsAGroupApartUntilTheFinal() {
        // A1=1 A2=2, B1=5 B2=6, C1=9 C2=10, D1=13 D2=14
        List<Long[]> r1 = GroupStage.knockoutRoundOne(GroupStage.qualifiers(tables(4, 4), 2), 2);
        assertArrayEquals(new Long[]{1L, 14L}, r1.get(0));   // A1–D2
        assertArrayEquals(new Long[]{9L, 6L}, r1.get(1));    // C1–B2
        assertArrayEquals(new Long[]{5L, 10L}, r1.get(2));   // B1–C2
        assertArrayEquals(new Long[]{13L, 2L}, r1.get(3));   // D1–A2
    }

    /** Three groups, two through: six pairs in a bracket of eight — two BYEs, no group rematch in round one. */
    @Test
    void threeGroupsGetByesAndNoRematch() {
        Map<Integer, List<Row>> tables = tables(3, 4);
        List<Qualifier> qs = GroupStage.qualifiers(tables, 2);
        List<Long[]> r1 = GroupStage.knockoutRoundOne(qs, 2);
        assertEquals(4, r1.size());
        Map<Long, Integer> groupOf = new HashMap<>();
        Map<Long, Integer> placeOf = new HashMap<>();
        for (Qualifier x : qs) {
            groupOf.put(x.pairId(), x.group());
            placeOf.put(x.pairId(), x.place());
        }
        Set<Long> seen = new HashSet<>();
        int byes = 0;
        for (Long[] ab : r1) {
            assertTrue(seen.add(ab[0]));
            if (ab[1] == null) {
                byes++;
                assertEquals(0, placeOf.get(ab[0]), "a BYE goes to a group winner");
                continue;
            }
            assertTrue(seen.add(ab[1]));
            assertTrue(!groupOf.get(ab[0]).equals(groupOf.get(ab[1])), "group rematch in round one");
        }
        assertEquals(2, byes);
        assertEquals(6, seen.size());
    }

    @Test
    void oneThroughPerGroupOfTwoGroupsIsTheFinal() {
        List<Long[]> r1 = GroupStage.knockoutRoundOne(GroupStage.qualifiers(tables(2, 3), 1), 1);
        assertEquals(1, r1.size());
        assertArrayEquals(new Long[]{1L, 4L}, r1.get(0));
    }

    @Test
    void nextKnockoutRoundPairsNeighbouringTables() {
        List<M> prev = List.of(knockout(1, 1, 2L, 1L), knockout(2, 3, 4L, 4L),
                knockout(3, 5, null, 5L), knockout(4, 6, 7L, 7L));
        List<Long[]> next = GroupStage.nextKnockoutRound(prev, Set.of(1L, 4L, 5L, 7L));
        assertEquals(2, next.size());
        assertArrayEquals(new Long[]{1L, 4L}, next.get(0));
        assertArrayEquals(new Long[]{5L, 7L}, next.get(1));
    }

    @Test
    void aPairThatLeftGivesItsOpponentABye() {
        List<M> prev = List.of(knockout(1, 1, 2L, 1L), knockout(2, 3, 4L, 4L));
        List<Long[]> next = GroupStage.nextKnockoutRound(prev, Set.of(4L)); // 1 left
        assertEquals(1, next.size());
        assertEquals(4L, next.get(0)[0]);
        assertNull(next.get(0)[1]);
    }
}
