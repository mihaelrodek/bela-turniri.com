package hr.mrodek.apps.bela_turniri.dtos;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/**
 * Body of {@code PATCH /tournaments/{uuid}/score-entry}: switch how results
 * are entered, in DRAFT or mid-tournament. See {@link StartTournamentRequest}
 * for why this is a validated string and not the enum.
 */
public record ScoreEntryRequest(
        // `message` is an i18n bundle key (i18n/messages_*.properties).
        @NotNull(message = "validation.scoreEntry.required")
        @Pattern(regexp = "WINNER|SCORE", message = "validation.scoreEntry.invalid")
        String scoreEntry
) {}
