package com.asmrblock.block;

import com.asmrblock.block.BlockDtos.BlockResponse;
import com.asmrblock.block.BlockDtos.BlockUploadRequest;
import com.asmrblock.block.BlockDtos.UploadDraftResponse;
import com.asmrblock.block.BlockDtos.UploadPolicyResponse;
import com.asmrblock.common.ApiResponse;
import com.asmrblock.common.PageQuery;
import com.asmrblock.common.PageResponse;
import com.asmrblock.play.PlayResult;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/v1/blocks")
@RequiredArgsConstructor
public class BlockController {

    private final BlockService blockService;
    private final BlockUploadService blockUploadService;
    private final UploadDraftService uploadDraftService;

    // 블록 상점 목록 (승인된 블록만). tagIds=1,2 → 둘 중 하나라도 달린 블록, free=true → 무료만,
    // talkType=NONE → 노토킹만, keyword → 이름·녹음한 곳·크리에이터 닉네임, uploaderId → 그 크리에이터가 올린 블록만
    @GetMapping
    public ApiResponse<PageResponse<BlockResponse>> search(
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) List<Long> tagIds,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Boolean free,
            @RequestParam(required = false) TalkType talkType,
            @RequestParam(required = false) Long uploaderId,
            @RequestParam(defaultValue = "latest") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal Long userId) {
        return ApiResponse.ok(blockService.search(
                categoryId, tagIds, keyword, free, talkType, uploaderId, sort, PageQuery.of(page, size), userId));
    }

    // 요즘 뜨는 소리 (최근 7일 재생이 많은 순)
    /** 비슷한 소리 (로그인 없이도) */
    @GetMapping("/{id}/similar")
    public ApiResponse<List<BlockResponse>> similar(@AuthenticationPrincipal Long userId, @PathVariable Long id,
                                                    @RequestParam(defaultValue = "8") int size) {
        return ApiResponse.ok(blockService.similar(id, size, userId));
    }

    @GetMapping("/trending")
    public ApiResponse<List<BlockResponse>> trending(@RequestParam(defaultValue = "7") int days,
                                                     @RequestParam(defaultValue = "10") int size,
                                                     @AuthenticationPrincipal Long userId) {
        return ApiResponse.ok(blockService.trending(days, size, userId));
    }

    // 업로드 규칙: 판매 최대 가격(코인), 파일 크기·길이, 형식
    @GetMapping("/upload-policy")
    public ApiResponse<UploadPolicyResponse> uploadPolicy() {
        return ApiResponse.ok(blockUploadService.policy());
    }

    @GetMapping("/{blockId}")
    public ApiResponse<BlockResponse> get(@PathVariable Long blockId, @AuthenticationPrincipal Long userId) {
        return ApiResponse.ok(blockService.getPlayable(blockId, userId));
    }

    // 음원 업로드 (로그인 필요, 관리자 승인 후 공개)
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<BlockResponse> upload(@AuthenticationPrincipal Long userId,
                                             @Valid @ModelAttribute BlockUploadRequest request) {
        return ApiResponse.ok("업로드되었습니다. 검수 후 공개됩니다.", blockUploadService.upload(userId, request));
    }

    // 올리기 전 구간 고르기: 소리 파일이나 영상(kind=video)을 먼저 올리면 길이·파형을 돌려줌 (올리기 때 draftId + trimStart/trimEnd)
    @PostMapping(value = "/upload-drafts", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<UploadDraftResponse> uploadDraft(@AuthenticationPrincipal Long userId,
                                                        @RequestPart(value = "file", required = false) MultipartFile file,
                                                        @RequestParam(defaultValue = "audio") String kind) {
        return ApiResponse.ok(uploadDraftService.create(userId, file, kind));
    }

    // 재생 기록 (로그인 필요)
    @PostMapping("/{blockId}/play")
    public ApiResponse<PlayResult> recordPlay(@PathVariable Long blockId,
                                              @AuthenticationPrincipal Long userId) {
        return ApiResponse.ok(blockService.recordPlay(blockId, userId));
    }
}
