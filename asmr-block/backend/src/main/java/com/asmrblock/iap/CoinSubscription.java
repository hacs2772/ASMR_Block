package com.asmrblock.iap;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/** 코인 패스 구독 한 줄 (coin_subscription, V32) */
@Getter
@Setter
@NoArgsConstructor
public class CoinSubscription {

    private Long id;
    private Long userId;
    /** android · ios */
    private String platform;
    private String productId;
    /** 구글 결제 토큰 · 애플 처음 거래번호 */
    private String storeRef;
    private SubscriptionStatus status;
    private boolean autoRenew;
    private LocalDateTime expiresAt;
    private boolean test;
    private LocalDateTime checkedAt;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
