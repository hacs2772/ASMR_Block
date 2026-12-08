package com.asmrblock.invite;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Optional;

@Mapper
public interface InviteMapper {

    Optional<InviteInfo> findInfo(Long userId);

    /** 초대 정보를 바꾸기 전에 그 사람 줄을 잠금 */
    Optional<InviteInfo> lockInfo(Long userId);

    boolean existsCode(String code);

    int setCode(@Param("userId") Long userId, @Param("code") String code);

    /** 초대 코드 → 그 사람 (탈퇴한 사람은 빼고) */
    Optional<Long> findUserIdByCode(String code);

    Optional<String> findNickname(Long userId);

    int setInvitedBy(@Param("userId") Long userId, @Param("inviterId") Long inviterId);

    long countInvited(Long inviterId);

    long countRewarded(Long inviterId);

    /** 환영 코인을 아직 안 받았으면 받은 것으로 표시 → 1 (이미 받았으면 0) */
    int markWelcome(Long userId);

    int markInviteRewarded(Long userId);

    boolean hasCombo(Long userId);
}
