package hr.mrodek.apps.bela_turniri.services;

import hr.mrodek.apps.bela_turniri.dtos.PairDto;
import hr.mrodek.apps.bela_turniri.enums.TournamentStatus;
import hr.mrodek.apps.bela_turniri.errors.ApiCodes;
import hr.mrodek.apps.bela_turniri.mappers.PairMapper;
import hr.mrodek.apps.bela_turniri.model.Pairs;
import hr.mrodek.apps.bela_turniri.model.Tournaments;
import hr.mrodek.apps.bela_turniri.model.UserProfile;
import hr.mrodek.apps.bela_turniri.repository.PairsRepository;
import hr.mrodek.apps.bela_turniri.repository.UserProfileRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.NotFoundException;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Pair roster of a tournament: listing, bulk replace, approval, payment
 * flag and deletion — everything the organiser does on the "Parovi" tab.
 *
 * <p>Lifted verbatim out of {@code TournamentController}, which had grown
 * to ~980 lines around this logic. The controller now resolves the
 * tournament, asserts access via {@link TournamentAccess}, and delegates.
 *
 * <p>No {@code @Transactional} here on purpose: the JAX-RS resource methods
 * that call in are already transactional, and they pass in a
 * <em>managed</em> {@link Tournaments} loaded inside that same transaction.
 * Opening a second transaction down here would give this service a detached
 * copy whose mutations are silently discarded on commit — the exact bug
 * {@code MatchBillController}'s class javadoc documents.
 */
@ApplicationScoped
public class TournamentPairService {

    @Inject PairsRepository pairRepo;
    @Inject hr.mrodek.apps.bela_turniri.repository.RoundsRepository roundsRepo;
    @Inject hr.mrodek.apps.bela_turniri.repository.MatchesRepository matchesRepo;
    @Inject UserProfileRepository userProfileRepo;
    @Inject PairMapper pairMapper;
    @Inject PushService pushService;
    @Inject TournamentAccess access;
    @Inject CurrentUser currentUser;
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

    /* ===================== Read ===================== */

    public void setPublicVisibility(Tournaments t, boolean pairsPublic) {
        boolean previous = t.isPairsPublic();
        t.setPairsPublic(pairsPublic);
        audit.log(t, TournamentAuditActions.TOURNAMENT_PAIRS_VISIBILITY_CHANGED, d ->
                TournamentAuditService.change(d.putObject("changes"), "pairsPublic", previous, pairsPublic));
        t.setUpdatedAt(OffsetDateTime.now());
        broadcast(t, hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster.SCOPE_TOURNAMENT);
    }

    /**
     * The tournament's pairs as the current viewer is allowed to see them.
     * Claim tokens are emitted only to the primary submitter of each row
     * (so they can copy their own share link) and to the organiser/admin —
     * the share link is the primary's to hand out, not something the whole
     * tournament should be able to read off the API.
     */
    public List<PairDto> listForViewer(Tournaments t) {
        if (!t.isPairsPublic() && !access.canManage(t)) return List.of();
        return toDtoListForViewer(t, pairRepo.findByTournament_Id(t.getId()));
    }

    private List<PairDto> toDtoListForViewer(Tournaments t, List<Pairs> pairs) {
        return pairMapper.toDtoListEnrichedForViewer(
                pairs,
                fetchSubmitterProfiles(pairs),
                currentUser.uidOrNull(),
                access.canManage(t));
    }

    /**
     * Enriched single-pair DTO, for the endpoints that return one row.
     * The contact phone rides along only for a viewer who may manage the
     * tournament — the same gate the list applies, so a single-row endpoint
     * cannot become the hole the list closed.
     */
    public PairDto toDto(Pairs p) {
        boolean manages = access.canManage(p.getTournament());
        return pairMapper.toDtoEnriched(p, fetchSubmitterProfiles(List.of(p)), false, manages);
    }

    /**
     * Bulk-load {@link UserProfile} rows for every distinct submitter UID
     * across the given pairs — primary submitters AND share-link co-owners.
     * One map serves both enrichment lookups in {@code PairMapper}, which
     * is what keeps a 40-pair listing at a single profile query.
     */
    public Map<String, UserProfile> fetchSubmitterProfiles(List<Pairs> pairs) {
        Set<String> uids = new HashSet<>();
        for (var p : pairs) {
            if (p.getSubmittedByUid() != null) uids.add(p.getSubmittedByUid());
            if (p.getCoSubmittedByUid() != null) uids.add(p.getCoSubmittedByUid());
        }
        return userProfileRepo.findByUids(uids);
    }

    /* ===================== Bulk replace ===================== */

    /**
     * Diff the submitted roster against what is stored: rows absent from
     * the payload are deleted, rows carrying a known id are updated in
     * place (so match history keeps pointing at the same pair), and the
     * rest are inserted.
     */
    public List<PairDto> replacePairs(Tournaments tournament, List<PairDto> payload) {
        if (payload == null) {
            throw new jakarta.ws.rs.BadRequestException(messages.t("error.bodyRequired"));
        }
        if (payload.stream().anyMatch(p -> p.name() == null || p.name().trim().isEmpty())) {
            throw new jakarta.ws.rs.BadRequestException(messages.t("pair.nameRequired"));
        }

        // Managed rows for this tx
        var existing = pairRepo.findByTournament_Id(tournament.getId());
        Map<Long, Pairs> byId = existing.stream()
                .filter(p -> p.getId() != null)
                .collect(Collectors.toMap(Pairs::getId, p -> p));

        Set<Long> payloadIds = payload.stream()
                .map(PairDto::id)
                .filter(Objects::nonNull)
                .map(Integer::longValue)
                .collect(Collectors.toSet());

        // 1) remove absent rows first. In DRAFT that is a soft delete (the
        // organiser can restore it from "Obrisani parovi"); once the
        // tournament has started the row may be referenced by matches, so
        // the legacy hard delete is left exactly as it was.
        boolean draft = isDraft(tournament);
        String uid = currentUser.uidOrNull();
        for (var e : existing) {
            if (e.getId() != null && !payloadIds.contains(e.getId())) {
                if (draft) {
                    softDelete(e, uid);
                } else {
                    pairRepo.delete(e);
                }
                logDeleted(tournament, e, !draft, "BULK");
            }
        }

        // 2) update managed rows, collect new rows to insert
        boolean podiumRenamed = false;
        List<Pairs> toInsert = new ArrayList<>();
        for (var in : payload) {
            Long pid = (in.id() == null) ? null : in.id().longValue();

            if (pid != null && byId.containsKey(pid)) {
                var entity = byId.get(pid);
                PairState before = PairState.of(entity);
                pairMapper.updateEntity(entity, in);
                // Once the tournament runs, who is out is decided by results,
                // lives and withdrawals only — never by this payload, which
                // may come from a tab that has not seen the latest change
                // (it would knock a reinstated pair out again, or the reverse).
                if (!draft) entity.setEliminated(before.eliminated());
                clampCounters(entity);
                PairState after = PairState.of(entity);
                if (renamePodium(tournament, before.name(), after.name())) podiumRenamed = true;
                if (!before.equals(after)) {
                    audit.log(tournament, TournamentAuditActions.PAIR_UPDATED, d -> {
                        TournamentAuditService.putPair(d, "pair", entity);
                        before.diff(d.putObject("changes"), after);
                    });
                }
            } else {
                var entity = new Pairs();
                entity.setTournament(tournament);
                pairMapper.updateEntity(entity, in);
                clampCounters(entity);
                toInsert.add(entity);
            }
        }

        if (!toInsert.isEmpty()) {
            pairRepo.saveAll(toInsert);
            for (Pairs added : toInsert) {
                audit.log(tournament, TournamentAuditActions.PAIR_ADDED, d -> {
                    TournamentAuditService.putPair(d, "pair", added);
                    d.put("paid", added.isPaid());
                });
            }
        }

        broadcast(tournament, hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster.SCOPE_PAIRS);
        // The podium lives on the tournament DTO, which a pairs ping does not refetch.
        if (podiumRenamed) {
            broadcast(tournament, hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster.SCOPE_TOURNAMENT);
        }

        return toDtoListForViewer(tournament, pairRepo.findByTournament_Id(tournament.getId()));
    }

    /** A hand-edited roster must never carry negative win/loss counters. */
    private static void clampCounters(Pairs entity) {
        if (entity.getWins() < 0) entity.setWins(0);
        if (entity.getLosses() < 0) entity.setLosses(0);
    }

    /* ===================== Single-pair operations ===================== */

    /**
     * Approve a pending self-registration and notify the player(s).
     *
     * <p>The push only fires when the row was actually pending —
     * re-approving an already-approved pair would send a confusing
     * duplicate. Both the primary submitter and the share-link co-owner
     * are notified, because both see the pair as theirs.
     */
    public PairDto approve(Tournaments t, Long pairId) {
        Pairs pair = requirePairOfTournament(t, pairId);

        boolean wasPending = pair.isPendingApproval();
        pair.setPendingApproval(false);
        if (wasPending) {
            audit.log(t, TournamentAuditActions.PAIR_APPROVED, d ->
                    TournamentAuditService.putPair(d, "pair", pair));
        }

        if (wasPending) {
            String url = "/turniri/" + tournamentRef(t);
            String pairName = pair.getName();
            String tournamentName = t.getName();
            // Composed for the RECIPIENT, not for the organiser who clicked
            // "approve": each owner is notified in their own stored language.
            for (String uid : ownerUids(pair)) {
                pushService.sendToUser(uid, locale -> new PushService.PushPayload(
                        messages.t(locale, "push.pairApproved.title"),
                        messages.t(locale, "push.pairApproved.body", pairName, tournamentName),
                        url));
            }
        }

        broadcast(t, hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster.SCOPE_PAIRS);

        return toDto(pair);
    }

    /** Flip the "platio" flag. {@code @UpdateTimestamp} on Pairs handles the touch. */
    public void setPaid(Tournaments t, Long pairId, boolean paid) {
        Pairs pair = requirePairOfTournament(t, pairId);
        boolean previous = pair.isPaid();
        pair.setPaid(paid);
        audit.log(t, TournamentAuditActions.PAIR_PAID_CHANGED, d -> {
            TournamentAuditService.putPair(d, "pair", pair);
            TournamentAuditService.putValue(d, "old", previous);
            TournamentAuditService.putValue(d, "new", paid);
        });
        broadcast(t, hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster.SCOPE_PAIRS);
    }

    /**
     * Delete a single pair — a SOFT delete: the row stays with
     * {@code deleted_at} set and the organiser can {@link #restore} it until
     * the tournament starts. Refused once the tournament has started:
     * matches reference {@code pair_id}, so removing a pair mid-run would
     * orphan historical results.
     */
    public void deletePair(Tournaments t, Long pairId) {
        if (!isDraft(t)) {
            throw ApiCodes.conflict("TOURNAMENT_ALREADY_STARTED");
        }
        Pairs pair = requirePairOfTournament(t, pairId);
        softDelete(pair, currentUser.uidOrNull());
        logDeleted(t, pair, false, "SINGLE");
        broadcast(t, hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster.SCOPE_PAIRS);
    }

    /**
     * The organiser's "Obrisani parovi" list, most recently deleted first.
     * Caller must have asserted edit access: rows carry the contact phone.
     */
    public List<PairDto> listDeleted(Tournaments t) {
        return toDtoListForViewer(t, pairRepo.findDeletedByTournament_Id(t.getId()));
    }

    /**
     * Bring a soft-deleted pair back. Only while the tournament is in DRAFT
     * (409 {@code TOURNAMENT_ALREADY_STARTED} otherwise) and only while the
     * roster has room (409 {@code PAIRS_FULL} when {@code maxPairs} is set and
     * already reached). 404 when the id is not a deleted pair of this
     * tournament. Every other field — name, paid flag, contact, claim token —
     * is untouched, so the pair returns exactly as it left.
     */
    public PairDto restore(Tournaments t, Long pairId) {
        if (!isDraft(t)) {
            throw ApiCodes.conflict("TOURNAMENT_ALREADY_STARTED");
        }
        Pairs pair = pairRepo.findByIdOptional(pairId)
                .filter(p -> p.getDeletedAt() != null)
                .filter(p -> p.getTournament() != null
                        && Objects.equals(p.getTournament().getId(), t.getId()))
                .orElseThrow(() -> new NotFoundException(messages.t("pair.notFound")));
        if (t.getMaxPairs() != null
                && pairRepo.countActiveByTournament_Id(t.getId()) >= t.getMaxPairs()) {
            throw ApiCodes.conflict("PAIRS_FULL");
        }
        pair.setDeletedAt(null);
        pair.setDeletedByUid(null);
        audit.log(t, TournamentAuditActions.PAIR_RESTORED, d ->
                TournamentAuditService.putPair(d, "pair", pair));
        broadcast(t, hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster.SCOPE_PAIRS);
        return toDto(pair);
    }

    /**
     * "Izbaci par" (2026-12-12): take a pair that left out of a RUNNING
     * tournament. It is marked eliminated — and stays so whatever its losses
     * ({@code Pairs#outWith}) — so no later draw includes it. Its matches are
     * untouched: a table it was still playing at needs its result entered as
     * usual. 409 {@code TOURNAMENT_NOT_STARTED} outside STARTED, 409
     * {@code PAIR_ALREADY_ELIMINATED} for a pair that is already out, 409
     * {@code LAST_ACTIVE_PAIR} for the only pair still in play — with nobody
     * left the tournament could neither draw nor finish.
     */
    public PairDto withdraw(Tournaments t, Long pairId) {
        // Same row lock as a round draw (RoundService#lockAndAssertDrawable):
        // the two are served one after the other, so a draw never runs
        // against a pair set this call is in the middle of changing.
        pairRepo.getEntityManager().lock(t, jakarta.persistence.LockModeType.PESSIMISTIC_WRITE);
        if (t.getStatus() != TournamentStatus.STARTED) {
            throw ApiCodes.conflict("TOURNAMENT_NOT_STARTED");
        }
        Pairs pair = requirePairOfTournament(t, pairId);
        if (pair.isEliminated()) {
            throw ApiCodes.conflict("PAIR_ALREADY_ELIMINATED");
        }
        boolean othersInPlay = pairRepo.findByTournament_Id(t.getId()).stream()
                .anyMatch(x -> !x.isEliminated() && !Objects.equals(x.getId(), pair.getId()));
        if (!othersInPlay) {
            throw ApiCodes.conflict("LAST_ACTIVE_PAIR");
        }
        int round = currentRoundNumber(t);
        pair.setWithdrawnAt(OffsetDateTime.now());
        pair.setWithdrawnRound(round);
        pair.setEliminated(true);
        audit.log(t, TournamentAuditActions.PAIR_WITHDRAWN, d -> {
            TournamentAuditService.putPair(d, "pair", pair);
            d.put("roundNumber", round);
            d.put("wins", pair.getWins());
            d.put("losses", pair.getLosses());
        });
        broadcast(t, hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster.SCOPE_PAIRS);
        return toDto(pair);
    }

    /**
     * "Vrati u turnir": put a withdrawn pair back. Only in the round it left
     * in — once a newer round exists it was drawn without the pair (409
     * {@code NEXT_ROUND_STARTED}); resetting that round opens the way again.
     * The pair returns with the elimination its own losses give it, so one
     * that also lost its match meanwhile stays out (and may buy a life as
     * anyone else). 409 {@code PAIR_NOT_WITHDRAWN} when it is not withdrawn.
     */
    public PairDto reinstate(Tournaments t, Long pairId) {
        // Same row lock as a round draw (RoundService#lockAndAssertDrawable):
        // the two are served one after the other, so a draw never runs
        // against a pair set this call is in the middle of changing.
        pairRepo.getEntityManager().lock(t, jakarta.persistence.LockModeType.PESSIMISTIC_WRITE);
        if (t.getStatus() != TournamentStatus.STARTED) {
            throw ApiCodes.conflict("TOURNAMENT_NOT_STARTED");
        }
        Pairs pair = requirePairOfTournament(t, pairId);
        if (pair.getWithdrawnAt() == null) {
            throw ApiCodes.conflict("PAIR_NOT_WITHDRAWN");
        }
        int withdrawnRound = pair.getWithdrawnRound() == null ? 0 : pair.getWithdrawnRound();
        if (currentRoundNumber(t) > withdrawnRound) {
            throw ApiCodes.conflict("NEXT_ROUND_STARTED");
        }
        pair.setWithdrawnAt(null);
        pair.setWithdrawnRound(null);
        pair.setEliminated(pair.outWith(pair.getLosses()) || outByLeague(t, pair));
        audit.log(t, TournamentAuditActions.PAIR_REINSTATED, d -> {
            TournamentAuditService.putPair(d, "pair", pair);
            d.put("roundNumber", withdrawnRound);
            d.put("eliminated", pair.isEliminated());
        });
        broadcast(t, hr.mrodek.apps.bela_turniri.realtime.LiveBroadcaster.SCOPE_PAIRS);
        return toDto(pair);
    }

    /**
     * A three-pair league eliminates on its table, not through losses
     * (RoundService#overlayLeague): once the newest round is a decided league
     * with a clear leader, everyone else in it is out — a reinstated pair too.
     */
    private boolean outByLeague(Tournaments t, Pairs pair) {
        var newest = roundsRepo.findTopByTournamentOrderByNumberDesc(t).orElse(null);
        if (newest == null) return false;
        var rows = matchesRepo.findByRound(newest).stream()
                .filter(m -> m.getKind() == hr.mrodek.apps.bela_turniri.enums.MatchKind.ROUND_ROBIN)
                .toList();
        boolean inLeague = rows.stream().anyMatch(m ->
                (m.getPair1() != null && Objects.equals(m.getPair1().getId(), pair.getId()))
                        || (m.getPair2() != null && Objects.equals(m.getPair2().getId(), pair.getId())));
        if (!inLeague) return false;
        BracketStage.LeagueOutcome o = BracketStage.league(rows.stream().map(RoundService::toM).toList());
        return o.complete() && o.first() != null && !Objects.equals(o.first(), pair.getId());
    }

    /** Number of the newest round, 0 when none has been drawn. */
    private int currentRoundNumber(Tournaments t) {
        return roundsRepo.findTopByTournamentOrderByNumberDesc(t)
                .map(hr.mrodek.apps.bela_turniri.model.Rounds::getNumber)
                .orElse(0);
    }

    private static boolean isDraft(Tournaments t) {
        return t.getStatus() != TournamentStatus.STARTED && t.getStatus() != TournamentStatus.FINISHED;
    }

    /**
     * One PAIR_DELETED row. {@code pendingApproval} tells a rejected
     * self-registration (the SPA's "Odbij" deletes the pending pair) from a
     * removed roster entry.
     */
    private void logDeleted(Tournaments t, Pairs pair, boolean hard, String source) {
        audit.log(t, TournamentAuditActions.PAIR_DELETED, d -> {
            TournamentAuditService.putPair(d, "pair", pair);
            d.put("hardDelete", hard);
            d.put("source", source);
            d.put("pendingApproval", pair.isPendingApproval());
            d.put("paid", pair.isPaid());
            d.put("wins", pair.getWins());
            d.put("losses", pair.getLosses());
        });
    }

    /**
     * The podium is stored on the tournament as pair NAMES, so a renamed pair
     * (even just "patrik" → "Patrik") has to be renamed there too, or the
     * results card and the link preview keep the old spelling (2026-12-06,
     * owner). Matches like the podium itself does: trimmed, case-insensitive.
     *
     * @return true when a place was rewritten
     */
    private static boolean renamePodium(Tournaments t, String oldName, String newName) {
        if (oldName == null || newName == null) return false;
        String from = oldName.trim();
        String to = newName.trim();
        if (from.isEmpty() || to.isEmpty() || from.equals(to)) return false;
        boolean changed = false;
        if (t.getWinnerName() != null && t.getWinnerName().trim().equalsIgnoreCase(from)) {
            t.setWinnerName(to);
            changed = true;
        }
        if (t.getSecondPlaceName() != null && t.getSecondPlaceName().trim().equalsIgnoreCase(from)) {
            t.setSecondPlaceName(to);
            changed = true;
        }
        if (t.getThirdPlaceName() != null && t.getThirdPlaceName().trim().equalsIgnoreCase(from)) {
            t.setThirdPlaceName(to);
            changed = true;
        }
        return changed;
    }

    /** The roster fields the bulk PUT can change, for the PAIR_UPDATED diff. */
    private record PairState(String name, boolean paid, int wins, int losses,
                             boolean eliminated, boolean extraLife, boolean pendingApproval) {
        static PairState of(Pairs p) {
            return new PairState(p.getName(), p.isPaid(), p.getWins(), p.getLosses(),
                    p.isEliminated(), p.isExtraLife(), p.isPendingApproval());
        }

        void diff(com.fasterxml.jackson.databind.node.ObjectNode changes, PairState after) {
            TournamentAuditService.change(changes, "name", name, after.name);
            TournamentAuditService.change(changes, "paid", paid, after.paid);
            TournamentAuditService.change(changes, "wins", wins, after.wins);
            TournamentAuditService.change(changes, "losses", losses, after.losses);
            TournamentAuditService.change(changes, "eliminated", eliminated, after.eliminated);
            TournamentAuditService.change(changes, "extraLife", extraLife, after.extraLife);
            TournamentAuditService.change(changes, "pendingApproval", pendingApproval, after.pendingApproval);
        }
    }

    private static void softDelete(Pairs pair, String byUid) {
        pair.setDeletedAt(OffsetDateTime.now());
        pair.setDeletedByUid(byUid);
    }

    /* ===================== Shared helpers ===================== */

    /**
     * Load a pair and insist it belongs to {@code t}.
     *
     * <p>A pair id from another tournament answers 404, not 403: the caller
     * is already authorised on {@code t}, so the only thing wrong with the
     * request is that {@code /tournaments/{t}/pairs/{id}} names a resource
     * that does not exist. The old 403 also leaked that the id was real
     * somewhere else.
     */
    private Pairs requirePairOfTournament(Tournaments t, Long pairId) {
        Pairs pair = pairRepo.findByIdOptional(pairId)
                .orElseThrow(() -> new NotFoundException(messages.t("pair.notFound")));
        if (pair.getDeletedAt() != null
                || pair.getTournament() == null
                || !Objects.equals(pair.getTournament().getId(), t.getId())) {
            throw new NotFoundException(messages.t("pair.notFound"));
        }
        return pair;
    }

    /** Slug when there is one, UUID otherwise — the SPA route accepts either. */
    static String tournamentRef(Tournaments t) {
        if (t.getSlug() != null && !t.getSlug().isBlank()) return t.getSlug();
        return t.getUuid() != null ? t.getUuid().toString() : "";
    }

    /** Non-blank UIDs of everyone who counts as an owner of the pair. */
    private static List<String> ownerUids(Pairs pair) {
        List<String> uids = new ArrayList<>(2);
        if (pair.getSubmittedByUid() != null && !pair.getSubmittedByUid().isBlank()) {
            uids.add(pair.getSubmittedByUid());
        }
        if (pair.getCoSubmittedByUid() != null && !pair.getCoSubmittedByUid().isBlank()) {
            uids.add(pair.getCoSubmittedByUid());
        }
        return uids;
    }
}
