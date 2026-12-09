package com.asmrblock.push;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface PushMapper {

    /** 기기 등록 (같은 기기가 다른 사람으로 로그인하면 그 사람에게로 옮김) */
    void upsert(@Param("userId") Long userId, @Param("token") String token, @Param("platform") String platform);

    /** 한 사람의 기기는 max개까지 (오래된 것부터 지움) */
    int trimToNewest(@Param("userId") Long userId, @Param("max") int max);

    int delete(@Param("userId") Long userId, @Param("token") String token);

    int deleteToken(@Param("token") String token);

    int deleteAllOf(@Param("userId") Long userId);

    int countByUser(@Param("userId") Long userId);

    /**
     * 아직 안 보낸 알림을 limit개까지 "보냄"으로 표시하고, 그중 기기가 있는 사람의 최근(maxAgeMinutes 안) 알림만 돌려줌.
     * 여러 곳에서 동시에 불러도 한 알림은 한 번만 잡힘 (SKIP LOCKED)
     */
    List<PendingPush> claimPending(@Param("limit") int limit, @Param("maxAgeMinutes") int maxAgeMinutes);

    List<PushDevice> findDevices(@Param("userIds") List<Long> userIds);
}
