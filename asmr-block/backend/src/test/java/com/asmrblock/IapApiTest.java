package com.asmrblock;

import com.asmrblock.support.FakeStoreServer;
import com.asmrblock.support.IntegrationTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 코인 충전 (인앱결제): 가짜 구글 플레이·App Store 서버로 결제 확인 → 충전 코인.
 * 같은 결제 두 번·다른 계정·취소·대기·환불·다른 앱·다른 상품·스토어 고장을 막는지
 */
class IapApiTest extends IntegrationTest {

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

    private static String google(String productId, String token) {
        return "{\"platform\":\"android\",\"productId\":\"%s\",\"purchaseToken\":\"%s\"}".formatted(productId, token);
    }

    private static String apple(String productId, String transactionId) {
        return "{\"platform\":\"ios\",\"productId\":\"%s\",\"transactionId\":\"%s\"}".formatted(productId, transactionId);
    }

    private static String appleTx(String id, String productId, String extra) {
        return "{\"transactionId\":\"%s\",\"originalTransactionId\":\"%s\",\"bundleId\":\"%s\",\"productId\":\"%s\",\"type\":\"Consumable\",\"environment\":\"Production\"%s}"
                .formatted(id, id, FakeStoreServer.PACKAGE, productId, extra);
    }

    @Test
    @DisplayName("상품 목록: 열렸고 두 스토어 다 준비됨 (로그인 없이)")
    void packs() throws Exception {
        mvc.perform(get("/api/v1/coins/packs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.enabled").value(true))
                .andExpect(jsonPath("$.data.android").value(true))
                .andExpect(jsonPath("$.data.ios").value(true))
                .andExpect(jsonPath("$.data.packs[0].productId").value("coins_100"))
                .andExpect(jsonPath("$.data.packs[0].coins").value(100))
                .andExpect(jsonPath("$.data.packs[2].coins").value(1150));
    }

    @Test
    @DisplayName("구글 플레이: 확인된 결제만 한 번 충전, 같은 결제를 다시 보내면 그대로, 다른 계정은 409")
    void googlePlay() throws Exception {
        String buyer = newUser().accessToken();
        STORE.googlePurchases.put("tokOK.123456789", "{\"purchaseState\":0,\"consumptionState\":0,\"orderId\":\"GPA.3301-0001\",\"purchaseType\":0}");

        postJson("/api/v1/me/coins/charge", google("coins_100", "tokOK.123456789"), buyer)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("코인을 충전했어요."))
                .andExpect(jsonPath("$.data.coins").value(100))
                .andExpect(jsonPath("$.data.duplicate").value(false))
                .andExpect(jsonPath("$.data.wallet.paid").value(100));
        // 응답을 못 받아 앱이 다시 보냄 → 코인은 그대로
        postJson("/api/v1/me/coins/charge", google("coins_100", "tokOK.123456789"), buyer)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.coins").value(0))
                .andExpect(jsonPath("$.data.duplicate").value(true))
                .andExpect(jsonPath("$.data.wallet.paid").value(100));
        getWithToken("/api/v1/me/wallet/transactions", buyer)
                .andExpect(jsonPath("$.data.content[0].type").value("CHARGE"))
                .andExpect(jsonPath("$.data.content[0].paidAmount").value(100))
                .andExpect(jsonPath("$.data.content[0].note").value("Google Play · test"));

        // 남의 결제 토큰으로는 안 됨
        String other = newUser().accessToken();
        postJson("/api/v1/me/coins/charge", google("coins_100", "tokOK.123456789"), other)
                .andExpect(status().isConflict());
        getWithToken("/api/v1/me/wallet", other).andExpect(jsonPath("$.data.paid").value(0));

        // 대기 중(편의점 결제)·취소·없는 토큰·스토어 고장
        STORE.googlePurchases.put("tokPENDING.1234", "{\"purchaseState\":2,\"orderId\":\"GPA.3301-0002\"}");
        postJson("/api/v1/me/coins/charge", google("coins_100", "tokPENDING.1234"), buyer).andExpect(status().isBadRequest());
        STORE.googlePurchases.put("tokCANCEL.1234", "{\"purchaseState\":1,\"orderId\":\"GPA.3301-0003\"}");
        postJson("/api/v1/me/coins/charge", google("coins_100", "tokCANCEL.1234"), buyer).andExpect(status().isBadRequest());
        postJson("/api/v1/me/coins/charge", google("coins_100", "tokNOPE.1234"), buyer).andExpect(status().isBadRequest());
        STORE.googlePurchases.put("tokBOOM.1234", "BOOM");
        postJson("/api/v1/me/coins/charge", google("coins_100", "tokBOOM.1234"), buyer)
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.error.code").value("STORE_UNAVAILABLE"));
        // 목록에 없는 상품
        postJson("/api/v1/me/coins/charge", google("coins_999", "tokOK.123456789"), buyer).andExpect(status().isBadRequest());

        // 진짜 결제(purchaseType 없음)는 test 표시 없이, 큰 묶음은 보너스 포함
        STORE.googlePurchases.put("tokBIG.123456789", "{\"purchaseState\":0,\"orderId\":\"GPA.3301-0004\"}");
        postJson("/api/v1/me/coins/charge", google("coins_1000", "tokBIG.123456789"), buyer)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.coins").value(1150))
                .andExpect(jsonPath("$.data.wallet.paid").value(1250));
        getWithToken("/api/v1/me/wallet/transactions", buyer)
                .andExpect(jsonPath("$.data.content[0].note").value("Google Play"));
    }

    @Test
    @DisplayName("App Store: 실제 서버에 없으면 샌드박스로, 다른 앱·다른 상품·환불은 막음")
    void appStore() throws Exception {
        String buyer = newUser().accessToken();
        STORE.appleTransactions.put("2000000000000001", appleTx("2000000000000001", "coins_300", ""));
        postJson("/api/v1/me/coins/charge", apple("coins_300", "2000000000000001"), buyer)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.coins").value(330))
                .andExpect(jsonPath("$.data.wallet.paid").value(330));
        postJson("/api/v1/me/coins/charge", apple("coins_300", "2000000000000001"), buyer)
                .andExpect(jsonPath("$.data.duplicate").value(true))
                .andExpect(jsonPath("$.data.wallet.paid").value(330));

        // 테스트 결제(샌드박스)
        STORE.appleSandboxTransactions.put("2000000000000002",
                appleTx("2000000000000002", "coins_100", "").replace("Production", "Sandbox"));
        postJson("/api/v1/me/coins/charge", apple("coins_100", "2000000000000002"), buyer)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.wallet.paid").value(430));
        getWithToken("/api/v1/me/wallet/transactions", buyer)
                .andExpect(jsonPath("$.data.content[*].note", hasItem("App Store · test")));

        // 다른 상품으로 바꿔 보내기·환불·다른 앱·없는 거래
        STORE.appleTransactions.put("2000000000000003", appleTx("2000000000000003", "coins_100", ""));
        postJson("/api/v1/me/coins/charge", apple("coins_1000", "2000000000000003"), buyer).andExpect(status().isBadRequest());
        STORE.appleTransactions.put("2000000000000004", appleTx("2000000000000004", "coins_100", ",\"revocationDate\":1765000000000"));
        postJson("/api/v1/me/coins/charge", apple("coins_100", "2000000000000004"), buyer).andExpect(status().isBadRequest());
        STORE.appleTransactions.put("2000000000000005",
                appleTx("2000000000000005", "coins_100", "").replace(FakeStoreServer.PACKAGE, "com.other.app"));
        postJson("/api/v1/me/coins/charge", apple("coins_100", "2000000000000005"), buyer).andExpect(status().isBadRequest());
        postJson("/api/v1/me/coins/charge", apple("coins_100", "2000000000000099"), buyer).andExpect(status().isBadRequest());
        getWithToken("/api/v1/me/wallet", buyer).andExpect(jsonPath("$.data.paid").value(430));
    }

    @Test
    @DisplayName("이상한 요청은 400, 로그인 없이는 401")
    void validation() throws Exception {
        String buyer = newUser().accessToken();
        postJson("/api/v1/me/coins/charge", "{\"platform\":\"web\",\"productId\":\"coins_100\",\"purchaseToken\":\"abcdefghij\"}", buyer)
                .andExpect(status().isBadRequest());
        postJson("/api/v1/me/coins/charge", google("../coins", "abcdefghij"), buyer).andExpect(status().isBadRequest());
        postJson("/api/v1/me/coins/charge", google("coins_100", "abc/def?x=1"), buyer).andExpect(status().isBadRequest());
        postJson("/api/v1/me/coins/charge", google("coins_100", ""), buyer).andExpect(status().isBadRequest());
        postJson("/api/v1/me/coins/charge", apple("coins_100", "12ab"), buyer).andExpect(status().isBadRequest());
        mvc.perform(post("/api/v1/me/coins/charge").contentType("application/json").content(google("coins_100", "abcdefghij")))
                .andExpect(status().isUnauthorized());
    }
}
