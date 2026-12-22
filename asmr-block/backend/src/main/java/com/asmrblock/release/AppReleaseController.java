package com.asmrblock.release;

import com.asmrblock.common.ApiResponse;
import com.asmrblock.release.AppReleaseDtos.AdminReleaseResponse;
import com.asmrblock.release.AppReleaseDtos.AppVersionResponse;
import com.asmrblock.release.AppReleaseDtos.UpdateReleaseRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 앱 버전 안내: 앱이 켤 때 받음(로그인 없이) · 점검이 끝났는지 볼 때도 이걸 부름 (가벼움).
 * 관리자 페이지 "앱 버전" 탭에서 바꿈
 */
@RestController
@RequiredArgsConstructor
public class AppReleaseController {

    private final AppReleaseService appReleaseService;

    @GetMapping("/api/v1/app/version")
    public ApiResponse<AppVersionResponse> version() {
        return ApiResponse.ok(appReleaseService.current());
    }

    @GetMapping("/api/v1/admin/app-version")
    public ApiResponse<List<AdminReleaseResponse>> adminList() {
        return ApiResponse.ok(appReleaseService.adminList());
    }

    @PutMapping("/api/v1/admin/app-version/{platform}")
    public ApiResponse<AdminReleaseResponse> update(@PathVariable String platform, @Valid @RequestBody UpdateReleaseRequest request) {
        return ApiResponse.ok("앱 버전 안내를 바꿨어요.", appReleaseService.update(platform, request));
    }
}
