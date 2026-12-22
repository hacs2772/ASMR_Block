package com.asmrblock.auth;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Duration;
import java.time.LocalDateTime;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RefreshToken {

    private Long id;
    private Long userId;
    private String tokenHash;        // 토큰 원문은 저장하지 않고 SHA-256 해시만 저장
    private LocalDateTime expiresAt;
    private LocalDateTime revokedAt;
    private LocalDateTime rotatedAt; // 갱신으로 새 토큰으로 바뀐 시각 (로그아웃·모두 폐기면 비어 있음, V34)
    private LocalDateTime createdAt;

    public boolean isRevoked() {
        return revokedAt != null;
    }

    /** 갱신으로 바뀐 지 아직 grace가 안 지났는지 (탭 두 개가 동시에 갱신 · 대답이 오다가 끊김) */
    public boolean isRotatedWithin(Duration grace, LocalDateTime now) {
        return rotatedAt != null && rotatedAt.isAfter(now.minus(grace));
    }

    public boolean isExpired(LocalDateTime now) {
        return expiresAt.isBefore(now);
    }
}
