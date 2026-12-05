package hr.mrodek.apps.bela_turniri.repository;

import hr.mrodek.apps.bela_turniri.model.Pairs;
import hr.mrodek.apps.bela_turniri.model.RepassagePurchase;
import hr.mrodek.apps.bela_turniri.model.Tournaments;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;

@ApplicationScoped
public class RepassagePurchaseRepository implements AppRepository<RepassagePurchase, Long> {

    public List<RepassagePurchase> findByTournamentAndPairOrderByPaidAtAsc(Tournaments tournament, Pairs pair) {
        return list("tournament = ?1 and pair = ?2", Sort.by("paidAt").ascending(), tournament, pair);
    }

    /** Lives bought after a loss in the given round — what a reset of that round must undo. */
    public List<RepassagePurchase> findByTournamentAndRoundNumber(Tournaments tournament, int roundNumber) {
        return list("tournament = ?1 and roundNumber = ?2", tournament, roundNumber);
    }

    public long deleteByTournament(Tournaments tournament) {
        return delete("tournament", tournament);
    }
}
