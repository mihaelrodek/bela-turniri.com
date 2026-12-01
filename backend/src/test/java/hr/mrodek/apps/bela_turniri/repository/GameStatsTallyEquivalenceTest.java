package hr.mrodek.apps.bela_turniri.repository;

import hr.mrodek.apps.bela_turniri.model.GameResult;
import hr.mrodek.apps.bela_turniri.model.GameResultPlayer;
import hr.mrodek.apps.bela_turniri.repository.GameResultPlayerRepository.TargetScoreTally;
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
 * {@code tallyByTargetScore} moved from JPQL (NORMAL_GAME, two correlated
 * EXISTS) to a native grouped semi-join (2026-11-11). This pins the exact
 * tally over every eligibility case and runs the old JPQL as an oracle on the
 * same rows. Lives in the repository package because NORMAL_GAME is
 * package-private. Needs the docker-compose Postgres.
 */
@QuarkusTest
class GameStatsTallyEquivalenceTest {

    @Inject GameResultPlayerRepository repo;
    @Inject EntityManager em;

    private final String me = "tally-eq-me-" + UUID.randomUUID();
    private final String other = "tally-eq-other-" + UUID.randomUUID();
    private final String stranger = "tally-eq-stranger-" + UUID.randomUUID();
    private final List<UUID> created = new ArrayList<>();

    /** One seat: team, uid (null for non-accounts), is_bot, player_kind. */
    private record S(String team, String uid, boolean bot, String kind) {}

    private static S person(String team, String uid) { return new S(team, uid, false, "PLAYER"); }
    private static S guest(String team) { return new S(team, null, false, "GUEST"); }
    private static S bot(String team) { return new S(team, null, true, "BOT"); }
    private static S demo(String team) { return new S(team, null, true, "DEMO"); }

    private void game(int target, Boolean eligible, String winner, S... seats) {
        UUID id = UUID.randomUUID();
        created.add(id);
        QuarkusTransaction.requiringNew().run(() -> {
            GameResult g = new GameResult();
            g.setUuid(id);
            g.setPlayedAt(OffsetDateTime.now());
            g.setTargetScore((short) target);
            g.setWinnerTeam(winner);
            g.setScoreA(winner.equals("A") ? 520 : 300);
            g.setScoreB(winner.equals("A") ? 300 : 520);
            g.setDealsCount((short) 5);
            g.setEligible(eligible);
            for (int i = 0; i < seats.length; i++) {
                GameResultPlayer p = new GameResultPlayer();
                p.setGameResult(g);
                p.setSeat((short) i);
                p.setTeam(seats[i].team());
                p.setUid(seats[i].uid());
                p.setBot(seats[i].bot());
                p.setWon(seats[i].team().equals(winner));
                p.setPlayerName(seats[i].kind() + i);
                p.setPlayerKind(seats[i].kind());
                g.getPlayers().add(p);
            }
            em.persist(g);
        });
    }

    @AfterEach
    void cleanUp() {
        QuarkusTransaction.requiringNew().run(() -> {
            for (UUID id : created) {
                em.createNativeQuery("delete from game_results where uuid = :id").setParameter("id", id).executeUpdate();
            }
        });
    }

    /** The pre-2026-11-11 query, verbatim, with NORMAL_GAME inlined from the repository constant. */
    private List<TargetScoreTally> oracle(String uid) {
        String jpql = """
                select g.targetScore,
                       count(p),
                       sum(case when p.won = true then 1 else 0 end)
                from GameResultPlayer p
                join p.gameResult g
                where p.uid = :uid
                  and\s""" + GameResultPlayerRepository.NORMAL_GAME + """

                group by g.targetScore
                order by g.targetScore
                """;
        return QuarkusTransaction.requiringNew().call(() -> {
            List<Object[]> rows = em.createQuery(jpql, Object[].class).setParameter("uid", uid).getResultList();
            List<TargetScoreTally> out = new ArrayList<>();
            for (Object[] r : rows) {
                out.add(new TargetScoreTally(((Number) r[0]).intValue(), ((Number) r[1]).longValue(),
                        r[2] == null ? 0L : ((Number) r[2]).longValue()));
            }
            return out;
        });
    }

    private List<TargetScoreTally> actual(String uid) {
        return QuarkusTransaction.requiringNew().call(() -> repo.tallyByTargetScore(uid));
    }

    @Test
    void nativeTallyMatchesTheOldJpqlOnEveryEligibilityCase() {
        // me is always seat 0 / team A unless stated, so winner "A" = a win for me.
        // --- count ---
        game(501, true, "A", person("A", me), person("B", other), guest("A"), bot("B"));          // eligible, win
        game(501, false, "B", person("A", me), person("B", other), bot("A"), bot("B"));          // not eligible but humans on BOTH teams, loss
        game(1001, false, "A", person("A", me), demo("B"), bot("A"), demo("B"));                 // DEMO on the other team, win
        game(1001, false, "B", person("A", me), demo("A"), demo("B"), demo("B"));                // DEMO on both teams, loss
        game(163, true, "B", person("A", me), bot("B"), bot("A"), bot("B"));                     // eligible even against bots, loss
        // --- excluded ---
        game(1001, false, "A", person("A", me), bot("B"), bot("A"), bot("B"));                   // people only on team A
        game(501, false, "B", bot("A"), person("B", me), bot("A"), bot("B"));                    // people only on team B (me)
        game(501, false, "A", person("A", me), demo("A"), bot("B"), bot("B"));                   // demo only on my own team
        game(501, null, "A", person("A", me), person("B", other), guest("A"), guest("B"));       // NULL verdict never counts
        game(1001, null, "A", person("A", me), demo("B"), bot("A"), bot("B"));                   // NULL verdict + demo: still excluded
        // --- other accounts' rows must not leak into me ---
        game(701, true, "A", person("A", other), person("B", stranger), bot("A"), bot("B"));     // game without me
        game(501, true, "B", person("A", stranger), person("B", other), bot("A"), bot("B"));     // game without me, same target

        List<TargetScoreTally> expected = List.of(
                new TargetScoreTally(163, 1, 0),
                new TargetScoreTally(501, 2, 1),
                new TargetScoreTally(1001, 2, 1));
        assertEquals(expected, actual(me), "exact per-target tally");
        assertEquals(oracle(me), actual(me), "native query equals the old JPQL");

        // the other accounts share games with me and have their own rows
        // other: g1 loss? other is on B in g1 (winner A) = loss, g2 (winner B) win, null game excluded,
        // 701 win (team A, winner A), last game: other on B, winner B = win
        List<TargetScoreTally> otherExpected = List.of(
                new TargetScoreTally(501, 3, 2),
                new TargetScoreTally(701, 1, 1));
        assertEquals(otherExpected, actual(other));
        assertEquals(oracle(other), actual(other));

        assertEquals(oracle(stranger), actual(stranger));
        assertEquals(List.of(), actual("tally-eq-nobody-" + UUID.randomUUID()));
    }
}
