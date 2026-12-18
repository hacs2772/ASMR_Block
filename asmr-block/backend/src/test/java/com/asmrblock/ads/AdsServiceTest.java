package com.asmrblock.ads;

import com.asmrblock.ads.AdsDtos.AdsConfigResponse;
import com.asmrblock.config.AppProperties;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** 앱 광고 설정 (스프링 없이): 꺼짐 · 시험 광고 · 진짜 광고 단위(모양이 틀리면 무시) · app-ads.txt */
class AdsServiceTest {

    private static final String ANDROID = "ca-app-pub-1234567890123456/1111111111";
    private static final String IOS = "ca-app-pub-1234567890123456/2222222222";

    private static AdsConfigResponse config(boolean enabled, boolean test, String android, String ios) {
        return new AdsService(new AppProperties.Ads(enabled, test, android, ios, null)).config();
    }

    @Test
    @DisplayName("꺼져 있으면 광고 단위를 넣어 놨어도 알려 주지 않음")
    void disabled() {
        assertThat(config(false, false, ANDROID, IOS)).isEqualTo(new AdsConfigResponse(false, false, null, null));
        assertThat(config(false, true, null, null)).isEqualTo(new AdsConfigResponse(false, false, null, null));
    }

    @Test
    @DisplayName("시험 모드면 광고 단위 없이 test=true (앱이 구글 시험 광고를 씀)")
    void testMode() {
        assertThat(config(true, true, ANDROID, IOS)).isEqualTo(new AdsConfigResponse(true, true, null, null));
    }

    @Test
    @DisplayName("진짜 광고: 모양이 맞는 광고 단위만, 앞뒤 빈칸은 다듬고 틀린 것·앱 id(~)는 null")
    void realUnits() {
        assertThat(config(true, false, " " + ANDROID + " ", IOS)).isEqualTo(new AdsConfigResponse(true, false, ANDROID, IOS));
        assertThat(config(true, false, "ca-app-pub-1234567890123456~3347511713", "광고")).isEqualTo(new AdsConfigResponse(true, false, null, null));
        assertThat(config(true, false, ANDROID, null)).isEqualTo(new AdsConfigResponse(true, false, ANDROID, null));
    }

    @Test
    @DisplayName("app-ads.txt: 게시자 id가 맞을 때만 구글 줄 하나")
    void appAdsTxt() {
        assertThat(new AdsService(new AppProperties.Ads(false, true, null, null, "pub-1234567890123456")).appAdsTxt())
                .contains("google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n");
        assertThat(new AdsService(new AppProperties.Ads(true, false, null, null, " pub-1234567890123456 ")).appAdsTxt()).isPresent();
        assertThat(new AdsService(new AppProperties.Ads(true, false, null, null, null)).appAdsTxt()).isEmpty();
        assertThat(new AdsService(new AppProperties.Ads(true, false, null, null, "ca-app-pub-1234567890123456")).appAdsTxt()).isEmpty();
        assertThat(new AdsService(new AppProperties.Ads(true, false, null, null, "pub-123\nevil")).appAdsTxt()).isEmpty();
    }
}
