package hr.mrodek.apps.bela_turniri.controller;

import hr.mrodek.apps.bela_turniri.model.UserProfile;
import hr.mrodek.apps.bela_turniri.services.CurrentUser;
import hr.mrodek.apps.bela_turniri.services.SlugService;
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

import java.util.Optional;
import java.util.UUID;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Profile slugs built from the e-mail address (2026-12-01): a profile with no
 * display name is no longer {@code igrac-N}, and an existing placeholder slug
 * is replaced the next time its owner syncs.
 */
@QuarkusTest
class ProfileSlugFromEmailTest {

    static class Caller extends CurrentUser {
        volatile String uid;
        volatile String email;

        @Override public String requireUid() { return uid; }
        @Override public Optional<String> uid() { return Optional.ofNullable(uid); }
        @Override public String uidOrNull() { return uid; }
        @Override public boolean isAnonymous() { return uid == null; }
        @Override public boolean isAdmin() { return false; }
        @Override public String displayName() { return null; }
        @Override public String email() { return email; }
    }

    /** Unique per run, so the expected slug is free. */
    private final String tag = UUID.randomUUID().toString().substring(0, 8);
    private final String uid = "test-slug-" + UUID.randomUUID();
    private Caller caller;

    @Inject EntityManager em;
    @Inject SlugService slugs;

    @BeforeEach
    void setUp() {
        caller = new Caller();
        caller.uid = uid;
        caller.email = "Ana.Kovac" + tag + "@example.com";
        QuarkusMock.installMockForType(caller, CurrentUser.class);
    }

    @AfterEach
    void cleanUp() {
        QuarkusTransaction.requiringNew().run(() ->
                em.createNativeQuery("delete from user_profiles where user_uid = :u")
                        .setParameter("u", uid).executeUpdate());
    }

    private String sync(String body) {
        return given().contentType(ContentType.JSON).body(body)
                .when().post("/user/me/sync")
                .then().statusCode(200)
                .extract().jsonPath().getString("slug");
    }

    @Test
    @TestSecurity(user = "someone", roles = {})
    void newProfileWithoutANameIsSluggedFromTheEmailLocalPart() {
        assertEquals("ana-kovac" + tag, sync("{}"));
    }

    @Test
    @TestSecurity(user = "someone", roles = {})
    void existingPlaceholderSlugIsReplacedOnTheNextSync() {
        QuarkusTransaction.requiringNew().run(() -> {
            UserProfile p = new UserProfile();
            p.setUserUid(uid);
            p.setSlug(slugs.allocateUniqueSlug(null, uid));
            em.persist(p);
            assertTrue(SlugService.isPlaceholderSlug(p.getSlug()), "fixture is not a placeholder: " + p.getSlug());
        });

        assertEquals("ana-kovac" + tag, sync("{}"));
    }

    @Test
    @TestSecurity(user = "someone", roles = {})
    void aRealSlugIsNeverRotated() {
        String first = sync("{\"displayName\":\"Marko Test " + tag + "\"}");
        assertEquals("marko-test-" + tag, first);

        assertEquals(first, sync("{}"), "a slug built from the name must survive later syncs");
    }

    @Test
    void placeholderDetectionAndEmailBase() {
        assertTrue(SlugService.isPlaceholderSlug("igrac"));
        assertTrue(SlugService.isPlaceholderSlug("igrac-10"));
        assertFalse(SlugService.isPlaceholderSlug("igrac-ivan"));
        assertFalse(SlugService.isPlaceholderSlug("ivan-horvat"));
        assertEquals("ivan-horvat", slugs.baseSlug("Ivan.Horvat@gmail.com"), "the domain must not reach the URL");
        assertEquals("ivan", SlugService.emailLocalPart(" ivan@x.hr "));
    }
}
