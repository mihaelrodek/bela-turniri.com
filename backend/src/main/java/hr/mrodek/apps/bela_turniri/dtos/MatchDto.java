package hr.mrodek.apps.bela_turniri.dtos;

import java.time.OffsetDateTime;

public record MatchDto(
        Long id,
        Integer tableNo,
        Long pair1Id,
        String pair1Name,
        Long pair2Id,
        String pair2Name,
        Integer score1,
        Integer score2,
        Long winnerPairId,
        String status,
        /** Set when the bartender marked the match's drinks bill paid. */
        OffsetDateTime paidAt,
        /** True when the table has drinks on its bill; null where the caller did not look it up. */
        Boolean hasDrinks,
        /** What the match is played for: null (ordinary), FINAL, THIRD_PLACE, PLAYOFF, ROUND_ROBIN. */
        String kind
) {

    /** Copy with {@code hasDrinks} replaced; the one place the record is rebuilt field by field. */
    public MatchDto withHasDrinks(Boolean value) {
        return new MatchDto(id, tableNo, pair1Id, pair1Name, pair2Id, pair2Name, score1, score2,
                winnerPairId, status, paidAt, value, kind);
    }
}
