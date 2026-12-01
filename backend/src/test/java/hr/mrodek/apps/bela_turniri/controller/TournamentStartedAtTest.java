package hr.mrodek.apps.bela_turniri.controller;

import hr.mrodek.apps.bela_turniri.enums.TournamentStatus;
import hr.mrodek.apps.bela_turniri.model.Pairs;
import hr.mrodek.apps.bela_turniri.model.Tournaments;
import hr.mrodek.apps.bela_turniri.services.CurrentUser;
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
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@code tournaments.started_at} (changeset {@code 2026-11-11-tournaments-started-at}):
 * the real DRAFT to STARTED instant.
 *
 * <p>Rule under test: stamped with now() on every transition INTO STARTED from a
 * different status (organiser start, admin override from DRAFT or a FINISHED
 * reopen); kept by finish; cleared on any move to DRAFT (organiser reset or admin
 * override); untouched by STARTED to STARTED. A stale value is planted in the
 * fixture instead of sleeping, so "a NEW value" is a plain comparison.
 *
 * <p>Runs against the docker-compose Postgres; the fixture tournament is deleted
 * after each test (cascades to its pairs).
 */
@QuarkusTest
class TournamentStartedAtTest {

    /** Long ago, so any now() stamp is strictly later. */
    private static final OffsetDateTime OLD = OffsetDateTime.now().minusDays(30).withNano(0);

    private final String organiserUid = "test-startedat-org-" + UUID.randomUUID();

    @Inject EntityManager em;

    private Long tournamentId;
    private String tournamentUuid;
    private Long loserPairId;

    @BeforeEach
    void setUp() {
        AvatarPresetTest.SwitchableUser me = new AvatarPresetTest.SwitchableUser();
        me.uid = organiserUid;
        QuarkusMock.installMockForType(me, CurrentUser.class);

        QuarkusTransaction.requiringNew().run(() -> {
            Tournaments t = new Tournaments();
            t.setName("StartedAt " + UUID.randomUUID());
            t.setLocation("x");
            t.setStatus(TournamentStatus.DRAFT);
            t.setCreatedByUid(organiserUid);
            t.setCreatedAt(OffsetDateTime.now());
            t.setStartAt(OffsetDateTime.now().plusDays(1));
            t.setMaxPairs(2);
            em.persist(t);
            pair(t, "Ana & Ivo");
            Pairs b = pair(t, "Pero & Mate");
            em.flush();
            tournamentId = t.getId();
            tournamentUuid = t.getUuid().toString();
            loserPairId = b.getId();
        });
    }

    @AfterEach
    void cleanUp() {
        QuarkusTransaction.requiringNew().run(() ->
                em.createNativeQuery("delete from tournaments where id = :id")
                        .setParameter("id", tournamentId).executeUpdate());
    }

    /* ---------- the migration ---------- */

    @Test
    void changesetAddedANullableColumn() {
        assertEquals(1L, ((Number) em.createNativeQuery("""
                select count(*) from information_schema.columns
                where table_name = 'tournaments' and column_name = 'started_at'
                  and is_nullable = 'YES'
                """).getSingleResult()).longValue(),
                "started_at missing — changeset 2026-11-11-tournaments-started-at did not apply");
    }

    /* ---------- organiser lifecycle ---------- */

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void organiserStartStampsStartedAtWithNow() {
        assertNull(startedAt(), "a fresh draft has no started_at");

        OffsetDateTime before = OffsetDateTime.now().minusSeconds(2);
        given().when().put("/tournaments/" + tournamentUuid + "/start").then().statusCode(200);
        OffsetDateTime after = OffsetDateTime.now().plusSeconds(2);

        assertEquals(TournamentStatus.STARTED, status());
        OffsetDateTime stamped = startedAt();
        assertNotNull(stamped, "start did not stamp started_at");
        assertTrue(!stamped.isBefore(before) && !stamped.isAfter(after),
                "started_at " + stamped + " is not within [" + before + ", " + after + "]");
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void startingAnAlreadyStartedTournamentKeepsTheOriginalInstant() {
        set(TournamentStatus.STARTED, OLD);

        given().when().put("/tournaments/" + tournamentUuid + "/start").then().statusCode(200);

        assertEquals(OLD.toInstant(), startedAt().toInstant(), "idempotent start rewrote started_at");
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void finishKeepsStartedAtUnchanged() {
        set(TournamentStatus.STARTED, OLD);
        // finish needs exactly one surviving pair
        QuarkusTransaction.requiringNew().run(() -> em.createNativeQuery(
                        "update pairs set is_eliminated = true where id = :id")
                .setParameter("id", loserPairId).executeUpdate());

        // JSON content type: REST Assured labels a body-less POST as
        // form-urlencoded, which the resource's class-level @Consumes(JSON)
        // answers with 415. The SPA (axios) sends no such header.
        given().contentType(ContentType.JSON).when().post("/tournaments/" + tournamentUuid + "/finish").then().statusCode(200);

        assertEquals(TournamentStatus.FINISHED, status());
        assertEquals(OLD.toInstant(), startedAt().toInstant(), "finish touched started_at");
    }

    /* ---------- "Završi ručno" ---------- */

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void manualFinishFromDraftNeedsNoWinnerAndNeverStamps() {
        given().contentType(ContentType.JSON)
                .when().post("/tournaments/" + tournamentUuid + "/finish-manual")
                .then().statusCode(200)
                .body("status", org.hamcrest.Matchers.equalTo("FINISHED"))
                .body("winnerName", nullValue());

        assertEquals(TournamentStatus.FINISHED, status());
        assertNull(startedAt(), "a tournament closed from DRAFT never started");
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void manualFinishCrownsTheChosenPairWithTwoPairsStillActive() {
        set(TournamentStatus.STARTED, OLD);

        given().contentType(ContentType.JSON).body("{\"winnerPairId\":" + loserPairId + "}")
                .when().post("/tournaments/" + tournamentUuid + "/finish-manual")
                .then().statusCode(200)
                .body("winnerName", org.hamcrest.Matchers.equalTo("Pero & Mate"));

        assertEquals(TournamentStatus.FINISHED, status());
        assertEquals(OLD.toInstant(), startedAt().toInstant(), "manual finish touched started_at");
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void manualFinishRefusesAPairOfAnotherTournament() {
        given().contentType(ContentType.JSON).body("{\"winnerPairId\":" + (loserPairId + 1_000_000) + "}")
                .when().post("/tournaments/" + tournamentUuid + "/finish-manual")
                .then().statusCode(400);

        assertEquals(TournamentStatus.DRAFT, status(), "a refused manual finish changed the status");
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void resetToDraftClearsStartedAt() {
        set(TournamentStatus.STARTED, OLD);

        given().contentType(ContentType.JSON).when().post("/tournaments/" + tournamentUuid + "/reset").then().statusCode(200);

        assertEquals(TournamentStatus.DRAFT, status());
        assertNull(startedAt(), "reset left a stale started_at");
    }

    /* ---------- admin status override ---------- */

    @Test
    @TestSecurity(user = "admin", roles = {"admin"})
    void adminDraftToStartedStamps() {
        OffsetDateTime before = OffsetDateTime.now().minusSeconds(2);
        override("STARTED");

        assertEquals(TournamentStatus.STARTED, status());
        OffsetDateTime stamped = startedAt();
        assertNotNull(stamped, "admin DRAFT to STARTED did not stamp");
        assertTrue(!stamped.isBefore(before), "stamp " + stamped + " is older than the request");
    }

    @Test
    @TestSecurity(user = "admin", roles = {"admin"})
    void adminReopenFromFinishedStampsANewerValue() {
        set(TournamentStatus.FINISHED, OLD);

        override("STARTED");

        assertEquals(TournamentStatus.STARTED, status());
        OffsetDateTime stamped = startedAt();
        assertNotNull(stamped);
        assertTrue(stamped.toInstant().isAfter(OLD.toInstant()),
                "a reopen is a new start of play; started_at stayed " + stamped);
    }

    @Test
    @TestSecurity(user = "admin", roles = {"admin"})
    void adminStartedToStartedLeavesItUntouched() {
        set(TournamentStatus.STARTED, OLD);

        override("STARTED");

        assertEquals(OLD.toInstant(), startedAt().toInstant(), "no-op override rewrote started_at");
    }

    @Test
    @TestSecurity(user = "admin", roles = {"admin"})
    void adminMoveToDraftClearsIt() {
        set(TournamentStatus.STARTED, OLD);
        override("DRAFT");
        assertEquals(TournamentStatus.DRAFT, status());
        assertNull(startedAt(), "STARTED to DRAFT kept started_at");

        // also from FINISHED
        set(TournamentStatus.FINISHED, OLD);
        override("DRAFT");
        assertNull(startedAt(), "FINISHED to DRAFT kept started_at");
    }

    /* ---------- public card JSON ---------- */

    @Test
    void listCardsCarryStartedAtForStartedAndNullForDraft() {
        // anonymous caller: the listing is public
        given().when().get("/tournaments?status=upcoming")
                .then().statusCode(200)
                .body("find { it.uuid == '" + tournamentUuid + "' }.startedAt", nullValue());

        set(TournamentStatus.STARTED, OLD);

        given().when().get("/tournaments?status=upcoming")
                .then().statusCode(200)
                .body("find { it.uuid == '" + tournamentUuid + "' }.status", org.hamcrest.Matchers.equalTo("STARTED"))
                .body("find { it.uuid == '" + tournamentUuid + "' }.startedAt", notNullValue());
    }

    /* ---------- helpers ---------- */

    private Pairs pair(Tournaments t, String name) {
        Pairs p = new Pairs();
        p.setTournament(t);
        p.setName(name);
        p.setPaid(true);
        em.persist(p);
        return p;
    }

    private void override(String status) {
        given().contentType(ContentType.JSON).body("{\"status\":\"" + status + "\"}")
                .when().post("/admin/tournaments/" + tournamentId + "/status")
                .then().statusCode(200);
    }

    /** Plant a status + started_at directly, bypassing the services under test. */
    private void set(TournamentStatus status, OffsetDateTime startedAt) {
        QuarkusTransaction.requiringNew().run(() -> {
            Tournaments t = em.find(Tournaments.class, tournamentId);
            t.setStatus(status);
            t.setStartedAt(startedAt);
        });
    }

    private OffsetDateTime startedAt() {
        return QuarkusTransaction.requiringNew().call(
                () -> em.find(Tournaments.class, tournamentId).getStartedAt());
    }

    private TournamentStatus status() {
        return QuarkusTransaction.requiringNew().call(
                () -> em.find(Tournaments.class, tournamentId).getStatus());
    }
}
