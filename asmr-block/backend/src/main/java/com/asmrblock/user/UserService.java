package com.asmrblock.user;

import com.asmrblock.audio.AudioProcessingException;
import com.asmrblock.audio.AudioService;
import com.asmrblock.auth.RefreshTokenService;
import com.asmrblock.common.ApiException;
import com.asmrblock.common.RateLimiter;
import com.asmrblock.storage.StorageService;
import com.asmrblock.follow.FollowService;
import com.asmrblock.playlist.PlaylistService;
import com.asmrblock.iap.SubscriptionService;
import com.asmrblock.push.PushService;
import com.asmrblock.hide.HiddenCreatorService;
import com.asmrblock.request.SoundRequestService;
import com.asmrblock.sleep.SleepService;
import com.asmrblock.tingle.TingleService;
import com.asmrblock.wish.WishService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserService {

    private static final Set<String> IMAGE_EXTENSIONS = Set.of("jpg", "jpeg", "png", "webp");
    private static final long AVATAR_MAX_BYTES = 10L * 1024 * 1024;

    private final UserMapper userMapper;
    private final StorageService storageService;
    private final AudioService audioService;
    private final RateLimiter rateLimiter;
    private final RefreshTokenService refreshTokenService;
    private final PlaylistService playlistService;
    private final SleepService sleepService;
    private final HiddenCreatorService hiddenCreatorService;
    private final WishService wishService;
    private final SoundRequestService soundRequestService;
    private final FollowService followService;
    private final PushService pushService;
    private final TingleService tingleService;
    private final SubscriptionService subscriptionService;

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
        if (request.bio() != null) {
            user.setBio(Profiles.normalizeBio(request.bio()));
        }
        if (request.links() != null) {
            user.setLinks(Profiles.normalizeLinks(request.links()));
        }
        userMapper.update(user);
        return getActiveUser(userId);
    }

    /** 프로필 사진 올리기 (V28): 가운데 정사각형 256px jpg로 바꿔 저장, 예전 사진은 지움 */
    @Transactional
    public User setAvatar(Long userId, MultipartFile file) {
        User user = getActiveUser(userId);
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("사진 파일을 골라 주세요.");
        }
        if (file.getSize() > AVATAR_MAX_BYTES) {
            throw ApiException.badRequest("사진은 10MB까지 올릴 수 있어요.");
        }
        String name = file.getOriginalFilename();
        String ext = name == null || !name.contains(".") ? "" : name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        if (!IMAGE_EXTENSIONS.contains(ext)) {
            throw ApiException.badRequest("사진은 jpg, png, webp로 올려 주세요.");
        }
        rateLimiter.check("avatar:u" + userId, 20, Duration.ofHours(1), "사진을 너무 자주 바꿨어요. 잠시 후 다시 해 주세요.");
        Path dir = null;
        try {
            dir = Files.createTempDirectory("avatar-");
            Path in = dir.resolve("in." + ext);
            Path out = dir.resolve("avatar.jpg");
            file.transferTo(in);
            try {
                audioService.avatarImage(in, out);
            } catch (AudioProcessingException e) {
                throw ApiException.badRequest("사진 파일을 읽을 수 없어요. jpg나 png로 시도해 주세요.");
            }
            String key = "avatars/%d-%s.jpg".formatted(userId, UUID.randomUUID().toString().substring(0, 8));
            storageService.store(key, out);
            userMapper.updateAvatar(userId, key);
            deleteFile(user.getAvatarKey());
        } catch (IOException e) {
            throw new IllegalStateException("프로필 사진 저장 실패", e); // i18n-ok
        } finally {
            deleteDir(dir);
        }
        return getActiveUser(userId);
    }

    /** 프로필 사진 지우기 */
    @Transactional
    public User removeAvatar(Long userId) {
        User user = getActiveUser(userId);
        userMapper.updateAvatar(userId, null);
        deleteFile(user.getAvatarKey());
        return getActiveUser(userId);
    }

    private void deleteFile(String key) {
        if (key == null) {
            return;
        }
        try {
            storageService.delete(key);
        } catch (RuntimeException e) {
            log.warn("예전 프로필 사진을 지우지 못했어요: {}", key); // i18n-ok
        }
    }

    private static void deleteDir(Path dir) {
        if (dir == null) {
            return;
        }
        try (var files = Files.walk(dir)) {
            files.sorted(java.util.Comparator.reverseOrder()).forEach(p -> p.toFile().delete());
        } catch (IOException ignored) {
            // 임시 폴더라 못 지워도 괜찮음
        }
    }

    /**
     * 회원 탈퇴 (앱스토어 심사 필수 기능).
     * 내 플레이리스트·잠 기록·숨긴 크리에이터·찜·요청·팔로우(나를 팔로우한 것도)·팅글 찾기 테스트 답·휴대폰 알림 기기·
     * 코인 패스 구독 기록 삭제 (스토어 구독 해지는 본인이 스토어에서) → 로그인 토큰 전부 폐기 → 개인정보 익명화. ("팅글 왔어요" 표시는 누가 했는지 안 보이는 숫자라 남김)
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
        pushService.deleteAllOf(userId);
        subscriptionService.deleteAllOf(userId);
        refreshTokenService.revokeAll(userId);
        deleteFile(getActiveUser(userId).getAvatarKey());
        userMapper.anonymize(userId);
    }
}
