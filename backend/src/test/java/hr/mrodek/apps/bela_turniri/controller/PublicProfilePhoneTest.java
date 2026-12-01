package hr.mrodek.apps.bela_turniri.controller;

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

import java.util.UUID;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

/**
 * Phone on the public profile is private by default (owner decision
 * 2026-10-30, changeset {@code 2026-10-30-user-profiles-phone-public}).
 *
 * <ol>
 *   <li>Without the opt-in a signed-in viewer gets {@code phone = null} and
 *       {@code hasPhone = false} — no "sign in to see" prompt either.</li>
 *   <li>With {@code phonePublic = true} a signed-in viewer sees the number;
 *       an anonymous one still gets it redacted, with {@code hasPhone = true}.</li>
 *   <li>A {@code PUT /user/me/profile} that omits the field leaves it alone.</li>
 * </ol>
 *
 * <p>Same caller-switching pattern as {@link AvatarPresetTest}: a stand-in
 * {@link CurrentUser} whose uid is the owner, another user, or null
 * (anonymous). Runs against the docker-compose Postgres; deletes its rows.
 */
@QuarkusTest
class PublicProfilePhoneTest {

    private final String ownerUid = "test-phone-owner-" + UUID.randomUUID();
    private final String viewerUid = "test-phone-viewer-" + UUID.randomUUID();

    @Inject EntityManager em;

    private AvatarPresetTest.SwitchableUser me;

    @BeforeEach
    void installCaller() {
        me = new AvatarPresetTest.SwitchableUser();
        me.uid = ownerUid;
        QuarkusMock.installMockForType(me, CurrentUser.class);
    }

    @AfterEach
    void cleanUp() {
        QuarkusTransaction.requiringNew().run(() -> em.createNativeQuery(
                        "delete from user_profiles where user_uid in (:a, :b)")
                .setParameter("a", ownerUid).setParameter("b", viewerUid).executeUpdate());
    }

    @Test
    void changesetAddedTheColumn() {
        assertEquals(1L, ((Number) em.createNativeQuery("""
                select count(*) from information_schema.columns
                where table_name = 'user_profiles' and column_name = 'phone_public'
                  and is_nullable = 'NO'
                """).getSingleResult()).longValue(),
                "phone_public missing — changeset 2026-10-30-user-profiles-phone-public did not apply");
    }

    @Test
    @TestSecurity(user = "test", roles = {})
    void byDefaultTheNumberIsHiddenEvenFromASignedInViewer() {
        String slug = ownerWithPhone();
        getProfile().then().statusCode(200).body("phonePublic", is(false));

        me.uid = viewerUid;
        publicProfile(slug).then().statusCode(200)
                .body("hasPhone", is(false))
                .body("phone", nullValue())
                .body("phoneCountry", nullValue());

        me.uid = null;
        publicProfile(slug).then().statusCode(200)
                .body("hasPhone", is(false))
                .body("phone", nullValue());
    }

    @Test
    @TestSecurity(user = "test", roles = {})
    void optingInShowsItToSignedInViewersButStillRedactsForAnonymous() {
        String slug = ownerWithPhone();
        put("{\"phoneCountry\":\"+385\",\"phone\":\"0911234567\",\"phonePublic\":true}")
                .then().statusCode(200).body("phonePublic", is(true));
        assertEquals(Boolean.TRUE, storedFlag());

        me.uid = viewerUid;
        publicProfile(slug).then().statusCode(200)
                .body("hasPhone", is(true))
                .body("phone", is("0911234567"))
                .body("phoneCountry", is("+385"));

        me.uid = null;
        publicProfile(slug).then().statusCode(200)
                .body("hasPhone", is(true))
                .body("phone", nullValue())
                .body("phoneCountry", nullValue());
    }

    @Test
    @TestSecurity(user = "test", roles = {})
    void aPutWithoutTheFieldLeavesItUnchanged() {
        ownerWithPhone();
        put("{\"phoneCountry\":\"+385\",\"phone\":\"0911234567\",\"phonePublic\":true}")
                .then().statusCode(200);

        // An older client / language-only PUT that never heard of the field.
        put("{\"phoneCountry\":\"+385\",\"phone\":\"0911234567\",\"locale\":\"sl\"}")
                .then().statusCode(200).body("phonePublic", is(true));
        assertEquals(Boolean.TRUE, storedFlag());

        // And false switches it back off.
        put("{\"phoneCountry\":\"+385\",\"phone\":\"0911234567\",\"phonePublic\":false}")
                .then().statusCode(200).body("phonePublic", is(false));
        assertEquals(Boolean.FALSE, storedFlag());
    }

    /* ---------- phonePublic reset in PUT /user/me/profile ---------- */

    private void optIn() {
        put("{\"phoneCountry\":\"+385\",\"phone\":\"0911234567\",\"phonePublic\":true}")
                .then().statusCode(200).body("phonePublic", is(true));
        assertEquals(Boolean.TRUE, storedFlag());
    }

    @Test
    @TestSecurity(user = "test", roles = {})
    void clearingThePhoneWithoutTheFlagForcesItOff() {
        ownerWithPhone();
        optIn();

        put("{\"locale\":\"hr\"}").then().statusCode(200).body("phonePublic", is(false));
        assertEquals(Boolean.FALSE, storedFlag());
    }

    @Test
    @TestSecurity(user = "test", roles = {})
    void clearingThePhoneWhileSendingTrueStillEndsFalse() {
        ownerWithPhone();
        optIn();

        put("{\"phonePublic\":true}").then().statusCode(200).body("phonePublic", is(false));
        assertEquals(Boolean.FALSE, storedFlag());
    }

    @Test
    @TestSecurity(user = "test", roles = {})
    void aDifferentNumberWithoutTheFlagResetsItAndStaysHiddenFromViewers() {
        String slug = ownerWithPhone();
        optIn();

        put("{\"phoneCountry\":\"+385\",\"phone\":\"0997654321\"}")
                .then().statusCode(200).body("phonePublic", is(false));
        assertEquals(Boolean.FALSE, storedFlag());

        me.uid = viewerUid;
        publicProfile(slug).then().statusCode(200)
                .body("hasPhone", is(false))
                .body("phone", nullValue());
    }

    @Test
    @TestSecurity(user = "test", roles = {})
    void changingOnlyTheCountryCodeCountsAsAChange() {
        ownerWithPhone();
        optIn();

        put("{\"phoneCountry\":\"+386\",\"phone\":\"0911234567\"}")
                .then().statusCode(200).body("phonePublic", is(false));
        assertEquals(Boolean.FALSE, storedFlag());
    }

    @Test
    @TestSecurity(user = "test", roles = {})
    void aNewNumberWithExplicitTrueStaysTrue() {
        ownerWithPhone();
        optIn();

        put("{\"phoneCountry\":\"+385\",\"phone\":\"0997654321\",\"phonePublic\":true}")
                .then().statusCode(200).body("phonePublic", is(true));
        assertEquals(Boolean.TRUE, storedFlag());
    }

    @Test
    @TestSecurity(user = "test", roles = {})
    void theSameNumberResentWithoutTheFlagLeavesItOn() {
        ownerWithPhone();
        optIn();

        put("{\"phoneCountry\":\"+385\",\"phone\":\"0911234567\"}")
                .then().statusCode(200).body("phonePublic", is(true));
        assertEquals(Boolean.TRUE, storedFlag());
    }

    /* ---------- helpers ---------- */

    /** Creates the owner's profile with a phone on file; returns its slug. */
    private String ownerWithPhone() {
        String slug = given().contentType(ContentType.JSON)
                .body("{\"displayName\":\"Phone Tester\"}")
                .when().post("/user/me/sync")
                .then().statusCode(200).extract().path("slug");
        assertNotNull(slug);
        put("{\"phoneCountry\":\"+385\",\"phone\":\"0911234567\"}")
                .then().statusCode(200).body("phonePublic", is(false));
        return slug;
    }

    private io.restassured.response.Response getProfile() {
        return given().when().get("/user/me/profile");
    }

    private io.restassured.response.Response put(String body) {
        return given().contentType(ContentType.JSON).body(body)
                .when().put("/user/me/profile");
    }

    private io.restassured.response.Response publicProfile(String slug) {
        return given().when().get("/public/users/" + slug);
    }

    private Boolean storedFlag() {
        return QuarkusTransaction.requiringNew().call(() -> (Boolean) em.createNativeQuery(
                        "select phone_public from user_profiles where user_uid = :uid")
                .setParameter("uid", ownerUid).getSingleResult());
    }
}
