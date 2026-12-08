package com.asmrblock.follow;

import com.asmrblock.common.ApiResponse;
import com.asmrblock.follow.FollowDtos.FollowResult;
import com.asmrblock.follow.FollowDtos.FollowingResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** 크리에이터 팔로우 (로그인 필요): 내가 팔로우한 목록 · 팔로우 · 그만두기 */
@RestController
@RequestMapping("/api/v1/me/following")
@RequiredArgsConstructor
public class FollowController {

    private final FollowService followService;

    @GetMapping
    public ApiResponse<List<FollowingResponse>> list(@AuthenticationPrincipal Long userId) {
        return ApiResponse.ok(followService.list(userId));
    }

    @PutMapping("/{creatorId}")
    public ApiResponse<FollowResult> follow(@AuthenticationPrincipal Long userId, @PathVariable Long creatorId) {
        return ApiResponse.ok("팔로우했어요. 새 블록이 올라오면 알려 드릴게요.", followService.follow(userId, creatorId));
    }

    @DeleteMapping("/{creatorId}")
    public ApiResponse<FollowResult> unfollow(@AuthenticationPrincipal Long userId, @PathVariable Long creatorId) {
        return ApiResponse.ok("팔로우를 그만뒀어요.", followService.unfollow(userId, creatorId));
    }
}
