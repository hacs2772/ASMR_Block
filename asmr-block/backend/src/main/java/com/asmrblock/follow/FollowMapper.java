package com.asmrblock.follow;

import com.asmrblock.follow.FollowDtos.FollowingResponse;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface FollowMapper {

    /** 내가 팔로우한 크리에이터 (최근에 팔로우한 순, 탈퇴한 사람은 빼고) */
    List<FollowingResponse> list(@Param("userId") Long userId, @Param("limit") int limit);

    long countFollowing(@Param("userId") Long userId);

    long countFollowers(@Param("creatorId") Long creatorId);

    boolean exists(@Param("userId") Long userId, @Param("creatorId") Long creatorId);

    void insert(@Param("userId") Long userId, @Param("creatorId") Long creatorId);

    void delete(@Param("userId") Long userId, @Param("creatorId") Long creatorId);

    /** 탈퇴: 내가 팔로우한 것 + 나를 팔로우한 것 */
    void deleteAllOf(@Param("userId") Long userId);
}
