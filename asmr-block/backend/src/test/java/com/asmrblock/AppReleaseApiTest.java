package com.asmrblock;

import com.asmrblock.support.IntegrationTest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 앱 버전 안내 (V33): 로그인 없이 받고, 관리자만 바꿈. 버전은 숫자로 비교 (1.10 > 1.9) */
class AppReleaseApiTest extends IntegrationTest {

    private static final String ANDROID_URL = "https://play.google.com/store/apps/details?id=com.asmrblock.app";

    @AfterEach
    void restore() throws Exception {
        String admin = admin().accessToken();
        putJson("/api/v1/admin/app-version/android",
                "{\"minVersion\":\"0.0.0\",\"latestVersion\":\"0.0.0\",\"storeUrl\":\"" + ANDROID_URL + "\"}", admin);
        putJson("/api/v1/admin/app-version/ios", "{\"minVersion\":\"0.0.0\",\"latestVersion\":\"0.0.0\",\"storeUrl\":null}", admin);
    }

    @Test
    @DisplayName("처음엔 0.0.0 (아무 안내 없음), 안드로이드는 플레이 스토어 주소 · 아이폰은 아직 없음 (로그인 없이)")
    void defaults() throws Exception {
        mvc.perform(get("/api/v1/app/version"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.android.minVersion").value("0.0.0"))
                .andExpect(jsonPath("$.data.android.latestVersion").value("0.0.0"))
                .andExpect(jsonPath("$.data.android.storeUrl").value(ANDROID_URL))
                .andExpect(jsonPath("$.data.ios.minVersion").value("0.0.0"))
                .andExpect(jsonPath("$.data.ios.storeUrl").doesNotExist());
    }

    @Test
    @DisplayName("관리자가 바꾸면 앱이 받는 값도 바뀜 · 앞뒤 빈칸은 다듬고 빈 주소는 없음으로")
    void adminUpdates() throws Exception {
        String admin = admin().accessToken();
        putJson("/api/v1/admin/app-version/ios",
                "{\"minVersion\":\" 1.0 \",\"latestVersion\":\"1.2.3\",\"storeUrl\":\"https://apps.apple.com/app/id123\"}", admin)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("앱 버전 안내를 바꿨어요."))
                .andExpect(jsonPath("$.data.platform").value("ios"))
                .andExpect(jsonPath("$.data.minVersion").value("1.0"))
                .andExpect(jsonPath("$.data.updatedAt").exists());
        putJson("/api/v1/admin/app-version/android", "{\"minVersion\":\"1.9\",\"latestVersion\":\"1.10\",\"storeUrl\":\"  \"}", admin)
                .andExpect(status().isOk());

        mvc.perform(get("/api/v1/app/version"))
                .andExpect(jsonPath("$.data.ios.minVersion").value("1.0"))
                .andExpect(jsonPath("$.data.ios.latestVersion").value("1.2.3"))
                .andExpect(jsonPath("$.data.ios.storeUrl").value("https://apps.apple.com/app/id123"))
                .andExpect(jsonPath("$.data.android.latestVersion").value("1.10"))
                .andExpect(jsonPath("$.data.android.storeUrl").doesNotExist());

        getWithToken("/api/v1/admin/app-version", admin)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].platform").value("android"))
                .andExpect(jsonPath("$.data[1].platform").value("ios"));
    }

    @Test
    @DisplayName("잘못된 값은 400: 버전 모양 · 최소가 최신보다 높음(숫자로 비교) · https 아닌 주소, 없는 종류는 404")
    void validation() throws Exception {
        String admin = admin().accessToken();
        putJson("/api/v1/admin/app-version/android", "{\"minVersion\":\"v1.0\",\"latestVersion\":\"1.0\"}", admin)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("버전은 1.2.3처럼 숫자와 점으로 적어 주세요."));
        putJson("/api/v1/admin/app-version/android", "{\"minVersion\":\"1.2.3.4\",\"latestVersion\":\"1.0\"}", admin)
                .andExpect(status().isBadRequest());
        putJson("/api/v1/admin/app-version/android", "{\"minVersion\":\"1.10\",\"latestVersion\":\"1.9\"}", admin)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("최소 버전은 최신 버전보다 높을 수 없어요."));
        putJson("/api/v1/admin/app-version/android",
                "{\"minVersion\":\"1.0\",\"latestVersion\":\"1.0\",\"storeUrl\":\"javascript:alert(1)\"}", admin)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("스토어 주소는 https://로 시작해야 해요."));
        putJson("/api/v1/admin/app-version/web", "{\"minVersion\":\"1.0\",\"latestVersion\":\"1.0\"}", admin)
                .andExpect(status().isNotFound());
        putJson("/api/v1/admin/app-version/android", "{\"minVersion\":\"\",\"latestVersion\":\"1.0\"}", admin)
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("관리자가 아니면 바꿀 수 없음 (403), 로그인 안 했으면 401 · 앱이 받는 주소는 로그인 없이")
    void onlyAdmin() throws Exception {
        String user = newUser().accessToken();
        putJson("/api/v1/admin/app-version/android", "{\"minVersion\":\"9.0\",\"latestVersion\":\"9.0\"}", user)
                .andExpect(status().isForbidden());
        getWithToken("/api/v1/admin/app-version", user).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/admin/app-version")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/app/version")).andExpect(jsonPath("$.data.android.minVersion").value("0.0.0"));
    }
}
