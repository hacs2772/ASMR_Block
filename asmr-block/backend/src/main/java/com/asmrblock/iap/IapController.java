package com.asmrblock.iap;

import com.asmrblock.common.ApiResponse;
import com.asmrblock.iap.IapDtos.ChargeRequest;
import com.asmrblock.iap.IapDtos.ChargeResponse;
import com.asmrblock.iap.IapDtos.PacksResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** 코인 충전 (인앱결제): 상품 목록(로그인 없이) · 결제 확인 후 충전 */
@RestController
@RequiredArgsConstructor
public class IapController {

    private final IapService iapService;

    @GetMapping("/api/v1/coins/packs")
    public ApiResponse<PacksResponse> packs() {
        return ApiResponse.ok(iapService.packs());
    }

    @PostMapping("/api/v1/me/coins/charge")
    public ApiResponse<ChargeResponse> charge(@AuthenticationPrincipal Long userId, @Valid @RequestBody ChargeRequest request) {
        ChargeResponse result = iapService.charge(userId, request);
        return ApiResponse.ok(result.duplicate() ? "이미 충전된 결제예요." : "코인을 충전했어요.", result);
    }
}
