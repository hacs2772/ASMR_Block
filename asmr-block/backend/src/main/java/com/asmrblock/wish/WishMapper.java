package com.asmrblock.wish;

import com.asmrblock.block.Block;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Collection;
import java.util.List;

@Mapper
public interface WishMapper {

    /** 이 블록들 중 찜한 것 */
    List<Long> findWishedIds(@Param("userId") Long userId, @Param("blockIds") Collection<Long> blockIds);

    /** 찜한 블록 (상점에 보이는 것만, 숨긴 크리에이터 빼고, 최근 찜한 순) */
    List<Block> findBlocks(Long userId);

    long count(Long userId);

    int insert(@Param("userId") Long userId, @Param("blockId") Long blockId);

    int delete(@Param("userId") Long userId, @Param("blockId") Long blockId);

    void deleteAllOf(Long userId);
}
