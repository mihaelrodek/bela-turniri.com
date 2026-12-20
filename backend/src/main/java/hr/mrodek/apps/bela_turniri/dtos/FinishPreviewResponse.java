package hr.mrodek.apps.bela_turniri.dtos;

/**
 * The podium a finish would store right now ({@code GET …/finish-preview}):
 * pair names, null where a place is not decided.
 */
public record FinishPreviewResponse(String first, String second, String third) {
}
