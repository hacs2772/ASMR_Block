package com.asmrblock.coin;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Optional;

@Mapper
public interface CoinMapper {

    Optional<Wallet> findWallet(Long userId);

    /** 코인을 바꾸기 전에 그 사람 줄을 잠금 (같은 사람이 동시에 두 번 사도 차례대로) */
    Optional<Wallet> lockWallet(Long userId);

    /** 탈퇴한 사람도 잠금 (환불 때, V31) */
    Optional<Wallet> lockWalletAny(Long userId);

    /** 충전·받은·갚을 코인을 한 번에 저장 */
    void updateWallet(@Param("userId") Long userId, @Param("w") Wallet wallet);

    void insertTransaction(CoinTransaction tx);

    List<CoinTransaction> findTransactions(@Param("userId") Long userId, @Param("offset") int offset, @Param("limit") int limit);

    long countTransactions(Long userId);

    /** 같은 영수증으로 이미 충전했는지 */
    boolean existsExternalId(String externalId);

    /** 이 결제 번호로 충전한 사람 (없으면 null) */
    Long findExternalOwner(String externalId);

    /** 이 결제 번호의 충전 내역 (환불할 때, V31) */
    Optional<CoinTransaction> findCharge(String externalId);

    /** 그 충전 이후의 구매 중 아직 정산 안 했고 환불 안 된 충전 코인이 남은 것 (최근 것부터, 잠금) */
    List<BlockPurchase> lockRefundablePurchases(@Param("userId") Long userId, @Param("since") java.time.LocalDateTime since);

    void updatePurchaseRefund(@Param("id") Long id, @Param("refundedCoins") int refundedCoins, @Param("creatorShare") int creatorShare);

    void insertPurchase(BlockPurchase purchase);

    /** 크리에이터 한 사람의 판매 합계 */
    EarningsSummary earnings(Long creatorId);

    /** 최근 판매 (블록 이름과 함께) */
    List<BlockPurchase> recentSales(@Param("creatorId") Long creatorId, @Param("limit") int limit);

    /** 관리자: 판매가 있는 크리에이터 전부 (정산할 몫이 많은 순) */
    List<EarningsSummary> allEarnings();

    void insertSettlement(Settlement settlement);

    /** 정산 안 한 크리에이터 몫을 이 정산으로 표시 → 표시한 줄 수 */
    int markSettled(@Param("creatorId") Long creatorId, @Param("settlementId") Long settlementId);

    /** 정산 금액을 실제로 표시한 몫의 합으로 맞춤 */
    void syncSettlement(@Param("id") Long id, @Param("krwPerCoin") int krwPerCoin);

    Optional<Settlement> findSettlement(Long id);

    /** 관리자: 이메일·닉네임으로 찾기 (q가 비면 최근 가입한 사람) */
    List<UserCoins> searchUsers(@Param("q") String q, @Param("limit") int limit);

    Optional<UserCoins> findUserCoins(Long userId);
}
