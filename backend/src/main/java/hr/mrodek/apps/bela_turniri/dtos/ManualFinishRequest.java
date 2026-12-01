package hr.mrodek.apps.bela_turniri.dtos;

/**
 * Body of {@code POST /tournaments/{uuid}/finish-manual} — the organiser
 * closing a tournament by hand.
 *
 * @param winnerPairId the pair to crown, or null to finish without a winner
 *                     (a tournament that was played on paper, or called off
 *                     after it was announced)
 */
public record ManualFinishRequest(Long winnerPairId) {}
