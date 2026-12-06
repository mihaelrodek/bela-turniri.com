package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.enums.TournamentStatus;
import hr.mrodek.apps.bela_turniri.model.Pairs;
import hr.mrodek.apps.bela_turniri.model.Tournaments;
import hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster;
import hr.mrodek.apps.bela_turniri.repository.PairsRepository;
import hr.mrodek.apps.bela_turniri.repository.TournamentsRepository;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import org.jboss.logging.Logger;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.stream.Stream;

/**
 * Closes tournaments nobody is running (2026-12-01, owner).
 *
 * <p>A tournament is often announced on the site and then played on paper,
 * or not led through the app to its end. It stayed "Nadolazeći" / "U tijeku"
 * for ever, until the admin finished it by hand. This job does that hand's
 * work: once a tournament's announced start is more than
 * {@link #STALE_AFTER_HOURS} hours old AND nothing has happened in it for
 * that long, it becomes FINISHED.
 *
 * <h2>"Nothing has happened"</h2>
 * A tournament that really is being played over two days must not be closed
 * under its players, so the latest of these counts as activity:
 * <ul>
 *   <li>the tournament row itself being changed (start, settings, podium…),</li>
 *   <li>a round being drawn or finished,</li>
 *   <li>a pair being changed — which is what a finished match does to both
 *       pairs (wins / losses / elimination), and what a late sign-up or a
 *       paid kotizacija does too.</li>
 * </ul>
 * Matches carry no timestamp of their own, which is why the pairs stand in
 * for them. Any of it inside the window postpones the close by a full window.
 *
 * <h2>What closing does</h2>
 * The same thing as the organiser's "Završi ručno": status and winner only.
 * Rounds, matches, elimination flags and {@code started_at} are untouched,
 * so everything played stays readable and an admin can reopen it. The winner
 * is set only when the bracket itself has one — a STARTED tournament with
 * exactly one pair still in; otherwise it finishes without a winner.
 *
 * <p>Hourly, and idempotent: a closed tournament no longer matches.
 */
@ApplicationScoped
public class StaleTournamentJob {

    private static final Logger LOG = Logger.getLogger(StaleTournamentJob.class);

    /** Both the age of the announced start and the required quiet time. */
    public static final int STALE_AFTER_HOURS = 24;

    @Inject TournamentsRepository tournamentsRepo;
    @Inject PairsRepository pairRepo;
    @Inject EntityManager em;
    @Inject LiveBroadcaster live;
    @Inject TournamentAuditService audit;

    @Scheduled(every = "1h", delayed = "5m")
    void scheduledSweep() {
        try {
            sweep(OffsetDateTime.now());
        } catch (Exception e) {
            LOG.warnf(e, "Stale tournament sweep failed (ignored, retried next hour).");
        }
    }

    /** @return how many tournaments were closed — for the log and the tests. */
    @Transactional
    public int sweep(OffsetDateTime now) {
        OffsetDateTime cutoff = now.minusHours(STALE_AFTER_HOURS);
        List<Tournaments> candidates = tournamentsRepo.list(
                "status in ?1 and startAt is not null and startAt < ?2",
                List.of(TournamentStatus.DRAFT, TournamentStatus.STARTED), cutoff);

        int closed = 0;
        for (Tournaments t : candidates) {
            OffsetDateTime last = lastActivity(t);
            if (last != null && last.isAfter(cutoff)) continue;

            TournamentStatus previousStatus = t.getStatus();
            t.setWinnerName(soleSurvivor(t));
            t.setStatus(TournamentStatus.FINISHED);
            t.setUpdatedAt(now);
            OffsetDateTime lastActivity = last;
            audit.log(t, TournamentAuditActions.TOURNAMENT_AUTO_FINISHED, TournamentAuditService.SYSTEM_ACTOR, d -> {
                TournamentAuditService.putValue(d, "previousStatus", previousStatus);
                d.put("winnerName", TournamentAuditService.text(t.getWinnerName()));
                TournamentAuditService.putValue(d, "lastActivity", lastActivity);
                d.put("staleAfterHours", STALE_AFTER_HOURS);
            });
            if (t.getUuid() != null) {
                live.notifyTournament(t.getUuid().toString(), LiveBroadcaster.SCOPE_TOURNAMENT);
            }
            closed++;
            LOG.infof("Stale tournament closed: id=%d \"%s\" (start %s, last activity %s, winner %s).",
                    t.getId(), t.getName(), t.getStartAt(), last, t.getWinnerName());
        }
        return closed;
    }

    /** The latest instant anything was done in the tournament, or null. */
    private OffsetDateTime lastActivity(Tournaments t) {
        Object[] rounds = (Object[]) em.createQuery(
                        "select max(r.createdAt), max(r.completedAt) from Rounds r where r.tournament.id = :id")
                .setParameter("id", t.getId()).getSingleResult();
        OffsetDateTime pairs = em.createQuery(
                        "select max(p.updatedAt) from Pairs p where p.tournament.id = :id", OffsetDateTime.class)
                .setParameter("id", t.getId()).getSingleResult();
        return Stream.of(t.getUpdatedAt(), t.getStartedAt(), (OffsetDateTime) rounds[0], (OffsetDateTime) rounds[1], pairs)
                .filter(java.util.Objects::nonNull)
                .max(OffsetDateTime::compareTo)
                .orElse(null);
    }

    /** The one pair still in a STARTED bracket, else null. */
    private String soleSurvivor(Tournaments t) {
        if (t.getStatus() != TournamentStatus.STARTED) return null;
        List<Pairs> active = pairRepo.findByTournament_Id(t.getId()).stream()
                .filter(p -> !p.isEliminated() && !p.isPendingApproval())
                .toList();
        return active.size() == 1 ? active.get(0).getName() : null;
    }
}
