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
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * Against the real database (the JPQL behind NORMAL_GAME only runs there):
 * a game against people and a game against demo people are both normal games,
 * a game against bots is practice (owner, 2026-10-28).
 */
@QuarkusTest
class GameStatsNormalGamesTest {

    @Inject GameStatsService service;
    @Inject EntityManager em;

    private final String uid = "stats-normal-test-" + UUID.randomUUID();
    private final List<UUID> recorded = new ArrayList<>();

    private static PlayerDto seat(int seat, String kind, String uid) {
        String team = seat % 2 == 0 ? "A" : "B";
        boolean bot = kind.equals("BOT") || kind.equals("DEMO");
        return new PlayerDto(seat, team, uid, bot, kind.equals("GUEST"), kind + seat, kind, null);
    }

    private void record(boolean eligible, String winner, int scoreA, int scoreB, int deals, String opponentKind, String partnerKind) {
        UUID id = UUID.randomUUID();
        recorded.add(id);
        var body = new GameResultReportRequest(id.toString(), OffsetDateTime.now(), 501, winner, scoreA, scoreB, deals,
                eligible, null,
                List.of(seat(0, "PLAYER", uid), seat(1, opponentKind, null), seat(2, partnerKind, null), seat(3, opponentKind, null)));
        QuarkusTransaction.requiringNew().run(() -> service.record(body));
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
    void demoOpponentsCountAsPeopleBotsAreSeparate() {
        record(true, "A", 520, 300, 6, "GUEST", "BOT");    // people: win
        record(false, "A", 540, 120, 5, "DEMO", "BOT");    // demo people: normal win (Node sends eligible=false)
        record(false, "B", 200, 505, 7, "BOT", "BOT");     // real bots: practice loss

        GameStatsDetailsDto d = service.detailsFor(uid);
        assertEquals(2, d.vsHumans().games());
        assertEquals(2, d.vsHumans().wins());
        assertEquals(1, d.vsBots().games());
        assertEquals(0, d.vsBots().wins());
        assertEquals(2, d.currentStreak());
        assertEquals(2, d.recentForm().size());
        assertEquals(11, d.dealsPlayed(), "bot game's 7 deals are left out");
        assertEquals(420, d.biggestWin().margin(), "the demo game is the biggest win");
        assertEquals(2, d.activity().stream().mapToInt(GameStatsDetailsDto.ActivityDay::games).sum());

        GameStatsDto stats = service.statsFor(uid);
        assertEquals(2, stats.global().games(), "the ranked record counts the demo game, not the bot game");
    }
}
