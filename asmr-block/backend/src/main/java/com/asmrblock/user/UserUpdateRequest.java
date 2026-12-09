package com.asmrblock.user;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * 바꿀 값만 보내면 됩니다 (null은 그대로 유지).
 * bio: 한 줄 소개 (빈 글이면 지움), links: 링크 목록 통째로 (빈 목록이면 지움) — V28
 */
public record UserUpdateRequest(
        @Size(min = 2, max = 20, message = "닉네임은 2~20자여야 합니다.")
        String nickname,

        @Size(max = 500, message = "프로필 이미지 주소가 너무 깁니다.")
        @Pattern(regexp = "|https?://[^\\s<>\"'`]+", message = "프로필 이미지는 http(s) 주소여야 해요.")
        String profileImage,

        @Pattern(regexp = "ko|en|ja|zh", message = "언어는 ko, en, ja, zh 중 하나여야 합니다.")
        String language,

        @Size(max = 400, message = "소개는 100자까지 적을 수 있어요.")
        String bio,

        @Size(max = 10, message = "링크는 3개까지 넣을 수 있어요.")
        List<@Size(max = 400, message = "링크 주소를 확인해 주세요.") String> links) {
}
