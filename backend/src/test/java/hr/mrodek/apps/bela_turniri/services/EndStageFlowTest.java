package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.enums.RepassageUntil;
import hr.mrodek.apps.bela_turniri.enums.ScoreEntryMode;
import hr.mrodek.apps.bela_turniri.enums.TournamentStatus;
import hr.mrodek.apps.bela_turniri.model.Pairs;
import hr.mrodek.apps.bela_turniri.model.Tournaments;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.TestSecurity;
import io.restassured.http.ContentType;
import io.restassured.path.json.JsonPath;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * End of the bracket (2026-12-06): automatic final + third place after a
 * semifinal, the three-pair choice (round robin / straight to the final),
 * "Repasaž do" on buying a life, and the podium fill. Drives the real
 * endpoints against the docker-compose Postgres, winner-only results.
 */
@QuarkusTest
class EndStageFlowTest {

    private final String suffix = UUID.randomUUID().toString();
    private final String organiserUid = "endstage-org-" + suffix;

    @Inject EntityManager em;

    private Long tournamentId;
    private String uuid;
    private final Map<Long, String> names = new HashMap<>();

    @AfterEach
    void cleanUp() {
        if (tournamentId == null) return;
        QuarkusTransaction.requiringNew().run(() -> {
            em.createNativeQuery("delete from repassage_purchase where tournament_id = :id")
                    .setParameter("id", tournamentId).executeUpdate();
            em.createNativeQuery("delete from tournaments where id = :id")
                    .setParameter("id", tournamentId).executeUpdate();
        });
    }

    /* ---------- semifinal → final + third place ---------- */

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void semifinalLeadsToFinalAndThirdPlaceAndThePodiumFills() {
        List<Long> ids = setUp(4, RepassageUntil.FINALS);

        JsonPath semis = draw(null);
        assertEquals(2, semis.getList("matches").size());
        decideAll(semis); // pair1 wins each

        JsonPath fin = draw(null);
        assertEquals(2, fin.getList("matches").size());
        assertEquals("FINAL", fin.getString("matches[0].kind"));
        assertEquals("THIRD_PLACE", fin.getString("matches[1].kind"));
        long w1 = fin.getLong("matches[0].pair1Id"), w2 = fin.getLong("matches[0].pair2Id");
        long l1 = fin.getLong("matches[1].pair1Id"), l2 = fin.getLong("matches[1].pair2Id");

        // third place result first: it must not touch the pairs
        Pairs before = pair(l1);
        mark(fin, 1, l1);
        Pairs after = pair(l1);
        assertEquals(before.getWins(), after.getWins());
        assertEquals(before.getLosses(), after.getLosses());
        assertTrue(after.isEliminated(), "a third-place win never brings a pair back");
        assertEquals(1, pair(l2).getLosses(), "only the semifinal loss counts");

        mark(fin, 0, w1);
        given().contentType(ContentType.JSON).when().post("/tournaments/" + uuid + "/finish").then().statusCode(200)
                .body("winnerName", is(names.get(w1)))
                .body("secondPlaceName", is(names.get(w2)))
                .body("thirdPlaceName", is(names.get(l1)));
        assertEquals(4, ids.size());
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void thirdPlaceDecidedAfterTheFinishFillsTheEmptySlot() {
        setUp(4, RepassageUntil.FINALS);
        decideAll(draw(null));
        JsonPath fin = draw(null);
        long w1 = fin.getLong("matches[0].pair1Id");
        long l2 = fin.getLong("matches[1].pair2Id");
        mark(fin, 0, w1);

        // FINALS allows lives up to the final, never for the final itself
        long finalLoser = fin.getLong("matches[0].pair2Id");
        given().contentType(ContentType.JSON)
                .when().post("/tournaments/" + uuid + "/pairs/" + finalLoser + "/extra-life")
                .then().statusCode(409);

        given().contentType(ContentType.JSON).when().post("/tournaments/" + uuid + "/finish").then().statusCode(200)
                .body("thirdPlaceName", is((String) null));

        mark(fin, 1, l2);
        assertEquals(names.get(l2), tournament().getThirdPlaceName());
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void semifinalsRuleBlocksASemifinalLoss() {
        setUp(4, RepassageUntil.SEMIFINALS);
        JsonPath semis = draw(null);
        decideAll(semis);
        long semiLoser = semis.getLong("matches[0].pair2Id");
        given().contentType(ContentType.JSON).when().post("/tournaments/" + uuid + "/pairs/" + semiLoser + "/extra-life")
                .then().statusCode(409);
        assertFalse(pair(semiLoser).isExtraLife());
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void finalsRuleLetsASemifinalLoserBuyALifeAndThenThereIsNoAutoFinal() {
        setUp(4, RepassageUntil.FINALS);
        JsonPath semis = draw(null);
        decideAll(semis);
        long semiLoser = semis.getLong("matches[0].pair2Id");
        given().contentType(ContentType.JSON).when().post("/tournaments/" + uuid + "/pairs/" + semiLoser + "/extra-life")
                .then().statusCode(200);
        // three active → the organiser must choose
        given().contentType(ContentType.JSON).body("{}")
                .when().post("/tournaments/" + uuid + "/rounds/draw")
                .then().statusCode(409).body(containsString("THREE_PAIRS_CHOICE_REQUIRED"));
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void firstRoundRuleRefusesALossInRoundTwo() {
        setUp(8, RepassageUntil.FIRST_ROUND);
        JsonPath r1 = draw(null);
        decideAll(r1);
        JsonPath r2 = draw(null);
        decideAll(r2);
        long r2Loser = r2.getLong("matches[0].pair2Id");
        given().contentType(ContentType.JSON).when().post("/tournaments/" + uuid + "/pairs/" + r2Loser + "/extra-life")
                .then().statusCode(409);
    }

    /* ---------- three pairs ---------- */

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void threePairsWithoutAChoiceIs409AndABadChoiceIs400() {
        setUp(3, RepassageUntil.FINALS);
        given().contentType(ContentType.JSON).when().post("/tournaments/" + uuid + "/rounds/draw")
                .then().statusCode(409).body(containsString("THREE_PAIRS_CHOICE_REQUIRED"));
        given().contentType(ContentType.JSON).body("{\"threePairs\":\"LEAGUE\"}")
                .when().post("/tournaments/" + uuid + "/rounds/draw")
                .then().statusCode(400);
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void roundRobinEliminatesOnlyOnceTheLeagueIsDone() {
        List<Long> ids = setUp(3, RepassageUntil.FINALS);
        JsonPath rr = draw("{\"threePairs\":\"ROUND_ROBIN\"}");
        assertEquals(3, rr.getList("matches").size());
        for (int i = 0; i < 3; i++) assertEquals("ROUND_ROBIN", rr.getString("matches[" + i + "].kind"));

        // the pair seated first in match 1 wins both of its matches
        long a = rr.getLong("matches[0].pair1Id");
        long b = rr.getLong("matches[0].pair2Id");
        mark(rr, 0, a);
        mark(rr, 1, a); // c–a: a wins
        for (Long id : ids) assertFalse(pair(id).isEliminated(), "nobody is out mid-league");
        mark(rr, 2, b); // b–c: b wins

        assertFalse(pair(a).isEliminated());
        long c = ids.stream().filter(x -> x != a && x != b).findFirst().orElseThrow();
        assertTrue(pair(b).isEliminated());
        assertTrue(pair(c).isEliminated());
        assertEquals(0, pair(c).getLosses(), "league results are not losses");

        given().contentType(ContentType.JSON).when().post("/tournaments/" + uuid + "/finish").then().statusCode(200)
                .body("winnerName", is(names.get(a)))
                .body("secondPlaceName", is(names.get(b)))
                .body("thirdPlaceName", is(names.get(c)));
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void roundRobinTieKeepsEveryoneInAndFinishIsRefused() {
        setUp(3, RepassageUntil.FINALS);
        JsonPath rr = draw("{\"threePairs\":\"ROUND_ROBIN\"}");
        for (int i = 0; i < 3; i++) mark(rr, i, rr.getLong("matches[" + i + "].pair1Id")); // a>b, c>a, b>c
        given().contentType(ContentType.JSON).when().post("/tournaments/" + uuid + "/finish").then().statusCode(409);
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void byeToFinalPlaysAPlayoffThenTheFinal() {
        List<Long> ids = setUp(3, RepassageUntil.FINALS);
        long chosen = ids.get(2);
        JsonPath po = draw("{\"threePairs\":\"BYE_TO_FINAL\",\"byePairId\":" + chosen + "}");
        assertEquals("PLAYOFF", po.getString("matches[0].kind"));
        assertEquals(chosen, po.getLong("matches[1].pair1Id"));
        assertNull(po.get("matches[1].pair2Id"));
        long p1 = po.getLong("matches[0].pair1Id"), p2 = po.getLong("matches[0].pair2Id");
        mark(po, 0, p1);
        given().contentType(ContentType.JSON)
                .when().put("/tournaments/" + uuid + "/rounds/" + po.getLong("id") + "/finish")
                .then().statusCode(200);

        JsonPath fin = draw(null);
        assertEquals(1, fin.getList("matches").size());
        assertEquals("FINAL", fin.getString("matches[0].kind"));
        assertEquals(chosen, fin.getLong("matches[0].pair1Id"));
        mark(fin, 0, chosen);
        given().contentType(ContentType.JSON).when().post("/tournaments/" + uuid + "/finish").then().statusCode(200)
                .body("winnerName", is(names.get(chosen)))
                .body("secondPlaceName", is(names.get(p1)))
                .body("thirdPlaceName", is(names.get(p2)));
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void byeToFinalRejectsAForeignByePair() {
        setUp(3, RepassageUntil.FINALS);
        given().contentType(ContentType.JSON).body("{\"threePairs\":\"BYE_TO_FINAL\",\"byePairId\":-5}")
                .when().post("/tournaments/" + uuid + "/rounds/draw")
                .then().statusCode(400);
    }

    @Test
    @TestSecurity(user = "organiser", roles = {})
    void twoPairsWithoutASemifinalIsAPlainLastMatch() {
        setUp(2, RepassageUntil.FINALS);
        JsonPath r = draw(null);
        assertEquals(1, r.getList("matches").size());
        assertNull(r.get("matches[0].kind"));
    }

    /* ---------- helpers ---------- */

    private List<Long> setUp(int n, RepassageUntil until) {
        RoundHasDrinksTest.SwitchableUser me = new RoundHasDrinksTest.SwitchableUser();
        me.uid = organiserUid;
        QuarkusMock.installMockForType(me, CurrentUser.class);
        List<Long> ids = new ArrayList<>();
        QuarkusTransaction.requiringNew().run(() -> {
            Tournaments t = new Tournaments();
            t.setName("EndStage " + suffix);
            t.setLocation("x");
            t.setStatus(TournamentStatus.STARTED);
            t.setScoreEntry(ScoreEntryMode.WINNER);
            t.setRepassageUntil(until);
            t.setCreatedByUid(organiserUid);
            t.setCreatedAt(OffsetDateTime.now());
            t.setStartAt(OffsetDateTime.now().plusDays(1));
            em.persist(t);
            for (int i = 0; i < n; i++) {
                Pairs p = new Pairs();
                p.setTournament(t);
                p.setName("Par " + i + " " + suffix.substring(0, 6));
                p.setPaid(true);
                em.persist(p);
                em.flush();
                ids.add(p.getId());
                names.put(p.getId(), p.getName());
            }
            tournamentId = t.getId();
            uuid = t.getUuid().toString();
        });
        return ids;
    }

    private JsonPath draw(String body) {
        var req = given().contentType(ContentType.JSON).body(body == null ? "{}" : body);
        return req.when().post("/tournaments/" + uuid + "/rounds/draw")
                .then().statusCode(200).extract().jsonPath();
    }

    /** Pair1 wins every two-pair match of the round. */
    private void decideAll(JsonPath round) {
        int n = round.getList("matches").size();
        for (int i = 0; i < n; i++) {
            if (round.get("matches[" + i + "].pair2Id") == null) continue;
            mark(round, i, round.getLong("matches[" + i + "].pair1Id"));
        }
        given().contentType(ContentType.JSON)
                .when().put("/tournaments/" + uuid + "/rounds/" + round.getLong("id") + "/finish")
                .then().statusCode(200);
    }

    private void mark(JsonPath round, int idx, long winner) {
        given().contentType(ContentType.JSON)
                .body("{\"winnerOnly\":true,\"winnerPairId\":" + winner + "}")
                .when().put("/tournaments/" + uuid + "/rounds/" + round.getLong("id")
                        + "/matches/" + round.getLong("matches[" + idx + "].id"))
                .then().statusCode(200);
    }

    private Pairs pair(long id) {
        return QuarkusTransaction.requiringNew().call(() -> em.find(Pairs.class, id));
    }

    private Tournaments tournament() {
        return QuarkusTransaction.requiringNew().call(() -> em.find(Tournaments.class, tournamentId));
    }
}
