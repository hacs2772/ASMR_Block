package com.asmrblock.push;

import lombok.Getter;
import lombok.Setter;

/** 푸시를 받을 기기 (사람 · Expo 토큰) */
@Getter
@Setter
public class PushDevice {
    private Long userId;
    private String token;
}
