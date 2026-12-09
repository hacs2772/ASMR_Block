package com.asmrblock.clienterror;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/** 웹·앱 오류 기록 (V27). 같은 오류(fingerprint)는 한 줄로 묶음 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ClientError {

    private Long id;
    private String fingerprint;
    private String client;
    private String kind;
    private String message;
    private String stack;
    private String page;
    private String appVersion;
    private String platform;
    private String userAgent;
    private Long lastUserId;
    private Integer hits;
    private Boolean isResolved;
    private LocalDateTime firstSeenAt;
    private LocalDateTime lastSeenAt;

    // 조인 데이터
    private String nickname;
}
