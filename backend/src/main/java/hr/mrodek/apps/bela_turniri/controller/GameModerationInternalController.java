package hr.mrodek.apps.bela_turniri.controller;

import hr.mrodek.apps.bela_turniri.dtos.CreateReportRequest;
import hr.mrodek.apps.bela_turniri.enums.ReportReason;
import hr.mrodek.apps.bela_turniri.enums.ReportTargetType;
import hr.mrodek.apps.bela_turniri.errors.ApiCodes;
import hr.mrodek.apps.bela_turniri.services.ContentReportService;
import hr.mrodek.apps.bela_turniri.services.GameNameService;
import hr.mrodek.apps.bela_turniri.services.InternalTokenGuard;
import hr.mrodek.apps.bela_turniri.services.UserBlockService;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.HeaderParam;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

import java.util.Map;

/**
 * "Prijavi" and "Blokiraj" at the online card table (App Store 1.2,
 * 2026-10-12) — the game server's half of {@link ReportController} and the
 * {@code /user/me/blocks} endpoints.
 *
 * <p><b>Not a user endpoint.</b> Public paths are
 * {@code /api/internal/game-moderation/*}; Caddy 404s {@code /api/internal/*}
 * from the outside and {@link InternalTokenGuard} is the second layer, exactly
 * like {@link GameProfilesInternalController}.
 *
 * <h2>Why through the game server</h2>
 * Most players at a table are guests: their identity is the
 * {@code guest:<64 hex>} uid the game server derived from their browser's
 * secret, and they hold no Firebase token the REST API could authenticate.
 * The game server already vouches for that uid (it is how the in-game name is
 * written), so it is also the one that files their reports and blocks. A
 * signed-in player goes the same way, so the game client has one code path.
 *
 * <p>The rules are the REST ones: the report goes through
 * {@link ContentReportService#create} (self 400, duplicate open report 409
 * {@code ALREADY_REPORTED}, 10/hour 429), and a block lands in the same
 * {@code user_blocks} table the profile page writes, so a block made in
 * either place holds in both.
 */
@Path("/internal/game-moderation")
@Produces(MediaType.APPLICATION_JSON)
public class GameModerationInternalController {

    @Inject InternalTokenGuard guard;
    @Inject ContentReportService reports;
    @Inject UserBlockService blocks;

    /**
     * @param reporterUid the uid the game server authenticated
     * @param targetUid   the reported player's game uid
     * @param reason      one of {@link ReportReason}
     * @param message     optional free text, ≤ 1000 chars (longer is a 400, as on the REST path)
     */
    public record GameReportRequest(
            String reporterUid,
            String targetUid,
            @NotNull(message = "validation.report.reason.required") ReportReason reason,
            @Size(max = 1000, message = "validation.report.message.max") String message) {}

    @POST
    @Path("/reports")
    @Consumes(MediaType.APPLICATION_JSON)
    @Transactional
    public Response report(@HeaderParam(InternalTokenGuard.TOKEN_HEADER) String token,
                           @Valid GameReportRequest body) {
        guard.require(token);
        // The uids keep their own check: `isValidUid` is stricter than any
        // annotation (exact guest / account shapes).
        if (body == null
                || !GameNameService.isValidUid(body.reporterUid())
                || !GameNameService.isValidUid(body.targetUid())) {
            throw ApiCodes.badRequest("BAD_REQUEST");
        }
        var saved = reports.create(body.reporterUid(),
                new CreateReportRequest(ReportTargetType.GAME_PLAYER, body.targetUid(), body.reason(), body.message()));
        return Response.status(Response.Status.CREATED).entity(Map.of("id", saved.getId())).build();
    }

    /** Both directions of one player's blocks — read by the game server on every {@code hello}. */
    @GET
    @Path("/blocks/{uid}")
    @Transactional
    public UserBlockService.GameBlockRelations relations(@HeaderParam(InternalTokenGuard.TOKEN_HEADER) String token,
                                                         @PathParam("uid") String uid) {
        guard.require(token);
        return blocks.gameRelations(uid);
    }

    /** Idempotent: re-blocking is 204 and writes nothing. Answers with the fresh relations. */
    @PUT
    @Path("/blocks/{blockerUid}/{blockedUid}")
    @Transactional
    public UserBlockService.GameBlockRelations block(@HeaderParam(InternalTokenGuard.TOKEN_HEADER) String token,
                                                     @PathParam("blockerUid") String blockerUid,
                                                     @PathParam("blockedUid") String blockedUid) {
        guard.require(token);
        blocks.blockGamePlayer(blockerUid, blockedUid);
        return blocks.gameRelations(blockerUid);
    }

    /** Idempotent: removing a block that is not there still succeeds. */
    @DELETE
    @Path("/blocks/{blockerUid}/{blockedUid}")
    @Transactional
    public UserBlockService.GameBlockRelations unblock(@HeaderParam(InternalTokenGuard.TOKEN_HEADER) String token,
                                                       @PathParam("blockerUid") String blockerUid,
                                                       @PathParam("blockedUid") String blockedUid) {
        guard.require(token);
        blocks.unblock(blockerUid, blockedUid);
        return blocks.gameRelations(blockerUid);
    }
}
