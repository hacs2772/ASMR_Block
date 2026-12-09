package com.asmrblock.push;

import com.asmrblock.notification.Notification;
import lombok.Getter;
import lombok.Setter;

/** 휴대폰으로 보낼 알림 한 줄 + 받는 사람의 언어 */
@Getter
@Setter
public class PendingPush extends Notification {
    private String language;
}
