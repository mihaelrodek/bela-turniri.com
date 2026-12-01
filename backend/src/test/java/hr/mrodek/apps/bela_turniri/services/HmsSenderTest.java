package hr.mrodek.apps.bela_turniri.services;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpTimeoutException;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Huawei Push Kit sender (docs/HUAWEI.md §3–§5), as a plain unit test: no
 * Quarkus, no network. A scripted {@link HmsSender.Transport} answers the
 * OAuth and send POSTs in order and records what was asked, so both the
 * verdict mapping and the exact wire body are pinned.
 *
 * <p>The verdicts matter because PushService acts on them: DEAD_TOKEN deletes
 * a row for good, so a wrongly classified outage would silently unsubscribe
 * real phones.
 */
class HmsSenderTest {

    private static final String TOKEN = "hms-device-token-123";
    private static final String OAUTH_OK =
            "{\"access_token\":\"at-1\",\"expires_in\":3600,\"token_type\":\"Bearer\"}";
    private static final String OAUTH_OK_2 =
            "{\"access_token\":\"at-2\",\"expires_in\":3600,\"token_type\":\"Bearer\"}";
    private static final String SEND_OK =
            "{\"code\":\"80000000\",\"msg\":\"Success\",\"requestId\":\"r1\"}";

    private final ObjectMapper mapper = new ObjectMapper();

    /** One recorded POST. */
    record Call(URI uri, Map<String, String> headers, String body) {}

    /** Answers from a queue; an {@link IOException} in the queue is thrown. */
    static class ScriptedTransport implements HmsSender.Transport {
        final Deque<Object> answers = new ArrayDeque<>();
        final List<Call> calls = new ArrayList<>();

        ScriptedTransport then(int status, String body) {
            answers.add(new HmsSender.Response(status, body));
            return this;
        }

        ScriptedTransport thenThrow(IOException e) {
            answers.add(e);
            return this;
        }

        @Override
        public HmsSender.Response post(URI uri, Map<String, String> headers, String body) throws IOException {
            calls.add(new Call(uri, headers, body));
            Object next = answers.poll();
            if (next == null) throw new AssertionError("unexpected extra POST to " + uri);
            if (next instanceof IOException e) throw e;
            return (HmsSender.Response) next;
        }

        long tokenRequests() {
            return calls.stream().filter(c -> c.uri().equals(HmsSender.TOKEN_URI)).count();
        }

        List<Call> sends() {
            return calls.stream().filter(c -> !c.uri().equals(HmsSender.TOKEN_URI)).toList();
        }
    }

    private HmsSender sender;
    private ScriptedTransport transport;

    @BeforeEach
    void setUp() {
        sender = new HmsSender();
        sender.clientId = Optional.of("108000000");
        sender.clientSecret = Optional.of("s3cr3t");
        sender.gamesClientId = Optional.of("109000000");
        sender.gamesClientSecret = Optional.of("g4m3s");
        sender.androidChannelId = "bela";
        sender.publicBaseUrl = "https://bela-turniri.com";
        sender.objectMapper = mapper;
        transport = new ScriptedTransport();
        sender.transport = transport;
    }

    private static PushService.PushPayload payload(String url) {
        return new PushService.PushPayload("Runda 2", "Stol 4", url, "/icon.png", "round-2");
    }

    /* ---------- verdicts ---------- */

    @Test
    void fetchesATokenThenSendsAndReportsOk() {
        transport.then(200, OAUTH_OK).then(200, SEND_OK);

        assertEquals(FcmSender.Result.OK, sender.send(TOKEN, "com.belaturniri.app", payload("/turniri/x")));

        Call oauth = transport.calls.get(0);
        assertEquals(HmsSender.TOKEN_URI, oauth.uri());
        assertEquals("application/x-www-form-urlencoded", oauth.headers().get("Content-Type"));
        assertEquals("grant_type=client_credentials&client_id=108000000&client_secret=s3cr3t", oauth.body());

        Call send = transport.sends().get(0);
        assertEquals(URI.create("https://push-api.cloud.huawei.com/v1/108000000/messages:send"), send.uri());
        assertEquals("Bearer at-1", send.headers().get("Authorization"));
        assertEquals("application/json; charset=UTF-8", send.headers().get("Content-Type"));
    }

    @Test
    void theAccessTokenIsCachedAcrossSends() {
        transport.then(200, OAUTH_OK).then(200, SEND_OK).then(200, SEND_OK);

        sender.send(TOKEN, null, payload("/turniri/x"));
        sender.send(TOKEN, null, payload("/turniri/x"));

        assertEquals(1, transport.tokenRequests(), "the OAuth token must be cached, not fetched per send");
    }

    @Test
    void aPartialFailureListingOurTokenIsADeadToken() throws Exception {
        String msg = mapper.writeValueAsString(Map.of(
                "success", 0, "failure", 1, "illegal_tokens", List.of(TOKEN)));
        transport.then(200, OAUTH_OK).then(200, mapper.writeValueAsString(Map.of(
                "code", "80100000", "msg", msg, "requestId", "r2")));

        assertEquals(FcmSender.Result.DEAD_TOKEN, sender.send(TOKEN, null, payload("/turniri/x")));
    }

    @Test
    void aPartialFailureNotListingOurTokenIsFailedNotOk() throws Exception {
        // One token per request: a partial success means OUR token failed,
        // so it is never OK; not listed as illegal = keep the row (FAILED).
        String msg = mapper.writeValueAsString(Map.of(
                "success", 1, "failure", 1, "illegal_tokens", List.of("someone-else")));
        transport.then(200, OAUTH_OK).then(200, mapper.writeValueAsString(Map.of(
                "code", "80100000", "msg", msg, "requestId", "r2")));

        assertEquals(FcmSender.Result.FAILED, sender.send(TOKEN, null, payload("/turniri/x")));
    }

    private static final String ALL_INVALID =
            "{\"code\":\"80300007\",\"msg\":\"All the tokens are invalid\",\"requestId\":\"r3\"}";

    @Test
    void allTokensInvalidOnUnprovenCredentialsKeepsTheRow() {
        // 80300007 is also what a token of the OTHER app looks like: until
        // these credentials have delivered once, it is never a delete.
        transport.then(200, OAUTH_OK).then(400, ALL_INVALID);

        assertEquals(FcmSender.Result.FAILED, sender.send(TOKEN, "games.bela.app", payload("/igra/soba/x")));
    }

    @Test
    void allTokensInvalidAfterASuccessForTheSameAppIsADeadToken() {
        transport.then(200, OAUTH_OK).then(200, SEND_OK).then(400, ALL_INVALID);

        assertEquals(FcmSender.Result.OK, sender.send("live-token", "games.bela.app", payload("/igra/soba/x")));
        assertEquals(FcmSender.Result.DEAD_TOKEN, sender.send(TOKEN, "games.bela.app", payload("/igra/soba/x")));
    }

    @Test
    void allTokensInvalidWithoutAKnownAppIdIsNeverADeadToken() {
        // A null/unknown appId was routed to the main pair by default, not
        // because the token is known to belong to that app.
        transport.then(200, OAUTH_OK).then(200, SEND_OK).then(400, ALL_INVALID);

        assertEquals(FcmSender.Result.OK, sender.send("live-token", "com.belaturniri.app", payload("/turniri/x")));
        assertEquals(FcmSender.Result.FAILED, sender.send(TOKEN, null, payload("/turniri/x")));
    }

    @Test
    void oneAppsSuccessDoesNotProveTheOtherAppsCredentials() {
        transport.then(200, OAUTH_OK).then(200, SEND_OK)
                .then(200, OAUTH_OK_2).then(400, ALL_INVALID);

        assertEquals(FcmSender.Result.OK, sender.send("live-token", "com.belaturniri.app", payload("/turniri/x")));
        assertEquals(FcmSender.Result.FAILED, sender.send(TOKEN, "games.bela.app", payload("/igra/soba/x")));
    }

    @Test
    void allTokensInvalidForANullAppIdOnProvenCredentialsIsFailedWithoutThrowing() {
        // Set.of(...).contains(null) throws: the known-package check must be
        // null-safe, or this ends in deliver's generic catch and loses
        // Huawei's code and requestId from the log.
        assertFalse(HmsSender.isKnownAppId(null));
        assertFalse(HmsSender.isKnownAppId("com.example.other"));
        assertTrue(HmsSender.isKnownAppId("games.bela.app"));
        transport.then(200, OAUTH_OK).then(200, SEND_OK).then(400, ALL_INVALID);

        assertEquals(FcmSender.Result.OK, sender.send("live-token", null, payload("/turniri/x")));
        assertEquals(FcmSender.Result.FAILED, sender.send(TOKEN, null, payload("/turniri/x")));
        assertEquals(2, transport.sends().size(), "no retry on 80300007");
    }

    /* ---------- concurrent senders, one OAuth fetch ---------- */

    /** Thread-safe: the OAuth POST blocks until released; every send succeeds. */
    static class GatedTransport implements HmsSender.Transport {
        final CountDownLatch oauthEntered = new CountDownLatch(1);
        final CountDownLatch releaseOauth = new CountDownLatch(1);
        final AtomicInteger tokenRequests = new AtomicInteger();
        final Queue<String> sendAuthHeaders = new ConcurrentLinkedQueue<>();
        final HmsSender.Response oauthAnswer;

        GatedTransport(int status, String body) {
            this.oauthAnswer = new HmsSender.Response(status, body);
        }

        @Override
        public HmsSender.Response post(URI uri, Map<String, String> headers, String body) throws InterruptedException {
            if (uri.equals(HmsSender.TOKEN_URI)) {
                tokenRequests.incrementAndGet();
                oauthEntered.countDown();
                if (!releaseOauth.await(10, TimeUnit.SECONDS)) throw new AssertionError("OAuth never released");
                return oauthAnswer;
            }
            sendAuthHeaders.add(headers.get("Authorization"));
            return new HmsSender.Response(200, SEND_OK);
        }
    }

    /**
     * Starts {@code n} senders on a cold token: the first one is let into the
     * OAuth POST, the rest start once it is inside and are given time to reach
     * the in-flight fetch (parked waiting on it, or — with fail-fast code —
     * already finished) before the OAuth answer is released.
     */
    private FcmSender.Result[] sendConcurrentlyWithAColdToken(GatedTransport gated, int n) throws InterruptedException {
        sender.transport = gated;
        FcmSender.Result[] results = new FcmSender.Result[n];
        Thread[] threads = new Thread[n];
        for (int i = 0; i < n; i++) {
            int k = i;
            threads[i] = new Thread(() -> results[k] = sender.send(TOKEN + k, "com.belaturniri.app", payload("/turniri/x")));
            threads[i].setDaemon(true);
        }
        threads[0].start();
        assertTrue(gated.oauthEntered.await(5, TimeUnit.SECONDS), "the first sender must start the OAuth fetch");
        for (int i = 1; i < n; i++) threads[i].start();

        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
        for (int i = 1; i < n; i++) {
            while (threads[i].getState() != Thread.State.TIMED_WAITING
                    && threads[i].getState() != Thread.State.TERMINATED) {
                assertTrue(System.nanoTime() < deadline, "sender " + i + " never reached the in-flight fetch");
                Thread.sleep(5);
            }
        }
        gated.releaseOauth.countDown();
        for (Thread t : threads) {
            t.join(10_000);
            assertFalse(t.isAlive(), "a sender is stuck");
        }
        return results;
    }

    @Test
    void concurrentSendersWithAColdTokenAllDeliverWithOneTokenRequest() throws Exception {
        // A round draw pushes "Runda X" to several Huawei phones at once on
        // the sender pool: none of them may be dropped while one thread
        // fetches the first access token.
        GatedTransport gated = new GatedTransport(200, OAUTH_OK);
        int n = 5;

        FcmSender.Result[] results = sendConcurrentlyWithAColdToken(gated, n);

        for (int i = 0; i < n; i++) assertEquals(FcmSender.Result.OK, results[i], "sender " + i);
        assertEquals(1, gated.tokenRequests.get(), "one OAuth request shared by all concurrent senders");
        assertEquals(n, gated.sendAuthHeaders.size());
        assertTrue(gated.sendAuthHeaders.stream().allMatch("Bearer at-1"::equals));
    }

    @Test
    void waitersOfAFailedTokenFetchFailWithoutFetchingThemselves() throws Exception {
        // The fetcher sets the backoff before releasing the waiters, so a
        // Huawei OAuth outage is one request, not one per waiting sender.
        GatedTransport gated = new GatedTransport(503, "{\"error\":\"unavailable\"}");
        int n = 4;

        FcmSender.Result[] results = sendConcurrentlyWithAColdToken(gated, n);

        for (int i = 0; i < n; i++) assertEquals(FcmSender.Result.FAILED, results[i], "sender " + i);
        assertEquals(1, gated.tokenRequests.get(), "no fetch storm after a failed fetch");
        assertTrue(gated.sendAuthHeaders.isEmpty(), "no send without an access token");
    }

    /* ---------- per-app credentials ---------- */

    @Test
    void eachAppUsesItsOwnCredentialsAccessTokenAndSendUrl() {
        transport.then(200, OAUTH_OK).then(200, SEND_OK)
                .then(200, OAUTH_OK_2).then(200, SEND_OK)
                .then(200, SEND_OK).then(200, SEND_OK);

        sender.send(TOKEN, "com.belaturniri.app", payload("/turniri/x"));
        sender.send(TOKEN, "games.bela.app", payload("/igra/soba/x"));
        sender.send(TOKEN, "com.belaturniri.app", payload("/turniri/x"));
        sender.sendData(TOKEN, "games.bela.app", Map.of("type", "x"));

        assertEquals(2, transport.tokenRequests(), "one cached access token per credential set");
        assertEquals("grant_type=client_credentials&client_id=109000000&client_secret=g4m3s",
                transport.calls.get(2).body());

        List<Call> sends = transport.sends();
        URI main = URI.create("https://push-api.cloud.huawei.com/v1/108000000/messages:send");
        URI games = URI.create("https://push-api.cloud.huawei.com/v1/109000000/messages:send");
        assertEquals(List.of(main, games, main, games), sends.stream().map(Call::uri).toList());
        assertEquals(List.of("Bearer at-1", "Bearer at-2", "Bearer at-1", "Bearer at-2"),
                sends.stream().map(c -> c.headers().get("Authorization")).toList());
    }

    @Test
    void nullAndUnknownAppIdsUseTheMainCredentials() {
        transport.then(200, OAUTH_OK).then(200, SEND_OK).then(200, SEND_OK);

        sender.send(TOKEN, null, payload("/turniri/x"));
        sender.send(TOKEN, "com.example.other", payload("/turniri/x"));

        URI main = URI.create("https://push-api.cloud.huawei.com/v1/108000000/messages:send");
        assertEquals(List.of(main, main), transport.sends().stream().map(Call::uri).toList());
    }

    @Test
    void anAppWithoutItsOwnCredentialsIsDisabledNotSentWithTheOthers() {
        sender.gamesClientSecret = Optional.empty();

        assertTrue(sender.isEnabled(), "the main pair still enables the sender");
        assertEquals(FcmSender.Result.DISABLED, sender.send(TOKEN, "games.bela.app", payload("/igra/soba/x")));
        assertEquals(FcmSender.Result.DISABLED, sender.sendData(TOKEN, "games.bela.app", Map.of("type", "x")));
        assertTrue(transport.calls.isEmpty(), "a games row must never go out with the main app's credentials");
    }

    @Test
    void onlyTheGamesPairConfiguredLeavesMainRowsDisabled() {
        sender.clientId = Optional.empty();
        transport.then(200, OAUTH_OK).then(200, SEND_OK);

        assertTrue(sender.isEnabled());
        assertEquals(FcmSender.Result.DISABLED, sender.send(TOKEN, null, payload("/turniri/x")));
        assertEquals(FcmSender.Result.OK, sender.send(TOKEN, "games.bela.app", payload("/igra/soba/x")));
    }

    @Test
    void anExpiredAccessTokenIsRefreshedOnceAndTheSendRetried() {
        transport.then(200, OAUTH_OK)
                .then(401, "{\"code\":\"80200003\",\"msg\":\"OAuth token expired\",\"requestId\":\"r4\"}")
                .then(200, OAUTH_OK_2)
                .then(200, SEND_OK);

        assertEquals(FcmSender.Result.OK, sender.send(TOKEN, null, payload("/turniri/x")));
        assertEquals(2, transport.tokenRequests(), "exactly one refresh");
        assertEquals("Bearer at-2", transport.sends().get(1).headers().get("Authorization"),
                "the retry must use the refreshed token");
    }

    @Test
    void aSecondAuthFailureGivesUpAsFailed() {
        String expired = "{\"code\":\"80200001\",\"msg\":\"Oauth authentication error\",\"requestId\":\"r5\"}";
        transport.then(200, OAUTH_OK).then(401, expired).then(200, OAUTH_OK_2).then(401, expired);

        assertEquals(FcmSender.Result.FAILED, sender.send(TOKEN, null, payload("/turniri/x")));
        assertEquals(2, transport.tokenRequests(), "no retry loop beyond one refresh");
    }

    @Test
    void aTransportExceptionIsFailedAndNeverThrows() {
        transport.then(200, OAUTH_OK).thenThrow(new HttpTimeoutException("request timed out"));

        assertEquals(FcmSender.Result.FAILED, sender.send(TOKEN, null, payload("/turniri/x")));
    }

    @Test
    void flowControlIsFailedNotDead() {
        transport.then(200, OAUTH_OK).then(503, "{\"code\":\"80000001\",\"requestId\":\"r6\"}");

        assertEquals(FcmSender.Result.FAILED, sender.send(TOKEN, null, payload("/turniri/x")));
    }

    @Test
    void aFailedTokenRequestIsFailed() {
        transport.then(400, "{\"error\":1101,\"sub_error\":20001,\"error_description\":\"invalid client\"}");

        assertEquals(FcmSender.Result.FAILED, sender.send(TOKEN, null, payload("/turniri/x")));
        assertTrue(transport.sends().isEmpty(), "no send without an access token");
    }

    @Test
    void withoutCredentialsTheSenderIsDisabled() {
        sender.clientId = Optional.empty();
        sender.gamesClientId = Optional.empty();

        assertFalse(sender.isEnabled());
        assertEquals(FcmSender.Result.DISABLED, sender.send(TOKEN, null, payload("/turniri/x")));
        assertEquals(FcmSender.Result.DISABLED, sender.send(TOKEN, "games.bela.app", payload("/igra/soba/x")));
        assertEquals(FcmSender.Result.DISABLED, sender.sendData(TOKEN, null, Map.of("type", "x")));
        assertTrue(transport.calls.isEmpty(), "a disabled sender must not touch the network");
    }

    /* ---------- wire shape ---------- */

    @Test
    void theNotificationDeepLinksIntoTheGamesAppThroughAnIntent() throws Exception {
        transport.then(200, OAUTH_OK).then(200, SEND_OK);
        sender.send(TOKEN, "games.bela.app", payload("/igra/soba/x"));

        JsonNode message = mapper.readTree(transport.sends().get(0).body()).path("message");
        assertEquals(TOKEN, message.path("token").get(0).asText());
        assertEquals("Runda 2", message.path("notification").path("title").asText());

        JsonNode an = message.path("android").path("notification");
        assertEquals("bela", an.path("channel_id").asText());
        assertEquals("NORMAL", an.path("importance").asText());
        assertFalse(an.path("foreground_show").asBoolean(true));
        assertEquals("round-2", an.path("tag").asText());
        assertEquals(1, an.path("click_action").path("type").asInt());
        assertEquals("intent://bela.games/igra/soba/x#Intent;scheme=https;package=games.bela.app;end",
                an.path("click_action").path("intent").asText());

        // data is a JSON STRING holding the same map FCM sends.
        JsonNode data = mapper.readTree(message.path("data").asText());
        assertEquals("/igra/soba/x", data.path("url").asText());
        assertEquals("Stol 4", data.path("body").asText());
    }

    @Test
    void theTurniriAppUsesThePublicBaseUrlHost() throws Exception {
        transport.then(200, OAUTH_OK).then(200, SEND_OK);
        sender.send(TOKEN, "com.belaturniri.app", payload("/turniri/kup"));

        JsonNode click = mapper.readTree(transport.sends().get(0).body())
                .path("message").path("android").path("notification").path("click_action");
        assertEquals("intent://bela-turniri.com/turniri/kup#Intent;scheme=https;package=com.belaturniri.app;end",
                click.path("intent").asText());
    }

    @Test
    void withoutAnAppIdTheTapJustOpensTheApp() throws Exception {
        transport.then(200, OAUTH_OK).then(200, SEND_OK);
        sender.send(TOKEN, null, payload("/igra/soba/x"));

        JsonNode click = mapper.readTree(transport.sends().get(0).body())
                .path("message").path("android").path("notification").path("click_action");
        assertEquals(3, click.path("type").asInt());
        assertTrue(click.path("intent").isMissingNode());
    }

    /* ---------- clickAction: only the two known app ids reach the intent ---------- */

    @Test
    void anUnknownAppIdIsNeverSplicedIntoTheIntent() {
        for (String appId : List.of("x;component=evil", "com.evil.app",
                "games.bela.app;component=evil", "com.belaturniri.app ", "")) {
            JsonNode click = sender.clickAction(appId, "/turniri/kup");
            assertEquals(3, click.path("type").asInt(), "appId " + appId + " must fall back to type 3");
            assertTrue(click.path("intent").isMissingNode(), "appId " + appId + " must not build an intent");
            assertFalse(click.toString().contains("evil"), "appId " + appId + " leaked into " + click);
        }
    }

    @Test
    void anUnknownAppIdOnTheWireIsTypeThreeToo() throws Exception {
        transport.then(200, OAUTH_OK).then(200, SEND_OK);
        sender.send(TOKEN, "x;component=evil", payload("/turniri/kup"));

        String body = transport.sends().get(0).body();
        JsonNode click = mapper.readTree(body)
                .path("message").path("android").path("notification").path("click_action");
        assertEquals(3, click.path("type").asInt());
        assertTrue(click.path("intent").isMissingNode());
        assertFalse(body.contains("component=evil"));
    }

    @Test
    void theTwoKnownAppIdsBuildTypeOneIntentsWithTheirOwnHost() {
        JsonNode main = sender.clickAction("com.belaturniri.app", "/turniri/kup");
        assertEquals(1, main.path("type").asInt());
        assertEquals("intent://bela-turniri.com/turniri/kup#Intent;scheme=https;package=com.belaturniri.app;end",
                main.path("intent").asText());

        JsonNode games = sender.clickAction("games.bela.app", "/igra/soba/x");
        assertEquals(1, games.path("type").asInt());
        assertEquals("intent://bela.games/igra/soba/x#Intent;scheme=https;package=games.bela.app;end",
                games.path("intent").asText());
    }

    @Test
    void aKnownAppIdWithoutAnSpaPathJustOpensTheApp() {
        for (String url : java.util.Arrays.asList(null, "", "https://evil.example/x", "turniri/kup")) {
            JsonNode click = sender.clickAction("com.belaturniri.app", url);
            assertEquals(3, click.path("type").asInt(), "url " + url);
            assertTrue(click.path("intent").isMissingNode(), "url " + url);
        }
    }

    @Test
    void theMainAppFallsBackToTheProductionHostWithoutAUsableBaseUrl() {
        sender.publicBaseUrl = null;
        assertEquals("intent://bela-turniri.com/turniri/kup#Intent;scheme=https;package=com.belaturniri.app;end",
                sender.clickAction("com.belaturniri.app", "/turniri/kup").path("intent").asText());
        sender.publicBaseUrl = "not a uri";
        assertEquals("intent://bela-turniri.com/turniri/kup#Intent;scheme=https;package=com.belaturniri.app;end",
                sender.clickAction("com.belaturniri.app", "/turniri/kup").path("intent").asText());
    }

    @Test
    void userTextIsJsonEscapedNotConcatenated() throws Exception {
        transport.then(200, OAUTH_OK).then(200, SEND_OK);
        sender.send(TOKEN, null, new PushService.PushPayload("\"Kup\" \\ Čakovec", "a\nb", "/x"));

        JsonNode message = mapper.readTree(transport.sends().get(0).body()).path("message");
        assertEquals("\"Kup\" \\ Čakovec", message.path("notification").path("title").asText());
        assertEquals("a\nb", mapper.readTree(message.path("data").asText()).path("body").asText());
    }

    @Test
    void aDataMessageHasNoNotificationBlocks() throws Exception {
        transport.then(200, OAUTH_OK).then(200, SEND_OK);
        Map<String, String> data = LiveActivitySender.androidData("update", "{\"roomId\":\"r\"}");

        assertEquals(FcmSender.Result.OK, sender.sendData(TOKEN, null, data));

        JsonNode message = mapper.readTree(transport.sends().get(0).body()).path("message");
        assertFalse(message.has("notification"), "a data message must not carry a notification");
        assertFalse(message.path("android").has("notification"));
        assertEquals(TOKEN, message.path("token").get(0).asText());
        JsonNode sent = mapper.readTree(message.path("data").asText());
        assertEquals("bela_live_update", sent.path("type").asText());
        assertEquals("update", sent.path("event").asText());
        assertEquals("{\"roomId\":\"r\"}", sent.path("state").asText());
    }
}
