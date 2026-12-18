package com.asmrblock.ads;

/** 앱 광고(구글 AdMob) 응답 */
public final class AdsDtos {

    private AdsDtos() {
    }

    /**
     * 앱이 켤 때 받는 광고 설정. enabled=false면 앱은 홈 광고 자리에 우리 서비스 안내만.
     * test=true면 구글 시험 광고(앱에 들어 있는 시험 광고 단위), 아니면 그 휴대폰의 광고 단위 id (없으면 null → 안내만)
     */
    public record AdsConfigResponse(boolean enabled, boolean test, String androidBanner, String iosBanner) {
    }
}
