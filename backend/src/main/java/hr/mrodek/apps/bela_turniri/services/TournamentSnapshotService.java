package hr.mrodek.apps.bela_turniri.services;

import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;
import hr.mrodek.apps.bela_turniri.model.*;
import hr.mrodek.apps.bela_turniri.repository.*;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.jboss.logging.Logger;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Copies a tournament's played state into {@code tournament_snapshots}
 * before a reset deletes it (2026-12-06: a finished tournament was reset and
 * nothing of it was left). Called from {@code TournamentLifecycleService.reset}
 * and {@code RoundService.hardResetRound}, inside their transaction — so the
 * snapshot is written if and only if the reset itself commits.
 *
 * <p>The payload is self-contained: names are copied next to ids, because
 * the ids it refers to (rounds, matches) are about to stop existing.
 */
@ApplicationScoped
public class TournamentSnapshotService {

    private static final Logger LOG = Logger.getLogger(TournamentSnapshotService.class);

    public static final String TOURNAMENT_RESET = "TOURNAMENT_RESET";
    public static final String ROUND_RESET = "ROUND_RESET";

    @Inject PairsRepository pairsRepo;
    @Inject RoundsRepository roundsRepo;
    @Inject MatchesRepository matchesRepo;
    @Inject MatchDrinkRepository drinkRepo;
    @Inject RepassagePurchaseRepository repassageRepo;
    @Inject TournamentSnapshotRepository snapshotRepo;
    @Inject CurrentUser currentUser;

    /**
     * Store a snapshot, unless the tournament has nothing played to lose (no
     * rounds). Returns the stored row, or null when there was nothing to keep.
     *
     * @param roundNumber the round being reset, or null for a whole-tournament reset
     */
    public TournamentSnapshot capture(Tournaments t, String reason, Integer roundNumber) {
        List<Rounds> rounds = roundsRepo.findByTournamentOrderByNumberAsc(t);
        if (rounds.isEmpty()) return null;

        JsonNodeFactory f = JsonNodeFactory.instance;
        ObjectNode root = f.objectNode();
        root.put("v", 1);

        ObjectNode tn = root.putObject("tournament");
        tn.put("id", t.getId());
        tn.put("uuid", str(t.getUuid()));
        tn.put("name", t.getName());
        tn.put("status", str(t.getStatus()));
        tn.put("scoreEntry", str(t.getScoreEntry()));
        tn.put("format", str(t.getFormat()));
        tn.put("startAt", str(t.getStartAt()));
        tn.put("startedAt", str(t.getStartedAt()));
        tn.put("winnerName", t.getWinnerName());
        tn.put("secondPlaceName", t.getSecondPlaceName());
        tn.put("thirdPlaceName", t.getThirdPlaceName());

        ArrayNode pairs = root.putArray("pairs");
        for (Pairs p : pairsRepo.findByTournament_Id(t.getId())) {
            ObjectNode pn = pairs.addObject();
            pn.put("id", p.getId());
            pn.put("name", p.getName());
            pn.put("wins", p.getWins());
            pn.put("losses", p.getLosses());
            pn.put("eliminated", p.isEliminated());
            pn.put("extraLife", p.isExtraLife());
            pn.put("extraLives", p.getExtraLives());
            pn.put("paid", p.isPaid());
        }

        // Drinks per match, one query for the whole tournament.
        List<Matches> allMatches = matchesRepo.findByTournament_Id(t.getId());
        Map<Long, List<MatchDrink>> drinksByMatch = new HashMap<>();
        if (!allMatches.isEmpty()) {
            for (MatchDrink d : drinkRepo.findByMatchIds(allMatches.stream().map(Matches::getId).toList())) {
                if (d.getMatch() == null) continue;
                drinksByMatch.computeIfAbsent(d.getMatch().getId(), k -> new ArrayList<>()).add(d);
            }
        }

        ArrayNode roundsNode = root.putArray("rounds");
        for (Rounds r : rounds) {
            ObjectNode rn = roundsNode.addObject();
            rn.put("number", r.getNumber());
            rn.put("status", str(r.getStatus()));
            rn.put("createdAt", str(r.getCreatedAt()));
            rn.put("completedAt", str(r.getCompletedAt()));
            ArrayNode ms = rn.putArray("matches");
            for (Matches m : allMatches) {
                if (m.getRound() == null || !m.getRound().getId().equals(r.getId())) continue;
                ObjectNode mn = ms.addObject();
                mn.put("tableNo", m.getTableNo());
                putPair(mn, "pair1", m.getPair1());
                putPair(mn, "pair2", m.getPair2());
                mn.put("score1", m.getScore1());
                mn.put("score2", m.getScore2());
                putPair(mn, "winner", m.getWinnerPair());
                mn.put("status", str(m.getStatus()));
                mn.put("kind", str(m.getKind()));
                mn.put("paidAt", str(m.getPaidAt()));
                mn.put("paidByName", m.getPaidByName());
                List<MatchDrink> drinks = drinksByMatch.get(m.getId());
                if (drinks != null) {
                    ArrayNode dn = mn.putArray("drinks");
                    for (MatchDrink d : drinks) {
                        ObjectNode x = dn.addObject();
                        x.put("name", d.getNameSnapshot());
                        x.put("price", d.getPriceSnapshot() == null ? null : d.getPriceSnapshot().toPlainString());
                        x.put("quantity", d.getQuantity());
                    }
                }
            }
        }

        ArrayNode lives = root.putArray("lives");
        for (RepassagePurchase rp : repassageRepo.list("tournament", t)) {
            ObjectNode ln = lives.addObject();
            putPair(ln, "pair", rp.getPair());
            ln.put("roundNumber", rp.getRoundNumber());
            ln.put("paidAt", str(rp.getPaidAt()));
        }

        TournamentSnapshot s = new TournamentSnapshot();
        s.setTournamentId(t.getId());
        s.setTournamentUuid(t.getUuid());
        s.setTournamentName(t.getName());
        s.setReason(reason);
        s.setRoundNumber(roundNumber);
        s.setCreatedAt(OffsetDateTime.now());
        s.setCreatedByUid(currentUser.uidOrNull());
        s.setCreatedByName(currentUser.displayName());
        s.setPayload(root);
        snapshotRepo.save(s);

        // The matches and drinks were loaded only to be copied. Both resets
        // remove them with bulk deletes, which leave a loaded entity managed;
        // the round reset then removes the round itself, and the next flush
        // found a live match pointing at it and threw
        // TransientPropertyValueException (2026-12-06). Flush first, so
        // nothing a caller changed before the snapshot is lost.
        var em = matchesRepo.getEntityManager();
        em.flush();
        drinksByMatch.values().forEach(list -> list.forEach(em::detach));
        allMatches.forEach(em::detach);

        // Who reset what, in the application log as well (the AUTHZ lines
        // only cover refusals).
        LOG.warnf("RESET %s tournament=%s (%s) round=%s by uid=%s name=%s rounds=%d matches=%d",
                reason, t.getUuid(), t.getName(), roundNumber,
                s.getCreatedByUid(), s.getCreatedByName(), rounds.size(), allMatches.size());
        return s;
    }

    private static void putPair(ObjectNode n, String key, Pairs p) {
        if (p == null) {
            n.putNull(key + "Id");
            n.putNull(key + "Name");
            return;
        }
        n.put(key + "Id", p.getId());
        n.put(key + "Name", p.getName());
    }

    private static String str(Object o) {
        return o == null ? null : o.toString();
    }
}
