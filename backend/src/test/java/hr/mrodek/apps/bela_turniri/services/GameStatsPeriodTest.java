package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.dtos.GameResultReportRequest;
import hr.mrodek.apps.bela_turniri.dtos.GameResultReportRequest.PlayerDto;
import hr.mrodek.apps.bela_turniri.dtos.GameStatsDto;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.ws.rs.BadRequestException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Statistics periods (GameStatsPeriod) and abandoned seats, against the real
 * database. Time is moved through GameStatsPeriod.setClock. Default config:
 * counting-since 2026-12-01, season-start 2027-01-01 00:00 Europe/Zagreb
 * (= 2026-12-31T23:00:00Z).
 */
@QuarkusTest
class GameStatsPeriodTest {

    private static final Instant SEASON_START = Instant.parse("2026-12-31T23:00:00Z");
    private static final Instant BEFORE_SEASON = Instant.parse("2026-12-15T12:00:00Z");
    private static final Instant AFTER_SEASON = Instant.parse("2027-02-01T12:00:00Z");

    @Inject GameStatsService service;
    @Inject GameStatsPeriod period;
    @Inject EntityManager em;

    private final String uid = "period-test-" + UUID.randomUUID();
    private final String leaver = "period-leaver-" + UUID.randomUUID();
    private final List<UUID> recorded = new ArrayList<>();

    private static PlayerDto human(int seat, String uid) {
        String team = seat % 2 == 0 ? "A" : "B";
        return new PlayerDto(seat, team, uid, false, false, "Ivan" + seat, uid == null ? "GUEST" : "PLAYER", null);
    }

    private static PlayerDto bot(int seat, Boolean abandoned) {
        String team = seat % 2 == 0 ? "A" : "B";
        return new PlayerDto(seat, team, null, true, false, "Bot" + seat, "BOT", abandoned);
    }

    private UUID record(Instant playedAt, String winner, UUID id, List<PlayerDto> players) {
        recorded.add(id);
        var body = new GameResultReportRequest(id.toString(), OffsetDateTime.ofInstant(playedAt, ZoneOffset.UTC),
                501, winner, 520, 300, 6, true, null, players);
        QuarkusTransaction.requiringNew().run(() -> service.record(body));
        return id;
    }

    /** A normal game: uid in seat 0 (team A), a guest on team B. */
    private void game(Instant playedAt, String winner) {
        record(playedAt, winner, UUID.randomUUID(),
                List.of(human(0, uid), human(1, null), bot(2, null), human(3, null)));
    }

    private void at(Instant now) {
        period.setClock(Clock.fixed(now, ZoneOffset.UTC));
    }

    @AfterEach
    void cleanUp() {
        period.setClock(null);
        QuarkusTransaction.requiringNew().run(() -> {
            for (UUID id : recorded) {
                em.createNativeQuery("delete from game_results where uuid = :id").setParameter("id", id).executeUpdate();
            }
        });
    }

    @Test
    void beforeSeasonEverythingCountsAndThereIsNoLegacy() {
        game(Instant.parse("2026-11-01T10:00:00Z"), "A");
        game(Instant.parse("2026-12-10T10:00:00Z"), "B");
        at(BEFORE_SEASON);

        GameStatsDto s = service.statsFor(uid);
        assertEquals(2, s.global().games());
        assertEquals(1, s.global().wins());
        assertNull(s.legacy());
        assertEquals("2026-12-01", s.since());
    }

    @Test
    void afterSeasonOnlyNewGamesCountAndOldOnesAreLegacy() {
        game(Instant.parse("2026-11-01T10:00:00Z"), "A");
        game(Instant.parse("2026-12-10T10:00:00Z"), "A");
        game(Instant.parse("2027-01-05T10:00:00Z"), "B");
        at(AFTER_SEASON);

        GameStatsDto s = service.statsFor(uid);
        assertEquals(1, s.global().games());
        assertEquals(0, s.global().wins());
        assertEquals("2027-01-01", s.since());
        assertNotNull(s.legacy());
        assertEquals("2026-12-31", s.legacy().until());
        assertEquals(2, s.legacy().global().games());
        assertEquals(2, s.legacy().global().wins());
        assertEquals(2, s.legacy().byTargetScore().get("501").games());
    }

    @Test
    void userWithoutOldGamesHasNoLegacy() {
        game(Instant.parse("2027-01-05T10:00:00Z"), "A");
        at(AFTER_SEASON);

        GameStatsDto s = service.statsFor(uid);
        assertEquals(1, s.global().games());
        assertNull(s.legacy());
    }

    @Test
    void detailsFollowTheCurrentPeriod() {
        game(Instant.parse("2026-12-10T10:00:00Z"), "A");
        game(Instant.parse("2027-01-05T10:00:00Z"), "B");
        game(Instant.parse("2027-01-06T10:00:00Z"), "B");

        at(BEFORE_SEASON);
        assertEquals(3, service.detailsFor(uid).vsHumans().games());

        at(AFTER_SEASON);
        var d = service.detailsFor(uid);
        assertEquals(2, d.vsHumans().games());
        assertEquals(0, d.vsHumans().wins());
        assertEquals(2, d.recentForm().size());
        assertNull(d.biggestWin(), "the only win is in the legacy period");
        assertEquals(2, d.activity().stream().mapToInt(a -> a.games()).sum());
    }

    @Test
    void gameExactlyAtTheBoundaryBelongsToTheNewPeriod() {
        game(SEASON_START, "A");
        game(SEASON_START.minusMillis(1), "A");
        at(AFTER_SEASON);

        GameStatsDto s = service.statsFor(uid);
        assertEquals(1, s.global().games());
        assertEquals(1, s.legacy().global().games());
    }

    @Test
    void abandonedSeatOnWinningTeamIsALossAndStayersGameStillCounts() {
        // team A wins; the leaver (seat 0, A) abandoned, a bot finished the seat.
        UUID id = UUID.randomUUID();
        var leaverSeat = new PlayerDto(0, "A", leaver, false, false, "Marko", "PLAYER", true);
        record(Instant.parse("2026-12-10T10:00:00Z"), "A", id,
                List.of(leaverSeat, human(1, null), human(2, uid), human(3, null)));
        at(BEFORE_SEASON);

        GameStatsDto l = service.statsFor(leaver);
        assertEquals(1, l.global().games());
        assertEquals(0, l.global().wins(), "abandoning is a loss");
        assertEquals(1, l.global().losses());

        Boolean won = (Boolean) em.createNativeQuery(
                        "select p.won from game_result_players p where p.uid = :u")
                .setParameter("u", leaver).getSingleResult();
        assertFalse(won);

        GameStatsDto stayer = service.statsFor(uid);
        assertEquals(1, stayer.global().games(), "the stayers' game is still a normal game");
        assertEquals(1, stayer.global().wins());
    }

    @Test
    void abandonedOnABotSeatIsRejected() {
        var body = new GameResultReportRequest(UUID.randomUUID().toString(),
                OffsetDateTime.now(), 501, "A", 520, 300, 6, true, null,
                List.of(human(0, uid), human(1, null), bot(2, true), human(3, null)));
        assertThrows(BadRequestException.class, () -> QuarkusTransaction.requiringNew().run(() -> service.record(body)));
    }

    @Test
    void replayedResultIdIsStillIdempotent() {
        UUID id = UUID.randomUUID();
        var leaverSeat = new PlayerDto(0, "A", leaver, false, false, "Marko", "PLAYER", true);
        var players = List.of(leaverSeat, human(1, null), human(2, uid), human(3, null));
        var body = new GameResultReportRequest(id.toString(), OffsetDateTime.now(), 501, "A", 520, 300, 6, true, null, players);
        recorded.add(id);
        assertTrue(QuarkusTransaction.requiringNew().call(() -> service.record(body)));
        assertFalse(QuarkusTransaction.requiringNew().call(() -> service.record(body)));
    }
}
