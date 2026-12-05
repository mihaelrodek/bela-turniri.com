package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.enums.MatchStatus;
import hr.mrodek.apps.bela_turniri.enums.RoundStatus;
import hr.mrodek.apps.bela_turniri.enums.ScoreEntryMode;
import hr.mrodek.apps.bela_turniri.enums.TournamentStatus;
import hr.mrodek.apps.bela_turniri.model.Matches;
import hr.mrodek.apps.bela_turniri.model.Pairs;
import hr.mrodek.apps.bela_turniri.model.Rounds;
import hr.mrodek.apps.bela_turniri.model.Tournaments;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.restassured.http.ContentType;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.OffsetDateTime;
import java.util.UUID;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Winner-only result entry (2026-12-05): {@code tournaments.score_entry},
 * the optional {@code PUT …/start} body, {@code PATCH …/score-entry}, the
 * {@code winnerOnly}/{@code winnerPairId} fields of the match save and the
 * override, and {@code finishRound} accepting a match with a winner and no
 * scores.
 *
 * <p>Fixture: a DRAFT tournament with two paid pairs A and B, one round
 * (IN_PROGRESS) with one match A vs B. Runs against the docker-compose
 * Postgres; deleting the tournament cascades to rounds, matches and pairs.
 */
@QuarkusTest
class WinnerOnlyScoreEntryTest {

    private final String suffix = UUID.randomUUID().toString();
    private final String organiserUid = "winneronly-org-" + suffix;

    @Inject EntityManager em;

    private Long tournamentId;
    private String tournamentUuid;
    private Long roundId;
    private Long matchId;
    private Long pairAId;
    private Long pairBId;

    @BeforeEach
    void setUp() {
        RoundHasDrinksTest.SwitchableUser me = new RoundHasDrinksTest.SwitchableUser();
        me.uid = organiserUid;
        QuarkusMock.installMockForType(me, CurrentUser.class);

        QuarkusTransaction.requiringNew().run(() -> {
            Tournaments t = new Tournaments();
            t.setName("WinnerOnly " + suffix);
            t.setLocation("x");
            t.setStatus(TournamentStatus.DRAFT);
            t.setCreatedByUid(organiserUid);
            t.setCreatedAt(OffsetDateTime.now());
            t.setStartAt(OffsetDateTime.now().plusDays(1));
            em.persist(t);

            Pairs a = pair(t, "Ana & Ivo");
            Pairs b = pair(t, "Pero & Mate");

            Rounds r = new Rounds();
            r.setTournament(t);
            r.setNumber(1);
            r.setStatus(RoundStatus.IN_PROGRESS);
            em.persist(r);

            Matches m = new Matches();
            m.setTournament(t);
            m.setRound(r);
            m.setTableNo(1);
            m.setPair1(a);
            m.setPair2(b);
            m.setStatus(MatchStatus.SCHEDULED);
            em.persist(m);
            em.flush();

            tournamentId = t.getId();
            tournamentUuid = t.getUuid().toString();
            roundId = r.getId();
            matchId = m.getId();
            pairAId = a.getId();
            pairBId = b.getId();
        });
    }

    @AfterEach
    void cleanUp() {
        QuarkusTransaction.requiringNew().run(() ->
                em.createNativeQuery("delete from tournaments where id = :id")
                        .setParameter("id", tournamentId).executeUpdate());
    }

    /* ---------- migration + default ---------- */

    @Test
    void changesetAddedANotNullColumnDefaultingToWinner() {
        Object[] row = (Object[]) em.createNativeQuery("""
                select is_nullable, column_default from information_schema.columns
                where table_name = 'tournaments' and column_name = 'score_entry'
                """).getSingleResult();
        assertEquals("NO", row[0], "score_entry must be NOT NULL");
        assertTrue(String.valueOf(row[1]).contains("WINNER"), "default is " + row[1]);
    }

    @Test
    void newTournamentDefaultsToWinnerAndDetailsCarryIt() {
        assertEquals(ScoreEntryMode.WINNER, mode());
        given().when().get("/tournaments/" + tournamentUuid)
                .then().statusCode(200)
                .body("scoreEntry", is("WINNER"));
    }

    /* ---------- start ---------- */

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void startWithoutBodyKeepsTheStoredMode() {
        setMode(ScoreEntryMode.SCORE);
        given().when().put("/tournaments/" + tournamentUuid + "/start")
                .then().statusCode(200)
                .body("status", is("STARTED"))
                .body("scoreEntry", is("SCORE"));
        assertEquals(ScoreEntryMode.SCORE, mode());
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void startWithBodyStoresTheChosenMode() {
        given().contentType(ContentType.JSON).body("{\"scoreEntry\":\"SCORE\"}")
                .when().put("/tournaments/" + tournamentUuid + "/start")
                .then().statusCode(200)
                .body("scoreEntry", is("SCORE"));
        assertEquals(ScoreEntryMode.SCORE, mode());
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void startWithAnInvalidModeIs400AndDoesNotStart() {
        given().contentType(ContentType.JSON).body("{\"scoreEntry\":\"POINTS\"}")
                .when().put("/tournaments/" + tournamentUuid + "/start")
                .then().statusCode(400);
        assertEquals(TournamentStatus.DRAFT, status());
    }

    /* ---------- PATCH score-entry ---------- */

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void patchSwitchesModeMidTournamentWithoutTouchingMatches() {
        setStatus(TournamentStatus.STARTED);
        saveScore(2, 1);

        given().contentType(ContentType.JSON).body("{\"scoreEntry\":\"WINNER\"}")
                .when().patch("/tournaments/" + tournamentUuid + "/score-entry")
                .then().statusCode(200)
                .body("scoreEntry", is("WINNER"));

        Matches m = match();
        assertEquals(2, m.getScore1(), "a mode switch must never rewrite a stored score");
        assertEquals(1, m.getScore2());
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void patchOnAFinishedTournamentIs409() {
        setStatus(TournamentStatus.FINISHED);
        given().contentType(ContentType.JSON).body("{\"scoreEntry\":\"SCORE\"}")
                .when().patch("/tournaments/" + tournamentUuid + "/score-entry")
                .then().statusCode(409);
        assertEquals(ScoreEntryMode.WINNER, mode());
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void patchWithAnInvalidOrMissingModeIs400() {
        given().contentType(ContentType.JSON).body("{\"scoreEntry\":\"winner\"}")
                .when().patch("/tournaments/" + tournamentUuid + "/score-entry")
                .then().statusCode(400);
        given().contentType(ContentType.JSON).body("{}")
                .when().patch("/tournaments/" + tournamentUuid + "/score-entry")
                .then().statusCode(400);
    }

    /* ---------- winner-only match save ---------- */

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void winnerOnlySaveFinishesWithNullScoresAndCreditsStats() {
        setStatus(TournamentStatus.STARTED);

        given().contentType(ContentType.JSON)
                .body("{\"score1\":2,\"score2\":0,\"winnerOnly\":true,\"winnerPairId\":" + pairBId + "}")
                .when().put(matchPath())
                .then().statusCode(200)
                .body("status", is("FINISHED"))
                .body("winnerPairId", is(pairBId.intValue()))
                .body("score1", nullValue())
                .body("score2", nullValue());

        Pairs a = pair(pairAId);
        Pairs b = pair(pairBId);
        assertEquals(1, b.getWins());
        assertEquals(0, b.getLosses());
        assertEquals(1, a.getLosses());
        assertTrue(a.isEliminated());
        assertEquals(RoundStatus.COMPLETED, roundStatus(), "the only match decided → round auto-completes");
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void winnerOnlyFlipRevertsThePreviousResult() {
        setStatus(TournamentStatus.STARTED);
        saveScore(2, 1); // A wins with a score

        markWinner(pairBId);

        Pairs a = pair(pairAId);
        Pairs b = pair(pairBId);
        assertEquals(0, a.getWins());
        assertEquals(1, a.getLosses());
        assertTrue(a.isEliminated());
        assertEquals(1, b.getWins());
        assertEquals(0, b.getLosses());
        assertFalse(b.isEliminated(), "the old loser must be reinstated");
        assertNull(match().getScore1(), "winner-only drops the old score");
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void winnerOnlyWithNullWinnerClearsTheResult() {
        setStatus(TournamentStatus.STARTED);
        markWinner(pairAId);

        given().contentType(ContentType.JSON).body("{\"winnerOnly\":true,\"winnerPairId\":null}")
                .when().put(matchPath())
                .then().statusCode(200)
                .body("status", is("SCHEDULED"))
                .body("winnerPairId", nullValue());

        Pairs a = pair(pairAId);
        Pairs b = pair(pairBId);
        assertEquals(0, a.getWins());
        assertEquals(0, b.getLosses());
        assertFalse(b.isEliminated());
        assertEquals(RoundStatus.IN_PROGRESS, roundStatus(), "clearing the result reopens the round");
    }

    /** A finished score wiped (or tied) afterwards must take its win/loss back. */
    @Test
    @TestSecurity(user = "organiser", roles = {})
    void clearingAFinishedScoreRevertsItsStats() {
        setStatus(TournamentStatus.STARTED);
        saveScore(2, 1);
        assertEquals(1, pair(pairBId).getLosses());

        given().contentType(ContentType.JSON).body("{\"score1\":1,\"score2\":1}")
                .when().put(matchPath())
                .then().statusCode(200)
                .body("status", is("SCHEDULED"))
                .body("winnerPairId", nullValue());

        Pairs a = pair(pairAId);
        Pairs b = pair(pairBId);
        assertEquals(0, a.getWins());
        assertEquals(0, b.getLosses());
        assertFalse(b.isEliminated());
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void winnerOnlyRejectsAPairFromAnotherTable() {
        setStatus(TournamentStatus.STARTED);
        given().contentType(ContentType.JSON)
                .body("{\"winnerOnly\":true,\"winnerPairId\":" + (pairBId + 1_000_000) + "}")
                .when().put(matchPath())
                .then().statusCode(400);
        assertEquals(MatchStatus.SCHEDULED, match().getStatus());
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void winnerOnlyIsIdempotentUnderTheSameClientOpId() {
        setStatus(TournamentStatus.STARTED);
        String op = UUID.randomUUID().toString();
        for (int i = 0; i < 2; i++) {
            given().contentType(ContentType.JSON).header("X-Client-Op-Id", op)
                    .body("{\"winnerOnly\":true,\"winnerPairId\":" + pairAId + "}")
                    .when().put(matchPath())
                    .then().statusCode(200)
                    .body("winnerPairId", is(pairAId.intValue()));
        }
        assertEquals(1, pair(pairAId).getWins(), "a replayed op must not double-apply");
    }

    /* ---------- finish round + override ---------- */

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void finishRoundAcceptsAWinnerOnlyMatch() {
        setStatus(TournamentStatus.STARTED);
        markWinner(pairAId);
        reopenRound();

        given().contentType(ContentType.JSON)
                .when().put("/tournaments/" + tournamentUuid + "/rounds/" + roundId + "/finish")
                .then().statusCode(200)
                .body("status", is("COMPLETED"));
        assertEquals(1, pair(pairAId).getWins(), "finishRound must not credit the win twice");
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void finishRoundStillRefusesAnUndecidedMatch() {
        setStatus(TournamentStatus.STARTED);
        given().contentType(ContentType.JSON)
                .when().put("/tournaments/" + tournamentUuid + "/rounds/" + roundId + "/finish")
                .then().statusCode(409);
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void overrideWinnerOnlyNeedsAWinnerAndRecomputes() {
        setStatus(TournamentStatus.STARTED);
        saveScore(2, 1); // A wins, round completes

        given().contentType(ContentType.JSON).body("{\"winnerOnly\":true}")
                .when().patch(matchPath() + "/override-score")
                .then().statusCode(400);

        given().contentType(ContentType.JSON)
                .body("{\"winnerOnly\":true,\"winnerPairId\":" + pairBId + "}")
                .when().patch(matchPath() + "/override-score")
                .then().statusCode(200)
                .body("status", is("COMPLETED"));

        Matches m = match();
        assertNull(m.getScore1());
        assertNull(m.getScore2());
        assertEquals(pairBId, m.getWinnerPair().getId());
        assertEquals(1, pair(pairBId).getWins());
        assertEquals(0, pair(pairAId).getWins());
        assertEquals(1, pair(pairAId).getLosses());
    }

    /* ---------- helpers ---------- */

    private String matchPath() {
        return "/tournaments/" + tournamentUuid + "/rounds/" + roundId + "/matches/" + matchId;
    }

    private void saveScore(int s1, int s2) {
        given().contentType(ContentType.JSON).body("{\"score1\":" + s1 + ",\"score2\":" + s2 + "}")
                .when().put(matchPath())
                .then().statusCode(200);
    }

    private void markWinner(Long pairId) {
        given().contentType(ContentType.JSON).body("{\"winnerOnly\":true,\"winnerPairId\":" + pairId + "}")
                .when().put(matchPath())
                .then().statusCode(200);
    }

    private Pairs pair(Tournaments t, String name) {
        Pairs p = new Pairs();
        p.setTournament(t);
        p.setName(name);
        p.setPaid(true);
        em.persist(p);
        return p;
    }

    private Pairs pair(Long id) {
        return QuarkusTransaction.requiringNew().call(() -> em.find(Pairs.class, id));
    }

    private Matches match() {
        return QuarkusTransaction.requiringNew().call(() -> {
            Matches m = em.find(Matches.class, matchId);
            if (m.getWinnerPair() != null) m.getWinnerPair().getId();
            return m;
        });
    }

    private RoundStatus roundStatus() {
        return QuarkusTransaction.requiringNew().call(() -> em.find(Rounds.class, roundId).getStatus());
    }

    private void reopenRound() {
        QuarkusTransaction.requiringNew().run(() -> em.find(Rounds.class, roundId).setStatus(RoundStatus.IN_PROGRESS));
    }

    private void setStatus(TournamentStatus s) {
        QuarkusTransaction.requiringNew().run(() -> em.find(Tournaments.class, tournamentId).setStatus(s));
    }

    private void setMode(ScoreEntryMode mode) {
        QuarkusTransaction.requiringNew().run(() -> em.find(Tournaments.class, tournamentId).setScoreEntry(mode));
    }

    private ScoreEntryMode mode() {
        return QuarkusTransaction.requiringNew().call(() -> em.find(Tournaments.class, tournamentId).getScoreEntry());
    }

    private TournamentStatus status() {
        return QuarkusTransaction.requiringNew().call(() -> em.find(Tournaments.class, tournamentId).getStatus());
    }
}
