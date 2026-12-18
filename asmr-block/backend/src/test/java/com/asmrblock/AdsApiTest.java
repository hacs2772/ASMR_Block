package com.asmrblock;

import com.asmrblock.support.IntegrationTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 앱 광고 (기본 설정 = 꺼짐): 로그인 없이 설정을 받고, 게시자 id가 없으면 app-ads.txt는 404. 켠 모양은 AdsServiceTest */
class AdsApiTest extends IntegrationTest {

    @Test
    @DisplayName("기본은 꺼짐: 앱은 우리 서비스 안내만 (로그인 없이)")
    void disabledByDefault() throws Exception {
        mvc.perform(get("/api/v1/ads/config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.enabled").value(false))
                .andExpect(jsonPath("$.data.test").value(false))
                .andExpect(jsonPath("$.data.androidBanner").doesNotExist())
                .andExpect(jsonPath("$.data.iosBanner").doesNotExist());
    }

    @Test
    @DisplayName("게시자 id가 없으면 app-ads.txt는 404 (로그인 없이 열림)")
    void appAdsTxtNotConfigured() throws Exception {
        mvc.perform(get("/app-ads.txt")).andExpect(status().isNotFound());
    }
}
