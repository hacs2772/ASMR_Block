package com.asmrblock.iap;

import com.asmrblock.coin.CoinMapper;
import com.asmrblock.coin.CoinService;
import com.asmrblock.common.ApiException;
import com.asmrblock.config.AppProperties;
import com.asmrblock.iap.IapDtos.SubscribeRequest;
import com.asmrblock.iap.IapDtos.SubscribeResponse;
import com.asmrblock.iap.IapDtos.SubscriptionResponse;
import com.asmrblock.notification.NotificationService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

/**
 * 코인 패스 (V32): 스토어 자동 갱신 구독 → 결제된 기간(한 달)마다 충전 코인 (app.iap.subscriptions).
 * <ul>
 *   <li>앱이 구독을 마치면 영수증을 보냄 → 서버가 스토어에 직접 물어 이 앱의 그 상품이고 결제됐을 때만 이번 기간 코인</li>
 *   <li>갱신: 한 시간마다 끝날 때가 된 구독을 스토어에 다시 물어 새 기간(새 주문번호)이면 코인 + 알림 COIN_PASS.
 *       애플은 서버 알림(DID_RENEW 등)이 오면 바로 다시 물어봄 (알림 내용은 믿지 않음)</li>
 *   <li>같은 기간은 한 번만 (coin_transaction.external_id = 그 기간의 주문 "google:주문번호" · "apple:거래번호").
 *       충전과 같은 모양이라 환불되면 V31 IapRefundService가 그대로 코인을 뺌</li>
 *   <li>서버가 한 달 넘게 꺼져 있었으면 지나간 기간은 못 줌 (스토어가 가장 최근 기간만 알려 줌)</li>
 * </ul>
 * 시간은 모두 UTC (LocalDateTime)
 */
@Slf4j
@Service
public class SubscriptionService {

    /** 끝나기 이만큼 전부터 갱신됐는지 물어봄 */
    private static final Duration RENEW_MARGIN = Duration.ofMinutes(5);
    /** 끝날 때가 멀어도 하루에 한 번은 상태를 다시 물어봄 (해지·결제 문제·환불) */
    private static final Duration STALE = Duration.ofHours(24);
    /** 한 번에 물어볼 구독 수 */
    private static final int BATCH = 200;

    private final AppProperties.Iap config;
    private final GooglePlayVerifier google;
    private final AppStoreVerifier apple;
    private final CoinService coinService;
    private final CoinMapper coinMapper;
    private final SubscriptionMapper subscriptionMapper;
    private final NotificationService notificationService;

    SubscriptionService(AppProperties properties, GooglePlayVerifier google, AppStoreVerifier apple, CoinService coinService,
                        CoinMapper coinMapper, SubscriptionMapper subscriptionMapper, NotificationService notificationService) {
        this.config = properties.iap();
        this.google = google;
        this.apple = apple;
        this.coinService = coinService;
        this.coinMapper = coinMapper;
        this.subscriptionMapper = subscriptionMapper;
        this.notificationService = notificationService;
    }

    private boolean enabled() {
        return config != null && config.enabled();
    }

    private boolean storeReady(String platform) {
        return "android".equals(platform) ? google.configured() : apple.configured();
    }

    private static LocalDateTime now() {
        return LocalDateTime.now(ZoneOffset.UTC);
    }

    private static LocalDateTime utc(Instant instant) {
        return instant == null ? null : LocalDateTime.ofInstant(instant, ZoneOffset.UTC);
    }

    /** 앱이 구독을 마친 뒤 (처음 구독 · 다시 구독 · 못 끝낸 결제 다시 보내기) */
    public SubscribeResponse subscribe(Long userId, SubscribeRequest request) {
        if (!enabled()) {
            throw ApiException.forbidden("코인 충전은 앱 출시 때 열려요.");
        }
        AppProperties.Iap.Pack plan = config.subscription(request.productId())
                .orElseThrow(() -> ApiException.badRequest("없는 구독 상품이에요."));
        String platform = request.platform();
        if (!storeReady(platform)) {
            throw ApiException.forbidden("이 스토어의 충전은 아직 열리지 않았어요.");
        }
        boolean android = "android".equals(platform);
        StoreSubscription store = android
                ? google.subscription(plan.productId(), request.purchaseToken())
                : apple.subscription(plan.productId(), request.transactionId());
        if (store == null) {
            throw ApiException.badRequest("구독을 확인하지 못했어요. 결제 정보가 맞지 않아요.");
        }

        CoinSubscription row = ownRow(userId, platform, store);
        String externalId = store.periodRef().isBlank() ? null : store.externalId(platform);
        if (externalId != null) {
            Long owner = coinMapper.findExternalOwner(externalId);
            if (owner != null && !owner.equals(userId)) {
                throw ApiException.conflict("이미 다른 계정에서 쓴 구독이에요.");
            }
        }
        if (row == null) {
            row = new CoinSubscription();
            row.setUserId(userId);
            row.setPlatform(platform);
            row.setStoreRef(store.storeRef());
            apply(row, store);
            try {
                subscriptionMapper.insert(row);
            } catch (DataIntegrityViolationException e) {
                // 같은 구독이 거의 동시에 두 번 들어옴: 먼저 들어간 쪽을 씀
                row = subscriptionMapper.findByRef(platform, store.storeRef());
                if (row == null || !row.getUserId().equals(userId)) {
                    throw ApiException.conflict("이미 다른 계정에서 쓴 구독이에요.");
                }
                apply(row, store);
                subscriptionMapper.updateState(row);
            }
        } else {
            apply(row, store);
            subscriptionMapper.updateState(row);
        }
        if (store.needsAck()) {
            google.acknowledge(row.getProductId(), row.getStoreRef());
        }

        int coins = grant(row, store);
        boolean duplicate = coins == 0 && externalId != null && store.status().paid();
        if (coins > 0) {
            log.info("코인 패스 시작: 사용자 {} · {} · {} · {}코인{}", userId, platform, row.getProductId(), coins,
                    store.test() ? " (테스트 결제)" : "");  // i18n-ok (로그)
        }
        return new SubscribeResponse(coins, duplicate, toResponse(row), coinService.wallet(userId));
    }

    /**
     * 이 구독의 우리 줄 (없으면 null). 다른 사람 줄이면 409.
     * 구글이 다시 구독·바꾸기로 새 결제 토큰을 줬으면(linkedPurchaseToken) 같은 사람의 예전 줄을 새 토큰으로 옮겨 씀
     */
    private CoinSubscription ownRow(Long userId, String platform, StoreSubscription store) {
        CoinSubscription row = subscriptionMapper.findByRef(platform, store.storeRef());
        if (row == null && store.linkedRef() != null) {
            CoinSubscription linked = subscriptionMapper.findByRef(platform, store.linkedRef());
            if (linked != null && linked.getUserId().equals(userId)) {
                subscriptionMapper.updateStoreRef(linked.getId(), store.storeRef());
                linked.setStoreRef(store.storeRef());
                row = linked;
            }
        }
        if (row != null && !row.getUserId().equals(userId)) {
            throw ApiException.conflict("이미 다른 계정에서 쓴 구독이에요.");
        }
        return row;
    }

    /** 스토어에서 읽은 상태를 줄에 넣음 (저장은 따로) */
    private static void apply(CoinSubscription row, StoreSubscription store) {
        if (store.productId() != null && !store.productId().isBlank()) {
            row.setProductId(store.productId());
        }
        row.setStatus(store.status());
        row.setAutoRenew(store.autoRenew());
        if (store.expiresAt() != null) {
            row.setExpiresAt(utc(store.expiresAt()));
        }
        row.setTest(store.test());
        row.setCheckedAt(now());
    }

    /** 결제된 기간이면 그 기간 코인 (같은 기간은 한 번만). 이번에 넣은 코인 수 */
    private int grant(CoinSubscription row, StoreSubscription store) {
        if (!store.status().paid() || store.periodRef() == null || store.periodRef().isBlank()) {
            return 0;
        }
        Optional<AppProperties.Iap.Pack> plan = config.subscription(row.getProductId());
        if (plan.isEmpty()) {
            log.warn("설정에 없는 구독 상품이라 코인을 주지 않았어요: {} (app.iap.subscriptions 확인)", row.getProductId());
            return 0;
        }
        String note = ("android".equals(row.getPlatform()) ? "Google Play" : "App Store") + " · Coin Pass"
                + (store.test() ? " · test" : "");  // i18n-ok (내역 메모)
        try {
            return coinService.addSubscriptionCoins(row.getUserId(), plan.get().coins(), store.externalId(row.getPlatform()), note)
                    ? plan.get().coins() : 0;
        } catch (DataIntegrityViolationException e) {
            return 0;  // 같은 기간이 거의 동시에 두 번 (앱 + 갱신 확인): 먼저 들어간 쪽만
        }
    }

    /** 내 코인 패스 (구독한 적이 없으면 active=false, 나머지 비어 있음) */
    public SubscriptionResponse current(Long userId) {
        CoinSubscription row = subscriptionMapper.findCurrentOf(userId);
        return row == null ? SubscriptionResponse.none() : toResponse(row);
    }

    private SubscriptionResponse toResponse(CoinSubscription row) {
        int coins = config == null ? 0 : config.subscription(row.getProductId()).map(AppProperties.Iap.Pack::coins).orElse(0);
        return new SubscriptionResponse(row.getStatus().current(), row.getProductId(), row.getPlatform(), row.getStatus().name(),
                row.getExpiresAt() == null ? null : row.getExpiresAt().atOffset(ZoneOffset.UTC), row.isAutoRenew(), coins);
    }

    /** 한 시간마다: 끝날 때가 됐거나 오래 안 물어본 구독을 스토어에 다시 물어봄 */
    @Scheduled(fixedDelayString = "${app.iap.subscription-check-interval:PT1H}", initialDelayString = "${app.iap.subscription-check-delay:PT4M}")
    void scheduledCheck() {
        try {
            int renewed = checkDue();
            if (renewed > 0) {
                log.info("코인 패스 갱신 확인: {}명에게 이번 달 코인", renewed);
            }
        } catch (Exception e) {
            log.warn("코인 패스 갱신 확인 실패 (다음에 다시): {}", e.toString());
        }
    }

    /** 갱신 확인 한 번 (테스트에서도 부름). 이번에 코인을 준 구독 수 */
    public int checkDue() {
        if (!enabled()) {
            return 0;
        }
        LocalDateTime now = now();
        List<CoinSubscription> due = subscriptionMapper.findDue(now.plus(RENEW_MARGIN), now.minus(STALE), BATCH);
        int renewed = 0;
        for (CoinSubscription row : due) {
            if (!storeReady(row.getPlatform())) {
                continue;
            }
            try {
                if (refresh(row) > 0) {
                    renewed++;
                }
            } catch (Exception e) {
                log.warn("코인 패스 확인 실패 (구독 {}, 다음에 다시): {}", row.getId(), e.toString());
            }
        }
        return renewed;
    }

    /**
     * 우리 줄 하나를 스토어에 다시 물어 상태를 맞추고, 새 기간이면 코인 + 알림. 이번에 넣은 코인 수.
     * 스토어에 그 구독이 없으면(오래돼서 사라짐) 끝난 것으로. 스토어에 못 닿으면 502를 그대로 던짐 (다음에 다시)
     */
    int refresh(CoinSubscription row) {
        StoreSubscription store;
        try {
            store = "android".equals(row.getPlatform())
                    ? google.subscription(row.getProductId(), row.getStoreRef())
                    : apple.subscriptionStatus(row.getStoreRef(), row.isTest());
        } catch (ApiException e) {
            if (e.getStatus() != HttpStatus.BAD_REQUEST) {
                throw e;
            }
            store = null;  // 다른 상품으로 바뀐 토큰 등: 이 줄은 끝난 것으로
        }
        if (store == null) {
            row.setStatus(SubscriptionStatus.EXPIRED);
            row.setAutoRenew(false);
            row.setCheckedAt(now());
            subscriptionMapper.updateState(row);
            return 0;
        }
        apply(row, store);
        subscriptionMapper.updateState(row);
        if (store.needsAck()) {
            google.acknowledge(row.getProductId(), row.getStoreRef());
        }
        int coins = grant(row, store);
        if (coins > 0) {
            notificationService.coinPassRenewed(row.getUserId(), coins);
            log.info("코인 패스 갱신: 사용자 {} · {} · {}코인", row.getUserId(), row.getPlatform(), coins);
        }
        return coins;
    }

    /** 애플 서버 알림(구독 바뀜·갱신·환불)을 받았을 때: 우리가 아는 구독이면 애플에 다시 물어봄 */
    void appleChanged(String originalTransactionId) {
        if (!enabled() || !apple.configured() || originalTransactionId == null || originalTransactionId.isBlank()) {
            return;
        }
        CoinSubscription row = subscriptionMapper.findByRef("ios", originalTransactionId);
        if (row != null) {
            refresh(row);
        }
    }

    /** 구글 환불 목록에 나온 결제 토큰이 우리 구독이면 상태를 다시 물어봄 (코인 회수는 IapRefundService가 함) */
    void googleVoided(String purchaseToken) {
        if (purchaseToken == null || purchaseToken.isBlank()) {
            return;
        }
        CoinSubscription row = subscriptionMapper.findByRef("android", purchaseToken);
        if (row != null && row.getStatus().watched()) {
            try {
                refresh(row);
            } catch (Exception e) {
                log.warn("환불된 구독 상태 확인 실패 (다음에 다시): {}", e.toString());
            }
        }
    }

    /** 지금 코인 패스를 쓰는 사람 수 (테스트 결제 빼고, 관리자 통계) */
    public long countCurrent() {
        return subscriptionMapper.countCurrent();
    }

    /** 회원 탈퇴: 구독 기록을 지움 (스토어 구독 해지는 본인이 스토어에서) */
    public void deleteAllOf(Long userId) {
        subscriptionMapper.deleteAllOf(userId);
    }
}
