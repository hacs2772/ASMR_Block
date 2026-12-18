package com.asmrblock.iap;

import com.asmrblock.coin.CoinMapper;
import com.asmrblock.coin.CoinService;
import com.asmrblock.coin.CoinService.RefundResult;
import com.asmrblock.common.ApiException;
import com.asmrblock.config.AppProperties;
import com.asmrblock.iap.IapDtos.RefundCheckResponse;
import com.asmrblock.notification.NotificationService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.Optional;
import java.util.Set;

/**
 * 스토어 환불 → 코인 회수 (V31). 환불된 결제로 충전한 코인을 CoinService.refundCharge로 뺌 (모자라면 갚을 코인).
 * - 구글: 한 시간마다 무효화된 구매 목록(최근 30일)을 받아 우리가 충전해 준 결제를 찾음 (관리자 버튼으로 바로도)
 * - 애플: App Store 서버 알림(V2)의 REFUND·REVOKE를 받으면, 알림 내용은 믿지 않고 애플 서버에서 그 거래를 다시 읽어 환불됐을 때만
 * 같은 결제는 한 번만 빠짐 (coin_transaction.external_id "refund:충전 내역 id")
 */
@Slf4j
@Service
public class IapRefundService {

    /** 환불로 보는 애플 알림 종류 (REFUND = 환불, REVOKE = 가족 공유 해제 등으로 권리가 사라짐) */
    private static final Set<String> APPLE_REFUND_TYPES = Set.of("REFUND", "REVOKE");
    /** 코인 패스(구독)가 바뀌었다는 애플 알림 종류 → 애플에 다시 물어 갱신 코인·상태를 맞춤 (V32) */
    private static final Set<String> APPLE_SUBSCRIPTION_TYPES = Set.of("SUBSCRIBED", "DID_RENEW", "DID_CHANGE_RENEWAL_STATUS",
            "DID_CHANGE_RENEWAL_PREF", "DID_FAIL_TO_RENEW", "GRACE_PERIOD_EXPIRED", "EXPIRED", "OFFER_REDEEMED", "RENEWAL_EXTENDED",
            "REFUND_REVERSED");

    private final AppProperties.Iap config;
    private final GooglePlayVerifier google;
    private final AppStoreVerifier apple;
    private final CoinService coinService;
    private final CoinMapper coinMapper;
    private final NotificationService notificationService;
    private final SubscriptionService subscriptionService;
    private final JsonMapper jsonMapper;

    IapRefundService(AppProperties properties, GooglePlayVerifier google, AppStoreVerifier apple, CoinService coinService,
                     CoinMapper coinMapper, NotificationService notificationService, SubscriptionService subscriptionService,
                     JsonMapper jsonMapper) {
        this.config = properties.iap();
        this.google = google;
        this.apple = apple;
        this.coinService = coinService;
        this.coinMapper = coinMapper;
        this.notificationService = notificationService;
        this.subscriptionService = subscriptionService;
        this.jsonMapper = jsonMapper;
    }

    private boolean enabled() {
        return config != null && config.enabled();
    }

    /** 한 시간마다 구글 환불 목록 확인 (충전이 열려 있고 구글 키가 있을 때만). 스토어에 못 닿으면 다음 시간에 다시 */
    @Scheduled(fixedDelayString = "${app.iap.refund-check-interval:PT1H}", initialDelayString = "${app.iap.refund-check-delay:PT3M}")
    void scheduledGoogleCheck() {
        if (!enabled() || !google.configured()) {
            return;
        }
        try {
            RefundCheckResponse result = checkGoogle();
            if (result.refunded() > 0) {
                log.info("구글 플레이 환불 확인: 무효화 {}건 중 {}건 코인 회수", result.voided(), result.refunded());
            }
        } catch (Exception e) {
            log.warn("구글 플레이 환불 확인 실패 (다음에 다시): {}", e.toString());
        }
    }

    /** 관리자 버튼: 지금 바로 구글 환불 목록 확인 */
    public RefundCheckResponse checkGoogleNow() {
        if (!enabled()) {
            throw ApiException.badRequest("코인 충전이 꺼져 있어요.");  // i18n-ok
        }
        if (!google.configured()) {
            throw ApiException.badRequest("구글 플레이 결제 확인 키가 없어요.");  // i18n-ok
        }
        return checkGoogle();
    }

    /** 무효화된 구매마다 주문번호 → 결제 토큰 순으로 우리 충전 내역을 찾아 코인 회수 */
    RefundCheckResponse checkGoogle() {
        int voided = 0;
        int refunded = 0;
        for (GooglePlayVerifier.Voided v : google.voidedPurchases()) {
            voided++;
            Optional<RefundResult> done = Optional.empty();
            if (!v.orderId().isBlank()) {
                done = refund("google:" + v.orderId(), "Google Play");
            }
            if (done.isEmpty() && !v.purchaseToken().isBlank()) {
                done = refund("google:" + v.purchaseToken(), "Google Play");
            }
            if (done.isPresent()) {
                refunded++;
            }
            subscriptionService.googleVoided(v.purchaseToken());  // 코인 패스면 구독 상태도 다시 확인
        }
        return new RefundCheckResponse(voided, refunded);
    }

    /**
     * 애플 서버 알림 (App Store Server Notifications V2). 서명된 내용(signedPayload)은 누구나 만들 수 있으니 그대로 믿지 않고
     * 거래 번호만 꺼내서, 우리가 충전해 준 거래면 애플 서버에 직접 물어 환불(revocationDate)됐을 때만 코인을 뺌.
     * 코인 패스(구독) 알림이면 우리가 아는 구독일 때만 애플에 다시 물어 갱신 코인·상태를 맞춤 (V32, SubscriptionService).
     * 충전이 꺼져 있거나 다른 종류의 알림이면 그냥 받기만 함 (애플이 같은 알림을 계속 다시 보내지 않게 200)
     */
    public void appleNotification(String signedPayload) {
        if (!enabled() || !apple.configured()) {
            return;
        }
        String type;
        String transactionId;
        String originalTransactionId;
        try {
            JsonNode payload = jsonMapper.readTree(StoreKeys.payload(signedPayload));
            type = payload.path("notificationType").asString("");
            if (!APPLE_REFUND_TYPES.contains(type) && !APPLE_SUBSCRIPTION_TYPES.contains(type)) {
                return;
            }
            String signedTransaction = payload.path("data").path("signedTransactionInfo").asString("");
            JsonNode transaction = jsonMapper.readTree(StoreKeys.payload(signedTransaction));
            transactionId = transaction.path("transactionId").asString("");
            originalTransactionId = transaction.path("originalTransactionId").asString("");
        } catch (Exception e) {
            throw ApiException.badRequest("알림 내용을 읽지 못했어요.");  // i18n-ok
        }
        if (APPLE_REFUND_TYPES.contains(type)) {
            refundApple(type, transactionId);
        }
        subscriptionService.appleChanged(originalTransactionId);
    }

    private void refundApple(String type, String transactionId) {
        String externalId = "apple:" + transactionId;
        if (transactionId.isBlank() || !coinMapper.existsExternalId(externalId)) {
            return;  // 우리가 충전해 준 거래가 아님 (애플 서버에 묻지 않음)
        }
        if (!apple.revoked(transactionId)) {
            log.warn("애플 환불 알림({})을 받았지만 애플 서버에서는 환불되지 않은 거래예요: {}", type, transactionId);
            return;
        }
        refund(externalId, "App Store");
    }

    /** 코인 회수 + 알림 + 기록. 그 결제로 충전한 적이 없거나 이미 처리했으면 empty */
    private Optional<RefundResult> refund(String externalId, String store) {
        Optional<RefundResult> result = coinService.refundCharge(externalId, store + " · refund");  // i18n-ok
        result.ifPresent(r -> {
            notificationService.coinsRefunded(r.userId(), r.coins());
            log.info("스토어 환불 → 코인 회수: 사용자 {} · {}코인 (충전 {} · 받은 {} · 갚을 {}) · 크리에이터 몫 {} 뺌 · {}",
                    r.userId(), r.coins(), r.takenPaid(), r.takenBonus(), r.debt(), r.creatorCut(), externalId);
        });
        return result;
    }
}
