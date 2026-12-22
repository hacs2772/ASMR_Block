package com.asmrblock.auth;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.Optional;

@Mapper
public interface RefreshTokenMapper {

    void insert(RefreshToken refreshToken);

    Optional<RefreshToken> findByTokenHash(String tokenHash);

    // 사용 처리 (한 번 쓴 토큰은 폐기하고 새로 발급) → 바꾼 줄 수 (0이면 그사이 다른 요청이 먼저 씀)
    int rotate(Long id);

    // 로그아웃: 이 토큰 폐기 + 방금 갱신된 예전 토큰도 여유 시간 없이 바로 못 쓰게
    void revoke(@Param("id") Long id, @Param("userId") Long userId);

    // 해당 사용자의 모든 토큰 폐기 (탈취 의심, 탈퇴 시)
    void revokeAllByUserId(Long userId);

    // 기한이 지난 토큰 지우기 → 지운 수
    int deleteExpiredBefore(LocalDateTime before);
}
