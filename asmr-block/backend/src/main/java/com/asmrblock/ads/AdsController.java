package com.asmrblock.ads;

import com.asmrblock.ads.AdsDtos.AdsConfigResponse;
import com.asmrblock.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** 앱 광고 설정(로그인 없이) · app-ads.txt (웹 nginx가 /app-ads.txt를 여기로 넘김) */
@RestController
@RequiredArgsConstructor
public class AdsController {

    private final AdsService adsService;

    @GetMapping("/api/v1/ads/config")
    public ApiResponse<AdsConfigResponse> config() {
        return ApiResponse.ok(adsService.config());
    }

    @GetMapping(value = "/app-ads.txt", produces = MediaType.TEXT_PLAIN_VALUE + ";charset=UTF-8")
    public ResponseEntity<String> appAdsTxt() {
        return adsService.appAdsTxt()
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(404).body("not configured\n"));
    }
}
