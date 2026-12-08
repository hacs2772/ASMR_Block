package com.asmrblock.follow;

import com.asmrblock.common.ApiException;
import com.asmrblock.follow.FollowDtos.FollowResult;
import com.asmrblock.follow.FollowDtos.FollowingResponse;
import com.asmrblock.hide.HiddenCreatorMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * 크리에이터 팔로우 (V26): 팔로우한 크리에이터의 새 블록이 승인되면 알림 (NotificationService.newBlockFromFollowed).
 * 숨긴 크리에이터를 팔로우하면 다시 보이게 하고, 숨기면 팔로우도 그만둠 (HiddenCreatorService)
 */
@Service
@RequiredArgsConstructor
public class FollowService {

    /** 한 사람이 팔로우할 수 있는 크리에이터 수 */
    static final int MAX_FOLLOWING = 500;

    private final FollowMapper followMapper;
    private final HiddenCreatorMapper hiddenCreatorMapper;

    @Transactional(readOnly = true)
    public List<FollowingResponse> list(Long userId) {
        return followMapper.list(userId, MAX_FOLLOWING);
    }

    @Transactional(readOnly = true)
    public boolean isFollowing(Long userId, Long creatorId) {
        return userId != null && followMapper.exists(userId, creatorId);
    }

    @Transactional(readOnly = true)
    public long followerCount(Long creatorId) {
        return followMapper.countFollowers(creatorId);
    }

    /** 팔로우 (이미 했으면 그대로). 나 자신은 400, 없는 사람은 404 */
    @Transactional
    public FollowResult follow(Long userId, Long creatorId) {
        if (userId.equals(creatorId)) {
            throw ApiException.badRequest("나 자신은 팔로우할 수 없어요.");
        }
        if (!hiddenCreatorMapper.isActiveUser(creatorId)) {
            throw ApiException.notFound("크리에이터를 찾을 수 없어요.");
        }
        if (!followMapper.exists(userId, creatorId)) {
            if (followMapper.countFollowing(userId) >= MAX_FOLLOWING) {
                throw ApiException.badRequest("팔로우는 " + MAX_FOLLOWING + "명까지 할 수 있어요.");
            }
            followMapper.insert(userId, creatorId);
        }
        // 숨겨 둔 크리에이터를 팔로우하면 다시 보이게
        hiddenCreatorMapper.delete(userId, creatorId);
        return new FollowResult(true, followMapper.countFollowers(creatorId));
    }

    /** 팔로우 그만두기 (안 했어도 그대로) */
    @Transactional
    public FollowResult unfollow(Long userId, Long creatorId) {
        followMapper.delete(userId, creatorId);
        return new FollowResult(false, followMapper.countFollowers(creatorId));
    }

    /** 탈퇴: 내가 팔로우한 것과 나를 팔로우한 것 모두 지움 */
    @Transactional
    public void deleteAllOf(Long userId) {
        followMapper.deleteAllOf(userId);
    }
}
