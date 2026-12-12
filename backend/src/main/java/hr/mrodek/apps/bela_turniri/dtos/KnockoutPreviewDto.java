package hr.mrodek.apps.bela_turniri.dtos;

import java.util.List;

/**
 * {@code GET /tournaments/{uuid}/rounds/knockout-preview} ("po grupama",
 * 2026-12-12): what the organiser's bracket board starts from.
 *
 * @param qualifiers the pairs that go through, in seed order; {@code place}
 *                   is 0-based (0 = group winner), {@code groupNo} 0-based
 * @param pairs      the round one the system would draw, in bracket order;
 *                   {@code pair2Id == null} = a BYE
 */
public record KnockoutPreviewDto(List<Qualifier> qualifiers, List<DrawRoundRequest.KnockoutSeat> pairs) {
    public record Qualifier(Long pairId, String name, Integer groupNo, Integer place) {}
}
