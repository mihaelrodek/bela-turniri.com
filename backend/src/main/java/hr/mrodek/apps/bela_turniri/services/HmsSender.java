package hr.mrodek.apps.bela_turniri.services;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.LongSupplier;

/**
 * Huawei Push Kit sender — the native push path for Android phones WITHOUT
 * Google services (Huawei 2019+), next to {@link FcmSender} for everyone
 * else. Such a phone registers with {@code platform = huawei}; its token only
 * means something to Huawei, so {@link PushService} routes those rows here and
 * nowhere else (docs/HUAWEI.md §4.1).
 *
 * <h2>Why REST and not an SDK</h2>
 * <p>Huawei publishes no server SDK on Maven worth a dependency, while Push Kit
 * REST v1 is small and stable: an OAuth2 client-credentials token from
 * {@code oauth-login.cloud.huawei.com}, then one JSON POST per message. Plain
 * JDK {@link HttpClient}, nothing new on the classpath.
 *
 * <h2>Configuration</h2>
 * <p>Push Kit v1 credentials belong to ONE AppGallery Connect app, and a token
 * only works with the credentials of the app that issued it. The two shells
 * are two AGC apps, each with its own {@code agconnect-services.json}, so there
 * are two credential sets, picked by the row's {@code appId}:
 * <ul>
 *   <li>{@code HMS_CLIENT_ID} / {@code HMS_CLIENT_SECRET} — Bela Turniri
 *       ({@code com.belaturniri.app}); also every row with a null or unknown
 *       appId, which is what all rows got before the split.</li>
 *   <li>{@code HMS_GAMES_CLIENT_ID} / {@code HMS_GAMES_CLIENT_SECRET} — Belot
 *       Games ({@code games.bela.app}). No fallback to the main pair: a games
 *       token sent with the main app's credentials is rejected anyway.</li>
 * </ul>
 * <p>Both are the AGC OAuth 2.0 client ID and secret (NOT the app_id). A row
 * whose app has no complete pair is DISABLED — the send returns
 * {@link FcmSender.Result#DISABLED} and the row waits in {@code push_devices}
 * until credentials land; {@link #isEnabled()} is true while at least one pair
 * is set. Unlike FCM there is no prod warning — HMS is optional.
 *
 * <h2>Access token</h2>
 * <p>Huawei allows 1000 token requests per 5 minutes per app, so each
 * credential set caches its own token (with its own backoff and fetch guard,
 * {@link TokenState}) and refreshes it only when it is within
 * {@link #REFRESH_MARGIN_MILLIS} of expiry. A 401, {@code 80200001} (OAuth
 * error) or {@code 80200003} (token expired) on a send drops the cache and
 * retries exactly ONCE — a second auth failure means the credentials are wrong,
 * and looping would just burn the quota.
 *
 * <h2>Threading and failure</h2>
 * <p>Same contract as {@link FcmSender}: one blocking round-trip (two on a
 * token refresh), called only from the background sender pools, 8 s deadline
 * per request, never throws. Logs carry Huawei's {@code code}, {@code requestId}
 * and the HTTP status — never the device token, the access token or the secret.
 *
 * <p>Normal-scoped with non-final public methods so a test can replace it with
 * {@code QuarkusMock.installMockForType}; the HTTP calls sit behind
 * {@link Transport} so {@code HmsSenderTest} runs without a network.
 */
@ApplicationScoped
public class HmsSender {

    private static final Logger LOG = Logger.getLogger(HmsSender.class);

    static final URI TOKEN_URI = URI.create("https://oauth-login.cloud.huawei.com/oauth2/v3/token");
    private static final String SEND_URL = "https://push-api.cloud.huawei.com/v1/%s/messages:send";

    /** Same 8 s as FCM and Web Push: the sender pools are small. */
    private static final Duration TIMEOUT = Duration.ofSeconds(8);

    /** Refresh this long before Huawei's {@code expires_in} runs out. */
    static final long REFRESH_MARGIN_MILLIS = 60_000;

    /** Pause after a transient token failure (network, timeout, 5xx, unreadable body). */
    static final long TOKEN_BACKOFF_MILLIS = 60_000;

    /** Pause after the OAuth server rejected the credentials (HTTP 400/401/403, invalid_client). */
    static final long TOKEN_REJECTED_BACKOFF_MILLIS = 15 * 60_000;

    /**
     * How long a sender with NO usable token waits for another thread's
     * in-flight OAuth fetch before giving up (FAILED, row kept). Well inside
     * the 8 s per-send budget, so a waiter still has time for its own send.
     */
    static final long TOKEN_WAIT_MILLIS = 5_000;

    /** The Belot Games package; its App Links host is bela.games, not the base URL's. */
    static final String GAMES_APP_ID = "games.bela.app";
    static final String GAMES_HOST = "bela.games";
    /** The main app package (frontend/android/app/build.gradle applicationId). */
    static final String MAIN_APP_ID = "com.belaturniri.app";
    /** Client-supplied appId goes into an intent URI: only these two packages are allowed. */
    static final Set<String> KNOWN_APP_IDS = Set.of(GAMES_APP_ID, MAIN_APP_ID);

    // Response codes from the Push Kit server reference (docs/HUAWEI.md §3).
    static final String CODE_SUCCESS = "80000000";
    static final String CODE_PARTIAL = "80100000";
    static final String CODE_OAUTH_FAILED = "80200001";
    static final String CODE_TOKEN_EXPIRED = "80200003";
    static final String CODE_ALL_TOKENS_INVALID = "80300007";

    /** Just enough of an HTTP response for this class. */
    record Response(int status, String body) {}

    /**
     * The two POSTs this class makes. Package-private seam for tests; the
     * default is a real {@link HttpClient} with the 8 s per-request timeout.
     */
    @FunctionalInterface
    interface Transport {
        Response post(URI uri, Map<String, String> headers, String body) throws IOException, InterruptedException;
    }

    /** A cached OAuth access token and the wall-clock millis it expires at. */
    private record AccessToken(String value, long expiresAtMillis) {}

    /** What one send attempt concluded, before the retry decision. */
    private enum Verdict { OK, DEAD_TOKEN, FAILED, AUTH }

    /**
     * OAuth state of ONE credential set: its cached token, the negative cache
     * of a failed fetch and the single-fetcher guard. One per app, because the
     * apps have different credentials and so different access tokens.
     */
    private static final class TokenState {
        /** "main" / "games" — for logs only; never a credential. */
        final String label;
        volatile AccessToken accessToken;
        /** No token request before this wall-clock millis (negative cache of a failed fetch). */
        volatile long backoffUntilMillis;
        /**
         * Non-null while one thread is inside the OAuth round-trip. It is
         * completed (never exceptionally) with the fresh token, or null when
         * the fetch failed, so concurrent senders without a usable token wait
         * for that one result instead of failing or fetching themselves.
         */
        final AtomicReference<CompletableFuture<AccessToken>> inFlight = new AtomicReference<>();
        /**
         * Huawei accepted at least one send with these credentials in this
         * JVM, so they do belong to the app whose rows they serve. Only then
         * can {@code 80300007} mean "this token is dead" rather than "these
         * credentials are the wrong app's" (see {@code HmsSender.classify}).
         */
        volatile boolean proven;

        TokenState(String label) {
            this.label = label;
        }
    }

    /** One complete credential pair and the state that goes with it. */
    private record Credentials(String clientId, String clientSecret, TokenState state) {}

    // Optional<String> for the same SmallRye reason as FcmSender / VAPID:
    // `${HMS_CLIENT_ID:}` is "no value", which a plain String refuses.
    /** Bela Turniri ({@link #MAIN_APP_ID}) and every row with a null/unknown appId. */
    @ConfigProperty(name = "push.hms.client-id")
    Optional<String> clientId;

    @ConfigProperty(name = "push.hms.client-secret")
    Optional<String> clientSecret;

    /** Belot Games ({@link #GAMES_APP_ID}) only; unset = its rows are skipped. */
    @ConfigProperty(name = "push.hms.games.client-id")
    Optional<String> gamesClientId;

    @ConfigProperty(name = "push.hms.games.client-secret")
    Optional<String> gamesClientSecret;

    /** Shared with FCM: one channel, created by the shell on first run. */
    @ConfigProperty(name = "push.fcm.android-channel-id", defaultValue = "bela")
    String androidChannelId;

    /** Its host is the tap-intent host for every app except Belot Games. */
    @ConfigProperty(name = "app.public-base-url", defaultValue = "https://bela-turniri.com")
    String publicBaseUrl;

    @Inject ObjectMapper objectMapper;

    /** Overridden by tests; null means "build the real HttpClient transport on first use". */
    Transport transport;

    /** Overridden by tests to move the clock. */
    LongSupplier clock = System::currentTimeMillis;

    private final TokenState mainState = new TokenState("main");
    private final TokenState gamesState = new TokenState("games");
    private volatile HttpClient httpClient;

    void onStart(@Observes StartupEvent ev) {
        boolean main = mainCredentials() != null;
        boolean games = gamesCredentials() != null;
        if (main || games) {
            LOG.infof("Push: Huawei Push Kit configured, HMS push enabled (Bela Turniri: %s, Belot Games: %s).",
                    main ? "yes" : "no", games ? "yes" : "no");
        } else {
            // Not a warning: most deployments never need HMS.
            LOG.info("Push: Huawei Push Kit not configured — HMS push disabled.");
        }
    }

    /**
     * Whether at least one app's OAuth credentials are set. A row of an app
     * without its own pair still gets {@link FcmSender.Result#DISABLED}.
     */
    public boolean isEnabled() {
        return mainCredentials() != null || gamesCredentials() != null;
    }

    /**
     * Deliver one notification to one Huawei token. Never throws; call from a
     * background thread only.
     *
     * @param appId package name of the shell that holds the token (nullable);
     *              picks the credential set, and decides whether a tap can
     *              deep-link or just opens the app
     */
    public FcmSender.Result send(String token, String appId, PushService.PushPayload payload) {
        Credentials c = credentialsFor(appId);
        if (c == null) return FcmSender.Result.DISABLED;
        if (token == null || token.isBlank() || payload == null) return FcmSender.Result.FAILED;
        try {
            return deliver(c, appId, token, buildNotificationBody(token, appId, payload));
        } catch (Exception e) {
            LOG.warnf(e, "Push: HMS could not build notification");
            return FcmSender.Result.FAILED;
        }
    }

    /**
     * Deliver one data-only message (no banner) — {@link LiveActivitySender}'s
     * Live Update state. Same contract as {@link #send}, including the
     * {@code appId} → credential-set choice.
     */
    public FcmSender.Result sendData(String token, String appId, Map<String, String> data) {
        Credentials c = credentialsFor(appId);
        if (c == null) return FcmSender.Result.DISABLED;
        if (token == null || token.isBlank() || data == null) return FcmSender.Result.FAILED;
        try {
            return deliver(c, appId, token, buildDataBody(token, data));
        } catch (Exception e) {
            LOG.warnf(e, "Push: HMS could not build data message");
            return FcmSender.Result.FAILED;
        }
    }

    /* ===================== credentials ===================== */

    /**
     * The credential set for a row's appId, or null when that app has none
     * configured. Belot Games uses only its own pair; everything else (the
     * main package, null, an unknown value) uses the main pair, as before the
     * split.
     */
    private Credentials credentialsFor(String appId) {
        return GAMES_APP_ID.equals(appId) ? gamesCredentials() : mainCredentials();
    }

    private Credentials mainCredentials() {
        return credentials(clientId, clientSecret, mainState);
    }

    private Credentials gamesCredentials() {
        return credentials(gamesClientId, gamesClientSecret, gamesState);
    }

    private static Credentials credentials(Optional<String> id, Optional<String> secret, TokenState state) {
        String i = value(id);
        String s = value(secret);
        return i.isEmpty() || s.isEmpty() ? null : new Credentials(i, s, state);
    }

    /* ===================== transport + retry ===================== */

    private FcmSender.Result deliver(Credentials c, String appId, String token, String body) {
        try {
            for (int attempt = 0; ; attempt++) {
                AccessToken at = accessToken(c);
                if (at == null) return FcmSender.Result.FAILED;

                Map<String, String> headers = new LinkedHashMap<>();
                headers.put("Authorization", "Bearer " + at.value());
                headers.put("Content-Type", "application/json; charset=UTF-8");
                Response r = transport().post(sendUri(c), headers, body);

                Verdict v = classify(r, token, c, appId);
                if (v == Verdict.AUTH) {
                    invalidate(c.state(), at);
                    if (attempt == 0) continue;
                    LOG.warnf("Push: HMS send failed, still unauthorised after a token refresh (%s credentials, HTTP %d)",
                            c.state().label, r.status());
                    return FcmSender.Result.FAILED;
                }
                if (v == Verdict.OK) c.state().proven = true;
                return switch (v) {
                    case OK -> FcmSender.Result.OK;
                    case DEAD_TOKEN -> FcmSender.Result.DEAD_TOKEN;
                    default -> FcmSender.Result.FAILED;
                };
            }
        } catch (InterruptedException ie) {
            Thread.currentThread().interrupt();
            return FcmSender.Result.FAILED;
        } catch (Exception e) {
            // Timeout (HttpTimeoutException), connection refused, DNS — keep
            // the token, the next notification retries. No stack trace with
            // the request in it.
            LOG.warnf("Push: HMS send failed (%s: %s)", e.getClass().getSimpleName(), e.getMessage());
            return FcmSender.Result.FAILED;
        }
    }

    /**
     * Maps a send response onto a verdict. The {@code code} is checked
     * whatever the HTTP status, because Huawei returns the auth codes with a
     * 401 and the token codes with a 200 or a 400 depending on the endpoint
     * version.
     */
    private Verdict classify(Response r, String token, Credentials c, String appId) {
        JsonNode json = parse(r.body());
        String code = json == null ? null : json.path("code").asText(null);
        String requestId = json == null ? null : json.path("requestId").asText(null);

        if (r.status() == 401 || CODE_OAUTH_FAILED.equals(code) || CODE_TOKEN_EXPIRED.equals(code)) {
            return Verdict.AUTH;
        }
        if (r.status() == 200 && CODE_SUCCESS.equals(code)) {
            return Verdict.OK;
        }
        if (CODE_PARTIAL.equals(code)) {
            // Every request carries exactly one token, so "partial success"
            // means that token failed: never OK. msg is itself a JSON string:
            // {"success":n,"failure":m,"illegal_tokens":[…]}. Our token listed
            // there is dead (drop the row); an unparseable or ambiguous msg
            // is FAILED (keep the row, never delete on a guess).
            JsonNode msg = json == null ? null : parse(json.path("msg").asText(null));
            JsonNode illegal = msg == null ? null : msg.path("illegal_tokens");
            if (illegal != null && illegal.isArray()) {
                for (JsonNode t : illegal) {
                    if (token.equals(t.asText())) {
                        LOG.infof("Push: HMS reports dead token (code %s, requestId %s), dropping device", code, requestId);
                        return Verdict.DEAD_TOKEN;
                    }
                }
            }
            LOG.warnf("Push: HMS partial success without our token in illegal_tokens (HTTP %d, code %s, requestId %s), keeping device",
                    r.status(), code, requestId);
            return Verdict.FAILED;
        }
        if (CODE_ALL_TOKENS_INVALID.equals(code)) {
            // Huawei answers 80300007 both for a dead token AND for a token of
            // an app the credentials do not belong to (package/app_id mismatch
            // in AGC, or one app's OAuth client configured for the other).
            // Deleting on the second would drop every row of that app on its
            // first push — it re-registers on the next start and is dropped
            // again, so that app never gets a push. So it only counts as dead
            // once a mismatch is ruled out: the row names a known package (so
            // it was routed to that package's own credentials) and those
            // credentials already had a send accepted in this JVM. Otherwise
            // keep the row (FAILED), never delete on a guess.
            if (c.state().proven && isKnownAppId(appId)) {
                LOG.infof("Push: HMS reports dead token (code %s, %s credentials, requestId %s), dropping device",
                        code, c.state().label, requestId);
                return Verdict.DEAD_TOKEN;
            }
            LOG.warnf("Push: HMS code %s with %s credentials (requestId %s) — dead token or app/credential "
                            + "mismatch, not yet distinguishable; keeping device",
                    code, c.state().label, requestId);
            return Verdict.FAILED;
        }
        LOG.warnf("Push: HMS send failed (HTTP %d, code %s, requestId %s)", r.status(), code, requestId);
        return Verdict.FAILED;
    }

    /**
     * The cached token of {@code c}'s app, or a freshly fetched one; null when
     * none is usable right now (fetch failed, backing off, or another thread's
     * fetch did not finish within {@link #TOKEN_WAIT_MILLIS}). Each credential
     * set has its own cache and backoff, so a wrong games secret never blocks
     * the main app's pushes.
     *
     * <p>Lock-free on the hot path. The network call never runs under a
     * monitor: {@link TokenState#inFlight} lets exactly one thread fetch.
     * Everyone else who still holds a token inside its refresh margin but not
     * yet expired keeps using it without waiting; a caller with NO usable token
     * (cold JVM, token expired) waits for that one fetch, bounded by
     * {@link #TOKEN_WAIT_MILLIS}, and uses its result — so a round draw that
     * pushes to many Huawei phones at once delivers to all of them with a
     * single OAuth request. The fetcher always completes the future in a
     * {@code finally} and never waits on anything but its own HTTP call, so
     * a waiter cannot hang past its bound and nothing can deadlock.
     *
     * <p>Waiters of a FAILED fetch get null and fail too: the fetcher set the
     * backoff before completing, so they do not each start their own fetch.
     *
     * <p>A failed fetch is negatively cached so a wrong secret or a slow
     * Huawei OAuth cannot burn the 1000 requests / 5 min quota:
     * {@link #TOKEN_BACKOFF_MILLIS} (60 s) after a network error, timeout,
     * 5xx or an unreadable answer; {@link #TOKEN_REJECTED_BACKOFF_MILLIS}
     * (15 min) after an HTTP 400/401/403 or {@code invalid_client}, which
     * means the credentials are wrong and a retry in a minute cannot help.
     */
    private AccessToken accessToken(Credentials c) throws InterruptedException {
        TokenState st = c.state();
        long now = clock.getAsLong();
        AccessToken at = st.accessToken;
        if (at != null && now < at.expiresAtMillis() - REFRESH_MARGIN_MILLIS) return at;
        // Stale but not expired: usable while a refresh is pending or backing off.
        AccessToken stillValid = at != null && now < at.expiresAtMillis() ? at : null;

        if (now < st.backoffUntilMillis) return stillValid;

        CompletableFuture<AccessToken> mine = new CompletableFuture<>();
        CompletableFuture<AccessToken> running = st.inFlight.compareAndExchange(null, mine);
        if (running != null) {
            // Someone else is fetching. A still-valid token needs no wait.
            if (stillValid != null) return stillValid;
            return awaitFetch(st, running);
        }
        // We are the one fetcher; `mine` MUST be completed and cleared below.
        AccessToken result = null;
        try {
            // Re-check: a fetch may have finished between our read and the CAS.
            at = st.accessToken;
            now = clock.getAsLong();
            if (at != null && now < at.expiresAtMillis() - REFRESH_MARGIN_MILLIS) {
                result = at;
                return at;
            }
            if (now < st.backoffUntilMillis) return stillValid;
            result = fetchAccessToken(c);
            return result != null ? result : stillValid;
        } finally {
            // Complete before clearing: a caller that still sees `mine` gets
            // the answer at once. Null = failed (backoff already set).
            mine.complete(result);
            st.inFlight.compareAndSet(mine, null);
        }
    }

    /**
     * Wait, bounded, for another thread's in-flight fetch and use its token;
     * null when it failed or did not finish in {@link #TOKEN_WAIT_MILLIS}.
     */
    private static AccessToken awaitFetch(TokenState st, CompletableFuture<AccessToken> running)
            throws InterruptedException {
        try {
            return running.get(TOKEN_WAIT_MILLIS, TimeUnit.MILLISECONDS);
        } catch (TimeoutException te) {
            LOG.warnf("Push: HMS access token fetch (%s credentials) still running after %d ms, giving up on this send",
                    st.label, TOKEN_WAIT_MILLIS);
            return null;
        } catch (ExecutionException ee) {
            // Not reached: the fetcher only ever completes normally.
            return null;
        }
    }

    /**
     * One OAuth round-trip; the fresh token, or null after setting the
     * backoff. Caller is the one thread that owns {@code c.state().inFlight}.
     */
    private AccessToken fetchAccessToken(Credentials c) throws InterruptedException {
        TokenState st = c.state();
        String form = "grant_type=client_credentials"
                + "&client_id=" + URLEncoder.encode(c.clientId(), StandardCharsets.UTF_8)
                + "&client_secret=" + URLEncoder.encode(c.clientSecret(), StandardCharsets.UTF_8);
        Response r;
        try {
            r = transport().post(TOKEN_URI,
                    Map.of("Content-Type", "application/x-www-form-urlencoded"), form);
        } catch (IOException e) {
            st.backoffUntilMillis = clock.getAsLong() + TOKEN_BACKOFF_MILLIS;
            LOG.warnf("Push: HMS access token request failed (%s credentials, %s: %s), backing off %d s",
                    st.label, e.getClass().getSimpleName(), e.getMessage(), TOKEN_BACKOFF_MILLIS / 1000);
            return null;
        }
        JsonNode json = parse(r.body());
        String value = json == null ? null : json.path("access_token").asText(null);
        if (r.status() != 200 || value == null || value.isBlank()) {
            String error = json == null ? null : json.path("error").asText(null);
            boolean rejected = r.status() == 400 || r.status() == 401 || r.status() == 403
                    || "invalid_client".equals(error);
            long backoff = rejected ? TOKEN_REJECTED_BACKOFF_MILLIS : TOKEN_BACKOFF_MILLIS;
            st.backoffUntilMillis = clock.getAsLong() + backoff;
            // `error` / `sub_error` are Huawei's numeric reasons; the body
            // never echoes the secret back, but we log only those fields anyway.
            LOG.warnf("Push: HMS access token request failed (%s credentials, HTTP %d, error %s, sub_error %s), backing off %d s",
                    st.label, r.status(), error,
                    json == null ? null : json.path("sub_error").asText(null),
                    backoff / 1000);
            return null;
        }
        long expiresIn = json.path("expires_in").asLong(3600);
        AccessToken fresh = new AccessToken(value, clock.getAsLong() + expiresIn * 1000);
        synchronized (st) {
            st.accessToken = fresh;
        }
        st.backoffUntilMillis = 0;
        return fresh;
    }

    /** Drop {@code stale} — but not a newer token another thread already fetched. */
    private static void invalidate(TokenState st, AccessToken stale) {
        synchronized (st) {
            if (st.accessToken == stale) st.accessToken = null;
        }
    }

    /** Push Kit v1 puts the sending app's OAuth client ID in the path. */
    private static URI sendUri(Credentials c) {
        return URI.create(String.format(SEND_URL, URLEncoder.encode(c.clientId(), StandardCharsets.UTF_8)));
    }

    private Transport transport() {
        Transport t = transport;
        if (t != null) return t;
        return transport = this::httpPost;
    }

    private Response httpPost(URI uri, Map<String, String> headers, String body)
            throws IOException, InterruptedException {
        HttpClient client = httpClient;
        if (client == null) {
            client = HttpClient.newBuilder().connectTimeout(TIMEOUT).build();
            httpClient = client;
        }
        HttpRequest.Builder b = HttpRequest.newBuilder(uri)
                .timeout(TIMEOUT)
                .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8));
        headers.forEach(b::header);
        HttpResponse<String> res = client.send(b.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        return new Response(res.statusCode(), res.body());
    }

    /* ===================== message shape ===================== */

    /**
     * Push Kit v1 notification body. {@code message.data} carries the same
     * {@code {title, body, url, icon, tag}} map FCM sends (as a JSON string —
     * Huawei's data is one string), so the shell's foreground handler can read
     * it exactly like an FCM message. {@code android.notification} makes the OS
     * draw the banner while the app is backgrounded; {@code foreground_show
     * false} hands it to the app instead while it is open, for the in-app toast.
     *
     * <p>A payload with neither title nor body becomes a data message, the
     * same "silent wake-up" FCM gets: Push Kit rejects a notification without
     * visible text.
     */
    String buildNotificationBody(String token, String appId, PushService.PushPayload payload) throws IOException {
        Map<String, String> data = FcmSender.dataOf(payload);
        if (isBlank(payload.title()) && isBlank(payload.body())) {
            return buildDataBody(token, data);
        }
        String title = payload.title() == null ? "" : payload.title();
        String body = payload.body() == null ? "" : payload.body();

        ObjectNode root = objectMapper.createObjectNode();
        root.put("validate_only", false);
        ObjectNode message = root.putObject("message");
        message.put("data", objectMapper.writeValueAsString(data));

        ObjectNode notification = message.putObject("notification");
        notification.put("title", title);
        notification.put("body", body);

        ObjectNode androidNotification = message.putObject("android").putObject("notification");
        androidNotification.put("title", title);
        androidNotification.put("body", body);
        // Android 8+ drops a notification whose channel does not exist.
        androidNotification.put("channel_id", androidChannelId);
        androidNotification.put("importance", "NORMAL");
        androidNotification.put("foreground_show", false);
        if (!isBlank(payload.tag())) androidNotification.put("tag", payload.tag());
        androidNotification.set("click_action", clickAction(appId, payload.url()));

        message.putArray("token").add(token);
        return objectMapper.writeValueAsString(root);
    }

    /** Push Kit v1 data message: no {@code notification}, no {@code android.notification}. */
    String buildDataBody(String token, Map<String, String> data) throws IOException {
        ObjectNode root = objectMapper.createObjectNode();
        root.put("validate_only", false);
        ObjectNode message = root.putObject("message");
        message.put("data", objectMapper.writeValueAsString(data));
        ArrayNode tokens = message.putArray("token");
        tokens.add(token);
        return objectMapper.writeValueAsString(root);
    }

    /**
     * {@code click_action} is mandatory for an Android notification. With a
     * known package and an SPA path, a {@code type 1} intent at our own
     * App-Links URL: {@code MainActivity}'s https VIEW filter receives it and
     * Capacitor's {@code appUrlOpen} routes it, the same code path as a tapped
     * link (docs/HUAWEI.md §5). Otherwise {@code type 3}: just open the app.
     */
    ObjectNode clickAction(String appId, String url) {
        ObjectNode click = objectMapper.createObjectNode();
        // Unknown appId is treated like a blank one: never splice it into the intent URI.
        if (isKnownAppId(appId) && url != null && url.startsWith("/")) {
            String host = GAMES_APP_ID.equals(appId) ? GAMES_HOST : baseHost();
            click.put("type", 1);
            click.put("intent", "intent://" + host + url + "#Intent;scheme=https;package=" + appId + ";end");
        } else {
            click.put("type", 3);
        }
        return click;
    }

    private String baseHost() {
        try {
            String host = URI.create(publicBaseUrl == null ? "" : publicBaseUrl.trim()).getHost();
            if (host != null && !host.isBlank()) return host;
        } catch (IllegalArgumentException ignored) {
            // fall through to the production host
        }
        return "bela-turniri.com";
    }

    /* ===================== helpers ===================== */

    private JsonNode parse(String s) {
        if (s == null || s.isBlank()) return null;
        try {
            return objectMapper.readTree(s);
        } catch (Exception e) {
            return null;
        }
    }

    private static String value(Optional<String> o) {
        return o == null ? "" : o.map(String::trim).orElse("");
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    /**
     * Null-safe {@link #KNOWN_APP_IDS} lookup: {@code Set.of(...).contains(null)}
     * throws NullPointerException, and a row's appId is nullable.
     */
    static boolean isKnownAppId(String appId) {
        return appId != null && KNOWN_APP_IDS.contains(appId);
    }
}
