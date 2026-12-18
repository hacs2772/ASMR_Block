package com.asmrblock.iap;

import com.asmrblock.coin.CoinDtos.WalletResponse;
import com.asmrblock.coin.CoinMapper;
import com.asmrblock.coin.CoinService;
import com.asmrblock.common.ApiException;
import com.asmrblock.config.AppProperties;
import com.asmrblock.iap.IapDtos.ChargeRequest;
import com.asmrblock.iap.IapDtos.ChargeResponse;
import com.asmrblock.iap.IapDtos.PackResponse;
import com.asmrblock.iap.IapDtos.PacksResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * 코인 충전 (인앱결제). 앱이 스토어 결제를 마치면 영수증을 보내고 → 서버가 스토어에 직접 물어 확인 → 충전 코인(coin_paid).
 * 같은 결제는 한 번만 (coin_transaction.external_id). app.iap.enabled=false면 닫혀 있음 (docs/iap_guide.md)
 */
@Slf4j
@Service
public class IapService {

    private final AppProperties.Iap config;
    private final GooglePlayVerifier google;
    private final AppStoreVerifier apple;
    private final CoinService coinService;
    private final CoinMapper coinMapper;

    IapService(AppProperties properties, GooglePlayVerifier google, AppStoreVerifier apple,
               CoinService coinService, CoinMapper coinMapper) {
        this.config = properties.iap();
        this.google = google;
        this.apple = apple;
        this.coinService = coinService;
        this.coinMapper = coinMapper;
    }

    private boolean enabled() {
        return config != null && config.enabled();
    }

    public PacksResponse packs() {
        if (!enabled()) {
            return new PacksResponse(false, false, false, List.of(), List.of());
        }
        return new PacksResponse(true, google.configured(), apple.configured(), list(config.packs()), list(config.subscriptions()));
    }

    private static List<PackResponse> list(List<AppProperties.Iap.Pack> packs) {
        return packs == null ? List.of() : packs.stream().map(p -> new PackResponse(p.productId(), p.coins())).toList();
    }

    public ChargeResponse charge(Long userId, ChargeRequest request) {
        if (!enabled()) {
            throw ApiException.forbidden("코인 충전은 앱 출시 때 열려요.");
        }
        AppProperties.Iap.Pack pack = config.pack(request.productId())
                .orElseThrow(() -> ApiException.badRequest("없는 충전 상품이에요."));
        boolean android = "android".equals(request.platform());
        if (android ? !google.configured() : !apple.configured()) {
            throw ApiException.forbidden("이 스토어의 충전은 아직 열리지 않았어요.");
        }
        StoreReceipt receipt = android
                ? google.verify(pack.productId(), request.purchaseToken())
                : apple.verify(pack.productId(), request.transactionId());

        Long owner = coinMapper.findExternalOwner(receipt.externalId());
        if (owner != null && !owner.equals(userId)) {
            throw ApiException.conflict("이미 다른 계정에서 쓴 결제예요.");
        }
        if (owner != null) {
            // 앱이 같은 결제를 다시 보냄 (응답을 못 받았을 때): 코인은 그대로, 앱은 결제를 마무리하면 됨
            return new ChargeResponse(0, true, coinService.wallet(userId));
        }
        String note = (android ? "Google Play" : "App Store") + (receipt.test() ? " · test" : "");  // i18n-ok
        try {
            WalletResponse wallet = coinService.charge(userId, pack.coins(), receipt.externalId(), note);
            log.info("코인 충전: 사용자 {} · {} · {}코인{}", userId, pack.productId(), pack.coins(), receipt.test() ? " (테스트 결제)" : "");
            return new ChargeResponse(pack.coins(), false, wallet);
        } catch (DataIntegrityViolationException e) {
            // 같은 결제가 거의 동시에 두 번 들어옴: 먼저 들어간 쪽만 충전
            Long first = coinMapper.findExternalOwner(receipt.externalId());
            if (first != null && first.equals(userId)) {
                return new ChargeResponse(0, true, coinService.wallet(userId));
            }
            throw ApiException.conflict("이미 다른 계정에서 쓴 결제예요.");
        }
    }
}
