package hr.mrodek.apps.bela_turniri.repository;

import hr.mrodek.apps.bela_turniri.model.TournamentSnapshot;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;

@ApplicationScoped
public class TournamentSnapshotRepository implements AppRepository<TournamentSnapshot, Long> {

    /** Newest first. */
    public List<TournamentSnapshot> findByTournamentId(Long tournamentId) {
        return list("tournamentId = ?1 order by createdAt desc, id desc", tournamentId);
    }

    /** The latest snapshots across all tournaments, newest first. */
    public List<TournamentSnapshot> findRecent(int limit) {
        return find("order by createdAt desc, id desc").page(0, limit).list();
    }
}
