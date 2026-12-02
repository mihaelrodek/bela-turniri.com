package hr.mrodek.apps.bela_turniri.controller;

import hr.mrodek.apps.bela_turniri.enums.TournamentStatus;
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
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * "Pratim": {@code PUT/DELETE /tournaments/{id}/follow} and
 * {@code GET /tournaments/followed} — idempotent both ways, and one user's
 * shortlist never shows up in another's.
 */
@QuarkusTest
class TournamentFollowTest {

    static class Caller extends CurrentUser {
        volatile String uid;

        @Override public String requireUid() { return uid; }
        @Override public Optional<String> uid() { return Optional.ofNullable(uid); }
        @Override public String uidOrNull() { return uid; }
        @Override public boolean isAnonymous() { return uid == null; }
        @Override public boolean isAdmin() { return false; }
        @Override public String displayName() { return "Test"; }
    }

    private final String me = "test-follow-me-" + UUID.randomUUID();
    private final String other = "test-follow-other-" + UUID.randomUUID();
    private final List<Long> created = new ArrayList<>();
    private Caller caller;
    private String firstUuid;
    private String secondUuid;

    @Inject EntityManager em;

    @BeforeEach
    void setUp() {
        caller = new Caller();
        caller.uid = me;
        QuarkusMock.installMockForType(caller, CurrentUser.class);
        QuarkusTransaction.requiringNew().run(() -> {
            firstUuid = tournament();
            secondUuid = tournament();
        });
    }

    @AfterEach
    void cleanUp() {
        // The follow rows go with the tournament (FK cascade).
        QuarkusTransaction.requiringNew().run(() -> created.forEach(id ->
                em.createNativeQuery("delete from tournaments where id = :id")
                        .setParameter("id", id).executeUpdate()));
    }

    private String tournament() {
        Tournaments t = new Tournaments();
        t.setName("Follow " + UUID.randomUUID());
        t.setLocation("x");
        t.setStatus(TournamentStatus.DRAFT);
        t.setCreatedAt(OffsetDateTime.now());
        t.setStartAt(OffsetDateTime.now().plusDays(1));
        em.persist(t);
        em.flush();
        created.add(t.getId());
        return t.getUuid().toString();
    }

    private List<String> followed() {
        return given().when().get("/tournaments/followed")
                .then().statusCode(200)
                .extract().jsonPath().getList("uuid", String.class);
    }

    private void follow(String uuid) {
        given().contentType(ContentType.JSON).when().put("/tournaments/" + uuid + "/follow")
                .then().statusCode(204);
    }

    private void unfollow(String uuid) {
        given().when().delete("/tournaments/" + uuid + "/follow").then().statusCode(204);
    }

    @Test
    @TestSecurity(user = "player", roles = {})
    void followIsIdempotentAndUnfollowRemovesIt() {
        assertTrue(followed().isEmpty());

        follow(firstUuid);
        follow(firstUuid);
        assertEquals(List.of(firstUuid), followed(), "following twice must stay one follow");

        unfollow(firstUuid);
        unfollow(firstUuid);
        assertTrue(followed().isEmpty(), "unfollowing twice must not fail and leaves nothing");
    }

    @Test
    @TestSecurity(user = "player", roles = {})
    void oneUsersFollowsAreNotAnothers() {
        follow(firstUuid);

        caller.uid = other;
        assertTrue(followed().isEmpty(), "another user saw my follow");
        follow(secondUuid);
        assertEquals(List.of(secondUuid), followed());

        caller.uid = me;
        List<String> mine = followed();
        assertTrue(mine.contains(firstUuid));
        assertFalse(mine.contains(secondUuid), "someone else's follow leaked into my list");
    }

    @Test
    @TestSecurity(user = "player", roles = {})
    void followingAnUnknownTournamentIs404() {
        given().contentType(ContentType.JSON).when().put("/tournaments/" + UUID.randomUUID() + "/follow")
                .then().statusCode(404);
    }

    @Test
    void anonymousCannotFollowOrList() {
        given().contentType(ContentType.JSON).when().put("/tournaments/" + firstUuid + "/follow")
                .then().statusCode(401);
        given().when().get("/tournaments/followed").then().statusCode(401);
    }
}
