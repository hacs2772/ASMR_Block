package com.asmrblock.push;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public final class PushDtos {

    private PushDtos() {
    }

    /** Expo 푸시 토큰 (ExponentPushToken[…]) · 기기 종류 */
    public record PushTokenRequest(
            @NotBlank(message = "토큰이 비어 있어요.")
            @Pattern(regexp = PushService.TOKEN_PATTERN, message = "휴대폰 알림 토큰이 맞지 않아요.")
            String token,

            @Pattern(regexp = "^(ios|android)?$", message = "기기 종류는 ios 또는 android예요.")
            String platform) {
    }
}
