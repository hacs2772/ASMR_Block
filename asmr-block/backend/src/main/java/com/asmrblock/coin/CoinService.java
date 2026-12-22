package com.asmrblock.coin;

import com.asmrblock.block.Block;
import com.asmrblock.block.BlockService;
import com.asmrblock.coin.CoinDtos.AdminTransactionResponse;
import com.asmrblock.coin.CoinDtos.CreatorEarningResponse;
import com.asmrblock.coin.CoinDtos.EarningsResponse;
import com.asmrblock.coin.CoinDtos.GrantRequest;
import com.asmrblock.coin.CoinDtos.PurchaseResponse;
import com.asmrblock.coin.CoinDtos.SaleResponse;
import com.asmrblock.coin.CoinDtos.TransactionResponse;
import com.asmrblock.coin.CoinDtos.UserCoinResponse;
import com.asmrblock.coin.CoinDtos.WalletResponse;
import com.asmrblock.common.ApiException;
import com.asmrblock.common.PageQuery;
import com.asmrblock.common.PageResponse;
import com.asmrblock.config.AppProperties;
import com.asmrblock.library.LibraryMapper;
import com.asmrblock.library.LibrarySource;
import com.asmrblock.notification.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * 코인: 내 코인·내역, 블록 구매, 크리에이터 수익, 관리자 지급·정산.
 * 코인은 두 가지 — 충전 코인(paid, 돈 낸 것)과 받은 코인(bonus, 관리자 지급·이벤트). 쓸 때는 받은 코인부터.
 * 크리에이터 몫은 충전 코인으로 팔린 부분 × app.coins.creator-share-percent (받은 코인은 진짜 돈이 아니라 정산 안 됨).
 * 코인을 바꿀 때는 그 사람 줄을 잠가서(FOR UPDATE) 동시에 두 번 눌러도 두 번 빠지지 않게.
 * 스토어 환불(V31): 그 충전의 코인을 빼고, 이미 써서 모자라면 갚을 코인(debt)으로 → 다음에 들어오는 코인으로 먼저 갚음
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class CoinService {

    private static final int RECENT_SALES = 20;
    private static final int SEARCH_LIMIT = 20;
    private static final int ADMIN_HISTORY_LIMIT = 50;

    private final CoinMapper coinMapper;
    private final LibraryMapper libraryMapper;
    private final BlockService blockService;
    private final NotificationService notificationService;
    private final AppProperties properties;

    /** 블록 하나 산 결과. alreadyOwned = 이미 내 블록함에 있어서 코인을 안 씀 */
    public record PurchaseResult(PurchaseResponse response, boolean alreadyOwned) {
    }

    /**
     * 환불 결과 (V31). coins = 환불된 충전 코인, takenPaid·takenBonus = 실제로 뺀 충전·받은 코인,
     * debt = 모자라서 새로 생긴 갚을 코인, creatorCut = 크리에이터 몫(아직 정산 안 한 것)에서 뺀 코인
     */
    public record RefundResult(Long userId, int coins, int takenPaid, int takenBonus, int debt, int creatorCut) {
    }

    @Transactional(readOnly = true)
    public WalletResponse wallet(Long userId) {
        return WalletResponse.of(findWallet(userId));
    }

    @Transactional(readOnly = true)
    public PageResponse<TransactionResponse> transactions(Long userId, PageQuery page) {
        return PageResponse.of(coinMapper.findTransactions(userId, page.offset(), page.size()).stream()
                .map(TransactionResponse::from).toList(), page, coinMapper.countTransactions(userId));
    }

    /**
     * 유료 블록 하나 사기 → 내 블록함에 (이미 있으면 코인을 쓰지 않음).
     * seenPrice = 사는 사람이 화면에서 본 가격 (옛 앱은 안 보내서 null)
     */
    @Transactional
    public PurchaseResult purchaseBlock(Long userId, Long blockId, Integer seenPrice) {
        Block block = blockService.findPlayable(blockId);
        if (!block.isPaid()) {
            throw ApiException.badRequest("무료 블록은 바로 담으면 돼요.");
        }
        if (libraryMapper.findSource(userId, blockId).isEmpty()) {
            checkSeenPrice(block.getPrice(), seenPrice);
        }
        int bought = buy(userId, List.of(block));
        return new PurchaseResult(new PurchaseResponse(blockService.toResponse(block, userId), wallet(userId)), bought == 0);
    }

    /** 화면에서 본 가격보다 비싸졌으면 사지 않고 409 PRICE_CHANGED (크리에이터가 그사이 가격을 올린 경우). 내렸으면 내린 값으로 삼 */
    public static void checkSeenPrice(int price, Integer seenPrice) {
        if (seenPrice != null && price > seenPrice) {
            throw new ApiException(HttpStatus.CONFLICT, "PRICE_CHANGED",
                    "그사이 가격이 바뀌었어요. 지금은 %d코인이에요. 확인하고 다시 눌러 주세요.".formatted(price));
        }
    }

    /**
     * 유료 블록 여러 개를 한 번에 사기 (조합 담기에서도 씀). 이미 가진 것·무료는 건너뜀.
     * 코인이 모자라면 하나도 사지 않고 402 NOT_ENOUGH_COINS → 산 개수
     */
    @Transactional
    public int buy(Long userId, List<Block> blocks) {
        Wallet wallet = coinMapper.lockWallet(userId).orElseThrow(() -> ApiException.notFound("사용자를 찾을 수 없습니다."));
        Map<Long, Block> paid = new LinkedHashMap<>();
        blocks.stream().filter(Block::isPaid).forEach(b -> paid.putIfAbsent(b.getId(), b));
        if (paid.isEmpty()) {
            return 0;
        }
        // 잠근 뒤에 다시 확인 (같은 블록을 동시에 두 번 사지 않게)
        Set<Long> owned = new HashSet<>(libraryMapper.findOwnedIds(userId, paid.keySet()));
        List<Block> toBuy = paid.values().stream().filter(b -> !owned.contains(b.getId())).toList();
        int total = toBuy.stream().mapToInt(Block::getPrice).sum();
        if (total > wallet.balance()) {
            throw new ApiException(HttpStatus.PAYMENT_REQUIRED, "NOT_ENOUGH_COINS",
                    "코인이 모자라요. %d코인이 필요한데 지금 %d코인 있어요.".formatted(total, wallet.balance()));
        }
        int sharePercent = properties.coins().creatorSharePercent();
        for (Block block : toBuy) {
            int price = block.getPrice();
            int bonusUsed = Math.min(wallet.getCoinBonus(), price);
            int paidUsed = price - bonusUsed;
            wallet.setCoinBonus(wallet.getCoinBonus() - bonusUsed);
            wallet.setCoinPaid(wallet.getCoinPaid() - paidUsed);
            BlockPurchase purchase = BlockPurchase.builder()
                    .buyerId(userId).blockId(block.getId()).creatorId(block.getUploaderId())
                    .price(price).bonusCoins(bonusUsed).paidCoins(paidUsed)
                    .creatorShare(paidUsed * sharePercent / 100)
                    .build();
            coinMapper.insertPurchase(purchase);
            libraryMapper.insert(userId, block.getId(), LibrarySource.PURCHASE);
            coinMapper.insertTransaction(CoinTransaction.builder()
                    .userId(userId).type(CoinTransactionType.PURCHASE)
                    .paidAmount(-paidUsed).bonusAmount(-bonusUsed).balanceAfter(wallet.balance())
                    .blockId(block.getId()).purchaseId(purchase.getId())
                    .build());
            notificationService.blockCollected(block, userId);
        }
        coinMapper.updateWallet(userId, wallet);
        return toBuy.size();
    }

    /**
     * 충전: 스토어 결제(인앱결제) 영수증을 확인한 뒤 부름 (iap/IapService).
     * externalId(영수증 번호)가 같으면 한 번만 들어감
     */
    @Transactional
    public WalletResponse charge(Long userId, int coins, String externalId, String note) {
        Wallet wallet = coinMapper.lockWallet(userId).orElseThrow(() -> ApiException.notFound("사용자를 찾을 수 없습니다."));
        addPaid(userId, wallet, coins, CoinTransactionType.CHARGE, externalId, note);
        return WalletResponse.of(wallet);
    }

    /**
     * 코인 패스(구독) 기간 코인 (V32, iap/SubscriptionService): 충전 코인으로 들어가고 크리에이터 정산 대상.
     * externalId = 그 기간의 스토어 주문 (같은 기간은 한 번만). 들어갔으면 true, 이미 줬거나 탈퇴한 사람이면 false
     */
    @Transactional
    public boolean addSubscriptionCoins(Long userId, int coins, String externalId, String note) {
        Wallet wallet = coinMapper.lockWallet(userId).orElse(null);
        return wallet != null && addPaid(userId, wallet, coins, CoinTransactionType.SUBSCRIPTION, externalId, note);
    }

    /** 스토어 결제로 충전 코인을 넣음 (wallet은 잠근 것). 같은 영수증이면 안 넣고 false */
    private boolean addPaid(Long userId, Wallet wallet, int coins, CoinTransactionType type, String externalId, String note) {
        if (coins <= 0) {
            throw new IllegalArgumentException("충전 코인은 1 이상이어야 해요.");
        }
        if (externalId != null && coinMapper.existsExternalId(externalId)) {
            return false;
        }
        wallet.setCoinPaid(wallet.getCoinPaid() + coins);
        coinMapper.updateWallet(userId, wallet);
        coinMapper.insertTransaction(CoinTransaction.builder()
                .userId(userId).type(type).paidAmount(coins).balanceAfter(wallet.balance())
                .externalId(externalId).note(note)
                .build());
        repayDebt(userId, wallet);
        return true;
    }

    /**
     * 스토어 환불 (iap/IapRefundService): 그 결제로 충전한 코인을 뺌. 같은 충전은 한 번만 (내역 external_id "refund:충전 내역 id").
     * 충전 코인 → 받은 코인 순으로 빼고 모자라면 갚을 코인으로 남김. 이미 써 버린 충전 코인만큼은 그 충전 이후 구매의
     * 아직 정산 안 한 크리에이터 몫을 최근 구매부터 뺌 (환불된 돈으로 크리에이터에게 주지 않게).
     * 그 결제로 충전한 적이 없거나 이미 처리했으면 empty
     */
    @Transactional
    public Optional<RefundResult> refundCharge(String externalId, String note) {
        CoinTransaction charge = coinMapper.findCharge(externalId).orElse(null);
        if (charge == null || charge.getPaidAmount() <= 0) {
            return Optional.empty();
        }
        Long userId = charge.getUserId();
        Wallet wallet = coinMapper.lockWalletAny(userId).orElse(null);
        String refundId = "refund:" + charge.getId();
        if (wallet == null || coinMapper.existsExternalId(refundId)) {
            return Optional.empty();
        }
        int coins = charge.getPaidAmount();
        int fromPaid = Math.min(coins, wallet.getCoinPaid());
        int fromBonus = Math.min(coins - fromPaid, wallet.getCoinBonus());
        int debt = coins - fromPaid - fromBonus;
        wallet.setCoinPaid(wallet.getCoinPaid() - fromPaid);
        wallet.setCoinBonus(wallet.getCoinBonus() - fromBonus);
        wallet.setCoinDebt(wallet.getCoinDebt() + debt);
        coinMapper.updateWallet(userId, wallet);
        coinMapper.insertTransaction(CoinTransaction.builder()
                .userId(userId).type(CoinTransactionType.REFUND)
                .paidAmount(-fromPaid).bonusAmount(-fromBonus).debtAmount(debt).balanceAfter(wallet.balance())
                .externalId(refundId).note(note)
                .build());
        int creatorCut = cutCreatorShares(userId, charge, coins - fromPaid);
        return Optional.of(new RefundResult(userId, coins, fromPaid, fromBonus, debt, creatorCut));
    }

    /**
     * 환불된 충전 코인 중 이미 쓴 만큼(spentPaid) 그 충전 이후 구매의 크리에이터 몫을 뺌 (최근 구매부터, 정산 안 한 것만).
     * 몫은 남은 충전 코인에 비례해서 줄임 → 뺀 몫 합계
     */
    private int cutCreatorShares(Long userId, CoinTransaction charge, int spentPaid) {
        if (spentPaid <= 0) {
            return 0;
        }
        int remaining = spentPaid;
        int cut = 0;
        for (BlockPurchase p : coinMapper.lockRefundablePurchases(userId, charge.getCreatedAt())) {
            if (remaining <= 0) {
                break;
            }
            int left = p.getPaidCoins() - p.getRefundedCoins();
            int take = Math.min(left, remaining);
            int refunded = p.getRefundedCoins() + take;
            int share = (int) ((long) p.getCreatorShare() * (p.getPaidCoins() - refunded) / left);
            coinMapper.updatePurchaseRefund(p.getId(), refunded, share);
            cut += p.getCreatorShare() - share;
            remaining -= take;
        }
        if (remaining > 0) {
            // 이미 정산(송금)한 구매에 쓴 코인: 자동으로는 못 뺌 (관리자가 확인)
            log.warn("환불: 사용자 {}의 충전 {}에서 {}코인은 이미 정산한 구매에 쓰여서 크리에이터 몫을 빼지 못했어요", userId, charge.getId(), remaining);
        }
        return cut;
    }

    /** 갚을 코인이 있으면 지금 있는 코인으로 먼저 갚음 (받은 코인부터) → 내역 DEBT. wallet은 잠근 것 */
    private void repayDebt(Long userId, Wallet wallet) {
        int repay = Math.min(wallet.getCoinDebt(), wallet.balance());
        if (repay <= 0) {
            return;
        }
        int fromBonus = Math.min(repay, wallet.getCoinBonus());
        int fromPaid = repay - fromBonus;
        wallet.setCoinBonus(wallet.getCoinBonus() - fromBonus);
        wallet.setCoinPaid(wallet.getCoinPaid() - fromPaid);
        wallet.setCoinDebt(wallet.getCoinDebt() - repay);
        coinMapper.updateWallet(userId, wallet);
        coinMapper.insertTransaction(CoinTransaction.builder()
                .userId(userId).type(CoinTransactionType.DEBT)
                .paidAmount(-fromPaid).bonusAmount(-fromBonus).debtAmount(-repay).balanceAfter(wallet.balance())
                .build());
    }

    /**
     * 받은 코인(bonus) 주기: 환영 코인·초대 코인처럼 서버가 저절로 주는 것 (V24). 관리자 지급(grant)과 같이 정산 안 됨.
     * 사용자가 없으면(탈퇴) 아무것도 안 하고 false
     */
    @Transactional
    public boolean giveBonus(Long userId, int coins, CoinTransactionType type, String note) {
        if (coins <= 0) {
            return false;
        }
        Wallet wallet = coinMapper.lockWallet(userId).orElse(null);
        if (wallet == null) {
            return false;
        }
        wallet.setCoinBonus(wallet.getCoinBonus() + coins);
        coinMapper.updateWallet(userId, wallet);
        coinMapper.insertTransaction(CoinTransaction.builder()
                .userId(userId).type(type).bonusAmount(coins).balanceAfter(wallet.balance()).note(note)
                .build());
        repayDebt(userId, wallet);
        return true;
    }

    /** 내 판매 수익 (크리에이터) */
    @Transactional(readOnly = true)
    public EarningsResponse earnings(Long creatorId) {
        EarningsSummary e = coinMapper.earnings(creatorId);
        int krwPerCoin = properties.coins().krwPerCoin();
        List<SaleResponse> recent = coinMapper.recentSales(creatorId, RECENT_SALES).stream().map(SaleResponse::from).toList();
        return new EarningsResponse(properties.coins().creatorSharePercent(), krwPerCoin, e.getSalesCount(), e.getSoldCoins(),
                e.getBonusCoins(), e.getEarnedCoins(), e.getPendingCoins(), e.getPendingCoins() * krwPerCoin,
                e.getSettledCoins(), recent);
    }

    // ---- 관리자 ----

    /** 관리자: 한 사람의 지금 코인 + 최근 내역 (스토어 결제 번호까지, 결제 문의 대응) */
    @Transactional(readOnly = true)
    public AdminCoinHistory adminHistory(Long userId) {
        UserCoinResponse user = coinMapper.findUserCoins(userId).map(UserCoinResponse::from)
                .orElseThrow(() -> ApiException.notFound("사용자를 찾을 수 없습니다."));
        List<AdminTransactionResponse> rows = coinMapper.findTransactions(userId, 0, ADMIN_HISTORY_LIMIT).stream()
                .map(AdminTransactionResponse::from).toList();
        return new AdminCoinHistory(user, coinMapper.countTransactions(userId), rows);
    }

    public record AdminCoinHistory(UserCoinResponse user, long total, List<AdminTransactionResponse> transactions) {
    }

    @Transactional(readOnly = true)
    public List<UserCoinResponse> searchUsers(String q) {
        String query = q == null || q.isBlank() ? null : q.trim();
        return coinMapper.searchUsers(query, SEARCH_LIMIT).stream().map(UserCoinResponse::from).toList();
    }

    /** 코인 주기(+) · 회수(-): 받은 코인(bonus)으로만. 그 사람 내역에 note와 함께 남음. 갚을 코인이 있으면 준 코인으로 먼저 갚음 */
    @Transactional
    public UserCoinResponse grant(GrantRequest request) {
        int amount = request.amount();
        int max = properties.coins().grantMax();
        if (amount == 0 || Math.abs(amount) > max) {
            throw ApiException.badRequest("코인은 1~%d개 사이로 적어 주세요. (회수는 앞에 -)".formatted(max));
        }
        Wallet wallet = coinMapper.lockWallet(request.userId())
                .orElseThrow(() -> ApiException.notFound("사용자를 찾을 수 없습니다."));
        if (amount < 0 && wallet.getCoinBonus() < -amount) {
            throw ApiException.badRequest("회수할 받은 코인이 모자라요. 지금 받은 코인은 %d개예요.".formatted(wallet.getCoinBonus()));
        }
        wallet.setCoinBonus(wallet.getCoinBonus() + amount);
        coinMapper.updateWallet(request.userId(), wallet);
        String note = request.note() == null || request.note().isBlank() ? null : request.note().trim();
        coinMapper.insertTransaction(CoinTransaction.builder()
                .userId(request.userId()).type(CoinTransactionType.GRANT).bonusAmount(amount)
                .balanceAfter(wallet.balance()).note(note)
                .build());
        repayDebt(request.userId(), wallet);
        return coinMapper.findUserCoins(request.userId()).map(UserCoinResponse::from)
                .orElseThrow(() -> ApiException.notFound("사용자를 찾을 수 없습니다."));
    }

    @Transactional(readOnly = true)
    public List<CreatorEarningResponse> allEarnings() {
        int krwPerCoin = properties.coins().krwPerCoin();
        return coinMapper.allEarnings().stream().map(e -> CreatorEarningResponse.from(e, krwPerCoin)).toList();
    }

    /** 정산 완료로 표시: 아직 정산 안 한 크리에이터 몫 전부 (실제 송금은 관리자가 직접) → 표시한 코인 */
    @Transactional
    public Settlement settle(Long creatorId, String note) {
        EarningsSummary e = coinMapper.earnings(creatorId);
        if (e.getPendingCoins() <= 0) {
            throw ApiException.badRequest("정산할 코인이 없어요.");
        }
        Settlement settlement = new Settlement();
        settlement.setCreatorId(creatorId);
        settlement.setCoins((int) e.getPendingCoins());
        settlement.setKrw((int) e.getPendingCoins() * properties.coins().krwPerCoin());
        settlement.setNote(note == null || note.isBlank() ? null : note.trim());
        coinMapper.insertSettlement(settlement);
        coinMapper.markSettled(creatorId, settlement.getId());
        // 위에서 센 뒤 사이에 팔린 것까지 표시됐을 수 있으니 실제로 표시한 몫으로 맞춤
        coinMapper.syncSettlement(settlement.getId(), properties.coins().krwPerCoin());
        return coinMapper.findSettlement(settlement.getId()).orElse(settlement);
    }

    private Wallet findWallet(Long userId) {
        return coinMapper.findWallet(userId).orElseThrow(() -> ApiException.notFound("사용자를 찾을 수 없습니다."));
    }
}
