package com.asmrblock.wish;

import com.asmrblock.block.BlockDtos.BlockResponse;
import com.asmrblock.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** 찜한 블록 (로그인 필요) */
@RestController
@RequestMapping("/api/v1/me/wishlist")
@RequiredArgsConstructor
public class WishController {

    private final WishService wishService;

    @GetMapping
    public ApiResponse<List<BlockResponse>> list(@AuthenticationPrincipal Long userId) {
        return ApiResponse.ok(wishService.list(userId));
    }

    @PutMapping("/{blockId}")
    public ApiResponse<Void> wish(@AuthenticationPrincipal Long userId, @PathVariable Long blockId) {
        wishService.wish(userId, blockId);
        return ApiResponse.ok("찜했어요.", null);
    }

    @DeleteMapping("/{blockId}")
    public ApiResponse<Void> unwish(@AuthenticationPrincipal Long userId, @PathVariable Long blockId) {
        wishService.unwish(userId, blockId);
        return ApiResponse.ok("찜을 뺐어요.", null);
    }
}
