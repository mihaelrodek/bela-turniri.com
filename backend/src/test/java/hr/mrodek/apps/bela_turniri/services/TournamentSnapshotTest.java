package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.enums.MatchStatus;
import hr.mrodek.apps.bela_turniri.enums.RoundStatus;
import hr.mrodek.apps.bela_turniri.enums.TournamentStatus;
import hr.mrodek.apps.bela_turniri.model.Matches;
import hr.mrodek.apps.bela_turniri.model.Pairs;
import hr.mrodek.apps.bela_turniri.model.Rounds;
import hr.mrodek.apps.bela_turniri.model.Tournaments;
import hr.mrodek.apps.bela_turniri.repository.MatchesRepository;
import hr.mrodek.apps.bela_turniri.repository.PairsRepository;
import hr.mrodek.apps.bela_turniri.repository.RoundsRepository;
import hr.mrodek.apps.bela_turniri.repository.TournamentSnapshotRepository;
import hr.mrodek.apps.bela_turniri.repository.TournamentsRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.time.OffsetDateTime;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** A reset keeps a full copy of what it deletes. */
@QuarkusTest
class TournamentSnapshotTest {

    @Inject TournamentsRepository tournamentsRepo;
    @Inject PairsRepository pairsRepo;
    @Inject RoundsRepository roundsRepo;
    @Inject MatchesRepository matchesRepo;
    @Inject TournamentSnapshotRepository snapshotRepo;
    @Inject TournamentLifecycleService lifecycle;
    @Inject RoundService roundService;

    private Long tournamentId;

    @AfterEach
    void cleanUp() {
        if (tournamentId == null) return;
        QuarkusTransaction.requiringNew().run(() -> {
            snapshotRepo.delete("tournamentId", tournamentId);
            Tournaments t = tournamentsRepo.findById(tournamentId);
            if (t != null) {
                matchesRepo.deleteByTournament(t);
                roundsRepo.deleteByTournament(t);
                pairsRepo.delete("tournament", t);
                tournamentsRepo.delete(t);
            }
        });
    }

    @Test
    void resetStoresTheFinishedTournamentBeforeWipingIt() {
        String suffix = UUID.randomUUID().toString();
        tournamentId = QuarkusTransaction.requiringNew().call(() -> {
            Tournaments t = new Tournaments();
            t.setUuid(UUID.randomUUID());
            t.setName("Snapshot " + suffix);
            t.setStartAt(OffsetDateTime.now().minusHours(3));
            t.setStatus(TournamentStatus.FINISHED);
            t.setWinnerName("Ana i Iva " + suffix);
            tournamentsRepo.persist(t);

            Pairs a = pair(t, "Ana i Iva " + suffix);
            Pairs b = pair(t, "Marko i Luka " + suffix);
            a.setWins(1);
            b.setLosses(1);
            b.setEliminated(true);

            Rounds r = new Rounds();
            r.setTournament(t);
            r.setNumber(1);
            r.setStatus(RoundStatus.COMPLETED);
            r.setCreatedAt(OffsetDateTime.now());
            roundsRepo.persist(r);

            Matches m = new Matches();
            m.setTournament(t);
            m.setRound(r);
            m.setTableNo(1);
            m.setPair1(a);
            m.setPair2(b);
            m.setScore1(2);
            m.setScore2(1);
            m.setWinnerPair(a);
            m.setStatus(MatchStatus.FINISHED);
            matchesRepo.persist(m);
            return t.getId();
        });

        QuarkusTransaction.requiringNew().run(() -> lifecycle.reset(tournamentsRepo.findById(tournamentId)));

        QuarkusTransaction.requiringNew().run(() -> {
            assertTrue(roundsRepo.findByTournament_Id(tournamentId).isEmpty(), "the reset itself still wipes the rounds");
            var snaps = snapshotRepo.findByTournamentId(tournamentId);
            assertEquals(1, snaps.size());
            var s = snaps.get(0);
            assertEquals(TournamentSnapshotService.TOURNAMENT_RESET, s.getReason());
            var p = s.getPayload();
            assertEquals("FINISHED", p.get("tournament").get("status").asText());
            assertEquals("Ana i Iva " + suffix, p.get("tournament").get("winnerName").asText());
            assertEquals(2, p.get("pairs").size());
            var match = p.get("rounds").get(0).get("matches").get(0);
            assertEquals(2, match.get("score1").asInt());
            assertEquals(1, match.get("score2").asInt());
            assertEquals("Ana i Iva " + suffix, match.get("winnerName").asText());
        });

        // Nothing played left → a second reset has nothing to keep.
        QuarkusTransaction.requiringNew().run(() -> lifecycle.reset(tournamentsRepo.findById(tournamentId)));
        QuarkusTransaction.requiringNew().run(() ->
                assertEquals(1, snapshotRepo.findByTournamentId(tournamentId).size()));
    }

    /**
     * The snapshot loads every match of the tournament; the round reset then
     * removes the round those matches point at. Regression (2026-12-06): the
     * flush threw TransientPropertyValueException and the reset was refused.
     */
    @Test
    void roundResetWorksAfterTheSnapshotLoadedItsMatches() {
        String suffix = UUID.randomUUID().toString();
        UUID uuid = UUID.randomUUID();
        Long[] roundId = new Long[1];
        tournamentId = QuarkusTransaction.requiringNew().call(() -> {
            Tournaments t = new Tournaments();
            t.setUuid(uuid);
            t.setName("Snapshot runda " + suffix);
            t.setStartAt(OffsetDateTime.now().minusHours(3));
            t.setStatus(TournamentStatus.STARTED);
            tournamentsRepo.persist(t);

            Pairs a = pair(t, "Ana i Iva " + suffix);
            Pairs b = pair(t, "Marko i Luka " + suffix);
            a.setWins(1);
            b.setLosses(1);
            b.setEliminated(true);

            Rounds r = new Rounds();
            r.setTournament(t);
            r.setNumber(1);
            r.setStatus(RoundStatus.COMPLETED);
            r.setCreatedAt(OffsetDateTime.now());
            roundsRepo.persist(r);
            roundId[0] = r.getId();

            Matches m = new Matches();
            m.setTournament(t);
            m.setRound(r);
            m.setTableNo(1);
            m.setPair1(a);
            m.setPair2(b);
            m.setScore1(2);
            m.setScore2(1);
            m.setWinnerPair(a);
            m.setStatus(MatchStatus.FINISHED);
            matchesRepo.persist(m);
            return t.getId();
        });

        roundService.hardResetRound(uuid.toString(), roundId[0]);

        QuarkusTransaction.requiringNew().run(() -> {
            assertTrue(roundsRepo.findByTournament_Id(tournamentId).isEmpty(), "the round is gone");
            assertTrue(matchesRepo.findByTournament_Id(tournamentId).isEmpty(), "and so are its matches");
            var snaps = snapshotRepo.findByTournamentId(tournamentId);
            assertEquals(1, snaps.size());
            assertEquals(TournamentSnapshotService.ROUND_RESET, snaps.get(0).getReason());
            for (Pairs p : pairsRepo.findByTournament_Id(tournamentId)) {
                assertEquals(0, p.getWins());
                assertEquals(0, p.getLosses());
            }
        });
    }

    private Pairs pair(Tournaments t, String name) {
        Pairs p = new Pairs();
        p.setTournament(t);
        p.setName(name);
        p.setPaid(true);
        pairsRepo.persist(p);
        return p;
    }
}
