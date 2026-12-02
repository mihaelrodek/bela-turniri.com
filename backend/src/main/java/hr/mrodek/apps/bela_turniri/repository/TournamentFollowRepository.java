package hr.mrodek.apps.bela_turniri.repository;

import hr.mrodek.apps.bela_turniri.model.TournamentFollow;
import jakarta.enterprise.context.ApplicationScoped;

/**
 * Who follows which tournament. Every method is scoped by the follower's
 * uid — there is deliberately no "who follows this tournament" read.
 */
@ApplicationScoped
public class TournamentFollowRepository implements AppRepository<TournamentFollow, TournamentFollow.Key> {

    /**
     * Idempotent: a second follow of the same tournament is a no-op, also
     * when two requests race (the primary key decides, not a prior read).
     */
    public void follow(String userUid, Long tournamentId) {
        getEntityManager().createNativeQuery("""
                insert into tournament_follows (user_uid, tournament_id, created_at)
                values (:uid, :tid, now())
                on conflict do nothing
                """)
                .setParameter("uid", userUid)
                .setParameter("tid", tournamentId)
                .executeUpdate();
    }

    /** @return number of rows removed — 0 when it was not followed. */
    public long unfollow(String userUid, Long tournamentId) {
        return delete("userUid = ?1 and tournamentId = ?2", userUid, tournamentId);
    }

    /** Every follow of this user — used when an account is deleted. */
    public long deleteByUser(String userUid) {
        if (userUid == null || userUid.isBlank()) return 0;
        return delete("userUid", userUid);
    }
}
