package com.asmrblock;

import com.asmrblock.iap.SubscriptionService;
import com.asmrblock.support.FakeStoreServer;
import com.asmrblock.support.IntegrationTest;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 코인 패스 (V32): 스토어 자동 갱신 구독 → 결제된 기간마다 충전 코인 400 (가짜 구글 플레이·App Store 서버).
 * 시작 · 같은 기간 한 번만 · 다른 계정 409 · 갱신 확인(새 주문 → 코인 + 알림) · 해지·끝남 · 다시 구독(이어 준 토큰) ·
 * 결제 대기 → 결제되면 코인 · 애플 서버 알림 · 갱신 기간 환불 → 코인 회수 · 테스트 결제 · 탈퇴
 */
class SubscriptionApiTest extends IntegrationTest {

    private static final FakeStoreServer STORE;
    private static final String PASS = "coin_pass_monthly";

    static {
        try {
            STORE = new FakeStoreServer();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    @DynamicPropertySource
    static void iap(DynamicPropertyRegistry registry) {
        registry.add("app.iap.enabled", () -> true);
        registry.add("app.iap.google.package-name", () -> FakeStoreServer.PACKAGE);
        registry.add("app.iap.google.service-account-file", () -> STORE.googleKeyFile().toString());
        registry.add("app.iap.google.token-url", STORE::tokenUrl);
        registry.add("app.iap.google.api-base-url", STORE::googleApi);
        registry.add("app.iap.apple.bundle-id", () -> FakeStoreServer.PACKAGE);
        registry.add("app.iap.apple.issuer-id", () -> "57246542-96fe-1a63-e053-0824d011072a");
        registry.add("app.iap.apple.key-id", () -> "2X9R4HXF34");
        registry.add("app.iap.apple.private-key-file", () -> STORE.appleKeyFile().toString());
        registry.add("app.iap.apple.api-base-url", STORE::appleApi);
        registry.add("app.iap.apple.sandbox-api-base-url", STORE::appleSandboxApi);
    }

    @Autowired
    private SubscriptionService subscriptionService;

    @Autowired
    private JdbcTemplate jdbc;

    private static String googleBody(String token) {
        return "{\"platform\":\"android\",\"productId\":\"%s\",\"purchaseToken\":\"%s\"}".formatted(PASS, token);
    }

    private static String appleBody(String transactionId) {
        return "{\"platform\":\"ios\",\"productId\":\"%s\",\"transactionId\":\"%s\"}".formatted(PASS, transactionId);
    }

    /** 구글 subscriptionsv2 응답. state = ACTIVE · CANCELED · EXPIRED · PENDING …, expiry가 null이면 끝나는 때 없음 */
    private static String googleSub(String state, String orderId, Instant expiry, boolean autoRenew, boolean ackPending, String extra) {
        String expiryField = expiry == null ? "" : ",\"expiryTime\":\"" + expiry.truncatedTo(ChronoUnit.SECONDS) + "\"";
        return ("{\"kind\":\"androidpublisher#subscriptionPurchaseV2\",\"subscriptionState\":\"SUBSCRIPTION_STATE_%s\",\"latestOrderId\":\"%s\","
                + "\"acknowledgementState\":\"ACKNOWLEDGEMENT_STATE_%s\",\"lineItems\":[{\"productId\":\"%s\"%s,"
                + "\"autoRenewingPlan\":{\"autoRenewEnabled\":%s}}]%s}")
                .formatted(state, orderId, ackPending ? "PENDING" : "ACKNOWLEDGED", PASS, expiryField, autoRenew, extra);
    }

    private static String appleTx(String id, String original, Instant expires, String extra) {
        return ("{\"transactionId\":\"%s\",\"originalTransactionId\":\"%s\",\"bundleId\":\"%s\",\"productId\":\"%s\","
                + "\"type\":\"Auto-Renewable Subscription\",\"environment\":\"Production\",\"expiresDate\":%d%s}")
                .formatted(id, original, FakeStoreServer.PACKAGE, PASS, expires.toEpochMilli(), extra);
    }

    /** 애플 서버 알림 (서명은 가짜 — 서버는 내용을 믿지 않고 애플에 다시 물어야 함) */
    private static String appleNotice(String type, String transactionId, String original) {
        String tx = appleTx(transactionId, original, Instant.now(), "");
        String payload = "{\"notificationType\":\"%s\",\"notificationUUID\":\"n-%s-%s\",\"data\":{\"bundleId\":\"%s\",\"environment\":\"Production\",\"signedTransactionInfo\":\"%s\"}}"
                .formatted(type, type, transactionId, FakeStoreServer.PACKAGE, FakeStoreServer.signed(tx));
        return "{\"signedPayload\":\"" + FakeStoreServer.signed(payload) + "\"}";
    }

    private long userId(String token) throws Exception {
        return ((Number) JsonPath.read(json(getWithToken("/api/v1/users/me", token)), "$.data.id")).longValue();
    }

    private int paid(String token) throws Exception {
        return JsonPath.read(json(getWithToken("/api/v1/me/wallet", token)), "$.data.paid");
    }

    /** 하루 동안 안 물어본 것처럼 (하루에 한 번 상태 확인) */
    private void makeStale(long userId) {
        jdbc.update("UPDATE coin_subscription SET checked_at = checked_at - INTERVAL '2 days' WHERE user_id = ?", userId);
    }

    @Test
    @DisplayName("구글: 시작하면 400코인 + 구글에 받음 알림 → 같은 기간 다시 보내도 한 번만 · 다른 계정 409 → 갱신되면 코인 + 알림 → 해지 · 끝남 → 다시 구독")
    void googleLifecycle() throws Exception {
        String buyer = newUser().accessToken();
        long buyerId = userId(buyer);
        String token = "subG1.aaaaaaaa";
        STORE.googleSubscriptions.put(token, googleSub("ACTIVE", "GPA.5501-0001", Instant.now().plus(Duration.ofMinutes(2)), true, true, ""));

        mvc.perform(get("/api/v1/coins/packs"))
                .andExpect(jsonPath("$.data.subscriptions[0].productId").value(PASS))
                .andExpect(jsonPath("$.data.subscriptions[0].coins").value(400));
        getWithToken("/api/v1/me/subscription", buyer)
                .andExpect(jsonPath("$.data.active").value(false))
                .andExpect(jsonPath("$.data.status").doesNotExist());

        postJson("/api/v1/me/coins/subscribe", googleBody(token), buyer)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("코인 패스를 시작했어요."))
                .andExpect(jsonPath("$.data.coins").value(400))
                .andExpect(jsonPath("$.data.duplicate").value(false))
                .andExpect(jsonPath("$.data.subscription.active").value(true))
                .andExpect(jsonPath("$.data.subscription.status").value("ACTIVE"))
                .andExpect(jsonPath("$.data.subscription.platform").value("android"))
                .andExpect(jsonPath("$.data.subscription.autoRenew").value(true))
                .andExpect(jsonPath("$.data.subscription.coins").value(400))
                .andExpect(jsonPath("$.data.subscription.expiresAt").isNotEmpty())
                .andExpect(jsonPath("$.data.wallet.paid").value(400));
        assertThat(STORE.googleAcks).contains(token);
        getWithToken("/api/v1/me/wallet/transactions", buyer)
                .andExpect(jsonPath("$.data.content[0].type").value("SUBSCRIPTION"))
                .andExpect(jsonPath("$.data.content[0].paidAmount").value(400))
                .andExpect(jsonPath("$.data.content[0].note").value("Google Play · Coin Pass"));

        // 앱이 응답을 못 받아 다시 보냄 → 코인은 그대로
        postJson("/api/v1/me/coins/subscribe", googleBody(token), buyer)
                .andExpect(jsonPath("$.message").value("이미 확인된 구독이에요."))
                .andExpect(jsonPath("$.data.coins").value(0))
                .andExpect(jsonPath("$.data.duplicate").value(true));
        assertThat(paid(buyer)).isEqualTo(400);

        // 같은 구독을 다른 계정이 보냄
        postJson("/api/v1/me/coins/subscribe", googleBody(token), newUser().accessToken())
                .andExpect(status().isConflict());

        // 한 달 뒤 갱신: 새 주문번호 + 끝나는 때가 한 달 뒤로 → 갱신 확인이 코인 + 알림
        STORE.googleSubscriptions.put(token, googleSub("ACTIVE", "GPA.5501-0001..0", Instant.now().plus(Duration.ofDays(30)), true, false, ""));
        assertThat(subscriptionService.checkDue()).isGreaterThanOrEqualTo(1);
        assertThat(paid(buyer)).isEqualTo(800);
        getWithToken("/api/v1/me/notifications", buyer)
                .andExpect(jsonPath("$.data.content[0].type").value("COIN_PASS"))
                .andExpect(jsonPath("$.data.content[0].title").value("400"))
                .andExpect(jsonPath("$.data.content[0].message").value("코인 패스가 갱신돼서 코인 400개가 들어왔어요"))
                .andExpect(jsonPath("$.data.content[0].target.kind").value("COINS"));
        // 끝날 때가 멀면 다시 묻지 않음 (코인도 그대로)
        subscriptionService.checkDue();
        assertThat(paid(buyer)).isEqualTo(800);

        // 해지: 이번 기간 끝까지는 구독 중, 코인은 더 안 줌
        STORE.googleSubscriptions.put(token, googleSub("CANCELED", "GPA.5501-0001..0", Instant.now().plus(Duration.ofDays(30)), false, false, ""));
        makeStale(buyerId);
        subscriptionService.checkDue();
        getWithToken("/api/v1/me/subscription", buyer)
                .andExpect(jsonPath("$.data.active").value(true))
                .andExpect(jsonPath("$.data.status").value("CANCELED"))
                .andExpect(jsonPath("$.data.autoRenew").value(false));
        assertThat(paid(buyer)).isEqualTo(800);

        // 끝남 → 더는 스토어에 묻지 않음
        STORE.googleSubscriptions.put(token, googleSub("EXPIRED", "GPA.5501-0001..0", Instant.now().minus(Duration.ofMinutes(1)), false, false, ""));
        makeStale(buyerId);
        subscriptionService.checkDue();
        getWithToken("/api/v1/me/subscription", buyer)
                .andExpect(jsonPath("$.data.active").value(false))
                .andExpect(jsonPath("$.data.status").value("EXPIRED"));
        STORE.googleSubscriptions.put(token, "BOOM");
        makeStale(buyerId);
        subscriptionService.checkDue();
        getWithToken("/api/v1/me/subscription", buyer).andExpect(jsonPath("$.data.status").value("EXPIRED"));

        // 다시 구독: 구글이 새 토큰에 예전 토큰을 이어 줌 → 같은 줄을 새 토큰으로 옮겨 씀
        String again = "subG1.bbbbbbbb";
        STORE.googleSubscriptions.put(again, googleSub("ACTIVE", "GPA.5501-0002", Instant.now().plus(Duration.ofDays(30)), true, true,
                ",\"linkedPurchaseToken\":\"" + token + "\""));
        postJson("/api/v1/me/coins/subscribe", googleBody(again), buyer)
                .andExpect(jsonPath("$.data.coins").value(400))
                .andExpect(jsonPath("$.data.subscription.status").value("ACTIVE"));
        assertThat(paid(buyer)).isEqualTo(1200);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM coin_subscription WHERE user_id = ?", Long.class, buyerId)).isEqualTo(1L);
    }

    @Test
    @DisplayName("구글: 결제 대기면 코인 없이 기다림(영어 안내도) → 결제되면 갱신 확인이 코인 · 잘못된 상품·토큰·스토어 고장 · 로그인 필요")
    void googlePendingAndErrors() throws Exception {
        String buyer = newUser().accessToken();
        String token = "subG2.pending1";
        STORE.googleSubscriptions.put(token, googleSub("PENDING", "GPA.5502-0001", null, true, false, ""));
        mvc.perform(bearer(post("/api/v1/me/coins/subscribe").contentType(MediaType.APPLICATION_JSON)
                        .header("Accept-Language", "en").content(googleBody(token)), buyer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Subscription verified. Your coins will arrive once the payment goes through."))
                .andExpect(jsonPath("$.data.coins").value(0))
                .andExpect(jsonPath("$.data.duplicate").value(false))
                .andExpect(jsonPath("$.data.subscription.active").value(false))
                .andExpect(jsonPath("$.data.subscription.status").value("PENDING"));
        assertThat(paid(buyer)).isZero();

        STORE.googleSubscriptions.put(token, googleSub("ACTIVE", "GPA.5502-0001", Instant.now().plus(Duration.ofDays(30)), true, true, ""));
        subscriptionService.checkDue();
        assertThat(paid(buyer)).isEqualTo(400);
        assertThat(STORE.googleAcks).contains(token);
        getWithToken("/api/v1/me/subscription", buyer).andExpect(jsonPath("$.data.active").value(true));

        // 충전 상품 id로 구독 · 스토어에 없는 토큰 · 다른 구독 상품의 토큰 · 스토어 고장
        postJson("/api/v1/me/coins/subscribe", "{\"platform\":\"android\",\"productId\":\"coins_100\",\"purchaseToken\":\"subG2.x\"}", buyer)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("없는 구독 상품이에요."));
        postJson("/api/v1/me/coins/subscribe", googleBody("subG2.unknown"), buyer)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("구독을 확인하지 못했어요. 결제 정보가 맞지 않아요."));
        STORE.googleSubscriptions.put("subG2.other", googleSub("ACTIVE", "GPA.5502-0009", Instant.now().plus(Duration.ofDays(30)), true, false, "")
                .replace("\"productId\":\"" + PASS + "\"", "\"productId\":\"other_pass\""));
        postJson("/api/v1/me/coins/subscribe", googleBody("subG2.other"), buyer)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("구독한 상품이 맞지 않아요."));
        STORE.googleSubscriptions.put("subG2.boom", "BOOM");
        postJson("/api/v1/me/coins/subscribe", googleBody("subG2.boom"), buyer)
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.error.code").value("STORE_UNAVAILABLE"));
        postJson("/api/v1/me/coins/subscribe", googleBody(token)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/me/subscription")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("구글: 환불된 갱신 주문(환불 목록 type=1)의 코인을 빼고 구독 상태도 다시 확인")
    void googleRenewalRefund() throws Exception {
        String buyer = newUser().accessToken();
        String token = "subG3.refund11";
        STORE.googleSubscriptions.put(token, googleSub("ACTIVE", "GPA.5503-0001", Instant.now().plus(Duration.ofMinutes(1)), true, false, ""));
        postJson("/api/v1/me/coins/subscribe", googleBody(token), buyer).andExpect(jsonPath("$.data.coins").value(400));
        STORE.googleSubscriptions.put(token, googleSub("ACTIVE", "GPA.5503-0001..0", Instant.now().plus(Duration.ofDays(30)), true, false, ""));
        subscriptionService.checkDue();
        assertThat(paid(buyer)).isEqualTo(800);

        // 갱신 주문을 환불 → 구글이 구독도 끝냄
        STORE.googleSubscriptions.put(token, googleSub("EXPIRED", "GPA.5503-0001..0", Instant.now(), false, false, ""));
        STORE.googleVoided.add("{\"orderId\":\"GPA.5503-0001..0\",\"purchaseToken\":\"" + token + "\",\"voidedReason\":1}");
        postJson("/api/v1/admin/iap/refunds/check", "", admin().accessToken())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.refunded").value(1));
        assertThat(paid(buyer)).isEqualTo(400);
        getWithToken("/api/v1/me/notifications", buyer)
                .andExpect(jsonPath("$.data.content[0].type").value("COIN_REFUNDED"));
        getWithToken("/api/v1/me/subscription", buyer)
                .andExpect(jsonPath("$.data.active").value(false))
                .andExpect(jsonPath("$.data.status").value("EXPIRED"));

        // 관리자 코인 탭의 사람별 내역: 스토어 결제 번호로 문의를 찾을 수 있게
        String admin = admin().accessToken();
        long buyerId = userId(buyer);
        getWithToken("/api/v1/admin/coins/users/" + buyerId + "/history", admin)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.user.id").value(buyerId))
                .andExpect(jsonPath("$.data.user.paid").value(400))
                .andExpect(jsonPath("$.data.subscription.status").value("EXPIRED"))
                .andExpect(jsonPath("$.data.subscription.platform").value("android"))
                .andExpect(jsonPath("$.data.total").value(3))
                .andExpect(jsonPath("$.data.transactions[0].type").value("REFUND"))
                .andExpect(jsonPath("$.data.transactions[0].amount").value(-400))
                .andExpect(jsonPath("$.data.transactions[0].externalId").value(org.hamcrest.Matchers.startsWith("refund:")))
                .andExpect(jsonPath("$.data.transactions[1].type").value("SUBSCRIPTION"))
                .andExpect(jsonPath("$.data.transactions[1].externalId").value("google:GPA.5503-0001..0"))
                .andExpect(jsonPath("$.data.transactions[2].externalId").value("google:GPA.5503-0001"));
        getWithToken("/api/v1/admin/coins/users/" + buyerId + "/history", buyer).andExpect(status().isForbidden());
        getWithToken("/api/v1/admin/coins/users/999999999/history", admin).andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("애플: 시작 → 서버 알림(DID_RENEW)이 오면 애플에 다시 물어 갱신 코인 → 같은 알림은 한 번만 → 갱신 기간 환불(REFUND) → 코인 회수 · 모르는 구독 알림은 애플에 안 물음")
    void appleLifecycle() throws Exception {
        String buyer = newUser().accessToken();
        String original = "7300000001";
        Instant end = Instant.now().plus(Duration.ofDays(30));
        STORE.appleTransactions.put(original, appleTx(original, original, end, ""));
        STORE.appleSubscriptions.put(original, FakeStoreServer.appleSubscription(original, 1, appleTx(original, original, end, ""), true));

        postJson("/api/v1/me/coins/subscribe", appleBody(original), buyer)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.coins").value(400))
                .andExpect(jsonPath("$.data.subscription.platform").value("ios"))
                .andExpect(jsonPath("$.data.subscription.status").value("ACTIVE"));
        getWithToken("/api/v1/me/wallet/transactions", buyer)
                .andExpect(jsonPath("$.data.content[0].note").value("App Store · Coin Pass"));

        // 갱신: 새 거래 7300000002 (알림 내용이 아니라 애플 구독 상태에서 읽음)
        String renewal = "7300000002";
        Instant next = end.plus(Duration.ofDays(30));
        STORE.appleSubscriptions.put(original, FakeStoreServer.appleSubscription(original, 1, appleTx(renewal, original, next, ""), true));
        postJson("/api/v1/iap/apple/notifications", appleNotice("DID_RENEW", renewal, original), null).andExpect(status().isOk());
        assertThat(paid(buyer)).isEqualTo(800);
        getWithToken("/api/v1/me/notifications", buyer).andExpect(jsonPath("$.data.content[0].type").value("COIN_PASS"));
        postJson("/api/v1/iap/apple/notifications", appleNotice("DID_RENEW", renewal, original), null).andExpect(status().isOk());
        assertThat(paid(buyer)).isEqualTo(800);

        // 다음 달 갱신 끔 → 해지(이번 기간은 그대로)
        STORE.appleSubscriptions.put(original, FakeStoreServer.appleSubscription(original, 1, appleTx(renewal, original, next, ""), false));
        postJson("/api/v1/iap/apple/notifications", appleNotice("DID_CHANGE_RENEWAL_STATUS", renewal, original), null).andExpect(status().isOk());
        getWithToken("/api/v1/me/subscription", buyer)
                .andExpect(jsonPath("$.data.status").value("CANCELED"))
                .andExpect(jsonPath("$.data.active").value(true));

        // 갱신 기간 환불: 애플에서도 환불된 거래일 때만 코인 회수 + 구독은 취소됨
        String revoked = ",\"revocationDate\":" + Instant.now().toEpochMilli() + ",\"revocationReason\":0";
        STORE.appleTransactions.put(renewal, appleTx(renewal, original, next, revoked));
        STORE.appleSubscriptions.put(original, FakeStoreServer.appleSubscription(original, 5, appleTx(renewal, original, next, revoked), false));
        postJson("/api/v1/iap/apple/notifications", appleNotice("REFUND", renewal, original), null).andExpect(status().isOk());
        assertThat(paid(buyer)).isEqualTo(400);
        getWithToken("/api/v1/me/notifications", buyer).andExpect(jsonPath("$.data.content[0].type").value("COIN_REFUNDED"));
        getWithToken("/api/v1/me/subscription", buyer)
                .andExpect(jsonPath("$.data.status").value("REVOKED"))
                .andExpect(jsonPath("$.data.active").value(false));

        // 우리가 모르는 구독의 알림: 애플에 묻지 않음
        int lookups = STORE.appleLookups.get();
        postJson("/api/v1/iap/apple/notifications", appleNotice("DID_RENEW", "7399999992", "7399999991"), null).andExpect(status().isOk());
        assertThat(STORE.appleLookups.get()).isEqualTo(lookups);
    }

    @Test
    @DisplayName("테스트 결제(애플 샌드박스)는 메모에 test, 관리자 통계 구독 수에는 안 셈 · 탈퇴하면 구독 기록을 지움")
    void sandboxStatsAndDelete() throws Exception {
        String admin = admin().accessToken();
        long before = ((Number) JsonPath.read(json(getWithToken("/api/v1/admin/stats", admin)), "$.data.coinPass")).longValue();

        String tester = newUser().accessToken();
        String original = "7400000001";
        Instant end = Instant.now().plus(Duration.ofDays(7));
        String tx = appleTx(original, original, end, "").replace("\"Production\"", "\"Sandbox\"");
        STORE.appleSandboxTransactions.put(original, tx);
        STORE.appleSandboxSubscriptions.put(original, FakeStoreServer.appleSubscription(original, 1, tx, true));
        postJson("/api/v1/me/coins/subscribe", appleBody(original), tester).andExpect(jsonPath("$.data.coins").value(400));
        getWithToken("/api/v1/me/wallet/transactions", tester)
                .andExpect(jsonPath("$.data.content[0].note").value("App Store · Coin Pass · test"));
        getWithToken("/api/v1/admin/stats", admin).andExpect(jsonPath("$.data.coinPass").value(before));

        String member = newUser().accessToken();
        long memberId = userId(member);
        String token = "subG5.member11";
        STORE.googleSubscriptions.put(token, googleSub("ACTIVE", "GPA.5505-0001", Instant.now().plus(Duration.ofDays(30)), true, false, ""));
        postJson("/api/v1/me/coins/subscribe", googleBody(token), member).andExpect(jsonPath("$.data.coins").value(400));
        getWithToken("/api/v1/admin/stats", admin).andExpect(jsonPath("$.data.coinPass").value(before + 1));

        mvc.perform(bearer(delete("/api/v1/users/me"), member)).andExpect(status().isOk());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM coin_subscription WHERE user_id = ?", Long.class, memberId)).isZero();
        getWithToken("/api/v1/admin/stats", admin).andExpect(jsonPath("$.data.coinPass").value(before));
    }
}
