package com.asmrblock.request;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Mapper
public interface SoundRequestMapper {

    /** sort = popular(나도 많은 순) | latest(새로 올라온 순) | answered(답이 온 것만, 나도 많은 순) */
    List<SoundRequestRow> findPage(@Param("viewerId") Long viewerId, @Param("sort") String sort,
                                   @Param("offset") int offset, @Param("limit") int limit);

    long count(@Param("viewerId") Long viewerId, @Param("sort") String sort);

    /** 보는 사람에게 보이는 요청 하나 (숨긴 것·숨긴 크리에이터가 쓴 것은 없음) */
    Optional<SoundRequestRow> findVisible(@Param("id") Long id, @Param("viewerId") Long viewerId);

    /** 숨김과 상관없이 (주인 확인·관리자) */
    Optional<SoundRequestRow> findAny(Long id);

    boolean existsVisible(Long id);

    List<AnswerRow> findAnswers(@Param("requestIds") Collection<Long> requestIds, @Param("viewerId") Long viewerId);

    /** 같은 글(띄어쓰기·대소문자 무시)의 보이는 요청 */
    Optional<Long> findSameText(String normalized);

    int countRecentByUser(@Param("userId") Long userId, @Param("hours") int hours);

    void insert(SoundRequestRow row);

    void insertVote(@Param("requestId") Long requestId, @Param("userId") Long userId);

    void deleteVote(@Param("requestId") Long requestId, @Param("userId") Long userId);

    int countVotes(Long requestId);

    void delete(Long id);

    /** 탈퇴: 그 사람이 쓴 요청·"나도" 지우기 (답한 블록은 그대로, request_id만 비움) */
    void deleteAllOfUser(Long userId);

    void updateHidden(@Param("id") Long id, @Param("hidden") boolean hidden);
}
