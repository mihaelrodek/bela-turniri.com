package hr.mrodek.apps.bela_turniri.repository;

import hr.mrodek.apps.bela_turniri.model.TournamentAuditLog;
import jakarta.enterprise.context.ApplicationScoped;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@ApplicationScoped
public class TournamentAuditLogRepository implements AppRepository<TournamentAuditLog, Long> {

    /**
     * Filtered page of the log, newest first. Every filter is optional;
     * {@code from} is inclusive, {@code to} exclusive.
     */
    public List<TournamentAuditLog> search(Long tournamentId, String actorUid, String action,
                                           OffsetDateTime from, OffsetDateTime to,
                                           int offset, int limit) {
        List<String> where = new ArrayList<>();
        Map<String, Object> params = new HashMap<>();
        if (tournamentId != null) {
            where.add("tournamentId = :tournamentId");
            params.put("tournamentId", tournamentId);
        }
        if (actorUid != null) {
            where.add("actorUid = :actorUid");
            params.put("actorUid", actorUid);
        }
        if (action != null) {
            where.add("action = :action");
            params.put("action", action);
        }
        if (from != null) {
            where.add("createdAt >= :from");
            params.put("from", from);
        }
        if (to != null) {
            where.add("createdAt < :to");
            params.put("to", to);
        }
        String query = (where.isEmpty() ? "" : String.join(" and ", where) + " ")
                + "order by createdAt desc, id desc";
        // Panache's find(String, Map) treats a query starting with "order by"
        // as a bare sort, which is what we want with no filters.
        return find(query, params).range(offset, offset + limit - 1).list();
    }
}
