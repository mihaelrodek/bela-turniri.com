package hr.mrodek.apps.bela_turniri.dtos;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/**
 * Score is nullable — a match can be temporarily saved without a decisive result.
 * When both values are present, they must be non-negative and within a sane cap.
 * Bela individual-match totals never exceed a few thousand; 100_000 is an absurdly
 * high defensive ceiling to catch obvious typos / malicious input.
 *
 * <p>Winner-only entry (2026-12-05): {@code winnerOnly == true} ignores
 * {@code score1}/{@code score2}, stores both as null and takes the result from
 * {@code winnerPairId} (pair1 or pair2 of the match; null on the live PUT =
 * clear the result). {@code winnerOnly} absent or false = the score path,
 * unchanged.
 */
public record UpdateMatchRequest(
        // `message` is an i18n bundle key (i18n/messages_*.properties), resolved
        // into the caller's language by errors/ConstraintViolationExceptionMapper.
        @Min(value = 0, message = "validation.match.score1.negative")
        @Max(value = 100_000, message = "validation.match.score1.tooHigh")
        Integer score1,

        @Min(value = 0, message = "validation.match.score2.negative")
        @Max(value = 100_000, message = "validation.match.score2.tooHigh")
        Integer score2,

        Boolean winnerOnly,

        Long winnerPairId
) {
    /** Score-only request — the shape every caller used before winner-only entry. */
    public UpdateMatchRequest(Integer score1, Integer score2) {
        this(score1, score2, null, null);
    }

    /** True only for an explicit {@code winnerOnly: true}. Not named {@code isWinnerOnly}: Jackson would read it as a second getter for the property. */
    public boolean wantsWinnerOnly() {
        return Boolean.TRUE.equals(winnerOnly);
    }
}
