package com.asmrblock.follow;

import java.time.LocalDateTime;

public final class FollowDtos {

    private FollowDtos() {
    }

    /** 내가 팔로우한 크리에이터 한 명 (내 정보 "팔로우한 크리에이터"). blockCount = 상점에 보이는 블록 수 */
    public record FollowingResponse(Long id, String nickname, long blockCount, LocalDateTime followedAt) {
    }

    /** 팔로우하기·그만두기 결과: 지금 팔로우 중인지 + 그 크리에이터의 팔로워 수 */
    public record FollowResult(boolean following, long followerCount) {
    }
}
