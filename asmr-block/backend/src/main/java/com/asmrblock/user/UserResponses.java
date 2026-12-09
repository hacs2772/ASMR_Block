package com.asmrblock.user;

import com.asmrblock.storage.StorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** 사용자 응답 만들기: 올린 프로필 사진 키 → 주소 (저장소가 로컬·클라우드 어느 쪽이든) */
@Component
@RequiredArgsConstructor
public class UserResponses {

    private final StorageService storageService;

    public UserResponse of(User user) {
        return UserResponse.from(user, avatarUrl(user.getAvatarKey(), user.getProfileImage()));
    }

    /** 올린 사진이 있으면 그 주소, 없으면 예전 profile_image 주소 (없으면 null) */
    public String avatarUrl(String avatarKey, String profileImage) {
        return avatarKey != null ? storageService.publicUrl(avatarKey) : profileImage;
    }
}
