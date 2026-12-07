package hr.mrodek.apps.bela_turniri.controller;

import hr.mrodek.apps.bela_turniri.model.Resources;
import hr.mrodek.apps.bela_turniri.model.Tournaments;
import hr.mrodek.apps.bela_turniri.services.ResultsImageRenderer;
import hr.mrodek.apps.bela_turniri.services.ShareImageRenderer;
import hr.mrodek.apps.bela_turniri.services.StorageService;
import jakarta.ws.rs.NotFoundException;
import hr.mrodek.apps.bela_turniri.services.TournamentAccess;
import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.HeaderParam;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

/**
 * Per-tournament Open Graph share card: {@code GET /tournaments/{idOrSlug}/share-image.png}.
 *
 * <p>A separate resource class from {@link TournamentController} (which
 * another agent owns concurrently) but the same {@code /tournaments} path
 * prefix — JAX-RS is fine with multiple resource classes sharing a prefix as
 * long as the sub-paths don't collide, and {@code /share-image.png} doesn't
 * clash with {@code /qr.png} or anything else on that controller.
 *
 * <p>Anonymous, like the tournament page and its QR code — this is meant to
 * be fetched by chat-app link-unfurlers (WhatsApp, Facebook, Slack, …) with
 * no auth context at all. Follows {@link TournamentController}'s
 * {@code qr.png} endpoint shape closely: strong ETag, {@code If-None-Match}
 * → 304, {@code Cache-Control}. The freshness window is shorter than the
 * QR's 24h (300s/600s here) because the card's pixels change whenever the
 * tournament is edited, while the QR only changes if the slug changes.
 */
@Path("/tournaments")
public class ShareImageController {

    private static final Logger LOG = Logger.getLogger(ShareImageController.class);

    @Inject TournamentAccess access;
    @Inject ShareImageRenderer renderer;
    @Inject ResultsImageRenderer resultsRenderer;
    @Inject StorageService storage;

    /** The configured bucket, never the name stored on the row — see {@code ResourceController}. */
    @ConfigProperty(name = "minio.bucket")
    String bucket;

    private static final int POSTER_VARIANT_WIDTH = 960;

    @ConfigProperty(name = "app.public-base-url", defaultValue = "https://bela-turniri.com")
    String publicBaseUrl;

    // Same asset HomePreviewController falls back to — a purpose-built
    // 1200x630 card, not the square bela-turniri-symbol.png the old
    // app.default-og-image config property pointed at. Hardcoded rather
    // than read from config: it's a checked-in static file that always
    // exists, so there's no "unset" branch to guard against.
    private static final String DEFAULT_OG_IMAGE_FILENAME = "bela-turniri-og-card-v2.png";

    @GET
    @Path("/{idOrSlug}/share-image.png")
    @Produces("image/png")
    public Response shareImage(
            @PathParam("idOrSlug") String idOrSlug,
            @HeaderParam("If-None-Match") String ifNoneMatch
    ) {
        // access.load() throws NotFoundException on a bad id/slug, which the
        // standard exception mapper turns into the usual 404 ApiError
        // envelope — nothing tournament-specific to do here for that case.
        Tournaments t = access.load(idOrSlug);

        String stamp = t.getUpdatedAt() != null ? t.getUpdatedAt().toString() : "none";
        String etag = "\"" + shareImageEtag(t.getId(), stamp) + "\"";
        if (ifNoneMatch != null && etagMatches(ifNoneMatch, etag)) {
            return Response.status(Response.Status.NOT_MODIFIED)
                    .header("Cache-Control", CACHE_CONTROL)
                    .header("ETag", etag)
                    .build();
        }

        try {
            byte[] png = renderer.renderCached(t.getId(), stamp, t.getName(), t.getStartAt(), t.getLocation());
            return Response.ok(png)
                    .header("Cache-Control", CACHE_CONTROL)
                    .header("ETag", etag)
                    .build();
        } catch (RuntimeException e) {
            // Defensive fallback: if rendering ever blows up (corrupt classpath
            // asset, unexpected AWT failure, …) a broken share card is worse
            // than the generic app image previews used before this feature —
            // fall back to the same default OG image the preview page uses
            // rather than serving a 500 to a link-unfurling bot.
            LOG.errorf(e, "Failed to render share image for tournament id=%s", t.getId());
            String fallback = publicBaseUrl.replaceAll("/+$", "") + "/" + DEFAULT_OG_IMAGE_FILENAME;
            return Response.temporaryRedirect(URI.create(fallback))
                    .header("Cache-Control", "no-store")
                    .build();
        }
    }

    /** Cache-busted URL emitted by current preview HTML; the original endpoint remains valid. */
    @GET
    @Path("/{idOrSlug}/share-image-v2.png")
    @Produces("image/png")
    public Response shareImageV2(
            @PathParam("idOrSlug") String idOrSlug,
            @HeaderParam("If-None-Match") String ifNoneMatch
    ) {
        return shareImage(idOrSlug, ifNoneMatch);
    }

    /**
     * Link-preview card of a tournament WITH a podium (2026-12-06): name plus
     * the top three pairs, 1200×630. Its own URL, not a second face of
     * {@code share-image.png}: chat apps cache a preview image by URL, so the
     * results must not hide behind the address they already fetched before
     * the tournament was played. Without a podium it is the ordinary card.
     * With a poster, the poster is the blurred background.
     */
    @GET
    @Path("/{idOrSlug}/results-card.png")
    @Produces("image/png")
    public Response resultsCard(
            @PathParam("idOrSlug") String idOrSlug,
            @HeaderParam("If-None-Match") String ifNoneMatch
    ) {
        Tournaments t = access.load(idOrSlug);
        if (!ResultsImageRenderer.hasPodium(t.getWinnerName(), t.getSecondPlaceName(), t.getThirdPlaceName())) {
            return shareImage(idOrSlug, ifNoneMatch);
        }
        String stamp = t.getUpdatedAt() != null ? t.getUpdatedAt().toString() : "none";
        // The poster is drawn blurred behind the results (2026-12-07), so
        // its identity is part of what decides the bytes.
        Resources poster = drawablePoster(t);
        String posterKey = poster == null ? "" : poster.getId() + ":" + poster.getEtag();
        String etag = "\"" + shareImageEtag(t.getId(), "results-card|" + stamp + "|" + posterKey) + "\"";
        if (ifNoneMatch != null && etagMatches(ifNoneMatch, etag)) {
            return Response.status(Response.Status.NOT_MODIFIED)
                    .header("Cache-Control", CACHE_CONTROL)
                    .header("ETag", etag)
                    .build();
        }
        try {
            byte[] posterPng = posterBytes(poster);
            if (poster != null && posterPng == null) {
                // Storage did not answer. Serve the plain card for this one
                // request only: under the poster's cache key and ETag it would
                // be remembered as the poster version for hours.
                byte[] plain = resultsRenderer.renderShareCached(t.getId(), stamp, "", t.getName(),
                        t.getStartAt(), t.getLocation(), t.getWinnerName(), t.getSecondPlaceName(),
                        t.getThirdPlaceName(), null);
                return Response.ok(plain).header("Cache-Control", "no-store").build();
            }
            byte[] png = resultsRenderer.renderShareCached(t.getId(), stamp, posterKey, t.getName(),
                    t.getStartAt(), t.getLocation(), t.getWinnerName(), t.getSecondPlaceName(),
                    t.getThirdPlaceName(), posterPng);
            return Response.ok(png)
                    .header("Cache-Control", CACHE_CONTROL)
                    .header("ETag", etag)
                    .build();
        } catch (RuntimeException e) {
            LOG.errorf(e, "Failed to render results card for tournament id=%s", t.getId());
            return shareImage(idOrSlug, ifNoneMatch);
        }
    }

    /** The tournament's poster when it is a format ImageIO decodes here (no WebP, no GIF), else null. */
    private static Resources drawablePoster(Tournaments t) {
        Resources r = t.getResource();
        if (r == null || r.getId() == null || r.getObjectKey() == null) return null;
        String type = r.getContentType();
        if (type == null || !(type.equalsIgnoreCase("image/png") || type.equalsIgnoreCase("image/jpeg"))) {
            return null;
        }
        return r;
    }

    /**
     * The poster's 960 px variant — the copy already stored for the SPA, far
     * more than a blurred background needs. A storage failure only costs the
     * background: null renders the plain card.
     */
    private byte[] posterBytes(Resources poster) {
        if (poster == null) return null;
        try {
            return storage.resizedVariant(poster.getId(), POSTER_VARIANT_WIDTH,
                    poster.getEtag() == null ? "" : poster.getEtag(),
                    bucket, poster.getObjectKey(), poster.getContentType());
        } catch (RuntimeException e) {
            LOG.warnf("Poster of resource %d unavailable for the results card (%s)", poster.getId(), e.toString());
            return null;
        }
    }

    /**
     * The downloadable results picture behind the SPA's "Preuzmi" button
     * (2026-12-06): 1080×1350, name, top three pairs and the QR code of the
     * tournament page. 404 while the tournament has no podium.
     */
    @GET
    @Path("/{idOrSlug}/results.png")
    @Produces("image/png")
    public Response resultsDownload(
            @PathParam("idOrSlug") String idOrSlug,
            @HeaderParam("If-None-Match") String ifNoneMatch
    ) {
        Tournaments t = access.load(idOrSlug);
        if (!ResultsImageRenderer.hasPodium(t.getWinnerName(), t.getSecondPlaceName(), t.getThirdPlaceName())) {
            throw new NotFoundException();
        }
        String stamp = t.getUpdatedAt() != null ? t.getUpdatedAt().toString() : "none";
        String etag = "\"" + shareImageEtag(t.getId(), "results|" + stamp) + "\"";
        if (ifNoneMatch != null && etagMatches(ifNoneMatch, etag)) {
            return Response.status(Response.Status.NOT_MODIFIED)
                    .header("Cache-Control", CACHE_CONTROL)
                    .header("ETag", etag)
                    .build();
        }
        String ref = (t.getSlug() != null && !t.getSlug().isBlank()) ? t.getSlug() : t.getUuid().toString();
        String url = publicBaseUrl.replaceAll("/+$", "") + "/turniri/" + ref;
        byte[] png = resultsRenderer.renderDownloadCached(t.getId(), stamp, "download", t.getName(),
                t.getStartAt(), t.getLocation(), t.getWinnerName(), t.getSecondPlaceName(),
                t.getThirdPlaceName(), url);
        return Response.ok(png)
                .header("Cache-Control", CACHE_CONTROL)
                .header("ETag", etag)
                .build();
    }

    /** Shorter than the QR's 24h: the card's bytes change on every tournament edit. */
    private static final String CACHE_CONTROL = "public, max-age=300, s-maxage=600";

    /** Strong ETag derived from the tournament id + updatedAt stamp — both fully determine the PNG bytes. */
    private static String shareImageEtag(Long tournamentId, String stamp) {
        try {
            MessageDigest sha256 = MessageDigest.getInstance("SHA-256");
            byte[] digest = sha256.digest((tournamentId + "|" + stamp).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest, 0, 16); // 32 hex chars is plenty for a cache key
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e); // SHA-256 is always available on the JVMs we run
        }
    }

    /** Same minimal If-None-Match handling as {@code TournamentController#qrCode}: exact match or "*". */
    private static boolean etagMatches(String ifNoneMatch, String quotedEtag) {
        if ("*".equals(ifNoneMatch.trim())) return true;
        for (String candidate : ifNoneMatch.split(",")) {
            if (candidate.trim().equals(quotedEtag)) return true;
        }
        return false;
    }
}
