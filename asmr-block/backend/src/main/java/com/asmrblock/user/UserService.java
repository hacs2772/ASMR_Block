package com.asmrblock.user;

import com.asmrblock.auth.RefreshTokenService;
import com.asmrblock.common.ApiException;
import com.asmrblock.follow.FollowService;
import com.asmrblock.playlist.PlaylistService;
import com.asmrblock.hide.HiddenCreatorService;
import com.asmrblock.request.SoundRequestService;
import com.asmrblock.sleep.SleepService;
import com.asmrblock.tingle.TingleService;
import com.asmrblock.wish.WishService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserMapper userMapper;
    private final RefreshTokenService refreshTokenService;
    private final PlaylistService playlistService;
    private final SleepService sleepService;
    private final HiddenCreatorService hiddenCreatorService;
    private final WishService wishService;
    private final SoundRequestService soundRequestService;
    private final FollowService followService;
    private final TingleService tingleService;

    @Transactional(readOnly = true)
    public User getActiveUser(Long userId) {
        return userMapper.findById(userId)
                .orElseThrow(() -> ApiException.notFound("사용자를 찾을 수 없습니다."));
    }

    @Transactional
    public User update(Long userId, UserUpdateRequest request) {
        User user = getActiveUser(userId);
        if (request.nickname() != null) {
            user.setNickname(Nicknames.normalize(request.nickname()));
        }
        if (request.profileImage() != null) {
            user.setProfileImage(request.profileImage().isBlank() ? null : request.profileImage().strip());
        }
        if (request.language() != null) {
            user.setLanguage(request.language());
        }
        userMapper.update(user);
        return getActiveUser(userId);
    }

    /**
     * 회원 탈퇴 (앱스토어 심사 필수 기능).
     * 내 플레이리스트·잠 기록·숨긴 크리에이터·찜·요청·팔로우(나를 팔로우한 것도)·팅글 찾기 테스트 답 삭제
     * → 로그인 토큰 전부 폐기 → 개인정보 익명화. ("팅글 왔어요" 표시는 누가 했는지 안 보이는 숫자라 남김)
     */
    @Transactional
    public void delete(Long userId) {
        getActiveUser(userId);
        playlistService.deleteAllOf(userId);
        sleepService.deleteAllOf(userId);
        hiddenCreatorService.deleteAllOf(userId);
        wishService.deleteAllOf(userId);
        soundRequestService.deleteAllOf(userId);
        followService.deleteAllOf(userId);
        tingleService.deleteTestOf(userId);
        refreshTokenService.revokeAll(userId);
        userMapper.anonymize(userId);
    }
}
