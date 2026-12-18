package com.asmrblock.ads;

import com.asmrblock.ads.AdsDtos.AdsConfigResponse;
import com.asmrblock.config.AppProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.Optional;
import java.util.regex.Pattern;

/**
 * 앱 광고 (구글 AdMob). 광고를 보여 주는 일은 앱이 하고, 서버는 켤지·어떤 광고 단위를 쓸지만 알려 줌
 * (앱 업데이트 없이 끄고 켜기). app-ads.txt = 스토어에 적은 웹사이트가 이 앱의 광고 판매처를 밝히는 파일
 */
@Slf4j
@Service
public class AdsService {

    /** AdMob 광고 단위 id: ca-app-pub-게시자번호/단위번호 */
    private static final Pattern UNIT = Pattern.compile("^ca-app-pub-[0-9]{10,20}/[0-9]{6,20}$");
    /** AdMob 게시자 id: pub-숫자 */
    private static final Pattern PUBLISHER = Pattern.compile("^pub-[0-9]{10,20}$");
    /** 구글 광고 판매처 인증 id (app-ads.txt 규칙에 정해진 값) */
    private static final String GOOGLE_CERT = "f08c47fec0942fa0";

    private final AppProperties.Ads config;

    @Autowired
    AdsService(AppProperties properties) {
        this(properties.ads());
    }

    AdsService(AppProperties.Ads config) {
        this.config = config;
        if (config.enabled() && !config.test() && unit(config.androidBanner()) == null && unit(config.iosBanner()) == null) {
            log.warn("앱 광고가 켜져 있지만 쓸 수 있는 광고 단위 id가 없어요 (ca-app-pub-…/… 모양). 앱은 우리 서비스 안내만 보여 줘요");
        }
    }

    public AdsConfigResponse config() {
        if (!config.enabled()) {
            return new AdsConfigResponse(false, false, null, null);
        }
        if (config.test()) {
            return new AdsConfigResponse(true, true, null, null);
        }
        return new AdsConfigResponse(true, false, unit(config.androidBanner()), unit(config.iosBanner()));
    }

    /** app-ads.txt 내용. 게시자 id가 없거나 모양이 틀리면 empty (→ 404) */
    public Optional<String> appAdsTxt() {
        String id = config.publisherId() == null ? "" : config.publisherId().trim();
        if (!PUBLISHER.matcher(id).matches()) {
            return Optional.empty();
        }
        return Optional.of("google.com, " + id + ", DIRECT, " + GOOGLE_CERT + "\n");
    }

    private static String unit(String value) {
        String v = value == null ? "" : value.trim();
        return UNIT.matcher(v).matches() ? v : null;
    }
}
