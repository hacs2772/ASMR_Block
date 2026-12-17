package com.asmrblock.iap;

import com.asmrblock.coin.CoinDtos.WalletResponse;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

/** 코인 충전(인앱결제) 요청·응답 */
public final class IapDtos {

    private IapDtos() {
    }

    /**
     * 충전 상품 목록. enabled = 충전이 열렸는지 (false면 앱이 충전 버튼을 숨김),
     * android·ios = 그 스토어 결제 확인 키가 들어 있는지
     */
    public record PacksResponse(boolean enabled, boolean android, boolean ios, List<PackResponse> packs) {
    }

    public record PackResponse(String productId, int coins) {
    }

    /**
     * 앱이 스토어에서 결제를 마친 뒤 보냄. 안드로이드 = purchaseToken, 아이폰 = transactionId
     */
    public record ChargeRequest(
            @NotBlank @Pattern(regexp = "^(android|ios)$", message = "platform은 android 또는 ios여야 합니다.") String platform,
            @NotBlank @Pattern(regexp = "^[A-Za-z0-9._]{1,100}$", message = "상품 id 모양이 맞지 않아요.") String productId,
            @Size(max = 4000) @Pattern(regexp = "^[A-Za-z0-9._:-]*$", message = "결제 토큰 모양이 맞지 않아요.") String purchaseToken,
            @Size(max = 40) @Pattern(regexp = "^[0-9]*$", message = "거래 번호 모양이 맞지 않아요.") String transactionId) {
    }

    /** coins = 이번에 들어간 코인 (이미 충전된 결제면 0), duplicate = 같은 결제를 다시 보냄 */
    public record ChargeResponse(int coins, boolean duplicate, WalletResponse wallet) {
    }

    /** 애플 서버 알림(App Store Server Notifications V2) 본문 */
    public record AppleNotificationRequest(@NotBlank @Size(max = 20000) String signedPayload) {
    }

    /** 관리자 환불 확인: voided = 스토어가 알려 준 무효화된 구매 수, refunded = 이번에 코인을 회수한 수 */
    public record RefundCheckResponse(int voided, int refunded) {
    }
}
