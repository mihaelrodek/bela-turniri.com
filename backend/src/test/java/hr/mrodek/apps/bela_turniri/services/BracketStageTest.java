package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.enums.MatchKind;
import hr.mrodek.apps.bela_turniri.enums.RepassageUntil;
import hr.mrodek.apps.bela_turniri.services.BracketStage.M;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Pure rules of {@link BracketStage} (2026-12-06). */
class BracketStageTest {

    private static long seq = 1;

    private static M won(int round, int table, long p1, long p2, long winner) {
        return new M(seq++, round, table, p1, p2, winner, true, null, null, null);
    }

    private static M won(int round, int table, long p1, long p2, long winner, MatchKind kind) {
        return new M(seq++, round, table, p1, p2, winner, true, kind, null, null);
    }

    private static M scored(int round, int table, long p1, long p2, int s1, int s2, MatchKind kind) {
        return new M(seq++, round, table, p1, p2, s1 > s2 ? p1 : p2, true, kind, s1, s2);
    }

    private static M open(int round, int table, long p1, long p2, MatchKind kind) {
        return new M(seq++, round, table, p1, p2, null, false, kind, null, null);
    }

    private static M bye(int round, int table, long p) {
        return new M(seq++, round, table, p, null, p, true, null, null, null);
    }

    /* ---------- semifinal + automatic final ---------- */

    @Test
    void semifinalIsTwoTwoPairMatchesOfFourPairs() {
        assertTrue(BracketStage.isSemifinalRound(List.of(won(3, 1, 1, 2, 1), won(3, 2, 3, 4, 4))));
        assertFalse(BracketStage.isSemifinalRound(List.of(won(3, 1, 1, 2, 1), bye(3, 2, 3))), "3 pairs");
        assertFalse(BracketStage.isSemifinalRound(List.of(won(3, 1, 1, 2, 1))), "2 pairs");
        assertFalse(BracketStage.isSemifinalRound(List.of(
                won(3, 1, 1, 2, 1), won(3, 2, 3, 4, 4), bye(3, 3, 5))), "5 pairs");
    }

    @Test
    void autoFinalAfterSemifinalSeatsWinnersAndLosers() {
        var semis = List.of(won(3, 2, 3, 4, 4), won(3, 1, 1, 2, 2));
        var fr = BracketStage.autoFinal(semis, Set.of(2L, 4L));
        assertNotNull(fr);
        assertEquals(new BracketStage.Seat(2, 4), fr.fin(), "table-1 semifinal winner first");
        assertEquals(new BracketStage.Seat(1, 3), fr.thirdPlace());
    }

    @Test
    void noAutoFinalWhenALoserBoughtALife() {
        var semis = List.of(won(3, 1, 1, 2, 2), won(3, 2, 3, 4, 4));
        assertNull(BracketStage.autoFinal(semis, Set.of(1L, 2L, 4L)));
        // and not when the two actives are not exactly the two winners
        assertNull(BracketStage.autoFinal(semis, Set.of(1L, 2L)));
    }

    @Test
    void noAutoFinalWithoutASemifinal() {
        // 3 → bye + match → 2 active: plain last match.
        assertNull(BracketStage.autoFinal(List.of(won(4, 1, 1, 2, 1), bye(4, 2, 3)), Set.of(1L, 3L)));
        // semifinal not decided
        assertNull(BracketStage.autoFinal(List.of(won(3, 1, 1, 2, 1), open(3, 2, 3, 4, null)), Set.of(1L, 3L)));
    }

    @Test
    void autoFinalAfterAPlayoffPutsTheByePairFirstAndHasNoThirdPlaceMatch() {
        var prev = List.of(won(4, 1, 1, 2, 2, MatchKind.PLAYOFF), bye(4, 2, 3));
        var fr = BracketStage.autoFinal(prev, Set.of(2L, 3L));
        assertNotNull(fr);
        assertEquals(new BracketStage.Seat(3, 2), fr.fin());
        assertNull(fr.thirdPlace());
        // playoff loser bought a life → three active, no final
        assertNull(BracketStage.autoFinal(prev, Set.of(1L, 2L, 3L)));
    }

    /* ---------- round robin ---------- */

    @Test
    void roundRobinPlaysEveryPairingOnce() {
        var seats = BracketStage.roundRobin(1, 2, 3);
        assertEquals(3, seats.size());
        var keys = seats.stream().map(s -> RoundPairing.pairKey(s.pair1Id(), s.pair2Id())).toList();
        assertEquals(Set.of("1#2", "1#3", "2#3"), Set.copyOf(keys));
    }

    @Test
    void leagueTwoOneZeroIsClear() {
        var o = BracketStage.league(List.of(
                won(5, 1, 1, 2, 1, MatchKind.ROUND_ROBIN),
                won(5, 2, 3, 1, 1, MatchKind.ROUND_ROBIN),
                won(5, 3, 2, 3, 2, MatchKind.ROUND_ROBIN)));
        assertTrue(o.complete());
        assertEquals(1L, o.first());
        assertEquals(2L, o.second());
        assertEquals(3L, o.third());
    }

    @Test
    void leagueCircularTieWithoutScoresLeavesEveryPlaceOpen() {
        var o = BracketStage.league(List.of(
                won(5, 1, 1, 2, 1, MatchKind.ROUND_ROBIN),
                won(5, 2, 3, 1, 3, MatchKind.ROUND_ROBIN),
                won(5, 3, 2, 3, 2, MatchKind.ROUND_ROBIN)));
        assertTrue(o.complete());
        assertNull(o.first());
        assertNull(o.second());
        assertNull(o.third());
    }

    @Test
    void leagueCircularTieIsBrokenByScoreDifference() {
        // 1 beats 2 by 2, 3 beats 1 by 1, 2 beats 3 by 3 → diffs: 1:+1, 2:+1, 3:-2
        var o = BracketStage.league(List.of(
                scored(5, 1, 1, 2, 2, 0, MatchKind.ROUND_ROBIN),
                scored(5, 2, 3, 1, 2, 1, MatchKind.ROUND_ROBIN),
                scored(5, 3, 2, 3, 3, 0, MatchKind.ROUND_ROBIN)));
        assertNull(o.first(), "1 and 2 tie on wins and difference");
        assertNull(o.second());
        assertEquals(3L, o.third());

        var clear = BracketStage.league(List.of(
                scored(5, 1, 1, 2, 3, 0, MatchKind.ROUND_ROBIN),
                scored(5, 2, 3, 1, 2, 1, MatchKind.ROUND_ROBIN),
                scored(5, 3, 2, 3, 2, 1, MatchKind.ROUND_ROBIN)));
        // diffs: 1:+3-1=+2, 2:-3+1=-2, 3:+1-1=0
        assertEquals(1L, clear.first());
        assertEquals(3L, clear.second());
        assertEquals(2L, clear.third());
    }

    @Test
    void leagueIsIncompleteUntilAllThreeAreDecided() {
        var o = BracketStage.league(List.of(
                won(5, 1, 1, 2, 1, MatchKind.ROUND_ROBIN),
                open(5, 2, 3, 1, MatchKind.ROUND_ROBIN),
                won(5, 3, 2, 3, 2, MatchKind.ROUND_ROBIN)));
        assertFalse(o.complete());
        assertNull(o.first());
    }

    /* ---------- lives ---------- */

    private static final List<M> ROUND1_OF_8 = List.of(
            won(1, 1, 1, 2, 1), won(1, 2, 3, 4, 3), won(1, 3, 5, 6, 5), won(1, 4, 7, 8, 7));

    @Test
    void finalsAllowsEverythingButTheFinal() {
        M semiLoss = won(3, 1, 1, 2, 1);
        var semis = List.of(semiLoss, won(3, 2, 3, 4, 3));
        assertNull(BracketStage.lifeRefusal(RepassageUntil.FINALS, semiLoss, semis, Set.of(1L, 3L)));
        assertNull(BracketStage.lifeRefusal(null, semiLoss, semis, Set.of(1L, 3L)), "null = FINALS");

        M fin = won(4, 1, 1, 3, 1, MatchKind.FINAL);
        assertEquals("repassage.notAfterFinal",
                BracketStage.lifeRefusal(RepassageUntil.FINALS, fin, List.of(fin), Set.of(1L)));
        // plain last match (no kind) that left only its winner standing
        M last = won(4, 1, 1, 3, 1);
        assertEquals("repassage.notAfterFinal",
                BracketStage.lifeRefusal(RepassageUntil.FINALS, last, List.of(last), Set.of(1L)));
    }

    @Test
    void firstRoundOnlyAllowsARoundOneLoss() {
        assertNull(BracketStage.lifeRefusal(RepassageUntil.FIRST_ROUND, ROUND1_OF_8.get(0), ROUND1_OF_8,
                Set.of(1L, 3L, 5L, 7L)));
        M r2 = won(2, 1, 1, 3, 1);
        assertEquals("repassage.untilFirstRound",
                BracketStage.lifeRefusal(RepassageUntil.FIRST_ROUND, r2, List.of(r2, won(2, 2, 5, 7, 5)),
                        Set.of(1L, 5L)));
    }

    @Test
    void semifinalsBlocksRoundsOfFourPairsOrFewer() {
        assertNull(BracketStage.lifeRefusal(RepassageUntil.SEMIFINALS, ROUND1_OF_8.get(0), ROUND1_OF_8,
                Set.of(1L, 3L, 5L, 7L)));
        M semiLoss = won(3, 1, 1, 2, 1);
        assertEquals("repassage.untilSemifinals",
                BracketStage.lifeRefusal(RepassageUntil.SEMIFINALS, semiLoss,
                        List.of(semiLoss, won(3, 2, 3, 4, 3)), Set.of(1L, 3L)));
        M three = won(4, 1, 1, 2, 1);
        assertEquals("repassage.untilSemifinals",
                BracketStage.lifeRefusal(RepassageUntil.SEMIFINALS, three, List.of(three, bye(4, 2, 5)),
                        Set.of(1L, 5L)));
    }

    /* ---------- podium ---------- */

    @Test
    void podiumFromFinalAndThirdPlace() {
        var all = List.of(
                won(3, 1, 1, 2, 1), won(3, 2, 3, 4, 3),
                won(4, 1, 1, 3, 1, MatchKind.FINAL), won(4, 2, 2, 4, 4, MatchKind.THIRD_PLACE));
        var p = BracketStage.podium(all, 1, Set.of(2L, 3L, 4L));
        assertEquals(3L, p.second());
        assertEquals(4L, p.third());
    }

    @Test
    void podiumLeavesThirdEmptyWhileTheThirdPlaceMatchIsOpen() {
        var all = List.of(
                won(3, 1, 1, 2, 1), won(3, 2, 3, 4, 3),
                won(4, 1, 1, 3, 1, MatchKind.FINAL), open(4, 2, 2, 4, MatchKind.THIRD_PLACE));
        var p = BracketStage.podium(all, 1, Set.of(2L, 3L, 4L));
        assertEquals(3L, p.second());
        assertNull(p.third());
    }

    @Test
    void podiumAfterAPlayoffTakesItsLoserAsThird() {
        var all = List.of(
                won(4, 1, 1, 2, 2, MatchKind.PLAYOFF), bye(4, 2, 3),
                won(5, 1, 3, 2, 3, MatchKind.FINAL));
        var p = BracketStage.podium(all, 3, Set.of(1L, 2L));
        assertEquals(2L, p.second());
        assertEquals(1L, p.third());
    }

    @Test
    void podiumFromALeague() {
        var all = List.of(
                won(5, 1, 1, 2, 1, MatchKind.ROUND_ROBIN),
                won(5, 2, 3, 1, 1, MatchKind.ROUND_ROBIN),
                won(5, 3, 2, 3, 2, MatchKind.ROUND_ROBIN));
        var p = BracketStage.podium(all, 1, Set.of(2L, 3L));
        assertEquals(2L, p.second());
        assertEquals(3L, p.third());
    }

    @Test
    void podiumSuggestionUsesTheOrderOfElimination() {
        // 4 pairs, no semifinal kind used: round 1 two matches (a semifinal
        // by shape, but say a life was bought), then plain rounds.
        var all = List.of(
                won(1, 1, 1, 2, 1), won(1, 2, 3, 4, 3), // 2 and 4 lose
                won(2, 1, 1, 2, 1), bye(2, 2, 3),         // 2 (had a life) out
                won(3, 1, 1, 3, 1));                      // 3 out last
        var p = BracketStage.podium(all, 1, Set.of(2L, 3L, 4L));
        assertEquals(3L, p.second());
        assertEquals(2L, p.third());
    }

    @Test
    void podiumSuggestionIsEmptyWhenAmbiguous() {
        var all = List.of(won(1, 1, 1, 2, 1), won(1, 2, 3, 4, 3), won(2, 1, 1, 3, 1));
        var p = BracketStage.podium(all, 1, Set.of(2L, 3L, 4L));
        assertEquals(3L, p.second());
        assertNull(p.third(), "2 and 4 went out in the same round");
    }
}
