package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.model.Matches;
import hr.mrodek.apps.bela_turniri.model.Pairs;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link MatchBillService#isParticipantOf} — the single participant rule
 * shared by the bill endpoints and {@code RoundService}'s {@code hasDrinks}
 * stamping: submitter or claimed co-owner of either pair. Plain unit test,
 * no Quarkus, entities built in memory.
 */
class MatchBillParticipantTest {

    private static Pairs pair(String submittedBy, String coSubmittedBy) {
        Pairs p = new Pairs();
        p.setName("Par");
        p.setSubmittedByUid(submittedBy);
        p.setCoSubmittedByUid(coSubmittedBy);
        return p;
    }

    private static Matches match(Pairs p1, Pairs p2) {
        Matches m = new Matches();
        m.setPair1(p1);
        m.setPair2(p2);
        return m;
    }

    @Test
    void bothPairsNullIsNeverAParticipant() {
        assertFalse(MatchBillService.isParticipantOf(match(null, null), "u1"));
    }

    @Test
    void aByeMatchStillRecognisesThePair1Owner() {
        assertTrue(MatchBillService.isParticipantOf(match(pair("u1", null), null), "u1"));
        assertFalse(MatchBillService.isParticipantOf(match(pair("u1", null), null), "u2"));
    }

    @Test
    void nullOrBlankUidIsNeverAParticipant() {
        // Pairs without any owner: a null uid must not "match" a null column.
        Matches unowned = match(pair(null, null), pair(null, null));
        assertFalse(MatchBillService.isParticipantOf(unowned, null));
        assertFalse(MatchBillService.isParticipantOf(unowned, ""));
        assertFalse(MatchBillService.isParticipantOf(unowned, "   "));

        Matches owned = match(pair("u1", "u2"), pair("u3", "u4"));
        assertFalse(MatchBillService.isParticipantOf(owned, null));
        assertFalse(MatchBillService.isParticipantOf(owned, " "));
    }

    @Test
    void submitterOfEitherPairIsAParticipant() {
        Matches m = match(pair("u1", null), pair("u3", null));
        assertTrue(MatchBillService.isParticipantOf(m, "u1"));
        assertTrue(MatchBillService.isParticipantOf(m, "u3"));
    }

    @Test
    void coOwnerOfEitherPairIsAParticipant() {
        Matches m = match(pair(null, "u2"), pair("u3", "u4"));
        assertTrue(MatchBillService.isParticipantOf(m, "u2"));
        assertTrue(MatchBillService.isParticipantOf(m, "u4"));
    }

    @Test
    void strangerIsNotAParticipant() {
        Matches m = match(pair("u1", "u2"), pair("u3", "u4"));
        assertFalse(MatchBillService.isParticipantOf(m, "u5"));
        // Exact match only: no prefix / case folding.
        assertFalse(MatchBillService.isParticipantOf(m, "U1"));
        assertFalse(MatchBillService.isParticipantOf(m, "u"));
    }
}
