package com.asmrblock.invite;

import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

/** 초대·환영 코인 상태 (users 줄에서) */
@Getter
@Setter
public class InviteInfo {
    private String inviteCode;
    private Long invitedBy;
    private String invitedByNickname;
    private LocalDateTime createdAt;
    private LocalDateTime welcomeCoinsAt;
    private LocalDateTime inviteRewardedAt;
}
