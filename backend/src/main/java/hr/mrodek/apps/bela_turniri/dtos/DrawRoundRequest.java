package hr.mrodek.apps.bela_turniri.dtos;

import jakarta.validation.constraints.Pattern;

/**
 * Optional body of {@code POST /tournaments/{uuid}/rounds/draw} (2026-12-06).
 * No body keeps the old call. It matters only when exactly three pairs are
 * active: the draw then needs {@code threePairs} (409
 * {@code THREE_PAIRS_CHOICE_REQUIRED} without it).
 *
 * @param threePairs {@code ROUND_ROBIN} | {@code BYE_TO_FINAL}
 * @param byePairId  with {@code BYE_TO_FINAL}, the pair the organiser sends
 *                   straight to the final; null = the fair BYE rule decides
 */
public record DrawRoundRequest(
        // `message` is an i18n bundle key (i18n/messages_*.properties).
        @Pattern(regexp = "ROUND_ROBIN|BYE_TO_FINAL", message = "validation.threePairs.invalid")
        String threePairs,
        Long byePairId
) {}
