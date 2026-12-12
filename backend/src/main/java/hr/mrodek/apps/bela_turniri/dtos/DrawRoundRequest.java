package hr.mrodek.apps.bela_turniri.dtos;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * Optional body of {@code POST /tournaments/{uuid}/rounds/draw} (2026-12-06).
 * No body keeps the old call. It matters only when exactly three pairs are
 * active: the draw then needs {@code threePairs} (409
 * {@code THREE_PAIRS_CHOICE_REQUIRED} without it).
 *
 * @param threePairs {@code ROUND_ROBIN} | {@code BYE_TO_FINAL}
 * @param byePairId  with {@code BYE_TO_FINAL}, the pair the organiser sends
 *                   straight to the final; null = the fair BYE rule decides
 * @param knockout   "po grupama" only: see the component
 */
public record DrawRoundRequest(
        // `message` is an i18n bundle key (i18n/messages_*.properties).
        @Pattern(regexp = "ROUND_ROBIN|BYE_TO_FINAL", message = "validation.threePairs.invalid")
        String threePairs,
        Long byePairId,
        // "Po grupama" (2026-12-12), read only by the draw that starts the
        // knockout: the organiser's own round one, table by table in bracket
        // order (tables 1+2 feed one match of the next round). Absent or
        // empty = the system's bracket. Checked in RoundService#manualRoundOne.
        @Size(max = 16, message = "validation.format.invalid")
        List<KnockoutSeat> knockout
) {
    /** One table of round one; one side null = a BYE. */
    public record KnockoutSeat(Long pair1Id, Long pair2Id) {}

    /** The shape that predates {@code knockout}. */
    public DrawRoundRequest(String threePairs, Long byePairId) {
        this(threePairs, byePairId, null);
    }
}
