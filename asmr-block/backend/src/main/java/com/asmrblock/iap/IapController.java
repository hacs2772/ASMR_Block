package com.asmrblock.iap;

import com.asmrblock.common.ApiResponse;
import com.asmrblock.common.ClientIp;
import com.asmrblock.common.RateLimiter;
import com.asmrblock.iap.IapDtos.AppleNotificationRequest;
import com.asmrblock.iap.IapDtos.ChargeRequest;
import com.asmrblock.iap.IapDtos.ChargeResponse;
import com.asmrblock.iap.IapDtos.PacksResponse;
import com.asmrblock.iap.IapDtos.RefundCheckResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;

/** 코인 충전 (인앱결제): 상품 목록(로그인 없이) · 결제 확인 후 충전 · 스토어 환불(애플 알림 · 관리자 구글 확인) */
@RestController
@RequiredArgsConstructor
public class IapController {

    private final IapService iapService;
    private final IapRefundService refundService;
    private final RateLimiter rateLimiter;

    @GetMapping("/api/v1/coins/packs")
    public ApiResponse<PacksResponse> packs() {
        return ApiResponse.ok(iapService.packs());
    }

    @PostMapping("/api/v1/me/coins/charge")
    public ApiResponse<ChargeResponse> charge(@AuthenticationPrincipal Long userId, @Valid @RequestBody ChargeRequest request) {
        ChargeResponse result = iapService.charge(userId, request);
        return ApiResponse.ok(result.duplicate() ? "이미 충전된 결제예요." : "코인을 충전했어요.", result);
    }

    /** 애플 서버 알림 (App Store Connect의 "App Store 서버 알림" 주소, 로그인 없이). 환불이면 애플에 다시 확인하고 코인 회수 */
    @PostMapping("/api/v1/iap/apple/notifications")
    public ApiResponse<Void> appleNotification(@Valid @RequestBody AppleNotificationRequest request, HttpServletRequest http) {
        rateLimiter.check("apple-notify:" + ClientIp.of(http), 600, Duration.ofHours(1), "요청이 너무 많아요. 잠시 후 다시 해 주세요.");  // i18n-ok (애플 서버만 봄)
        refundService.appleNotification(request.signedPayload());
        return ApiResponse.ok(null);
    }

    /** 관리자: 구글 플레이 환불 목록을 지금 바로 확인 (보통은 한 시간마다 저절로) */
    @PostMapping("/api/v1/admin/iap/refunds/check")
    public ApiResponse<RefundCheckResponse> checkRefunds() {
        RefundCheckResponse result = refundService.checkGoogleNow();
        return ApiResponse.ok("환불 확인을 마쳤어요.", result);  // i18n-ok
    }
}
