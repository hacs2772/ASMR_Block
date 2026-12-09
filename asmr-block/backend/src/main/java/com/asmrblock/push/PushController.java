package com.asmrblock.push;

import com.asmrblock.common.ApiResponse;
import com.asmrblock.push.PushDtos.PushTokenRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 휴대폰 알림 (V30): Expo 푸시 토큰 등록·해제 (설치용 앱) */
@RestController
@RequestMapping("/api/v1/me/push-token")
@RequiredArgsConstructor
public class PushController {

    private final PushService pushService;

    /** 이 기기로 휴대폰 알림 받기 (같은 기기가 다른 계정이었으면 옮김) */
    @PutMapping
    public ApiResponse<Void> register(@AuthenticationPrincipal Long userId, @Valid @RequestBody PushTokenRequest request) {
        pushService.register(userId, request.token(), request.platform());
        return ApiResponse.ok("휴대폰 알림을 켰어요.", null);
    }

    /** 이 기기로는 그만 받기 (로그아웃할 때도) */
    @DeleteMapping
    public ApiResponse<Void> unregister(@AuthenticationPrincipal Long userId, @RequestParam String token) {
        pushService.unregister(userId, token);
        return ApiResponse.ok("휴대폰 알림을 껐어요.", null);
    }
}
