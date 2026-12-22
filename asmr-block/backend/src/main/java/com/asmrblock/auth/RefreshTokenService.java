package com.asmrblock.auth;

import com.asmrblock.config.AppProperties;
import com.asmrblock.common.ApiException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;

/**
 * Refresh Token = 추측 불가능한 랜덤 문자열 (DB에는 해시만 저장).
 * - 한 번 사용하면 폐기하고 새 토큰을 발급 (rotation)
 * - 이미 폐기된 토큰이 다시 들어오면 탈취로 보고 그 사용자의 토큰을 전부 폐기
 * - 단, 갱신으로 바뀐 지 REUSE_GRACE 안이면 받아 줌 (V34): 웹에서 탭 두 개가 동시에 갱신하거나 새 토큰을 담은 대답이
 *   오다가 끊기면 멀쩡한 사람도 옛 토큰을 다시 보냄. 로그아웃·탈퇴로 폐기된 토큰은 여유 시간이 없음
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class RefreshTokenService {

    private static final SecureRandom RANDOM = new SecureRandom();
    /** 갱신으로 바뀐 옛 토큰을 다시 받아 주는 시간 */
    static final Duration REUSE_GRACE = Duration.ofMinutes(1);

    private final RefreshTokenMapper refreshTokenMapper;
    private final AppProperties properties;

    @Transactional
    public String issue(Long userId) {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

        refreshTokenMapper.insert(RefreshToken.builder()
                .userId(userId)
                .tokenHash(hash(rawToken))
                .expiresAt(LocalDateTime.now().plus(properties.auth().refreshTokenValidity()))
                .build());
        return rawToken;
    }

    /** 토큰을 확인하고 폐기합니다. 성공하면 사용자 ID를 돌려줍니다. */
    @Transactional(noRollbackFor = ApiException.class)
    public Long consume(String rawToken) {
        String tokenHash = hash(rawToken);
        RefreshToken token = refreshTokenMapper.findByTokenHash(tokenHash).orElseThrow(RefreshTokenService::invalid);
        LocalDateTime now = LocalDateTime.now();
        if (!token.isRevoked()) {
            if (token.isExpired(now)) {
                throw ApiException.unauthorized("로그인이 만료되었습니다. 다시 로그인해주세요.");
            }
            if (refreshTokenMapper.rotate(token.getId()) > 0) {
                return token.getUserId();
            }
            // 바로 그 사이에 다른 요청이 먼저 썼음 (탭 두 개) → 어떻게 됐는지 다시 봄
            token = refreshTokenMapper.findByTokenHash(tokenHash).orElseThrow(RefreshTokenService::invalid);
        }
        if (token.isRotatedWithin(REUSE_GRACE, now)) {
            return token.getUserId();
        }
        log.warn("폐기된 Refresh Token 재사용 감지 - userId={} 의 모든 토큰을 폐기합니다.", token.getUserId());
        refreshTokenMapper.revokeAllByUserId(token.getUserId());
        throw invalid();
    }

    private static ApiException invalid() {
        return ApiException.unauthorized("유효하지 않은 토큰입니다. 다시 로그인해주세요.");
    }

    /** 매일 새벽: 기한이 지난 토큰 지우기 (하루에 한 사람이 수십 줄씩 쌓여서). 기한 전에는 재사용 감지에 쓰려고 남겨 둠 */
    @Scheduled(cron = "0 45 4 * * *", zone = "Asia/Seoul")
    @Transactional
    public void deleteExpired() {
        int deleted = refreshTokenMapper.deleteExpiredBefore(LocalDateTime.now().minusDays(1));
        if (deleted > 0) {
            log.info("기한이 지난 로그인 토큰 정리: {}개", deleted);
        }
    }

    @Transactional
    public void revokeAll(Long userId) {
        refreshTokenMapper.revokeAllByUserId(userId);
    }

    @Transactional
    public void revoke(String rawToken) {
        refreshTokenMapper.findByTokenHash(hash(rawToken))
                .ifPresent(token -> refreshTokenMapper.revoke(token.getId(), token.getUserId()));
    }

    private static String hash(String rawToken) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(rawToken.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
