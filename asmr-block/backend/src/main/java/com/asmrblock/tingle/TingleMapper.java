package com.asmrblock.tingle;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Collection;
import java.util.List;

@Mapper
public interface TingleMapper {

    /** 트리거 묶음마다 들어 볼 블록 하나 (상점에 보이는 것, 무료 먼저 → 많이 들은 순, 묶음 순서대로) */
    List<TestPick> testPicks(@Param("viewerId") Long viewerId);

    /** 보이는 트리거 묶음 (대분류) 중 이 코드들 */
    List<GroupRef> groupsByCodes(@Param("codes") Collection<String> codes);

    /** 공유 카드용: 보이는 트리거 묶음 이름·색 (코드 순서는 서비스에서 맞춤) */
    List<com.asmrblock.category.SoundCategory> groupInfos(@Param("codes") Collection<String> codes);

    void deleteTest(@Param("userId") Long userId);

    void insertTest(@Param("userId") Long userId, @Param("categoryId") Long categoryId, @Param("score") int score);

    /** 표시할 수 있는 블록 (승인·활성, 내가 올린 것 빼고) */
    List<Long> markable(@Param("userId") Long userId, @Param("ids") Collection<Long> ids);

    /** 오늘(한국 날짜) 표시 (이미 했으면 그대로) */
    void mark(@Param("userId") Long userId, @Param("blockId") Long blockId, @Param("playlistId") Long playlistId);

    /** 오늘 표시 지우기 */
    void unmark(@Param("userId") Long userId, @Param("ids") Collection<Long> ids);
}
