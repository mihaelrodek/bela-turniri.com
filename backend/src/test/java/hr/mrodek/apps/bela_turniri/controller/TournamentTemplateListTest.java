package hr.mrodek.apps.bela_turniri.controller;

import hr.mrodek.apps.bela_turniri.enums.TournamentStatus;
import hr.mrodek.apps.bela_turniri.model.Tournaments;
import hr.mrodek.apps.bela_turniri.services.CurrentUser;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@code GET /tournaments/mine?all=true} — the "Učitaj iz predloška" list:
 * an admin gets every tournament (including ones with no creator), anyone
 * else gets only their own whatever they send.
 */
@QuarkusTest
class TournamentTemplateListTest {

    static class Caller extends CurrentUser {
        volatile String uid;
        volatile boolean admin;

        @Override public String requireUid() { return uid; }
        @Override public Optional<String> uid() { return Optional.ofNullable(uid); }
        @Override public String uidOrNull() { return uid; }
        @Override public boolean isAnonymous() { return uid == null; }
        @Override public boolean isAdmin() { return admin; }
        @Override public String displayName() { return "Test"; }
    }

    private final String me = "test-tpl-me-" + UUID.randomUUID();
    private final List<Long> created = new ArrayList<>();
    private Caller caller;
    private String mineUuid;
    private String othersUuid;
    private String orphanUuid;

    @Inject EntityManager em;

    @BeforeEach
    void setUp() {
        caller = new Caller();
        caller.uid = me;
        QuarkusMock.installMockForType(caller, CurrentUser.class);
        QuarkusTransaction.requiringNew().run(() -> {
            mineUuid = tournament(me);
            othersUuid = tournament("test-tpl-other-" + UUID.randomUUID());
            orphanUuid = tournament(null);
        });
    }

    @AfterEach
    void cleanUp() {
        QuarkusTransaction.requiringNew().run(() -> created.forEach(id ->
                em.createNativeQuery("delete from tournaments where id = :id")
                        .setParameter("id", id).executeUpdate()));
    }

    private String tournament(String creatorUid) {
        Tournaments t = new Tournaments();
        t.setName("Tpl " + UUID.randomUUID());
        t.setLocation("x");
        t.setStatus(TournamentStatus.DRAFT);
        t.setCreatedByUid(creatorUid);
        t.setCreatedAt(OffsetDateTime.now());
        t.setStartAt(OffsetDateTime.now().plusDays(1));
        em.persist(t);
        em.flush();
        created.add(t.getId());
        return t.getUuid().toString();
    }

    private List<String> uuids(String query) {
        return given().when().get("/tournaments/mine" + query)
                .then().statusCode(200)
                .extract().jsonPath().getList("uuid", String.class);
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void organiserGetsOnlyTheirOwnEvenWhenAskingForAll() {
        for (String query : List.of("", "?all=true")) {
            List<String> got = uuids(query);
            assertTrue(got.contains(mineUuid), "own tournament missing for " + query);
            assertFalse(got.contains(othersUuid), "someone else's tournament leaked for " + query);
            assertFalse(got.contains(orphanUuid), "a creator-less tournament leaked for " + query);
        }
    }

    @Test
    @TestSecurity(user = "admin", roles = {"admin"})
    void adminGetsEveryTournamentWithAllAndOnlyTheirOwnWithout() {
        caller.admin = true;

        List<String> all = uuids("?all=true");
        assertTrue(all.contains(mineUuid));
        assertTrue(all.contains(othersUuid), "admin did not get another organiser's tournament");
        assertTrue(all.contains(orphanUuid), "admin did not get a tournament with no creator");

        List<String> own = uuids("");
        assertTrue(own.contains(mineUuid));
        assertFalse(own.contains(othersUuid), "without ?all the list must stay the caller's own");
    }
}
