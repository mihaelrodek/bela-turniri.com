package hr.mrodek.apps.bela_turniri.controller;

import hr.mrodek.apps.bela_turniri.errors.ApiCodes;
import hr.mrodek.apps.bela_turniri.repository.PairsRepository;
import hr.mrodek.apps.bela_turniri.repository.TournamentsRepository;
import hr.mrodek.apps.bela_turniri.repository.UserProfileRepository;
import hr.mrodek.apps.bela_turniri.services.AdminService;
import io.quarkus.panache.common.Sort;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * Admin-only endpoints for the "Dashboard" tab on the profile page.
 *
 * <p>The dashboard lets an admin attach a tournament pair to a registered
 * user retroactively — typically for legacy/organiser-added pairs from
 * tournaments that finished before the player signed up. After attaching,
 * the pair shows up on that user's public profile the same way a
 * self-registered pair would.
 *
 * <p>Authorization is gated on the Firebase {@code role: "admin"} custom
 * claim. Set per-user via {@code scripts/set-admin.mjs}.
 *
 * <p>Why this lives in its own controller (vs. extending an existing one):
 * the admin dashboard is a distinct surface with cross-entity reads
 * (tournaments + pairs + profiles + presets) that don't fit cleanly on
 * any single existing controller. Centralising the dashboard's endpoints
 * also makes it easy to audit/disable the whole admin surface at once.
 */
@Path("/admin")
@RolesAllowed("admin")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class AdminController {

    @Inject TournamentsRepository tournamentsRepo;
    @Inject PairsRepository pairsRepo;
    @Inject UserProfileRepository profileRepo;
    @Inject AdminService adminService;
    @Inject hr.mrodek.apps.bela_turniri.repository.TournamentSnapshotRepository snapshotRepo;
    @Inject hr.mrodek.apps.bela_turniri.repository.TournamentAuditLogRepository auditRepo;

    /** Default / maximum page size of the audit log endpoints. */
    static final int AUDIT_DEFAULT_LIMIT = 100;
    static final int AUDIT_MAX_LIMIT = 500;

    /** Cap on user-search results — see UserProfileRepository.searchByDisplayName. */
    private static final int USER_SEARCH_LIMIT = 25;

    /** ──────────────────────────────────────────────────────────────────
     * Tournament list for the picker. Returns every non-deleted
     * tournament (the {@code @Where} clause on the entity filters
     * deleted rows automatically), newest first, with just the fields
     * the dashboard's dropdown needs.
     * ──────────────────────────────────────────────────────────────── */
    @GET
    @Path("/tournaments")
    public Response listTournaments() {
        List<AdminTournamentDto> dtos = tournamentsRepo
                .listAll(Sort.by("startAt").descending().and("id").descending())
                .stream()
                .map(t -> new AdminTournamentDto(
                        t.getId(),
                        t.getUuid() != null ? t.getUuid().toString() : null,
                        t.getSlug(),
                        t.getName(),
                        t.getLocation(),
                        t.getStartAt(),
                        t.getStatus() != null ? t.getStatus().name() : null,
                        t.getCreatedByUid(),
                        t.getCreatedByName()))
                .toList();
        return Response.ok(dtos).build();
    }

    /** ──────────────────────────────────────────────────────────────────
     * Unclaimed pairs for the selected tournament. "Unclaimed" =
     * neither submittedByUid nor coSubmittedByUid is set. Pending
     * self-registrations are excluded — they need to be approved or
     * rejected by the organiser through the normal flow.
     * ──────────────────────────────────────────────────────────────── */
    @GET
    @Path("/tournaments/{tournamentId}/pairs")
    public Response listUnclaimedPairs(@PathParam("tournamentId") Long tournamentId) {
        if (tournamentsRepo.findByIdOptional(tournamentId).isEmpty()) {
            return Response.status(Response.Status.NOT_FOUND).build();
        }
        List<AdminPairDto> dtos = pairsRepo.findUnclaimedByTournamentId(tournamentId)
                .stream()
                .sorted((a, b) -> {
                    // Stable order: name ascending. Helps a long list stay
                    // visually consistent across reloads after attachments.
                    String an = a.getName() != null ? a.getName() : "";
                    String bn = b.getName() != null ? b.getName() : "";
                    return an.compareToIgnoreCase(bn);
                })
                .map(p -> new AdminPairDto(p.getId(), p.getName(), p.isEliminated(),
                        p.getWins(), p.getLosses()))
                .toList();
        return Response.ok(dtos).build();
    }

    /** ──────────────────────────────────────────────────────────────────
     * User search by displayName — or by exact e-mail address when the
     * query contains an {@code @} — for the attach-target picker.
     * Empty/blank query returns the first {@code USER_SEARCH_LIMIT}
     * users alphabetically so the dropdown isn't empty before the
     * admin types.
     * ──────────────────────────────────────────────────────────────── */
    @GET
    @Path("/users")
    public Response searchUsers(@QueryParam("q") String query) {
        // Something with an @ is an e-mail address: the Google / Apple /
        // e-mail login the organiser gave. Exact match through Firebase,
        // one result or none (AdminService#findUserByEmail).
        if (query != null && query.contains("@")) {
            List<AdminUserDto> byEmail = adminService.findUserByEmail(query)
                    .map(p -> List.of(new AdminUserDto(p.getUserUid(), p.getDisplayName(), p.getSlug())))
                    .orElse(List.of());
            return Response.ok(byEmail).build();
        }
        List<AdminUserDto> dtos = profileRepo
                .searchByDisplayName(query, USER_SEARCH_LIMIT)
                .stream()
                .map(p -> new AdminUserDto(p.getUserUid(), p.getDisplayName(), p.getSlug()))
                .toList();
        return Response.ok(dtos).build();
    }

    /** ──────────────────────────────────────────────────────────────────
     * Full list of all registered users, alphabetically. Backs the
     * admin "Popis igrača" tab — distinct from {@link #searchUsers}
     * (which caps at {@link #USER_SEARCH_LIMIT} for the dropdown
     * picker) because here we want every profile, not the top-N
     * search hits.
     * ──────────────────────────────────────────────────────────────── */
    @GET
    @Path("/users/all")
    public Response listAllUsers() {
        // Account dates live only in Firebase Auth; without a service
        // account the map is empty and the rows simply carry no dates.
        var profiles = profileRepo.listAllByDisplayName();
        var accounts = adminService.accountInfoByUid(
                profiles.stream().map(p -> p.getUserUid()).toList());
        List<AdminUserDto> dtos = profiles
                .stream()
                .map(p -> {
                    var a = accounts.get(p.getUserUid());
                    return a == null
                            ? new AdminUserDto(p.getUserUid(), p.getDisplayName(), p.getSlug())
                            : new AdminUserDto(p.getUserUid(), p.getDisplayName(), p.getSlug(),
                                    a.createdAt(), a.lastSignInAt(), a.lastActiveAt(), a.providers());
                })
                .toList();
        return Response.ok(dtos).build();
    }

    /** ──────────────────────────────────────────────────────────────────
     * Attach a pair to a user. Two side-effects (both wrapped in a
     * single transaction so a half-attached pair never persists):
     *
     *   1. {@code pair.submittedByUid = userUid} — this single field is
     *      what {@code findMyParticipations} matches on, so the pair
     *      starts appearing on the target user's profile immediately.
     *   2. If the user doesn't already have a {@code UserPairPreset}
     *      with the same name, we create one (with a stable claim
     *      token, like the self-register path). Reason: tournaments
     *      with the same pair name in the future will then auto-claim
     *      to this user via the preset-name fallback in
     *      {@link hr.mrodek.apps.bela_turniri.repository.PairsRepository#findMyParticipations}.
     *
     * Refuses to attach when the pair is already claimed (either
     * submitter slot filled) — the UI filters those out, but a parallel
     * request could race in, so we re-check here as well.
     * ──────────────────────────────────────────────────────────────── */
    @POST
    @Path("/pairs/{pairId}/attach")
    @Transactional
    public Response attachPair(@PathParam("pairId") Long pairId,
                               @Valid AttachPairRequest body) {
        // A blank userUid is now rejected by @NotBlank before we get here;
        // an entirely absent body still isn't, so that case stays manual.
        if (body == null) {
            throw ApiCodes.badRequest("USER_UID_REQUIRED");
        }
        var result = adminService.attachPair(pairId, body.userUid());
        return Response.ok(new AttachPairResponse(
                result.pairId(), result.userUid(),
                result.displayName(), result.createdPreset())).build();
    }

    /** ──────────────────────────────────────────────────────────────────
     * Transfer tournament ownership to another registered user. Used
     * when an admin pre-creates a tournament on behalf of an organiser
     * (e.g. before the organiser has signed up, or for legacy imports)
     * and later wants to hand it over so the real organiser can manage
     * pairs, edit details, finish rounds, etc.
     *
     * <p>Two fields are updated on the tournament:
     *   - {@code createdByUid} — drives all owner-only authorisation
     *     checks ({@code canEditTournament}, pair-management endpoints,
     *     the "Uredi" / "Završi turnir" / "Manualno generiraj kolo" UI
     *     gates). After this call the target user is treated exactly as
     *     if they had created the tournament themselves.
     *   - {@code createdByName} — copied from the target's UserProfile
     *     displayName so all "created by" labels in the UI match the
     *     new owner without us having to look up the profile every time
     *     the tournament is rendered.
     *
     * <p>Idempotent — transferring to the same user again is a no-op
     * (returns 200 with the same payload). We don't reject transfers
     * across status (DRAFT / PUBLISHED / FINISHED) because legacy
     * imports often arrive as FINISHED and the whole point of transfer
     * is to backfill ownership for them too.
     * ──────────────────────────────────────────────────────────────── */
    @POST
    @Path("/tournaments/{tournamentId}/transfer")
    @Transactional
    public Response transferTournament(@PathParam("tournamentId") Long tournamentId,
                                       @Valid TransferTournamentRequest body) {
        if (body == null) {
            throw ApiCodes.badRequest("USER_UID_REQUIRED");
        }
        var result = adminService.transferTournament(tournamentId, body.userUid());
        return Response.ok(new TransferTournamentResponse(
                result.tournamentId(),
                result.userUid(),
                result.displayName())).build();
    }

    /** ──────────────────────────────────────────────────────────────────
     * Admin override of tournament status. Bypasses the regular
     * {@code /tournaments/{uuid}/start} and {@code /tournaments/{uuid}/finish}
     * lifecycle guards (paid-pair count, exactly-one-active-pair rule, etc.)
     * so an admin can correct mis-clicks or backfill tournaments that
     * concluded outside the app.
     *
     * <p>Use cases:
     *   - Tournament finished by date but never marked FINISHED in-app
     *     (organiser ran it manually).
     *   - Wrong "Završi turnir" click — revert from FINISHED back to STARTED
     *     or DRAFT so the organiser can keep playing.
     *   - Legacy import landed as DRAFT but the underlying event already
     *     ran — bump straight to FINISHED.
     *
     * <p>Field hygiene:
     *   - Always updates {@code status} and {@code updatedAt}.
     *   - When moving INTO FINISHED with no winner already set, the field
     *     stays null — the admin can fill it via the existing
     *     {@code /tournaments/{uuid}/podium} endpoint afterwards.
     *   - When moving OUT OF FINISHED (FINISHED → STARTED or DRAFT),
     *     clears {@code winnerName} so a stale champion doesn't linger on
     *     a tournament that's now in-progress or back to draft. Podium
     *     names (silver / bronze) are also cleared to keep the read-back
     *     consistent.
     *
     * <p>This endpoint does NOT delete rounds or matches when reverting
     * to DRAFT — that's what {@code /tournaments/{uuid}/reset} is for
     * (and it requires owner-or-admin auth, which an admin already has).
     * Reverting status alone keeps the bracket data intact in case the
     * admin wants the organiser to pick up exactly where they left off.
     * ──────────────────────────────────────────────────────────────── */
    @POST
    @Path("/tournaments/{tournamentId}/status")
    @Transactional
    public Response overrideTournamentStatus(@PathParam("tournamentId") Long tournamentId,
                                             @Valid SetStatusRequest body) {
        if (body == null) {
            throw ApiCodes.badRequest("STATUS_REQUIRED");
        }
        var result = adminService.overrideStatus(tournamentId, body.status());
        return Response.ok(new SetStatusResponse(
                result.tournamentId(), result.status(), result.previousStatus())).build();
    }

    /* ─────────────────── helpers + DTOs ─────────────────── */

    public record AdminTournamentDto(Long id, String uuid, String slug,
                                     String name, String location,
                                     OffsetDateTime startAt, String status,
                                     String createdByUid, String createdByName) {}

    public record AdminPairDto(Long id, String name, boolean eliminated,
                               int wins, int losses) {}

    /**
     * {@code createdAt} / {@code lastSignInAt} / {@code lastActiveAt} and
     * {@code providers} come from Firebase Auth and are filled only by
     * {@link #listAllUsers}; the pickers leave them null.
     */
    public record AdminUserDto(String userUid, String displayName, String slug,
                               OffsetDateTime createdAt, OffsetDateTime lastSignInAt,
                               OffsetDateTime lastActiveAt, List<String> providers) {
        public AdminUserDto(String userUid, String displayName, String slug) {
            this(userUid, displayName, slug, null, null, null, null);
        }
    }

    public record AttachPairRequest(@NotBlank String userUid) {}

    public record AttachPairResponse(Long pairId, String userUid,
                                     String displayName, boolean createdPreset) {}

    public record TransferTournamentRequest(@NotBlank String userUid) {}

    public record TransferTournamentResponse(Long tournamentId, String userUid,
                                             String displayName) {}

    /** ──────────────────────────────────────────────────────────────────
     * Snapshots taken before a tournament / round reset (2026-12-06):
     * who reset what and when, newest first. `tournamentId` narrows the
     * list to one tournament; without it the latest 100 across all.
     * ──────────────────────────────────────────────────────────────── */
    @GET
    @Path("/snapshots")
    public List<SnapshotRow> listSnapshots(@QueryParam("tournamentId") Long tournamentId) {
        var rows = tournamentId != null
                ? snapshotRepo.findByTournamentId(tournamentId)
                : snapshotRepo.findRecent(100);
        return rows.stream().map(s -> new SnapshotRow(
                s.getId(), s.getTournamentId(),
                s.getTournamentUuid() == null ? null : s.getTournamentUuid().toString(),
                s.getTournamentName(), s.getReason(), s.getRoundNumber(),
                s.getCreatedAt(), s.getCreatedByUid(), s.getCreatedByName())).toList();
    }

    /** One snapshot with its full payload (pairs, rounds, matches, results, drinks, lives). */
    @GET
    @Path("/snapshots/{id}")
    public Response getSnapshot(@PathParam("id") Long id) {
        var s = snapshotRepo.findById(id);
        if (s == null) throw ApiCodes.notFound("SNAPSHOT_NOT_FOUND");
        return Response.ok(s.getPayload()).build();
    }

    /** ──────────────────────────────────────────────────────────────────
     * Tournament audit log (2026-12-06): every action taken on any
     * tournament, newest first. All filters optional and combinable:
     * {@code tournamentId}, {@code actorUid}, {@code action} (exact code
     * from TournamentAuditActions), {@code from} (inclusive) / {@code to}
     * (exclusive) as ISO-8601 instants with offset, e.g.
     * {@code 2026-12-06T18:00:00+01:00}. {@code limit} defaults to 100,
     * capped at 500; {@code offset} pages further back.
     * ──────────────────────────────────────────────────────────────── */
    @GET
    @Path("/audit")
    public List<AuditRow> listAudit(@QueryParam("tournamentId") Long tournamentId,
                                    @QueryParam("actorUid") String actorUid,
                                    @QueryParam("action") String action,
                                    @QueryParam("from") String from,
                                    @QueryParam("to") String to,
                                    @QueryParam("limit") Integer limit,
                                    @QueryParam("offset") Integer offset) {
        int lim = limit == null || limit <= 0 ? AUDIT_DEFAULT_LIMIT : Math.min(limit, AUDIT_MAX_LIMIT);
        int off = offset == null || offset < 0 ? 0 : offset;
        return auditRepo.search(tournamentId, blankToNull(actorUid),
                        blankToNull(action) == null ? null : action.trim().toUpperCase(java.util.Locale.ROOT),
                        parseInstant(from, "from"), parseInstant(to, "to"), off, lim)
                .stream().map(AuditRow::of).toList();
    }

    /** The audit log of one tournament (id), newest first; same paging as {@link #listAudit}. */
    @GET
    @Path("/tournaments/{tournamentId}/audit")
    public List<AuditRow> tournamentAudit(@PathParam("tournamentId") Long tournamentId,
                                          @QueryParam("limit") Integer limit,
                                          @QueryParam("offset") Integer offset) {
        return listAudit(tournamentId, null, null, null, null, limit, offset);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    /** ISO-8601 with offset, or a bare date (start of that day, UTC). 400 on anything else. */
    private static OffsetDateTime parseInstant(String raw, String param) {
        String v = blankToNull(raw);
        if (v == null) return null;
        try {
            return OffsetDateTime.parse(v);
        } catch (java.time.format.DateTimeParseException e) {
            try {
                return java.time.LocalDate.parse(v).atStartOfDay().atOffset(java.time.ZoneOffset.UTC);
            } catch (java.time.format.DateTimeParseException e2) {
                throw ApiCodes.badRequest("INVALID_" + param.toUpperCase(java.util.Locale.ROOT));
            }
        }
    }

    public record AuditRow(Long id, Long tournamentId, String tournamentUuid, String action,
                           String actorUid, String actorName, String actorEmail, boolean actorAdmin,
                           OffsetDateTime createdAt, String requestId, String ip,
                           com.fasterxml.jackson.databind.JsonNode details) {
        static AuditRow of(hr.mrodek.apps.bela_turniri.model.TournamentAuditLog r) {
            return new AuditRow(r.getId(), r.getTournamentId(),
                    r.getTournamentUuid() == null ? null : r.getTournamentUuid().toString(),
                    r.getAction(), r.getActorUid(), r.getActorName(), r.getActorEmail(), r.isActorAdmin(),
                    r.getCreatedAt(), r.getRequestId(), r.getIp(), r.getDetails());
        }
    }

    public record SnapshotRow(Long id, Long tournamentId, String tournamentUuid, String tournamentName,
                              String reason, Integer roundNumber, OffsetDateTime createdAt,
                              String createdByUid, String createdByName) {}

    public record SetStatusRequest(@NotBlank String status) {}

    public record SetStatusResponse(Long tournamentId, String status, String previousStatus) {}
}
