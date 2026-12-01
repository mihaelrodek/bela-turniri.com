package hr.mrodek.apps.bela_turniri.services;

import com.google.firebase.messaging.Message;
import hr.mrodek.apps.bela_turniri.dtos.LiveActivityRequest;
import hr.mrodek.apps.bela_turniri.model.PushDevice;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Routing of the native fan-out between FCM and Huawei Push Kit
 * (docs/HUAWEI.md §4.1): a {@code huawei} row must reach {@link HmsSender} and
 * only it, every other row {@link FcmSender} and only it, and a dead verdict
 * from one transport must delete only that transport's row. A Huawei token
 * handed to FCM (or the reverse) would be rejected as invalid and the row
 * deleted — the routing bug would silently unsubscribe real phones.
 *
 * <p>Both senders are replaced through {@code QuarkusMock}, exactly like
 * {@link FcmSenderTest}, so the real fan-out (after-commit hook, daemon pool,
 * cleaner) is the code under test. Runs against the docker-compose Postgres
 * and deletes what it writes.
 */
@QuarkusTest
class PushServiceHmsRoutingTest {

    private static final long AWAIT_MILLIS = 5_000;

    /** {@code @Vetoed} for the same {@code @Inherited} scope reason as FcmSenderTest's stub. */
    @jakarta.enterprise.inject.Vetoed
    public static class StubFcm extends FcmSender {
        volatile Result verdict = Result.OK;
        final List<String> sent = new CopyOnWriteArrayList<>();

        @Override public boolean isEnabled() { return true; }

        @Override
        public Result send(String token, String platform, PushService.PushPayload payload) {
            sent.add(token);
            return verdict;
        }

        @Override
        public Result sendMessage(String token, String platform, Message message) {
            sent.add(token);
            return verdict;
        }
    }

    @jakarta.enterprise.inject.Vetoed
    public static class StubHms extends HmsSender {
        volatile boolean enabled = true;
        volatile FcmSender.Result verdict = FcmSender.Result.OK;
        final List<String> sent = new CopyOnWriteArrayList<>();
        final List<String> appIds = new CopyOnWriteArrayList<>();
        final List<Map<String, String>> data = new CopyOnWriteArrayList<>();

        @Override public boolean isEnabled() { return enabled; }

        @Override
        public FcmSender.Result send(String token, String appId, PushService.PushPayload payload) {
            if (!enabled) return FcmSender.Result.DISABLED;
            sent.add(token);
            appIds.add(String.valueOf(appId));
            return verdict;
        }

        @Override
        public FcmSender.Result sendData(String token, String appId, Map<String, String> d) {
            if (!enabled) return FcmSender.Result.DISABLED;
            sent.add(token);
            appIds.add(String.valueOf(appId));
            data.add(d);
            return verdict;
        }
    }

    private final String uid = "test-user-" + UUID.randomUUID();

    @Inject EntityManager em;
    @Inject PushService pushService;
    @Inject LiveActivitySender liveActivitySender;

    @AfterEach
    void cleanUp() {
        QuarkusTransaction.requiringNew().run(() -> em
                .createNativeQuery("delete from push_devices where user_uid = :uid")
                .setParameter("uid", uid)
                .executeUpdate());
    }

    @Test
    void huaweiRowsGoToHmsAndAndroidRowsToFcmAndAnHmsDeadTokenDeletesOnlyItsRow() {
        StubFcm fcm = new StubFcm();
        StubHms hms = new StubHms();
        hms.verdict = FcmSender.Result.DEAD_TOKEN;
        QuarkusMock.installMockForType(fcm, FcmSender.class);
        QuarkusMock.installMockForType(hms, HmsSender.class);

        String huaweiToken = insertDevice(PushDevice.PLATFORM_HUAWEI, "games.bela.app");
        String androidToken = insertDevice(PushDevice.PLATFORM_ANDROID, "games.bela.app");

        QuarkusTransaction.requiringNew().run(() -> pushService.sendToUser(
                uid, new PushService.PushPayload("Runda 1", "A vs B", "/igra/soba/x")));

        assertTrue(await(() -> platforms().equals(List.of(PushDevice.PLATFORM_ANDROID))),
                "expected only the android row to survive, got " + platforms());
        assertEquals(List.of(huaweiToken), hms.sent, "HMS must see the huawei token only");
        assertEquals(List.of("games.bela.app"), hms.appIds, "the row's appId must reach HmsSender");
        assertEquals(List.of(androidToken), fcm.sent, "FCM must see the android token only");
    }

    @Test
    void aHuaweiRowIsKeptAndNotSentToFcmWhenHmsIsNotConfigured() {
        StubFcm fcm = new StubFcm();
        StubHms hms = new StubHms();
        hms.enabled = false;
        QuarkusMock.installMockForType(fcm, FcmSender.class);
        QuarkusMock.installMockForType(hms, HmsSender.class);

        String androidToken = insertDevice(PushDevice.PLATFORM_ANDROID, null);
        insertDevice(PushDevice.PLATFORM_HUAWEI, null);

        QuarkusTransaction.requiringNew().run(() -> pushService.sendToUser(
                uid, new PushService.PushPayload("Runda 1", "A vs B", "/turniri/x")));

        assertTrue(await(() -> fcm.sent.size() == 1), "the android row was not sent");
        assertEquals(List.of(androidToken), fcm.sent, "a huawei token must never reach FCM");
        assertTrue(hms.sent.isEmpty());
        assertEquals(2, platforms().size(), "a DISABLED sender must keep its row");
    }

    @Test
    void liveUpdatesReachHuaweiRowsAsHmsDataMessages() {
        StubFcm fcm = new StubFcm();
        StubHms hms = new StubHms();
        QuarkusMock.installMockForType(fcm, FcmSender.class);
        QuarkusMock.installMockForType(hms, HmsSender.class);

        String huaweiToken = insertDevice(PushDevice.PLATFORM_HUAWEI, "games.bela.app");
        String androidToken = insertDevice(PushDevice.PLATFORM_ANDROID, "games.bela.app");

        liveActivitySender.dispatch(new LiveActivityRequest(uid, "update",
                new LiveActivityRequest.State("r-1", "playing", 312, 140, 1001, true, null, null, "PIK", null),
                null, null));

        assertTrue(await(() -> hms.sent.size() == 1 && fcm.sent.size() == 1),
                "both transports should have been used once");
        assertEquals(List.of(huaweiToken), hms.sent);
        assertEquals(List.of("games.bela.app"), hms.appIds, "the row's appId must pick the HMS credentials");
        assertEquals(List.of(androidToken), fcm.sent);
        assertEquals(LiveActivitySender.ANDROID_DATA_TYPE, hms.data.get(0).get("type"));
        assertEquals("update", hms.data.get(0).get("event"));
    }

    @Test
    void aLiveUpdateToAHuaweiRowWithoutAnAppIdPassesNullToHms() {
        StubFcm fcm = new StubFcm();
        StubHms hms = new StubHms();
        QuarkusMock.installMockForType(fcm, FcmSender.class);
        QuarkusMock.installMockForType(hms, HmsSender.class);

        String huaweiToken = insertDevice(PushDevice.PLATFORM_HUAWEI, null);

        liveActivitySender.dispatch(new LiveActivityRequest(uid, "update",
                new LiveActivityRequest.State("r-1", "playing", 312, 140, 1001, true, null, null, "PIK", null),
                null, null));

        assertTrue(await(() -> hms.sent.size() == 1), "the huawei row was not sent");
        assertEquals(List.of(huaweiToken), hms.sent);
        // the stub stringifies the appId, so "null" means a real null reached sendData
        assertEquals(List.of("null"), hms.appIds);
        assertTrue(fcm.sent.isEmpty(), "a huawei token must never reach FCM");
    }

    @Test
    void aLiveUpdateKeepsAHuaweiRowWhoseAppHasNoCredentials() {
        StubFcm fcm = new StubFcm();
        StubHms hms = new StubHms();
        hms.enabled = false; // HmsSender answers DISABLED: that app has no credential pair
        QuarkusMock.installMockForType(fcm, FcmSender.class);
        QuarkusMock.installMockForType(hms, HmsSender.class);

        insertDevice(PushDevice.PLATFORM_HUAWEI, "games.bela.app");

        liveActivitySender.dispatch(new LiveActivityRequest(uid, "update",
                new LiveActivityRequest.State("r-1", "playing", 312, 140, 1001, true, null, null, "PIK", null),
                null, null));

        // nothing is recorded by a disabled stub, so give the fan-out a moment, then check the row survived
        try {
            Thread.sleep(500);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        assertEquals(List.of(PushDevice.PLATFORM_HUAWEI), platforms(), "DISABLED must never delete the row");
        assertTrue(fcm.sent.isEmpty());
    }

    /* ---------- helpers ---------- */

    private String insertDevice(String platform, String appId) {
        String token = "test-" + platform + "-token-" + UUID.randomUUID();
        QuarkusTransaction.requiringNew().run(() -> {
            PushDevice d = new PushDevice();
            d.setUserUid(uid);
            d.setToken(token);
            d.setPlatform(platform);
            d.setAppId(appId);
            em.persist(d);
        });
        return token;
    }

    @SuppressWarnings("unchecked")
    private List<String> platforms() {
        return QuarkusTransaction.requiringNew().call(() -> (List<String>) em.createNativeQuery(
                        "select platform from push_devices where user_uid = :uid order by platform")
                .setParameter("uid", uid).getResultList());
    }

    private static boolean await(java.util.function.BooleanSupplier condition) {
        long deadline = System.currentTimeMillis() + AWAIT_MILLIS;
        while (System.currentTimeMillis() < deadline) {
            if (condition.getAsBoolean()) return true;
            try {
                Thread.sleep(50);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return false;
            }
        }
        return condition.getAsBoolean();
    }
}
