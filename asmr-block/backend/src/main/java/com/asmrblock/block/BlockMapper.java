package com.asmrblock.block;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Mapper
public interface BlockMapper {

    /** 한 사람이 since 뒤로 올린 블록 수 (하루 업로드 제한) */
    long countUploadsSince(@org.apache.ibatis.annotations.Param("uploaderId") Long uploaderId,
                           @org.apache.ibatis.annotations.Param("since") java.time.LocalDateTime since);

    void insert(Block block);

    void insertTags(@Param("blockId") Long blockId, @Param("tagIds") Collection<Long> tagIds);

    /** 고치기에서 태그를 통째로 바꿀 때 먼저 지움 */
    void deleteTags(@Param("blockId") Long blockId);

    /** 활성화된 블록 (상태 무관) */
    Optional<Block> findById(Long id);

    /** 활성화된 블록 여러 개 (상태 무관) */
    List<Block> findByIds(@Param("ids") Collection<Long> ids);

    List<Block> search(BlockSearchCondition condition);

    long count(BlockSearchCondition condition);

    /** 최근 days일 동안 많이 재생된 순 (recentPlays 채워짐) */
    List<Block> findTrending(@Param("days") int days, @Param("limit") int limit, @Param("viewerId") Long viewerId);

    void updateStatus(@Param("id") Long id, @Param("status") BlockStatus status, @Param("note") String note);

    void incrementPlayCount(Long id);

    void updatePrice(@Param("id") Long id, @Param("price") int price);

    void updatePreviewKey(@Param("id") Long id, @Param("previewKey") String previewKey);

    /** 내가 올린 블록 (검수 상태 무관, 활성, 최신순) */
    List<Block> findByUploader(@Param("uploaderId") Long uploaderId, @Param("offset") int offset, @Param("limit") int limit);

    long countByUploader(@Param("uploaderId") Long uploaderId);

    /** 내가 올린 블록마다 숫자 (담은 사람·최근 7일 새로 담음·쓰인 남의 조합, 올린 사람 본인은 빼고) */
    List<UploadNumbers> uploadNumbers(@Param("blockIds") Collection<Long> blockIds);

    /** 맛보기 파일이 아직 없는 유료 블록 (승인·활성) */
    List<Block> findPaidWithoutPreview();

    /** 크리에이터 고치기 (글·말소리·가격·상점에 보이는지·검수 상태) */
    void updateDetails(Block block);

    /** 비슷한 소리: 같은 소분류·묶음·겹치는 태그 (상점에 보이는 것만, 자기 자신 빼고) */
    List<Block> findSimilar(@Param("blockId") Long blockId, @Param("viewerId") Long viewerId, @Param("limit") int limit);
}
