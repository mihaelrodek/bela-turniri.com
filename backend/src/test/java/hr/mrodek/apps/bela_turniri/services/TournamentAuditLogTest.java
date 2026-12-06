package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.enums.MatchStatus;
import hr.mrodek.apps.bela_turniri.enums.RoundStatus;
import hr.mrodek.apps.bela_turniri.enums.TournamentStatus;
import hr.mrodek.apps.bela_turniri.model.Matches;
import hr.mrodek.apps.bela_turniri.model.Pairs;
import hr.mrodek.apps.bela_turniri.model.Rounds;
import hr.mrodek.apps.bela_turniri.model.TournamentAuditLog;
import hr.mrodek.apps.bela_turniri.model.Tournaments;
import hr.mrodek.apps.bela_turniri.repository.TournamentAuditLogRepository;
import hr.mrodek.apps.bela_turniri.repository.TournamentSnapshotRepository;
import hr.mrodek.apps.bela_turniri.repository.TournamentsRepository;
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
import java.util.List;
import java.util.UUID;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@code tournament_audit_log} (changeset {@code 2026-12-06-tournament-audit-log}):
 * one row per successful action, written in the action's own transaction,
 * none for a refused one, one for an idempotent replay; and the admin-only
 * read API.
 *
 * <p>Fixture: a DRAFT tournament with two paid pairs A and B and one
 * IN_PROGRESS round with one match A vs B. Runs against the docker-compose
 * Postgres; the audit rows, snapshots and the tournament are deleted after
 * each test.
 */
@QuarkusTest
class TournamentAuditLogTest {

    private final String suffix = UUID.randomUUID().toString();
    private final String organiserUid = "audit-org-" + suffix;

    @Inject EntityManager em;
    @Inject TournamentAuditLogRepository auditRepo;
    @Inject TournamentSnapshotRepository snapshotRepo;
    @Inject TournamentsRepository tournamentsRepo;
    @Inject TournamentAuditService audit;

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
            t.setName("Audit " + suffix);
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
        QuarkusTransaction.requiringNew().run(() -> {
            em.createNativeQuery("delete from tournament_audit_log where tournament_id = :id")
                    .setParameter("id", tournamentId).executeUpdate();
            em.createNativeQuery("delete from tournament_snapshots where tournament_id = :id")
                    .setParameter("id", tournamentId).executeUpdate();
            em.createNativeQuery("delete from tournaments where id = :id")
                    .setParameter("id", tournamentId).executeUpdate();
        });
    }

    /* ---------- the migration ---------- */

    @Test
    void changesetCreatedTheTableWithoutAForeignKey() {
        assertEquals(1L, ((Number) em.createNativeQuery("""
                select count(*) from information_schema.tables where table_name = 'tournament_audit_log'
                """).getSingleResult()).longValue(), "tournament_audit_log missing");
        assertEquals(0L, ((Number) em.createNativeQuery("""
                select count(*) from information_schema.table_constraints
                where table_name = 'tournament_audit_log' and constraint_type = 'FOREIGN KEY'
                """).getSingleResult()).longValue(), "the log must outlive the tournament: no FK");
    }

    /* ---------- matches ---------- */

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void scoreSaveLogsWhoWhereAndOldToNew() {
        setStatus(TournamentStatus.STARTED);
        given().contentType(ContentType.JSON)
                .header("X-Forwarded-For", "203.0.113.7, 10.0.0.1")
                .body("{\"score1\":2,\"score2\":1}")
                .when().put(matchPath())
                .then().statusCode(200);

        List<TournamentAuditLog> rows = rows(TournamentAuditActions.MATCH_SCORE_SAVED);
        assertEquals(1, rows.size());
        TournamentAuditLog r = rows.get(0);
        assertEquals(organiserUid, r.getActorUid());
        assertEquals("HasDrinks Tester", r.getActorName());
        assertFalse(r.isActorAdmin());
        assertEquals("203.0.113.7", r.getIp(), "first hop of X-Forwarded-For");
        assertNotNull(r.getRequestId(), "X-Request-Id must be recorded");
        assertEquals(UUID.fromString(tournamentUuid), r.getTournamentUuid());
        var d = r.getDetails();
        assertEquals(matchId.longValue(), d.get("matchId").asLong());
        assertEquals(1, d.get("tableNo").asInt());
        assertEquals("Ana & Ivo", d.get("pair1Name").asText());
        assertEquals("Pero & Mate", d.get("pair2Name").asText());
        assertEquals("SCHEDULED", d.get("old").get("status").asText());
        assertTrue(d.get("old").get("score1").isNull());
        assertEquals(2, d.get("new").get("score1").asInt());
        assertEquals(1, d.get("new").get("score2").asInt());
        assertEquals("Ana & Ivo", d.get("new").get("winnerName").asText());
        assertEquals("FINISHED", d.get("new").get("status").asText());
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void replayedClientOpIdIsLoggedOnce() {
        setStatus(TournamentStatus.STARTED);
        String op = UUID.randomUUID().toString();
        for (int i = 0; i < 3; i++) {
            given().contentType(ContentType.JSON).header("X-Client-Op-Id", op)
                    .body("{\"winnerOnly\":true,\"winnerPairId\":" + pairBId + "}")
                    .when().put(matchPath())
                    .then().statusCode(200);
        }
        assertEquals(1, rows(TournamentAuditActions.MATCH_WINNER_SAVED).size(),
                "the action ran once, so it is logged once");
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void refusedActionLeavesNoRow() {
        setStatus(TournamentStatus.STARTED);
        given().contentType(ContentType.JSON)
                .body("{\"winnerOnly\":true,\"winnerPairId\":" + (pairBId + 1_000_000) + "}")
                .when().put(matchPath())
                .then().statusCode(400);
        assertEquals(0, rows(null).size(), "a refused action must not be logged");
    }

    /* ---------- pairs ---------- */

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void paidToggleLogsOldAndNew() {
        given().contentType(ContentType.JSON).body("{\"paid\":false}")
                .when().patch("/tournaments/" + tournamentUuid + "/pairs/" + pairAId + "/paid")
                .then().statusCode(204);

        List<TournamentAuditLog> rows = rows(TournamentAuditActions.PAIR_PAID_CHANGED);
        assertEquals(1, rows.size());
        var d = rows.get(0).getDetails();
        assertEquals(pairAId.longValue(), d.get("pairId").asLong());
        assertEquals("Ana & Ivo", d.get("pairName").asText());
        assertTrue(d.get("old").asBoolean());
        assertFalse(d.get("new").asBoolean());
    }

    /* ---------- rounds ---------- */

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void drawLogsTheRoundAndEveryTable() {
        setStatus(TournamentStatus.STARTED);
        QuarkusTransaction.requiringNew().run(() -> em.createNativeQuery(
                        "update rounds set status = 'COMPLETED' where id = :id")
                .setParameter("id", roundId).executeUpdate());

        given().contentType(ContentType.JSON)
                .when().post("/tournaments/" + tournamentUuid + "/rounds/draw")
                .then().statusCode(200);

        List<TournamentAuditLog> rows = rows(TournamentAuditActions.ROUND_DRAWN);
        assertEquals(1, rows.size());
        var d = rows.get(0).getDetails();
        assertEquals(2, d.get("roundNumber").asInt());
        assertEquals(1, d.get("matches").size(), "two pairs → one table");
        var table = d.get("matches").get(0);
        assertTrue(Long.valueOf(table.get("pair1Id").asLong()).equals(pairAId)
                || Long.valueOf(table.get("pair1Id").asLong()).equals(pairBId));
    }

    /* ---------- reset ---------- */

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void resetLogsWhoAndPointsAtTheSnapshot() {
        setStatus(TournamentStatus.STARTED);
        given().contentType(ContentType.JSON)
                .when().post("/tournaments/" + tournamentUuid + "/reset")
                .then().statusCode(200);

        List<TournamentAuditLog> rows = rows(TournamentAuditActions.TOURNAMENT_RESET);
        assertEquals(1, rows.size());
        TournamentAuditLog r = rows.get(0);
        assertEquals(organiserUid, r.getActorUid());
        assertEquals("STARTED", r.getDetails().get("previousStatus").asText());
        Long snapshotId = QuarkusTransaction.requiringNew().call(() ->
                snapshotRepo.findByTournamentId(tournamentId).get(0).getId());
        assertEquals(snapshotId.longValue(), r.getDetails().get("snapshotId").asLong(),
                "the reset row must reference the snapshot taken before it");
    }

    /* ---------- admin read API ---------- */

    @Test
    @TestSecurity(user = "admin", roles = {"admin"})
    void adminListsNewestFirstAndFilters() {
        QuarkusTransaction.requiringNew().run(() -> {
            Tournaments t = tournamentsRepo.findById(tournamentId);
            audit.log(t, TournamentAuditActions.PAIR_ADDED, d -> d.put("n", 1));
            audit.log(t, TournamentAuditActions.PAIR_PAID_CHANGED, d -> d.put("n", 2));
            audit.log(t, TournamentAuditActions.PAIR_PAID_CHANGED, d -> d.put("n", 3));
        });

        given().when().get("/admin/tournaments/" + tournamentId + "/audit")
                .then().statusCode(200)
                .body("$", hasSize(3))
                .body("[0].details.n", is(3))
                .body("[2].details.n", is(1))
                .body("tournamentId", everyItem(is(tournamentId.intValue())));

        given().queryParam("tournamentId", tournamentId)
                .queryParam("action", "pair_paid_changed")
                .when().get("/admin/audit")
                .then().statusCode(200)
                .body("$", hasSize(2))
                .body("action", everyItem(is("PAIR_PAID_CHANGED")))
                .body("[0].actorUid", is(organiserUid));

        given().queryParam("tournamentId", tournamentId).queryParam("actorUid", organiserUid)
                .queryParam("limit", 1)
                .when().get("/admin/audit")
                .then().statusCode(200)
                .body("$", hasSize(1));

        given().queryParam("tournamentId", tournamentId)
                .queryParam("from", OffsetDateTime.now().plusHours(1).toString())
                .when().get("/admin/audit")
                .then().statusCode(200)
                .body("$", hasSize(0));

        given().queryParam("from", "not-a-date")
                .when().get("/admin/audit")
                .then().statusCode(400);
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void auditIsAdminOnly() {
        given().when().get("/admin/audit").then().statusCode(403);
        given().when().get("/admin/tournaments/" + tournamentId + "/audit").then().statusCode(403);
    }

    @Test
    void auditNeedsSignIn() {
        given().when().get("/admin/audit").then().statusCode(401);
    }

    /* ---------- helpers ---------- */

    private String matchPath() {
        return "/tournaments/" + tournamentUuid + "/rounds/" + roundId + "/matches/" + matchId;
    }

    private List<TournamentAuditLog> rows(String action) {
        return QuarkusTransaction.requiringNew().call(() ->
                auditRepo.search(tournamentId, null, action, null, null, 0, 500));
    }

    private void setStatus(TournamentStatus s) {
        QuarkusTransaction.requiringNew().run(() -> em.createNativeQuery(
                        "update tournaments set status = :s where id = :id")
                .setParameter("s", s.name()).setParameter("id", tournamentId).executeUpdate());
    }

    private Pairs pair(Tournaments t, String name) {
        Pairs p = new Pairs();
        p.setTournament(t);
        p.setName(name);
        p.setPaid(true);
        em.persist(p);
        return p;
    }
}
