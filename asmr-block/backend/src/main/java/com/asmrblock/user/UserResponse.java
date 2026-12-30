package com.asmrblock.user;

import java.time.LocalDateTime;
import java.util.List;

/** 내 정보. bio·links·avatarUrl = 크리에이터 소개 (V28, avatarUrl은 올린 사진 또는 예전 profileImage). guest = 아직 이메일을 정하지 않은 베타 손님 */
public record UserResponse(
        Long id,
        String email,
        String nickname,
        String profileImage,
        String language,
        Role role,
        LocalDateTime createdAt,
        String bio,
        List<String> links,
        String avatarUrl,
        boolean guest) {

    public static UserResponse from(User user, String avatarUrl) {
        return new UserResponse(user.getId(), user.getEmail(), user.getNickname(),
                user.getProfileImage(), user.getLanguage(), user.getRole(), user.getCreatedAt(),
                user.getBio(), Profiles.splitLinks(user.getLinks()), avatarUrl, user.isGuest());
    }
}
