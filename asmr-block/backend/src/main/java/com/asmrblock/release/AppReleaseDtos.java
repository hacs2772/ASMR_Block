package com.asmrblock.release;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

/** 앱 버전 안내 요청·응답 */
public final class AppReleaseDtos {

    private AppReleaseDtos() {
    }

    /**
     * 휴대폰 종류 하나의 안내.
     * 앱 버전 &lt; minVersion → 업데이트 필수 화면, &lt; latestVersion → 새 버전 띠. storeUrl이 없으면 앱이 웹사이트를 엶
     */
    public record PlatformRelease(String minVersion, String latestVersion, String storeUrl) {
    }

    /** 앱이 켤 때 받는 것 (로그인 없이) */
    public record AppVersionResponse(PlatformRelease android, PlatformRelease ios) {
    }

    /** 관리자 화면용: 언제 바꿨는지까지 */
    public record AdminReleaseResponse(String platform, String minVersion, String latestVersion, String storeUrl,
                                       LocalDateTime updatedAt) {
    }

    /** 관리자: 바꾸기. 버전은 1.2.3처럼, 스토어 주소는 https만 (비우면 없음) */
    public record UpdateReleaseRequest(@NotBlank @Size(max = 20) String minVersion,
                                       @NotBlank @Size(max = 20) String latestVersion,
                                       @Size(max = 300) String storeUrl) {
    }
}
