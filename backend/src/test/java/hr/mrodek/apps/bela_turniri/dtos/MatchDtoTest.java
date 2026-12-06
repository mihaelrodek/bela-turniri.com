package hr.mrodek.apps.bela_turniri.dtos;

import org.junit.jupiter.api.Test;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

/** {@link MatchDto#withHasDrinks}: replaces {@code hasDrinks} and nothing else. */
class MatchDtoTest {

    private static final OffsetDateTime PAID = OffsetDateTime.of(2026, 11, 10, 21, 30, 0, 0, ZoneOffset.ofHours(1));

    private static MatchDto sample(Boolean hasDrinks) {
        return new MatchDto(11L, 4, 21L, "Ana & Ivo", 22L, "Pero & Mate",
                101, 87, 21L, "FINISHED", PAID, hasDrinks, "FINAL");
    }

    @Test
    void everyOtherComponentIsPreserved() {
        MatchDto base = sample(null);
        for (Boolean v : new Boolean[] {Boolean.TRUE, Boolean.FALSE, null}) {
            MatchDto copy = base.withHasDrinks(v);
            assertEquals(v, copy.hasDrinks());
            assertEquals(base.id(), copy.id());
            assertEquals(base.tableNo(), copy.tableNo());
            assertEquals(base.pair1Id(), copy.pair1Id());
            assertEquals(base.pair1Name(), copy.pair1Name());
            assertEquals(base.pair2Id(), copy.pair2Id());
            assertEquals(base.pair2Name(), copy.pair2Name());
            assertEquals(base.score1(), copy.score1());
            assertEquals(base.score2(), copy.score2());
            assertEquals(base.winnerPairId(), copy.winnerPairId());
            assertEquals(base.status(), copy.status());
            assertEquals(base.paidAt(), copy.paidAt());
            assertEquals(base.kind(), copy.kind());
            // Record equality covers any component added later.
            assertEquals(sample(v), copy);
        }
    }

    @Test
    void nullsInOtherComponentsSurvive() {
        MatchDto bye = new MatchDto(12L, null, 21L, "Ana & Ivo", null, null,
                null, null, null, "SCHEDULED", null, null, null);
        MatchDto copy = bye.withHasDrinks(false);
        assertEquals(Boolean.FALSE, copy.hasDrinks());
        assertNull(copy.pair2Id());
        assertNull(copy.pair2Name());
        assertNull(copy.paidAt());
        assertEquals(new MatchDto(12L, null, 21L, "Ana & Ivo", null, null,
                null, null, null, "SCHEDULED", null, false, null), copy);
    }

    @Test
    void theOriginalIsNotMutated() {
        MatchDto base = sample(null);
        base.withHasDrinks(true);
        assertNull(base.hasDrinks());
    }
}
