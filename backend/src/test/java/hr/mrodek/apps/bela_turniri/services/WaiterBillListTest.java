package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.dtos.WaiterBillSummaryDto;
import hr.mrodek.apps.bela_turniri.enums.MatchStatus;
import hr.mrodek.apps.bela_turniri.enums.RoundStatus;
import hr.mrodek.apps.bela_turniri.enums.TournamentStatus;
import hr.mrodek.apps.bela_turniri.model.MatchDrink;
import hr.mrodek.apps.bela_turniri.model.Matches;
import hr.mrodek.apps.bela_turniri.model.Pairs;
import hr.mrodek.apps.bela_turniri.model.Rounds;
import hr.mrodek.apps.bela_turniri.model.TournamentDrinkPrice;
import hr.mrodek.apps.bela_turniri.model.Tournaments;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link WaiterBillService#listBills} (the "Računi" list), which match lines
 * it shows:
 * <ul>
 *   <li>NO price list: a table is listed iff it has drinks OR {@code paidAt}
 *       is set — a drink-less paid table appears with total 0 and
 *       {@code paid = true}; a table with neither is skipped.</li>
 *   <li>WITH a price list: every non-BYE table is listed, drinks or not.</li>
 *   <li>Either way a BYE ({@code pair2 == null}) is never listed, and
 *       "Ostalo" extra bills are always listed after the match lines.</li>
 * </ul>
 *
 * <p>Fixture: one STARTED tournament, round 1 = t1 (drinks, unpaid), t2 (no
 * drinks, paid), t3 (neither), t4 (BYE, paid). Committed in
 * {@code @BeforeEach}; deleting the tournament cascades to everything.
 */
@QuarkusTest
class WaiterBillListTest {

    @Inject EntityManager em;
    @Inject WaiterBillService waiterBills;
    @Inject ExtraBillService extras;

    private final String suffix = UUID.randomUUID().toString();

    private Long tournamentId;
    private Long drinksId;
    private Long paidId;
    private Long emptyId;
    private Long byeId;

    @BeforeEach
    void setUp() {
        QuarkusTransaction.requiringNew().run(() -> {
            Tournaments t = new Tournaments();
            t.setName("WaiterBillList " + suffix);
            t.setLocation("x");
            t.setStatus(TournamentStatus.STARTED);
            t.setCreatedByUid("waiter-bill-list-org-" + suffix);
            t.setCreatedAt(OffsetDateTime.now());
            t.setStartAt(OffsetDateTime.now());
            em.persist(t);

            Pairs a = pair(t, "Ana & Ivo");
            Pairs b = pair(t, "Pero & Mate");
            Pairs c = pair(t, "Luka & Marko");
            Pairs d = pair(t, "Josip & Tomo");
            Pairs e = pair(t, "Ante & Stipe");
            Pairs f = pair(t, "Kreso & Zvonko");
            Pairs g = pair(t, "Dario & Goran");

            Rounds r = new Rounds();
            r.setTournament(t);
            r.setNumber(1);
            r.setStatus(RoundStatus.IN_PROGRESS);
            em.persist(r);

            Matches withDrinks = match(t, r, 1, a, b);
            Matches paidNoDrinks = match(t, r, 2, c, d);
            paidNoDrinks.setPaidAt(OffsetDateTime.now());
            paidNoDrinks.setPaidByName("Konobar");
            Matches empty = match(t, r, 3, e, f);
            Matches bye = match(t, r, 4, g, null);
            bye.setPaidAt(OffsetDateTime.now());
            em.flush();

            // Drinks recorded without a price row (price_id is a soft link,
            // the snapshot is the source of truth) — as after a cleared cjenik.
            drink(withDrinks, "Pivo", "2.50", 2);
            drink(withDrinks, "Sok", "1.50", 1);
            em.flush();

            tournamentId = t.getId();
            drinksId = withDrinks.getId();
            paidId = paidNoDrinks.getId();
            emptyId = empty.getId();
            byeId = bye.getId();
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

    private Pairs pair(Tournaments t, String name) {
        Pairs p = new Pairs();
        p.setTournament(t);
        p.setName(name);
        p.setPaid(true);
        em.persist(p);
        return p;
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

    private void addPriceList() {
        QuarkusTransaction.requiringNew().run(() -> {
            TournamentDrinkPrice p = new TournamentDrinkPrice();
            p.setTournament(em.find(Tournaments.class, tournamentId));
            p.setName("Pivo");
            p.setPrice(new BigDecimal("2.50"));
            p.setCreatedAt(OffsetDateTime.now());
            p.setUpdatedAt(OffsetDateTime.now());
            em.persist(p);
        });
    }

    private Tournaments tournament() {
        return QuarkusTransaction.requiringNew().call(() -> em.find(Tournaments.class, tournamentId));
    }

    private static List<Long> matchIds(List<WaiterBillSummaryDto> list) {
        return list.stream().filter(b -> "MATCH".equals(b.kind())).map(WaiterBillSummaryDto::matchId).toList();
    }

    private static WaiterBillSummaryDto line(List<WaiterBillSummaryDto> list, Long matchId) {
        return list.stream().filter(b -> matchId.equals(b.matchId())).findFirst()
                .orElseThrow(() -> new AssertionError("match " + matchId + " not listed"));
    }

    /* ---------- no price list ---------- */

    @Test
    void withoutAPriceListOnlyTablesWithDrinksOrPaidAreListed() {
        List<WaiterBillSummaryDto> list = waiterBills.listBills(tournament());

        assertEquals(List.of(drinksId, paidId), matchIds(list),
                "drinks table + paid drink-less table, in table order; empty table and BYE skipped");

        WaiterBillSummaryDto drinks = line(list, drinksId);
        assertEquals(0, new BigDecimal("6.50").compareTo(drinks.total()));
        assertEquals(3, drinks.drinkCount());
        assertFalse(drinks.paid());
        assertNull(drinks.paidAt());
        assertEquals("MATCH", drinks.kind());
        assertEquals(1, drinks.roundNumber());
        assertEquals(1, drinks.tableNo());
        assertEquals("Ana & Ivo", drinks.pair1Name());
        assertEquals("Pero & Mate", drinks.pair2Name());

        WaiterBillSummaryDto paid = line(list, paidId);
        assertEquals(0, BigDecimal.ZERO.compareTo(paid.total()));
        assertEquals(0, paid.drinkCount());
        assertTrue(paid.paid());
        assertNotNull(paid.paidAt());
        assertEquals("Konobar", paid.paidByName());
    }

    @Test
    void withoutAPriceListExtraBillsAreStillListed() {
        Tournaments t = tournament();
        extras.create(t, "Gledatelji");

        List<WaiterBillSummaryDto> list = waiterBills.listBills(t);
        assertEquals(List.of(drinksId, paidId), matchIds(list));
        assertEquals(3, list.size());
        WaiterBillSummaryDto last = list.get(list.size() - 1);
        assertEquals("EXTRA", last.kind());
        assertEquals("Gledatelji", last.label());
        assertNull(last.matchId());
    }

    /* ---------- with a price list: unchanged rule ---------- */

    @Test
    void withAPriceListEveryNonByeTableIsListed() {
        addPriceList();
        List<WaiterBillSummaryDto> list = waiterBills.listBills(tournament());

        assertEquals(List.of(drinksId, paidId, emptyId), matchIds(list),
                "every non-BYE table, in table order; the BYE is still skipped");
        assertFalse(matchIds(list).contains(byeId));

        WaiterBillSummaryDto empty = line(list, emptyId);
        assertEquals(0, BigDecimal.ZERO.compareTo(empty.total()));
        assertEquals(0, empty.drinkCount());
        assertFalse(empty.paid());
        assertEquals("SCHEDULED", empty.matchStatus());

        assertEquals(0, new BigDecimal("6.50").compareTo(line(list, drinksId).total()));
        assertTrue(line(list, paidId).paid());
    }
}
