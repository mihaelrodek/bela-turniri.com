package hr.mrodek.apps.bela_turniri.services;

import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;
import hr.mrodek.apps.bela_turniri.filters.RequestIdFilter;
import hr.mrodek.apps.bela_turniri.model.Matches;
import hr.mrodek.apps.bela_turniri.model.Pairs;
import hr.mrodek.apps.bela_turniri.model.TournamentAuditLog;
import hr.mrodek.apps.bela_turniri.model.Tournaments;
import hr.mrodek.apps.bela_turniri.repository.TournamentAuditLogRepository;
import io.quarkus.arc.Arc;
import io.quarkus.vertx.http.runtime.CurrentVertxRequest;
import io.vertx.ext.web.RoutingContext;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import org.jboss.logging.Logger;
import org.jboss.logging.MDC;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.temporal.TemporalAccessor;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Consumer;

/**
 * "Who did what to which tournament" (2026-12-06: a tournament was reset in
 * the middle of its final round and nobody could tell who). One call per
 * successful action, one {@code tournament_audit_log} row each.
 *
 * <h2>Transaction</h2>
 * The row is persisted in the CALLER's transaction ({@code REQUIRED} joins
 * it), so it exists if and only if the action itself commits: a refused or
 * rolled-back action leaves nothing behind. Callers therefore log after
 * their guards have passed, never before. An idempotent replay
 * ({@link IdempotencyService}) does not run the work again, and the audit
 * call sits inside the work, so a replay is never logged twice.
 *
 * <h2>Cost</h2>
 * One INSERT, nothing else: the actor comes off the verified token already
 * in memory, the request id off the MDC, the ip off the current request.
 * Callers build {@code details} only from entities they have already loaded.
 *
 * <h2>Privacy</h2>
 * {@code details} carries ids, names and old → new values only: never
 * tokens (claim, waiter, write, bearer), codes, push endpoints or request
 * bodies, and a phone number only when the action changed that number.
 */
@ApplicationScoped
public class TournamentAuditService {

    private static final Logger LOG = Logger.getLogger(TournamentAuditService.class);

    /** Longest string kept in {@code details}. */
    private static final int MAX_TEXT = 300;

    public static final String SYSTEM_ACTOR = "SYSTEM";

    @Inject TournamentAuditLogRepository repo;
    @Inject CurrentUser currentUser;
    @Inject AuditContext auditContext;
    @Inject CurrentVertxRequest currentVertxRequest;

    /** Log {@code action} on {@code t}, with no details. */
    @Transactional
    public void log(Tournaments t, String action) {
        log(t, action, null, null);
    }

    /** Log {@code action} on {@code t}; {@code details} fills the JSON object (may be null). */
    @Transactional
    public void log(Tournaments t, String action, Consumer<ObjectNode> details) {
        log(t, action, null, details);
    }

    /**
     * As {@link #log(Tournaments, String, Consumer)}, with the name to record
     * when the caller has no account (a self-registration typed by an
     * anonymous player, a blok link requested without signing in).
     */
    @Transactional
    public void log(Tournaments t, String action, String anonymousName, Consumer<ObjectNode> details) {
        if (t == null || t.getId() == null) return;

        TournamentAuditLog row = new TournamentAuditLog();
        row.setTournamentId(t.getId());
        row.setTournamentUuid(t.getUuid());
        row.setAction(action);
        row.setCreatedAt(OffsetDateTime.now());

        ObjectNode d = JsonNodeFactory.instance.objectNode();
        fillActor(row, d, anonymousName);

        if (details != null) {
            try {
                details.accept(d);
            } catch (RuntimeException e) {
                // A bug in a details lambda must never cost the action — or
                // its audit row. Keep the row, say what went missing.
                LOG.warnf(e, "Audit details for %s on tournament %d could not be built", action, t.getId());
                d.put("detailsError", e.getClass().getSimpleName());
            }
        }
        row.setDetails(d.isEmpty() ? null : d);
        repo.persist(row);
    }

    /* ===================== actor / request ===================== */

    private void fillActor(TournamentAuditLog row, ObjectNode d, String anonymousName) {
        if (!requestActive()) {
            // Scheduled job (StaleTournamentJob) — no caller at all.
            row.setActorName(SYSTEM_ACTOR);
            return;
        }
        String uid = currentUser.uidOrNull();
        row.setActorUid(uid);
        row.setActorAdmin(uid != null && currentUser.isAdmin());
        if (uid != null) {
            row.setActorName(cap(currentUser.displayName(), 300));
            row.setActorEmail(cap(currentUser.email(), 320));
        } else if (auditContext.waiterName() != null) {
            row.setActorName(cap(auditContext.waiterName(), 300));
        } else if (auditContext.viaName() != null) {
            row.setActorName(cap(auditContext.viaName(), 300));
        } else {
            row.setActorName(cap(anonymousName, 300));
        }
        if (auditContext.waiterId() != null) {
            d.put("via", "WAITER");
            d.put("waiterId", auditContext.waiterId());
            d.put("waiterName", text(auditContext.waiterName()));
        } else if (auditContext.via() != null) {
            d.put("via", auditContext.via());
        }
        row.setRequestId(requestId());
        row.setIp(clientIp());
    }

    private static boolean requestActive() {
        try {
            return Arc.container() != null && Arc.container().requestContext().isActive();
        } catch (RuntimeException e) {
            return false;
        }
    }

    /** The id {@link RequestIdFilter} put on the MDC (and on the response header). */
    private String requestId() {
        Object id = MDC.get(RequestIdFilter.MDC_KEY);
        if (id != null) return cap(id.toString(), 64);
        RoutingContext rc = routingContext();
        return rc == null ? null : cap(rc.request().getHeader(RequestIdFilter.HEADER), 64);
    }

    /**
     * Client address the same way the rest of the app reads it
     * ({@code ContactController}, the self-registration throttle): the
     * first hop of {@code X-Forwarded-For}, which Caddy sets in prod, else
     * the socket address (local dev, nothing in front of Quarkus).
     */
    private String clientIp() {
        RoutingContext rc = routingContext();
        if (rc == null) return null;
        String xff = rc.request().getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            int comma = xff.indexOf(',');
            String first = (comma >= 0 ? xff.substring(0, comma) : xff).trim();
            if (!first.isEmpty()) return cap(first, 64);
        }
        var addr = rc.request().remoteAddress();
        return addr == null ? null : cap(addr.hostAddress(), 64);
    }

    private RoutingContext routingContext() {
        try {
            return currentVertxRequest == null ? null : currentVertxRequest.getCurrent();
        } catch (RuntimeException e) {
            return null;
        }
    }

    /* ===================== details helpers ===================== */

    /** {@code key}Id + {@code key}Name of a pair (both null for none / BYE). */
    public static void putPair(ObjectNode n, String key, Pairs p) {
        if (p == null) {
            n.putNull(key + "Id");
            n.putNull(key + "Name");
            return;
        }
        n.put(key + "Id", p.getId());
        n.put(key + "Name", text(p.getName()));
    }

    /** The result fields of a match, as one object (for old / new). */
    public static ObjectNode matchState(Integer score1, Integer score2, Pairs winner, Object status) {
        ObjectNode n = JsonNodeFactory.instance.objectNode();
        n.put("score1", score1);
        n.put("score2", score2);
        putPair(n, "winner", winner);
        n.put("status", status == null ? null : status.toString());
        return n;
    }

    /** Which match: id, round, table, kind and both pairs. Reads only loaded state. */
    public static void putMatch(ObjectNode d, Matches m) {
        d.put("matchId", m.getId());
        if (m.getRound() != null) {
            d.put("roundId", m.getRound().getId());
        }
        d.put("tableNo", m.getTableNo());
        if (m.getKind() != null) d.put("kind", m.getKind().toString());
        putPair(d, "pair1", m.getPair1());
        putPair(d, "pair2", m.getPair2());
    }

    /**
     * Add {@code field: {old, new}} to {@code changes} when the two differ.
     * Numbers compare by value ({@code 5.00} equals {@code 5}).
     */
    public static void change(ObjectNode changes, String field, Object oldValue, Object newValue) {
        if (same(oldValue, newValue)) return;
        ObjectNode c = changes.putObject(field);
        putValue(c, "old", oldValue);
        putValue(c, "new", newValue);
    }

    private static boolean same(Object a, Object b) {
        if (a instanceof BigDecimal x && b instanceof BigDecimal y) return x.compareTo(y) == 0;
        if (a instanceof OffsetDateTime x && b instanceof OffsetDateTime y) return x.isEqual(y);
        return Objects.equals(a, b);
    }

    /** Strings, numbers and booleans only (jsonb note in CLAUDE.md); everything else as text. */
    public static void putValue(ObjectNode n, String key, Object v) {
        if (v == null) n.putNull(key);
        else if (v instanceof Boolean b) n.put(key, b);
        else if (v instanceof Integer i) n.put(key, i);
        else if (v instanceof Long l) n.put(key, l);
        else if (v instanceof Double x) n.put(key, x);
        else if (v instanceof BigDecimal x) n.put(key, x.toPlainString());
        else if (v instanceof TemporalAccessor || v instanceof UUID || v instanceof Enum<?>) n.put(key, v.toString());
        else n.put(key, text(v.toString()));
    }

    /** A user-typed string, capped. */
    public static String text(String s) {
        return cap(s, MAX_TEXT);
    }

    private static String cap(String s, int max) {
        if (s == null) return null;
        return s.length() > max ? s.substring(0, max) : s;
    }
}
