package com.asmrblock.user;

import com.asmrblock.common.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/users/me")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;
    private final UserResponses userResponses;

    @GetMapping
    public ApiResponse<UserResponse> getMe(@AuthenticationPrincipal Long userId) {
        return ApiResponse.ok(userResponses.of(userService.getActiveUser(userId)));
    }

    @PutMapping
    public ApiResponse<UserResponse> updateMe(@AuthenticationPrincipal Long userId,
                                              @Valid @RequestBody UserUpdateRequest request) {
        return ApiResponse.ok("정보가 수정되었습니다.", userResponses.of(userService.update(userId, request)));
    }

    // 프로필 사진 올리기 (V28, 크리에이터 페이지에 보임)
    @PostMapping(value = "/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<UserResponse> uploadAvatar(@AuthenticationPrincipal Long userId, @RequestParam("file") MultipartFile file) {
        return ApiResponse.ok("사진을 바꿨어요.", userResponses.of(userService.setAvatar(userId, file)));
    }

    // 프로필 사진 지우기
    @DeleteMapping("/avatar")
    public ApiResponse<UserResponse> removeAvatar(@AuthenticationPrincipal Long userId) {
        return ApiResponse.ok("사진을 지웠어요.", userResponses.of(userService.removeAvatar(userId)));
    }

    // 회원 탈퇴
    @DeleteMapping
    public ApiResponse<Void> deleteMe(@AuthenticationPrincipal Long userId) {
        userService.delete(userId);
        return ApiResponse.message("탈퇴 처리되었습니다.");
    }
}
