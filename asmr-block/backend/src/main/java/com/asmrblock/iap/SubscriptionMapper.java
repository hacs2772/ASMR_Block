package com.asmrblock.iap;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;

/** 코인 패스 구독 (coin_subscription, V32) */
@Mapper
public interface SubscriptionMapper {

    CoinSubscription findByRef(@Param("platform") String platform, @Param("storeRef") String storeRef);

    void insert(CoinSubscription subscription);

    /** 스토어에서 읽은 상태로 바꿈 (user_id·store_ref는 그대로) */
    void updateState(CoinSubscription subscription);

    /** 구글이 다시 구독·바꾸기로 새 결제 토큰을 줬을 때 */
    void updateStoreRef(@Param("id") Long id, @Param("storeRef") String storeRef);

    /** 그 사람의 구독 중 화면에 보일 것 하나 (쓰고 있는 것 먼저, 최근 것) */
    CoinSubscription findCurrentOf(Long userId);

    /** 스토어에 다시 물어볼 구독: 끝날 때가 다가왔거나(갱신) 오래 안 물어본 것 (끝난 구독은 빼고) */
    List<CoinSubscription> findDue(@Param("dueBefore") LocalDateTime dueBefore, @Param("staleBefore") LocalDateTime staleBefore,
                                   @Param("limit") int limit);

    /** 지금 쓰고 있는 구독 수 (관리자 통계) */
    long countCurrent();

    void deleteAllOf(Long userId);
}
