package com.asmrblock.tingle;

import com.asmrblock.common.ApiResponse;
import com.asmrblock.tingle.TingleDtos.MarkRequest;
import com.asmrblock.tingle.TingleDtos.MarkResponse;
import com.asmrblock.tingle.TingleDtos.TestAnswersRequest;
import com.asmrblock.tingle.TingleDtos.TestItem;
import com.asmrblock.tingle.TingleDtos.TestResultResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** 팅글 찾기 테스트 (보기는 로그인 없이) · 테스트 답 저장 · "팅글 왔어요" 표시 (로그인 필요) */
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class TingleController {

    private final TingleService tingleService;

    @GetMapping("/tingle-test")
    public ApiResponse<List<TestItem>> test(@AuthenticationPrincipal Long userId) {
        return ApiResponse.ok(tingleService.test(userId));
    }

    @PutMapping("/me/tingle-test")
    public ApiResponse<TestResultResponse> saveTest(@AuthenticationPrincipal Long userId,
                                                    @Valid @RequestBody TestAnswersRequest request) {
        return ApiResponse.ok("팅글 찾기 결과를 내 취향에 담았어요.", tingleService.saveTest(userId, request.answers()));
    }

    @PostMapping("/me/tingles")
    public ApiResponse<MarkResponse> mark(@AuthenticationPrincipal Long userId, @Valid @RequestBody MarkRequest request) {
        return ApiResponse.ok(tingleService.mark(userId, request.blockIds(), request.playlistId()));
    }

    @DeleteMapping("/me/tingles")
    public ApiResponse<Void> unmark(@AuthenticationPrincipal Long userId, @RequestParam List<Long> blockIds) {
        tingleService.unmark(userId, blockIds);
        return ApiResponse.ok("팅글 표시를 지웠어요.", null);
    }
}
