package com.asmrblock.user;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Optional;

@Mapper
public interface UserMapper {

    void insert(User user);

    Optional<User> findById(Long id);

    /** 블록 올리기 막기·풀기 (관리자) */
    void updateUploadBanned(@org.apache.ibatis.annotations.Param("id") Long id, @org.apache.ibatis.annotations.Param("banned") boolean banned);

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    /** 공개용 관리자 계정: 비밀번호를 맞추고 관리자로 */
    void updateAdminAccount(@Param("id") Long id, @Param("password") String password);

    void update(User user);

    /** 베타 손님이 이메일·비밀번호를 정해 내 계정으로 (손님일 때만, 바꾼 줄 수) */
    int claimGuest(@Param("id") Long id, @Param("email") String email, @Param("password") String password);

    /** 탈퇴: 개인정보를 지우고 비활성화 (블록 업로더 기록은 남김) */
    void anonymize(Long id);

    /** 올린 프로필 사진 (V28, null이면 지움) */
    void updateAvatar(@Param("id") Long id, @Param("avatarKey") String avatarKey);

    /** 신고로 숨긴 사람: 소개·링크·사진 지움 */
    void clearProfile(Long id);
}
