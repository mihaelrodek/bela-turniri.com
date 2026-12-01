package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.enums.MatchStatus;
import hr.mrodek.apps.bela_turniri.enums.RoundStatus;
import hr.mrodek.apps.bela_turniri.enums.TournamentStatus;
import hr.mrodek.apps.bela_turniri.model.MatchDrink;
import hr.mrodek.apps.bela_turniri.model.Matches;
import hr.mrodek.apps.bela_turniri.model.Pairs;
import hr.mrodek.apps.bela_turniri.model.Rounds;
import hr.mrodek.apps.bela_turniri.model.Tournaments;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.restassured.http.ContentType;
import io.restassured.path.json.JsonPath;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.emptyOrNullString;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
import static org.hamcrest.Matchers.startsWith;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@code MatchDto.hasDrinks} on the rounds endpoints ({@link RoundService}).
 *
 * <ul>
 *   <li>{@code GET /tournaments/{idOrSlug}/rounds}: the organiser and an admin
 *       get a truthful true/false on every match; a signed-in participant
 *       (submitter or claimed co-owner of either pair —
 *       {@link MatchBillService#isParticipantOf}) gets the truth on their OWN
 *       matches and null elsewhere; a signed-in stranger and an anonymous
 *       caller get null everywhere, and the anonymous response keeps the
 *       {@code no-cache} + weak-ETag + 304 contract.</li>
 *   <li>{@code PUT …/matches/{id}} (score save, the offline-queue path)
 *       returns {@code hasDrinks == null} and does not run the drinks
 *       query.</li>
 *   <li>{@code PATCH …/override-score} still returns a truthful
 *       {@code hasDrinks} for the organiser.</li>
 * </ul>
 *
 * <p>Fixture: one STARTED tournament, round 1 = m1 (A vs C, drinks) and m2
 * (D vs B, no drinks), round 2 = m3 (E vs F, drinks). Pair A is submitted by
 * {@code playerA}; pair B only has {@code playerB} as claimed co-owner and
 * sits in the pair2 slot. Same caller-switching stand-in for
 * {@link CurrentUser} as {@code AvatarPresetTest}, extended with an admin
 * flag. Runs against the docker-compose Postgres; deleting the tournament
 * cascades to rounds, matches, pairs and drinks.
 */
@QuarkusTest
class RoundHasDrinksTest {

    /** {@link CurrentUser} stand-in: uid null = anonymous; admin toggles the role claim. */
    public static class SwitchableUser extends CurrentUser {
        volatile String uid;
        volatile boolean admin;

        @Override public String requireUid() { return uid; }
        @Override public Optional<String> uid() { return Optional.ofNullable(uid); }
        @Override public String uidOrNull() { return uid; }
        @Override public boolean isAnonymous() { return uid == null; }
        @Override public boolean isAdmin() { return admin; }
        @Override public String displayName() { return "HasDrinks Tester"; }
    }

    private final String suffix = UUID.randomUUID().toString();
    private final String organiserUid = "hasdrinks-org-" + suffix;
    private final String adminUid = "hasdrinks-admin-" + suffix;
    private final String playerA = "hasdrinks-a-" + suffix;
    private final String playerB = "hasdrinks-b-" + suffix;
    private final String strangerUid = "hasdrinks-x-" + suffix;

    @Inject EntityManager em;
    @Inject SessionFactory sessionFactory;

    private Long tournamentId;
    private String tournamentUuid;
    private Long round1Id;
    private Long m1Id;
    private Long m2Id;
    private Long m3Id;

    @BeforeEach
    void setUp() {
        QuarkusTransaction.requiringNew().run(() -> {
            Tournaments t = new Tournaments();
            t.setName("HasDrinks " + suffix);
            t.setLocation("x");
            t.setStatus(TournamentStatus.STARTED);
            t.setCreatedByUid(organiserUid);
            t.setCreatedAt(OffsetDateTime.now());
            t.setStartAt(OffsetDateTime.now());
            em.persist(t);

            Pairs a = pair(t, "Ana & Ivo", playerA, null);
            Pairs b = pair(t, "Pero & Mate", null, playerB);
            Pairs c = pair(t, "Luka & Marko", null, null);
            Pairs d = pair(t, "Josip & Tomo", null, null);
            Pairs e = pair(t, "Ante & Stipe", null, null);
            Pairs f = pair(t, "Kreso & Zvonko", null, null);

            Rounds r1 = round(t, 1);
            Rounds r2 = round(t, 2);

            Matches m1 = match(t, r1, 1, a, c);
            Matches m2 = match(t, r1, 2, d, b);
            Matches m3 = match(t, r2, 1, e, f);
            em.flush();

            drink(m1, "Pivo", "2.50", 2);
            drink(m3, "Gemišt", "1.80", 1);
            em.flush();

            tournamentId = t.getId();
            tournamentUuid = t.getUuid().toString();
            round1Id = r1.getId();
            m1Id = m1.getId();
            m2Id = m2.getId();
            m3Id = m3.getId();
        });
    }

    @AfterEach
    void cleanUp() {
        QuarkusTransaction.requiringNew().run(() ->
                em.createNativeQuery("delete from tournaments where id = :id")
                        .setParameter("id", tournamentId)
                        .executeUpdate());
    }

    /* ---------- fixture helpers ---------- */

    private Pairs pair(Tournaments t, String name, String submittedBy, String coSubmittedBy) {
        Pairs p = new Pairs();
        p.setTournament(t);
        p.setName(name);
        p.setPaid(true);
        p.setSubmittedByUid(submittedBy);
        p.setCoSubmittedByUid(coSubmittedBy);
        em.persist(p);
        return p;
    }

    private Rounds round(Tournaments t, int number) {
        Rounds r = new Rounds();
        r.setTournament(t);
        r.setNumber(number);
        r.setStatus(RoundStatus.IN_PROGRESS);
        em.persist(r);
        return r;
    }

    private Matches match(Tournaments t, Rounds r, int tableNo, Pairs p1, Pairs p2) {
        Matches m = new Matches();
        m.setTournament(t);
        m.setRound(r);
        m.setTableNo(tableNo);
        m.setPair1(p1);
        m.setPair2(p2);
        m.setStatus(MatchStatus.SCHEDULED);
        em.persist(m);
        return m;
    }

    private void drink(Matches m, String name, String price, int qty) {
        MatchDrink d = new MatchDrink();
        d.setMatch(m);
        d.setNameSnapshot(name);
        d.setPriceSnapshot(new BigDecimal(price));
        d.setQuantity(qty);
        em.persist(d);
    }

    private SwitchableUser caller(String uid, boolean admin) {
        SwitchableUser me = new SwitchableUser();
        me.uid = uid;
        me.admin = admin;
        QuarkusMock.installMockForType(me, CurrentUser.class);
        return me;
    }

    /** matchId -> hasDrinks (null when absent or null) over every round of the response. */
    private static Map<Long, Boolean> hasDrinksByMatch(String body) {
        Map<Long, Boolean> out = new HashMap<>();
        List<Map<String, Object>> rounds = JsonPath.from(body).getList("$");
        for (Map<String, Object> r : rounds) {
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> matches = (List<Map<String, Object>>) r.get("matches");
            for (Map<String, Object> m : matches) {
                out.put(((Number) m.get("id")).longValue(), (Boolean) m.get("hasDrinks"));
            }
        }
        return out;
    }

    private Map<Long, Boolean> listRounds() {
        String body = given().when().get("/tournaments/" + tournamentUuid + "/rounds")
                .then().statusCode(200)
                .extract().asString();
        Map<Long, Boolean> byId = hasDrinksByMatch(body);
        assertEquals(3, byId.size(), "every fixture match must be in the round list");
        assertTrue(byId.keySet().containsAll(List.of(m1Id, m2Id, m3Id)));
        return byId;
    }

    /* ---------- GET /rounds ---------- */

    @Test
    void organiserGetsTheTruthOnEveryMatch() {
        caller(organiserUid, false);
        Map<Long, Boolean> byId = listRounds();
        assertEquals(Boolean.TRUE, byId.get(m1Id));
        assertEquals(Boolean.FALSE, byId.get(m2Id));
        assertEquals(Boolean.TRUE, byId.get(m3Id));
    }

    @Test
    void adminGetsTheTruthOnEveryMatch() {
        caller(adminUid, true);
        Map<Long, Boolean> byId = listRounds();
        assertEquals(Boolean.TRUE, byId.get(m1Id));
        assertEquals(Boolean.FALSE, byId.get(m2Id));
        assertEquals(Boolean.TRUE, byId.get(m3Id));
    }

    @Test
    void submitterGetsTheTruthOnlyOnTheirOwnMatch() {
        caller(playerA, false);
        Map<Long, Boolean> byId = listRounds();
        assertEquals(Boolean.TRUE, byId.get(m1Id), "own match (pair1 submitter) with drinks");
        assertNull(byId.get(m2Id), "someone else's match must stay null");
        assertNull(byId.get(m3Id), "someone else's match with drinks must stay null");
    }

    @Test
    void coOwnerOnPair2GetsTheTruthOnlyOnTheirOwnMatch() {
        caller(playerB, false);
        Map<Long, Boolean> byId = listRounds();
        assertEquals(Boolean.FALSE, byId.get(m2Id), "own match (pair2 co-owner) without drinks is false, not null");
        assertNull(byId.get(m1Id));
        assertNull(byId.get(m3Id));
    }

    @Test
    void signedInStrangerGetsNullEverywhere() {
        caller(strangerUid, false);
        Map<Long, Boolean> byId = listRounds();
        assertNull(byId.get(m1Id));
        assertNull(byId.get(m2Id));
        assertNull(byId.get(m3Id));
    }

    @Test
    void anonymousGetsNullEverywhereAndKeepsTheRevalidationContract() {
        caller(null, false);
        String url = "/tournaments/" + tournamentUuid + "/rounds";
        var first = given().when().get(url)
                .then().statusCode(200)
                .header("Cache-Control", "no-cache")
                .header("ETag", startsWith("W/\""))
                .extract();
        String etag = first.header("ETag");
        assertNotNull(etag);

        Map<Long, Boolean> byId = hasDrinksByMatch(first.asString());
        assertEquals(3, byId.size());
        assertNull(byId.get(m1Id));
        assertNull(byId.get(m2Id));
        assertNull(byId.get(m3Id));

        given().header("If-None-Match", etag)
                .when().get(url)
                .then().statusCode(304)
                .header("Cache-Control", "no-cache")
                .body(emptyOrNullString());
    }

    /* ---------- score save / override ---------- */

    private Statistics statistics() {
        return sessionFactory.getStatistics();
    }

    /** Executions of {@code MatchDrinkRepository.matchIdsWithDrinks}'s HQL since the last clear. */
    private static long hasDrinksQueryCount(Statistics stats) {
        return Arrays.stream(stats.getQueries())
                .filter(q -> q.contains("distinct d.match.id"))
                .mapToLong(q -> stats.getQueryStatistics(q).getExecutionCount())
                .sum();
    }

    @Test
    @TestSecurity(user = "hasdrinks-organiser", roles = {})
    void scoreSaveReturnsNullHasDrinksWithoutRunningTheDrinksQuery() {
        caller(organiserUid, false);
        Statistics stats = statistics();
        boolean wasEnabled = stats.isStatisticsEnabled();
        stats.setStatisticsEnabled(true);
        stats.clear();
        try {
            given().contentType(ContentType.JSON)
                    .body("{\"score1\":2,\"score2\":1}")
                    .when().put("/tournaments/" + tournamentUuid + "/rounds/" + round1Id + "/matches/" + m1Id)
                    .then().statusCode(200)
                    .body("id", is(m1Id.intValue()))
                    .body("status", is("FINISHED"))
                    // m1 HAS drinks: a truthful stamp would be true, the score save leaves it null.
                    .body("hasDrinks", nullValue());
            assertEquals(0L, hasDrinksQueryCount(stats),
                    "the score save must not run the hasDrinks query");
        } finally {
            stats.setStatisticsEnabled(wasEnabled);
        }
    }

    @Test
    @TestSecurity(user = "hasdrinks-organiser", roles = {})
    void overrideScoreStillCarriesTheTruthForTheOrganiser() {
        caller(organiserUid, false);
        Statistics stats = statistics();
        boolean wasEnabled = stats.isStatisticsEnabled();
        stats.setStatisticsEnabled(true);
        stats.clear();
        try {
            String body = given().contentType(ContentType.JSON)
                    .body("{\"score1\":2,\"score2\":1}")
                    .when().patch("/tournaments/" + tournamentUuid + "/rounds/" + round1Id
                            + "/matches/" + m1Id + "/override-score")
                    .then().statusCode(200)
                    .body("id", is(round1Id.intValue()))
                    .extract().asString();

            Map<Long, Boolean> byId = new HashMap<>();
            List<Map<String, Object>> matches = JsonPath.from(body).getList("matches");
            for (Map<String, Object> m : matches) {
                byId.put(((Number) m.get("id")).longValue(), (Boolean) m.get("hasDrinks"));
            }
            assertEquals(2, byId.size(), "round 1 has exactly m1 and m2");
            assertEquals(Boolean.TRUE, byId.get(m1Id));
            assertEquals(Boolean.FALSE, byId.get(m2Id));
            // Positive control for the statistics probe the score-save test relies on.
            assertTrue(hasDrinksQueryCount(stats) >= 1,
                    "override must run the hasDrinks query (also proves the probe sees it)");
        } finally {
            stats.setStatisticsEnabled(wasEnabled);
        }
    }
}
