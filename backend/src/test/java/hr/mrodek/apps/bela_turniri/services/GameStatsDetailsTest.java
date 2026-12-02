package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.dtos.GameResultReportRequest;
import hr.mrodek.apps.bela_turniri.dtos.GameResultReportRequest.PlayerDto;
import hr.mrodek.apps.bela_turniri.dtos.GameStatsDetailsDto;
import hr.mrodek.apps.bela_turniri.dtos.GameStatsDto;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

/**
 * {@link GameStatsService#detailsFor} against the real database. Until
 * 2026-11-10 this was a pure test of an in-memory fold; the fold now runs in
 * SQL ({@code GameResultPlayerRepository.detailsSummary}), so the same
 * scenarios are recorded as real games and read back.
 */
@QuarkusTest
class GameStatsDetailsTest {

    @Inject GameStatsService service;
    @Inject EntityManager em;

    private final String uid = "stats-details-test-" + UUID.randomUUID();
    private final List<UUID> recorded = new ArrayList<>();

    /** Seat 0 is the account under test (team A); a normal game has guests elsewhere, a bot game bots. */
    private UUID game(int daysAgo, boolean normal, boolean won, int ours, int theirs) {
        UUID id = UUID.randomUUID();
        recorded.add(id);
        String other = normal ? "GUEST" : "BOT";
        OffsetDateTime at = OffsetDateTime.now(ZoneOffset.UTC).minusDays(daysAgo).withHour(12);
        var body = new GameResultReportRequest(id.toString(), at, 501, won ? "A" : "B", ours, theirs, 5,
                normal, null,
                List.of(seat(0, "PLAYER", uid), seat(1, other), seat(2, other), seat(3, other)));
        QuarkusTransaction.requiringNew().run(() -> service.record(body));
        return id;
    }

    private static PlayerDto seat(int seat, String kind) {
        return seat(seat, kind, null);
    }

    private static PlayerDto seat(int seat, String kind, String uid) {
        String team = seat % 2 == 0 ? "A" : "B";
        boolean bot = kind.equals("BOT") || kind.equals("DEMO");
        return new PlayerDto(seat, team, uid, bot, kind.equals("GUEST"), kind + seat, kind, null);
    }

    @AfterEach
    void cleanUp() {
        QuarkusTransaction.requiringNew().run(() -> {
            for (UUID id : recorded) {
                em.createNativeQuery("delete from game_results where uuid = :id").setParameter("id", id).executeUpdate();
            }
        });
    }

    @Test
    void splitsBotsFromRankedAndCountsStreaks() {
        game(400, true, false, 100, 501); // normal loss 400 days ago: still in the activity history
        game(10, true, true, 520, 300);   // W
        game(9, true, true, 510, 480);    // W  -> run 2
        game(8, false, true, 600, 100);   // bot game: ignored by streaks and biggest win
        game(7, true, false, 400, 505);   // L  -> run resets
        game(6, true, true, 505, 450);    // W
        game(5, true, true, 502, 490);    // W
        game(4, true, true, 530, 200);    // W  -> run 3, biggest ranked margin 330

        GameStatsDetailsDto d = service.detailsFor(uid);

        assertEquals(7, d.vsHumans().games());
        assertEquals(5, d.vsHumans().wins());
        assertEquals(1, d.vsBots().games(), "only the real-bot game");
        assertEquals(1, d.vsBots().wins());
        assertEquals(3, d.currentStreak());
        assertEquals(3, d.bestStreak());
        assertNotNull(d.biggestWin());
        assertEquals(330, d.biggestWin().margin());
        assertEquals(7, d.recentForm().size());
        assertTrue(d.recentForm().get(0).won(), "newest first");
        assertFalse(d.recentForm().get(3).won());
        // Bot games count for nothing but vsBots (owner, 2026-10-28)
        assertEquals(7 * 5, d.dealsPlayed());
        // Whole history, normal games only: seven days, the 400-day-old one first
        assertEquals(7, d.activity().size());
        assertEquals(7, d.activity().stream().mapToInt(GameStatsDetailsDto.ActivityDay::games).sum());
        assertTrue(d.activity().get(0).date().isBefore(d.activity().get(6).date()), "oldest first");
    }

    @Test
    void emptyAccount() {
        GameStatsDetailsDto d = service.detailsFor(uid);
        assertEquals(0, d.vsHumans().games());
        assertEquals(0, d.vsBots().games());
        assertEquals(0, d.currentStreak());
        assertEquals(0, d.bestStreak());
        assertEquals(0, d.dealsPlayed());
        assertNull(d.biggestWin());
        assertTrue(d.recentForm().isEmpty());
        assertTrue(d.activity().isEmpty());
    }

    @Test
    void recentFormIsCappedAtTen() {
        for (int i = 15; i >= 1; i--) game(i, true, i % 2 == 0, 501, 400);
        GameStatsDetailsDto d = service.detailsFor(uid);
        assertEquals(10, d.recentForm().size());
        assertEquals(1, d.bestStreak());
        assertEquals(0, d.currentStreak(), "the newest game (1 day ago) is a loss");
    }

    @Test
    void biggestWinTieGoesToTheOlderGame() {
        game(3, true, true, 600, 400);
        game(2, true, true, 700, 500);
        GameStatsDetailsDto d = service.detailsFor(uid);
        assertEquals(200, d.biggestWin().margin());
        assertEquals(600, d.biggestWin().ourScore(), "equal margins: the first one reached stands");
    }

    /** A NULL verdict is a game nobody vouched for: never a normal game, even with people on both teams. */
    @Test
    void nullEligibleNeverCountsAsNormal() {
        UUID id = game(1, true, true, 520, 300);
        QuarkusTransaction.requiringNew().run(() ->
                em.createNativeQuery("update game_results set eligible = null where uuid = :id")
                        .setParameter("id", id).executeUpdate());

        GameStatsDetailsDto d = service.detailsFor(uid);
        assertEquals(0, d.vsHumans().games());
        assertEquals(1, d.vsBots().games(), "like every non-normal game it stays in the other bucket");
        assertEquals(0, d.currentStreak());
        assertTrue(d.activity().isEmpty());

        GameStatsDto stats = service.statsFor(uid);
        assertEquals(0, stats.global().games(), "the record agrees with the details");
    }
}
