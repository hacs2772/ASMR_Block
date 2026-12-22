package com.asmrblock.release;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/** 휴대폰 종류(android·ios)마다 앱 버전 안내 한 줄 (V33) */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AppRelease {

    private String platform;
    private String minVersion;
    private String latestVersion;
    private String storeUrl;
    private LocalDateTime updatedAt;
}
