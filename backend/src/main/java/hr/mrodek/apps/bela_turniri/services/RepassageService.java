package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.dtos.PairDto;
import hr.mrodek.apps.bela_turniri.dtos.PairShortDto;
import hr.mrodek.apps.bela_turniri.mappers.PairMapper;
import hr.mrodek.apps.bela_turniri.model.*;
import hr.mrodek.apps.bela_turniri.repository.*;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import hr.mrodek.apps.bela_turniri.enums.MatchKind;
import hr.mrodek.apps.bela_turniri.enums.RepassageKind;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@ApplicationScoped
public class RepassageService {

    @Inject PairsRepository pairsRepo;
    @Inject RoundsRepository roundsRepo;
    @Inject MatchesRepository matchesRepo;
    @Inject RepassagePurchaseRepository repassageRepo;
    @Inject UserProfileRepository userProfileRepo;
    @Inject PairMapper pairMapper;
    @Inject MessageService messages;
    @Inject TournamentAuditService audit;

    @Inject hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster live;

    /**
     * Ping every open tournament page that something changed. The send is
     * deferred until the caller's transaction commits (see LiveBroadcaster).
     */
    private void broadcast(Tournaments t, String scope) {
        if (t == null || t.getUuid() == null) return;
        live.notifyTournament(t.getUuid().toString(), scope);
    }

    /**
     * Buy the eliminated pair a second life (repasaž).
     *
     * <p>Takes the {@link Tournaments} entity, not an id: the only caller is
     * {@code TournamentController.buyExtraLife}, which has already resolved
     * and ownership-checked the tournament through {@code TournamentAccess}
     * inside this very transaction. Re-resolving it here bought a duplicate
     * SELECT and a second, unchecked handle on the row.
     */
    @Transactional
    public PairDto buyExtraLife(Tournaments t, Long pairId) {
        if (t == null) {
            throw new NoSuchElementException(messages.t("tournament.notFound"));
        }

        Pairs p = pairsRepo.findByIdOptional(pairId)
                .filter(x -> x.getDeletedAt() == null)
                .filter(x -> Objects.equals(x.getTournament().getId(), t.getId()))
                .orElseThrow(() -> new NoSuchElementException(messages.t("pair.notFound")));

        // A pair that left ("Izbaci par") is brought back with "Vrati u
        // turnir", never by a bought life. The SPA hides the button.
        if (p.getWithdrawnAt() != null) {
            throw hr.mrodek.apps.bela_turniri.errors.ApiCodes.conflict("PAIR_WITHDRAWN");
        }

        // "Po grupama" has no lives: a group match is not a loss, and a pair
        // bought back into the knockout would have no place in the bracket.
        if (t.getFormat() == hr.mrodek.apps.bela_turniri.enums.TournamentFormat.GROUPS) {
            throw hr.mrodek.apps.bela_turniri.errors.ApiCodes.conflict("NO_LIVES_IN_GROUPS");
        }

        // One life always; a second only when the organiser priced one
        // ("Drugi repasaž" filled in on the tournament form).
        int lives = p.getExtraLives();
        int maxLives = t.getRepassageSecondPrice() != null ? 2 : 1;
        if (lives >= maxLives) {
            throw new IllegalStateException(messages.t("repassage.alreadyPurchased"));
        }
        // A life answers the loss that knocked the pair out: the first after
        // one loss, the second after two.
        if (p.getLosses() != lives + 1) {
            throw new IllegalStateException(messages.t("repassage.onlyAfterFirstLoss"));
        }

        // Determine the round in which the pair last lost
        Integer lossRound = matchesRepo.findLastLossRoundNumber(t, p);
        if (lossRound == null) {
            throw new IllegalStateException(messages.t("repassage.lossRoundUnknown"));
        }

        // If any round with number > lossRound exists, next round has started → block purchase
        int maxRound = roundsRepo.findTopByTournamentOrderByNumberDesc(t)
                .map(Rounds::getNumber).orElse(0);
        if (maxRound > lossRound) {
            throw new IllegalStateException(messages.t("repassage.nextRoundStarted"));
        }

        // "Repasaž do" (2026-12-06): the stage of the loss decides. The rule
        // itself lives in BracketStage#lifeRefusal (mirrored by the SPA's
        // "Kupi život" button): never after a loss in the final; FIRST_ROUND
        // only for a round-1 loss; SEMIFINALS not for a loss in a round with
        // four or fewer pairs; FINALS / null nothing more.
        String refusal = stageRefusal(t, p, lossRound);
        if (refusal != null) {
            throw new IllegalStateException(messages.t(refusal));
        }

        // Persist purchase record with the loss round number
        RepassagePurchase rp = new RepassagePurchase();
        rp.setTournament(t);
        rp.setPair(p);
        rp.setRoundNumber(lossRound);
        rp.setKind(lives == 0 ? RepassageKind.FIRST : RepassageKind.SECOND);
        rp.setPaidAt(OffsetDateTime.now());
        repassageRepo.save(rp);

        // Flip flags on the pair
        p.changeExtraLives(lives + 1);
        p.setEliminated(false);
        pairsRepo.save(p);

        audit.log(t, TournamentAuditActions.PAIR_EXTRA_LIFE_BOUGHT, d -> {
            TournamentAuditService.putPair(d, "pair", p);
            d.put("lossRoundNumber", lossRound);
            d.put("purchaseId", rp.getId());
            d.put("lifeNumber", lives + 1);
        });

        broadcast(t, hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster.SCOPE_PAIRS);

        // Enrich with submitter display info so the frontend can render the
        // "Prijavio: …" link without an extra round-trip.
        var profilesByUid = p.getSubmittedByUid() == null
                ? java.util.Map.<String, hr.mrodek.apps.bela_turniri.model.UserProfile>of()
                : userProfileRepo.findByUids(java.util.Set.of(p.getSubmittedByUid()));
        return pairMapper.toDtoEnriched(p, profilesByUid);
    }

    /** {@link BracketStage#lifeRefusal} for {@code p}'s loss in round {@code lossRound}. */
    private String stageRefusal(Tournaments t, Pairs p, int lossRound) {
        List<BracketStage.M> roundRows = matchesRepo.findByTournament_Id(t.getId()).stream()
                .filter(m -> m.getRound() != null && Objects.equals(m.getRound().getNumber(), lossRound))
                .map(RoundService::toM)
                .toList();
        BracketStage.M lossMatch = roundRows.stream()
                .filter(m -> m.finished() && m.winner() != null && m.p1() != null && m.p2() != null)
                .filter(m -> !MatchKind.skipsStats(m.kind()))
                .filter(m -> (Objects.equals(m.p1(), p.getId()) || Objects.equals(m.p2(), p.getId()))
                        && !Objects.equals(m.winner(), p.getId()))
                .findFirst()
                .orElse(null);
        Set<Long> active = pairsRepo.findByTournament_Id(t.getId()).stream()
                .filter(x -> !x.isEliminated() && !Objects.equals(x.getId(), p.getId()))
                .map(Pairs::getId)
                .collect(Collectors.toSet());
        return BracketStage.lifeRefusal(t.getRepassageUntil(), lossMatch, roundRows, active);
    }
}
