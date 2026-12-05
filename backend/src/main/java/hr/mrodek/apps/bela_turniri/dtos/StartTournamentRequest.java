package hr.mrodek.apps.bela_turniri.dtos;

import jakarta.validation.constraints.Pattern;

/**
 * Optional body of {@code PUT /tournaments/{uuid}/start}. No body at all, or
 * {@code scoreEntry: null}, keeps the stored mode — so a client that starts
 * the tournament without a body behaves exactly as before 2026-12-05.
 *
 * <p>A string checked by {@code @Pattern} rather than the enum: an unknown
 * value then answers 400 through the bean-validation mapper, in the caller's
 * language, instead of depending on how a Jackson enum failure is mapped.
 */
public record StartTournamentRequest(
        // `message` is an i18n bundle key (i18n/messages_*.properties).
        @Pattern(regexp = "WINNER|SCORE", message = "validation.scoreEntry.invalid")
        String scoreEntry
) {}
