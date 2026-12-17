package com.asmrblock;

import com.asmrblock.support.FakeStoreServer;
import com.asmrblock.support.IntegrationTest;
import com.asmrblock.support.TestAudio;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 스토어 환불 → 코인 회수 (V31): 가짜 구글 플레이·App Store 서버로.
 * 남은 코인에서 빼기 · 써 버렸으면 갚을 코인 + 크리에이터 몫 빼기 · 한 번만 · 알림 · 가짜 애플 알림 막기 · 갚을 코인은 다음에 들어오는 코인으로
 */
@SuppressWarnings("unchecked")
class IapRefundApiTest extends IntegrationTest {

    private static final FakeStoreServer STORE;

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

    private static String googleCharge(String productId, String token) {
        return "{\"platform\":\"android\",\"productId\":\"%s\",\"purchaseToken\":\"%s\"}".formatted(productId, token);
    }

    private static String appleCharge(String productId, String transactionId) {
        return "{\"platform\":\"ios\",\"productId\":\"%s\",\"transactionId\":\"%s\"}".formatted(productId, transactionId);
    }

    private static String appleTx(String id, String productId, String extra) {
        return "{\"transactionId\":\"%s\",\"originalTransactionId\":\"%s\",\"bundleId\":\"%s\",\"productId\":\"%s\",\"type\":\"Consumable\",\"environment\":\"Production\"%s}"
                .formatted(id, id, FakeStoreServer.PACKAGE, productId, extra);
    }

    /** 애플 서버 알림 본문 (서명은 가짜 — 서버는 알림 내용을 믿지 않고 애플에 다시 물어야 함) */
    private static String appleNotice(String type, String transactionId) {
        String payload = "{\"notificationType\":\"%s\",\"notificationUUID\":\"n-%s\",\"data\":{\"bundleId\":\"%s\",\"environment\":\"Production\",\"signedTransactionInfo\":\"%s\"}}"
                .formatted(type, transactionId, FakeStoreServer.PACKAGE, FakeStoreServer.signed(appleTx(transactionId, "coins_100", "")));
        return "{\"signedPayload\":\"" + FakeStoreServer.signed(payload) + "\"}";
    }

    private long userId(String token) throws Exception {
        return ((Number) JsonPath.read(json(getWithToken("/api/v1/users/me", token)), "$.data.id")).longValue();
    }

    private long paidBlock(String creator, int price, int frequency) throws Exception {
        long id = idOf(upload(creator, TestAudio.sineMp3(12, frequency), "tone.mp3", "환불 톤 " + frequency, price)
                .andExpect(status().isCreated()));
        patchJson("/api/v1/admin/blocks/" + id + "/status", "{\"status\":\"APPROVED\"}", admin().accessToken())
                .andExpect(status().isOk());
        return id;
    }

    private int checkGoogle() throws Exception {
        return JsonPath.read(json(postJson("/api/v1/admin/iap/refunds/check", "", admin().accessToken())
                .andExpect(status().isOk())), "$.data.refunded");
    }

    @Test
    @DisplayName("구글: 환불 목록(여러 쪽)에 있는 결제의 코인을 뺌 → 한 번만, 알림, 내역 REFUND, 관리자만, 스토어 고장이면 502")
    void googleRefund() throws Exception {
        String buyer = newUser().accessToken();
        STORE.googlePurchases.put("tokREF.111111111", "{\"purchaseState\":0,\"orderId\":\"GPA.4401-0001\"}");
        STORE.googlePurchases.put("tokKEEP.11111111", "{\"purchaseState\":0,\"orderId\":\"GPA.4401-0002\"}");
        postJson("/api/v1/me/coins/charge", googleCharge("coins_100", "tokREF.111111111"), buyer).andExpect(status().isOk());
        postJson("/api/v1/me/coins/charge", googleCharge("coins_300", "tokKEEP.11111111"), buyer)
                .andExpect(jsonPath("$.data.wallet.paid").value(430));

        // 우리와 상관없는 무효화 2개 + 환불된 결제 (세 번째라 둘째 쪽에 있음)
        STORE.googleVoided.add("{\"orderId\":\"GPA.9999-0001\",\"purchaseToken\":\"tokOTHER.1\"}");
        STORE.googleVoided.add("{\"purchaseToken\":\"tokOTHER.2\"}");
        STORE.googleVoided.add("{\"orderId\":\"GPA.4401-0001\",\"purchaseToken\":\"tokREF.111111111\",\"voidedReason\":1}");
        assertThat(checkGoogle()).isEqualTo(1);

        getWithToken("/api/v1/me/wallet", buyer)
                .andExpect(jsonPath("$.data.paid").value(330))
                .andExpect(jsonPath("$.data.balance").value(330))
                .andExpect(jsonPath("$.data.debt").value(0));
        getWithToken("/api/v1/me/wallet/transactions", buyer)
                .andExpect(jsonPath("$.data.content[0].type").value("REFUND"))
                .andExpect(jsonPath("$.data.content[0].amount").value(-100))
                .andExpect(jsonPath("$.data.content[0].paidAmount").value(-100))
                .andExpect(jsonPath("$.data.content[0].debtAmount").value(0))
                .andExpect(jsonPath("$.data.content[0].balanceAfter").value(330))
                .andExpect(jsonPath("$.data.content[0].note").value("Google Play · refund"));
        getWithToken("/api/v1/me/notifications", buyer)
                .andExpect(jsonPath("$.data.content[0].type").value("COIN_REFUNDED"))
                .andExpect(jsonPath("$.data.content[0].title").value("100"))
                .andExpect(jsonPath("$.data.content[0].message").value("스토어에서 환불된 결제라 코인 100개가 빠졌어요"))
                .andExpect(jsonPath("$.data.content[0].target.kind").value("COINS"));

        // 다음 확인에도 같은 결제가 목록에 있지만 한 번만 빠짐
        assertThat(checkGoogle()).isZero();
        getWithToken("/api/v1/me/wallet", buyer).andExpect(jsonPath("$.data.paid").value(330));

        // 관리자만 · 스토어 고장
        postJson("/api/v1/admin/iap/refunds/check", "", buyer).andExpect(status().isForbidden());
        STORE.googleVoidedDown = true;
        try {
            postJson("/api/v1/admin/iap/refunds/check", "", admin().accessToken())
                    .andExpect(status().isBadGateway())
                    .andExpect(jsonPath("$.error.code").value("STORE_UNAVAILABLE"));
        } finally {
            STORE.googleVoidedDown = false;
        }
    }

    @Test
    @DisplayName("애플: 코인을 이미 썼으면 갚을 코인으로 + 그 코인으로 산 블록의 크리에이터 몫을 뺌 → 다음에 받는 코인·충전으로 먼저 갚음")
    void appleRefundAfterSpending() throws Exception {
        String creator = newUser().accessToken();
        long block = paidBlock(creator, 60, 720);
        String buyer = newUser().accessToken();
        long buyerId = userId(buyer);
        String admin = admin().accessToken();

        postJson("/api/v1/admin/coins/grant", "{\"userId\":%d,\"amount\":10}".formatted(buyerId), admin).andExpect(status().isOk());
        STORE.appleTransactions.put("3000000000000001", appleTx("3000000000000001", "coins_100", ""));
        postJson("/api/v1/me/coins/charge", appleCharge("coins_100", "3000000000000001"), buyer)
                .andExpect(jsonPath("$.data.wallet.balance").value(110));
        // 받은 코인 10 + 충전 코인 50으로 삼 → 크리에이터 몫 50 × 70% = 35
        postJson("/api/v1/blocks/" + block + "/purchase", "", buyer)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.wallet.paid").value(50))
                .andExpect(jsonPath("$.data.wallet.bonus").value(0));
        getWithToken("/api/v1/me/earnings", creator).andExpect(jsonPath("$.data.pendingCoins").value(35));

        // 애플이 환불함 → 알림 (애플에 다시 물어 revocationDate 확인)
        STORE.appleTransactions.put("3000000000000001", appleTx("3000000000000001", "coins_100", ",\"revocationDate\":1765000000000,\"revocationReason\":0"));
        mvc.perform(post("/api/v1/iap/apple/notifications").contentType("application/json").content(appleNotice("REFUND", "3000000000000001")))
                .andExpect(status().isOk());
        getWithToken("/api/v1/me/wallet", buyer)
                .andExpect(jsonPath("$.data.balance").value(0))
                .andExpect(jsonPath("$.data.paid").value(0))
                .andExpect(jsonPath("$.data.bonus").value(0))
                .andExpect(jsonPath("$.data.debt").value(50));
        getWithToken("/api/v1/me/wallet/transactions", buyer)
                .andExpect(jsonPath("$.data.content[0].type").value("REFUND"))
                .andExpect(jsonPath("$.data.content[0].paidAmount").value(-50))
                .andExpect(jsonPath("$.data.content[0].debtAmount").value(50))
                .andExpect(jsonPath("$.data.content[0].note").value("App Store · refund"));
        // 환불된 돈으로 산 몫은 크리에이터에게 안 감 (블록은 그대로 내 블록함에)
        getWithToken("/api/v1/me/earnings", creator)
                .andExpect(jsonPath("$.data.pendingCoins").value(0))
                .andExpect(jsonPath("$.data.earnedCoins").value(0));
        getWithToken("/api/v1/me/blocks", buyer).andExpect(jsonPath("$.data[?(@.id == " + block + ")]").isNotEmpty());
        // 애플이 같은 알림을 또 보내도 한 번만
        mvc.perform(post("/api/v1/iap/apple/notifications").contentType("application/json").content(appleNotice("REFUND", "3000000000000001")))
                .andExpect(status().isOk());
        getWithToken("/api/v1/me/wallet", buyer).andExpect(jsonPath("$.data.debt").value(50));
        // 관리자 코인 화면에도 갚을 코인
        String users = json(getWithToken("/api/v1/admin/coins/users?q=" + userEmail(buyer), admin));
        assertThat((List<Integer>) JsonPath.read(users, "$.data[?(@.id == " + buyerId + ")].debt")).containsExactly(50);

        // 받은 코인 20 → 갚을 코인부터 (DEBT)
        postJson("/api/v1/admin/coins/grant", "{\"userId\":%d,\"amount\":20}".formatted(buyerId), admin)
                .andExpect(jsonPath("$.data.debt").value(30))
                .andExpect(jsonPath("$.data.balance").value(0));
        getWithToken("/api/v1/me/wallet/transactions", buyer)
                .andExpect(jsonPath("$.data.content[0].type").value("DEBT"))
                .andExpect(jsonPath("$.data.content[0].amount").value(-20))
                .andExpect(jsonPath("$.data.content[0].bonusAmount").value(-20))
                .andExpect(jsonPath("$.data.content[0].debtAmount").value(-20))
                .andExpect(jsonPath("$.data.content[1].type").value("GRANT"));
        // 충전 100 → 남은 30을 갚고 70
        STORE.googlePurchases.put("tokAFTER.1111111", "{\"purchaseState\":0,\"orderId\":\"GPA.4401-0003\"}");
        postJson("/api/v1/me/coins/charge", googleCharge("coins_100", "tokAFTER.1111111"), buyer)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.coins").value(100))
                .andExpect(jsonPath("$.data.wallet.paid").value(70))
                .andExpect(jsonPath("$.data.wallet.debt").value(0));
        // 이제 코인이 있으니 다시 살 수 있음 (갚을 코인이 남아 있으면 0코인이라 못 삼)
        getWithToken("/api/v1/me/wallet", buyer).andExpect(jsonPath("$.data.balance").value(70));
    }

    @Test
    @DisplayName("애플 가짜 알림: 환불 안 된 거래·우리가 충전 안 한 거래(애플에 묻지도 않음)·다른 알림 종류는 무시, 깨진 본문은 400")
    void appleForgedNotifications() throws Exception {
        String buyer = newUser().accessToken();
        STORE.appleTransactions.put("3000000000000002", appleTx("3000000000000002", "coins_100", ""));
        postJson("/api/v1/me/coins/charge", appleCharge("coins_100", "3000000000000002"), buyer)
                .andExpect(jsonPath("$.data.wallet.paid").value(100));

        // 누군가 환불 알림을 꾸며 보냄: 애플 서버에서는 환불 안 됨 → 그대로
        int before = STORE.appleLookups.get();
        mvc.perform(post("/api/v1/iap/apple/notifications").contentType("application/json").content(appleNotice("REFUND", "3000000000000002")))
                .andExpect(status().isOk());
        assertThat(STORE.appleLookups.get()).isEqualTo(before + 1);
        getWithToken("/api/v1/me/wallet", buyer).andExpect(jsonPath("$.data.paid").value(100));

        // 우리가 충전해 준 적 없는 거래 · 다른 알림 종류 → 애플에 묻지도 않음
        mvc.perform(post("/api/v1/iap/apple/notifications").contentType("application/json").content(appleNotice("REFUND", "3999999999999999")))
                .andExpect(status().isOk());
        mvc.perform(post("/api/v1/iap/apple/notifications").contentType("application/json").content(appleNotice("TEST", "3000000000000002")))
                .andExpect(status().isOk());
        mvc.perform(post("/api/v1/iap/apple/notifications").contentType("application/json").content(appleNotice("CONSUMPTION_REQUEST", "3000000000000002")))
                .andExpect(status().isOk());
        assertThat(STORE.appleLookups.get()).isEqualTo(before + 1);

        // 깨진 본문
        mvc.perform(post("/api/v1/iap/apple/notifications").contentType("application/json").content("{\"signedPayload\":\"abc\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/v1/iap/apple/notifications").contentType("application/json").content("{}"))
                .andExpect(status().isBadRequest());
        getWithToken("/api/v1/me/wallet", buyer).andExpect(jsonPath("$.data.paid").value(100));
    }

    private String userEmail(String token) throws Exception {
        return JsonPath.read(json(getWithToken("/api/v1/users/me", token)), "$.data.email");
    }
}
