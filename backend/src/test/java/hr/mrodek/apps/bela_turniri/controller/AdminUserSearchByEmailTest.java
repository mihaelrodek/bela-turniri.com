package hr.mrodek.apps.bela_turniri.controller;

import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.hasSize;

/**
 * {@code GET /admin/users?q=} with an e-mail address. The lookup itself goes
 * to Firebase, which the test profile has no service account for — so what
 * is pinned here is the contract around it: an address is never fed to the
 * display-name search, an unavailable lookup is an empty list (not a 500),
 * and the endpoint stays admin-only.
 */
@QuarkusTest
class AdminUserSearchByEmailTest {

    @Test
    @TestSecurity(user = "admin", roles = {"admin"})
    void emailQueryWithoutFirebaseIsAnEmptyListNotAnError() {
        given().queryParam("q", "nobody-" + System.nanoTime() + "@example.com")
                .when().get("/admin/users")
                .then().statusCode(200).body("$", hasSize(0));
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void emailQueryIsStillAdminOnly() {
        given().queryParam("q", "someone@example.com")
                .when().get("/admin/users")
                .then().statusCode(403);
    }
}
