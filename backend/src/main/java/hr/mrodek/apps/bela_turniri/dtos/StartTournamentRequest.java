package hr.mrodek.apps.bela_turniri.dtos;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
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
        String scoreEntry,

        // 2026-12-12: "ROUNDS" (po kolima) or "GROUPS" (groups, then
        // knockout). Absent = the stored format. Applied only while no round
        // exists. groupCount / advancePerGroup are read with GROUPS only
        // (absent = 2 each); their limits against the pair count are checked
        // in TournamentLifecycleService.
        @Pattern(regexp = "ROUNDS|GROUPS", message = "validation.format.invalid")
        String format,
        @Min(value = 2, message = "validation.format.invalid")
        @Max(value = 16, message = "validation.format.invalid")
        Integer groupCount,
        @Min(value = 1, message = "validation.format.invalid")
        @Max(value = 8, message = "validation.format.invalid")
        Integer advancePerGroup,

        // 2026-12-19: the organiser confirmed (twice, on the page) that the
        // tournament starts although some pairs have no entry fee marked.
        // Absent / false = the old rule, 409 UNPAID_REQUIRED.
        Boolean allowUnpaid
) {
    /** The shape before {@code allowUnpaid} existed. */
    public StartTournamentRequest(String scoreEntry, String format, Integer groupCount, Integer advancePerGroup) {
        this(scoreEntry, format, groupCount, advancePerGroup, null);
    }
}
