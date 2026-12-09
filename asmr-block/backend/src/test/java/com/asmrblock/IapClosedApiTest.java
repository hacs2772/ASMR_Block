package com.asmrblock;

import com.asmrblock.support.IntegrationTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 코인 충전은 기본으로 닫혀 있음 (app.iap.enabled=false): 앱은 충전 버튼을 숨기고, 서버는 충전을 받지 않음 */
class IapClosedApiTest extends IntegrationTest {

    @Test
    @DisplayName("닫혀 있으면 상품 목록이 비고 충전은 403")
    void closedByDefault() throws Exception {
        mvc.perform(get("/api/v1/coins/packs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.enabled").value(false))
                .andExpect(jsonPath("$.data.packs").isEmpty());
        String buyer = newUser().accessToken();
        postJson("/api/v1/me/coins/charge", "{\"platform\":\"android\",\"productId\":\"coins_100\",\"purchaseToken\":\"abcdefghij\"}", buyer)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));
    }
}
