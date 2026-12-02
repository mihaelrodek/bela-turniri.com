package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.enums.TournamentStatus;
import hr.mrodek.apps.bela_turniri.model.Pairs;
import hr.mrodek.apps.bela_turniri.model.Rounds;
import hr.mrodek.apps.bela_turniri.model.Tournaments;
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
import static org.junit.jupiter.api.Assertions.assertNull;

/**
 * {@link StaleTournamentJob}: a tournament whose start is more than a day old
 * and in which nothing has happened for a day is closed; one that is still
 * being played, or has not started yet, is left alone.
 */
@QuarkusTest
class StaleTournamentJobTest {

    @Inject EntityManager em;
    @Inject StaleTournamentJob job;

    private final List<Long> created = new ArrayList<>();
    private final OffsetDateTime now = OffsetDateTime.now();

    @AfterEach
    void cleanUp() {
        QuarkusTransaction.requiringNew().run(() -> created.forEach(id ->
                em.createNativeQuery("delete from tournaments where id = :id")
                        .setParameter("id", id).executeUpdate()));
    }

    /** A tournament starting {@code startHoursAgo} ago, every timestamp aged to {@code quietHours}. */
    private Long tournament(TournamentStatus status, int startHoursAgo, int quietHours, String... pairNames) {
        return QuarkusTransaction.requiringNew().call(() -> {
            Tournaments t = new Tournaments();
            t.setName("Stale " + UUID.randomUUID());
            t.setLocation("x");
            t.setStatus(status);
            t.setCreatedAt(now.minusDays(10));
            t.setStartAt(now.minusHours(startHoursAgo));
            em.persist(t);
            for (String name : pairNames) {
                Pairs p = new Pairs();
                p.setTournament(t);
                p.setName(name);
                p.setPaid(true);
                p.setEliminated(name.startsWith("x"));
                em.persist(p);
            }
            em.flush();
            // @UpdateTimestamp stamped "now" on everything: age it by hand.
            OffsetDateTime quiet = now.minusHours(quietHours);
            em.createNativeQuery("update tournaments set updated_at = :q where id = :id")
                    .setParameter("q", quiet).setParameter("id", t.getId()).executeUpdate();
            em.createNativeQuery("update pairs set updated_at = :q where tournament_id = :id")
                    .setParameter("q", quiet).setParameter("id", t.getId()).executeUpdate();
            created.add(t.getId());
            return t.getId();
        });
    }

    private Object[] statusAndWinner(Long id) {
        return QuarkusTransaction.requiringNew().call(() -> (Object[]) em.createNativeQuery(
                        "select status, winner_name from tournaments where id = :id")
                .setParameter("id", id).getSingleResult());
    }

    private void sweep() {
        QuarkusTransaction.requiringNew().run(() -> job.sweep(now));
    }

    @Test
    void announcedButNeverRunIsClosedWithoutAWinner() {
        Long id = tournament(TournamentStatus.DRAFT, 30, 30, "Ana & Ivo", "Pero & Mate");

        sweep();

        assertEquals("FINISHED", statusAndWinner(id)[0]);
        assertNull(statusAndWinner(id)[1], "a tournament that was never played has no winner");
    }

    @Test
    void abandonedBracketWithOnePairLeftCrownsIt() {
        Long id = tournament(TournamentStatus.STARTED, 40, 30, "Ana & Ivo", "x Pero & Mate");

        sweep();

        assertEquals("FINISHED", statusAndWinner(id)[0]);
        assertEquals("Ana & Ivo", statusAndWinner(id)[1]);
    }

    @Test
    void twoDayTournamentStillBeingPlayedIsLeftAlone() {
        // Started 40 h ago, but a match finished two hours ago (pairs touched).
        Long id = tournament(TournamentStatus.STARTED, 40, 2, "Ana & Ivo", "Pero & Mate");

        sweep();

        assertEquals("STARTED", statusAndWinner(id)[0]);
    }

    @Test
    void aRoundDrawnRecentlyAlsoCountsAsActivity() {
        Long id = tournament(TournamentStatus.STARTED, 40, 30, "Ana & Ivo", "Pero & Mate");
        QuarkusTransaction.requiringNew().run(() -> {
            Rounds r = new Rounds();
            r.setTournament(em.getReference(Tournaments.class, id));
            r.setNumber(1);
            em.persist(r); // created_at = now
        });

        sweep();

        assertEquals("STARTED", statusAndWinner(id)[0]);
    }

    @Test
    void lessThanADayPastTheStartIsLeftAlone() {
        Long id = tournament(TournamentStatus.DRAFT, 20, 30, "Ana & Ivo");

        sweep();

        assertEquals("DRAFT", statusAndWinner(id)[0]);
    }
}
