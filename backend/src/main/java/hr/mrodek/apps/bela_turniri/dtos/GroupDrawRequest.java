package hr.mrodek.apps.bela_turniri.dtos;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * Body of {@code POST /tournaments/{uuid}/rounds/groups} ("Potvrdi grupe",
 * 2026-12-12): which pair plays in which group. {@code groupNo} is 0-based
 * (A = 0) and must be below the tournament's {@code groupCount}. A pair in
 * play that is not listed keeps the group it already has. The rest is
 * checked in {@code RoundService#confirmGroups}.
 */
public record GroupDrawRequest(
        // `message` is an i18n bundle key (i18n/messages_*.properties).
        @Valid
        @Size(max = 2000, message = "validation.format.invalid")
        List<Assignment> assignments
) {
    public record Assignment(
            @NotNull(message = "validation.format.invalid")
            Long pairId,
            @NotNull(message = "validation.format.invalid")
            @Min(value = 0, message = "validation.format.invalid")
            Integer groupNo
    ) {}
}
