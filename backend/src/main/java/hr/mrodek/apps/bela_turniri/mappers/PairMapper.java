package hr.mrodek.apps.bela_turniri.mappers;

import hr.mrodek.apps.bela_turniri.dtos.PairDto;
import hr.mrodek.apps.bela_turniri.model.Pairs;
import hr.mrodek.apps.bela_turniri.model.UserProfile;
import hr.mrodek.apps.bela_turniri.services.DisplayNames;
import jakarta.inject.Inject;
import org.mapstruct.*;

import java.util.List;
import java.util.Map;

/**
 * An abstract CLASS rather than an interface, purely so it can
 * {@code @Inject} {@link DisplayNames}: a pair row shows the submitter's name,
 * and a submitter whose account has been deleted must render as "Obrisani
 * korisnik" with no link instead of as an empty name pointing at a profile
 * that 404s. MapStruct generates {@code PairMapperImpl extends PairMapper},
 * so every existing {@code @Inject PairMapper} call site is unchanged.
 */
@Mapper(componentModel = "cdi", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public abstract class PairMapper {

    @Inject DisplayNames displayNames;

    /* Entity -> DTO (basic, no enrichment) */
    @Mappings({
            @Mapping(target = "id",               source = "id"),
            @Mapping(target = "name",             source = "name"),
            @Mapping(target = "isEliminated",     source = "eliminated"),
            @Mapping(target = "extraLife",        source = "extraLife"),
            @Mapping(target = "wins",             source = "wins"),
            @Mapping(target = "losses",           source = "losses"),
            @Mapping(target = "paid",             source = "paid"),
            @Mapping(target = "submittedByUid",   source = "submittedByUid"),
            @Mapping(target = "pendingApproval",  source = "pendingApproval"),
            @Mapping(target = "coSubmittedByUid", source = "coSubmittedByUid"),
            @Mapping(target = "claimToken",       source = "claimToken"),
            // contactPhone is deliberately NOT mapped here: this basic shape has
            // no viewer to gate on, and a null is the only safe default for a
            // number only the organiser may see. Use toDtoEnriched(..., true).
    })
    public abstract PairDto toDto(Pairs entity);

    public abstract List<PairDto> toDtoList(List<Pairs> entities);

    /* DTO (partial) -> existing Entity (update)
     *
     * IMPORTANT: MapStruct auto-maps every matching-name field by default,
     * even those not listed in @Mappings. That means submittedByUid /
     * pendingApproval / submittedBySlug / submittedByName / coSubmittedByUid
     * / claimToken would silently get overwritten with whatever the client
     * sent (typically null, since the editor UI doesn't surface those
     * fields). The result is that saving the pairs list strips the
     * "Prijavio: …" display info and shareable claim token from
     * self-registered pairs.
     *
     * Lock those down explicitly. The controller is responsible for
     * setting submittedByUid / pendingApproval / claimToken / coSubmittedByUid
     * at the right moments (self-register, approve, claim).
     */
    @Mappings({
            // id & tournament are managed by the controller/repo; do not touch
            @Mapping(target = "id",                  ignore = true),
            @Mapping(target = "tournament",          ignore = true),
            @Mapping(target = "name",                source = "name"),
            @Mapping(target = "eliminated",          source = "isEliminated"),
            // Lives are bought through RepassageService only: a client's
            // (possibly stale) flag must never drift from the count.
            @Mapping(target = "extraLife",           ignore = true),
            @Mapping(target = "extraLives",          ignore = true),
            @Mapping(target = "wins",                source = "wins"),
            @Mapping(target = "losses",              source = "losses"),
            @Mapping(target = "paid",                source = "paid"),
            @Mapping(target = "submittedByUid",      ignore = true),
            @Mapping(target = "pendingApproval",     ignore = true),
            @Mapping(target = "claimToken",          ignore = true),
            @Mapping(target = "coSubmittedByUid",    ignore = true),
            // Same trap as the fields above, one step worse: the organiser's
            // pair editor never receives contactPhone for a row it did not
            // originate, so an auto-mapped null here would erase the only way
            // to reach an anonymously registered pair on the next bulk save.
            @Mapping(target = "contactPhone",        ignore = true),
            @Mapping(target = "createdAt",           ignore = true),
            @Mapping(target = "updatedAt",           ignore = true),
            // Soft-delete state is owned by TournamentPairService only; a
            // client payload must never delete or resurrect a row.
            @Mapping(target = "deletedAt",           ignore = true),
            @Mapping(target = "deletedByUid",        ignore = true),
            // Withdrawal is owned by TournamentPairService (withdraw /
            // reinstate); eliminatedAt has no setter at all.
            @Mapping(target = "withdrawnAt",         ignore = true),
            @Mapping(target = "withdrawnRound",      ignore = true),
            // The groups are owned by the draw (RoundService / lifecycle).
            @Mapping(target = "groupNo",             ignore = true),
            @Mapping(target = "groupOut",            ignore = true)
    })
    public abstract void updateEntity(@MappingTarget Pairs entity, PairDto dto);

    /**
     * A withdrawn pair is out whatever the client sent: the bulk save still
     * maps {@code eliminated} from the payload, and a stale tab's
     * {@code isEliminated:false} must not put a pair that left back into play.
     */
    @AfterMapping
    protected void keepWithdrawnOut(@MappingTarget Pairs entity) {
        if (entity.getWithdrawnAt() != null || entity.isGroupOut()) entity.setEliminated(true);
    }

    /**
     * Enrich an entity into a DTO that also carries submitter + co-owner
     * display name + slug for clickable "Prijavio: …" / co-owner links.
     * Pass a pre-fetched profile map (UID → UserProfile) to avoid N+1
     * queries — see TournamentController#fetchSubmitterProfiles which
     * already collects both submittedByUid and coSubmittedByUid.
     *
     * Pass {@code includeClaimToken=true} only when the caller has
     * verified the viewer is allowed to see / share the token
     * (primary submitter or organizer/admin). Otherwise null is returned
     * so the share link doesn't leak in pair lists rendered to other
     * tournament participants.
     */
    public PairDto toDtoEnriched(Pairs e, Map<String, UserProfile> profilesByUid,
                                   boolean includeClaimToken) {
        return toDtoEnriched(e, profilesByUid, includeClaimToken, false);
    }

    /**
     * As above, with the organiser-only contact phone.
     *
     * <p>{@code includeContactPhone} must be the caller's
     * {@code TournamentAccess.canManage} result and nothing else. The pairs
     * list is anonymous-readable, so any other source for this flag turns the
     * endpoint into a phone-number scraper — the exact failure
     * {@code PairRequestController.redactForAnonymous} documents next door.
     */
    public PairDto toDtoEnriched(Pairs e, Map<String, UserProfile> profilesByUid,
                                   boolean includeClaimToken, boolean includeContactPhone) {
        UserProfile prof = e.getSubmittedByUid() != null && profilesByUid != null
                ? profilesByUid.get(e.getSubmittedByUid())
                : null;
        UserProfile co = e.getCoSubmittedByUid() != null && profilesByUid != null
                ? profilesByUid.get(e.getCoSubmittedByUid())
                : null;
        return new PairDto(
                e.getId() == null ? null : e.getId().intValue(),
                e.getName(),
                e.isEliminated(),
                e.isExtraLife(),
                e.getWins(),
                e.getLosses(),
                e.isPaid(),
                e.getSubmittedByUid(),
                e.isPendingApproval(),
                // Deleted accounts render as the "Obrisani korisnik" label with
                // no slug — decided once, in DisplayNames, never re-derived here.
                displayNames.slugOf(prof),
                displayNames.nameOf(prof),
                e.getCoSubmittedByUid(),
                displayNames.slugOf(co),
                displayNames.nameOf(co),
                includeClaimToken ? e.getClaimToken() : null,
                includeContactPhone ? e.getContactPhone() : null,
                null,
                e.getDeletedAt(),
                e.getExtraLives(),
                e.getEliminatedAt(),
                e.getWithdrawnAt(),
                e.getWithdrawnRound(),
                e.getGroupNo(),
                e.isGroupOut()
        );
    }

    /** Backwards-compat overload — never includes the claim token. */
    public PairDto toDtoEnriched(Pairs e, Map<String, UserProfile> profilesByUid) {
        return toDtoEnriched(e, profilesByUid, false);
    }

    public List<PairDto> toDtoListEnriched(List<Pairs> entities, Map<String, UserProfile> profilesByUid) {
        return entities.stream().map(e -> toDtoEnriched(e, profilesByUid, false)).toList();
    }

    /**
     * List variant that emits the claim token for pairs where the viewer
     * is the primary submitter (so they can copy the share link). Pass
     * the viewer's UID; tokens for pairs they don't own are null.
     */
    public List<PairDto> toDtoListEnrichedForViewer(
            List<Pairs> entities,
            Map<String, UserProfile> profilesByUid,
            String viewerUid,
            boolean viewerIsOrganizerOrAdmin
    ) {
        return entities.stream().map(e -> {
            boolean canSeeToken = viewerIsOrganizerOrAdmin
                    || (viewerUid != null && viewerUid.equals(e.getSubmittedByUid()));
            // The phone is stricter than the token: only the organiser/admin,
            // never the submitter's fellow participants.
            return toDtoEnriched(e, profilesByUid, canSeeToken, viewerIsOrganizerOrAdmin);
        }).toList();
    }
}
