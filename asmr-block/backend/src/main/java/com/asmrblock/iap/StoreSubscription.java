package com.asmrblock.iap;

import java.time.Instant;

/**
 * 스토어에서 읽은 구독 하나의 지금 상태.
 * storeRef = 구독마다 하나 (구글 결제 토큰 · 애플 처음 거래번호), periodRef = 지금 기간의 주문 (구글 주문번호 · 애플 거래번호, 기간마다 바뀜),
 * linkedRef = 구글이 이어 준 예전 결제 토큰 (다시 구독·바꾸기), needsAck = 구글에 "받았어요"를 아직 안 알림
 */
record StoreSubscription(String storeRef, String productId, String periodRef, SubscriptionStatus status,
                         boolean autoRenew, Instant expiresAt, boolean test, String linkedRef, boolean needsAck) {

    /** coin_transaction.external_id (충전과 같은 모양이라 V31 환불이 그대로 찾음) */
    String externalId(String platform) {
        return ("android".equals(platform) ? "google:" : "apple:") + periodRef;
    }
}
