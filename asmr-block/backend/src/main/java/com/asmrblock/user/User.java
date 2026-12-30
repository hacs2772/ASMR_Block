package com.asmrblock.user;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class User {

    private Long id;
    private String email;
    private String password;         // BCrypt 해시
    private String nickname;
    private String profileImage;
    private String bio;              // 한 줄 소개 (V28)
    private String links;            // 링크, 줄바꿈으로 나눔 (V28)
    private String avatarKey;        // 올린 프로필 사진 (V28)
    private String language;
    private Role role;
    private Boolean isActive;
    private Boolean uploadBanned;     // 블록 올리기를 막은 사람 (V13)
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    /** 베타 손님 계정의 이메일 끝 ("베타로 바로 시작"이 만든 계정) */
    public static final String GUEST_DOMAIN = "@beta.asmrblock.com";

    /** 아직 이메일을 정하지 않은 베타 손님인지 */
    public boolean isGuest() {
        return email != null && email.endsWith(GUEST_DOMAIN);
    }
}
