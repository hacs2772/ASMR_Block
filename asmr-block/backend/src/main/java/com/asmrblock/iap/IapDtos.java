package com.asmrblock.iap;

import com.asmrblock.coin.CoinDtos.WalletResponse;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;
import java.util.List;

/** 코인 충전(인앱결제)·코인 패스(구독) 요청·응답 */
public final class IapDtos {

    private IapDtos() {
    }

    /**
     * 충전 상품 목록. enabled = 충전이 열렸는지 (false면 앱이 충전 버튼을 숨김),
     * android·ios = 그 스토어 결제 확인 키가 들어 있는지, subscriptions = 코인 패스(구독) 상품 (coins = 기간마다 들어갈 코인)
     */
    public record PacksResponse(boolean enabled, boolean android, boolean ios, List<PackResponse> packs,
                                List<PackResponse> subscriptions) {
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

    /** 코인 패스: 앱이 스토어에서 구독을 마친 뒤 보냄 (모양은 충전과 같음). 안드로이드 = purchaseToken, 아이폰 = transactionId */
    public record SubscribeRequest(
            @NotBlank @Pattern(regexp = "^(android|ios)$", message = "platform은 android 또는 ios여야 합니다.") String platform,
            @NotBlank @Pattern(regexp = "^[A-Za-z0-9._]{1,100}$", message = "상품 id 모양이 맞지 않아요.") String productId,
            @Size(max = 4000) @Pattern(regexp = "^[A-Za-z0-9._:-]*$", message = "결제 토큰 모양이 맞지 않아요.") String purchaseToken,
            @Size(max = 40) @Pattern(regexp = "^[0-9]*$", message = "거래 번호 모양이 맞지 않아요.") String transactionId) {
    }

    /**
     * coins = 이번에 들어간 코인 (이번 기간 코인을 이미 받았거나 아직 결제 전이면 0),
     * duplicate = 이미 확인한 기간을 다시 보냄 (앱은 결제를 마무리하면 됨)
     */
    public record SubscribeResponse(int coins, boolean duplicate, SubscriptionResponse subscription, WalletResponse wallet) {
    }

    /**
     * 내 코인 패스. active = 지금 쓰는 중 (갱신 중 · 해지했지만 이번 기간 남음 · 결제 문제 유예),
     * status = ACTIVE · CANCELED · GRACE · ON_HOLD · PENDING · EXPIRED · REVOKED (구독한 적 없으면 null),
     * expiresAt = 이번 기간이 끝나는 때 (갱신되면 다음 기간), autoRenew = 다음 달에도 갱신되는지, coins = 기간마다 들어갈 코인
     */
    public record SubscriptionResponse(boolean active, String productId, String platform, String status,
                                       OffsetDateTime expiresAt, boolean autoRenew, int coins) {
        static SubscriptionResponse none() {
            return new SubscriptionResponse(false, null, null, null, null, false, 0);
        }
    }

    /** 애플 서버 알림(App Store Server Notifications V2) 본문 */
    public record AppleNotificationRequest(@NotBlank @Size(max = 20000) String signedPayload) {
    }

    /** 관리자 환불 확인: voided = 스토어가 알려 준 무효화된 구매 수, refunded = 이번에 코인을 회수한 수 */
    public record RefundCheckResponse(int voided, int refunded) {
    }
}
