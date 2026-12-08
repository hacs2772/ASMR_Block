package com.asmrblock.request;

import com.asmrblock.common.ApiResponse;
import com.asmrblock.common.PageQuery;
import com.asmrblock.common.PageResponse;
import com.asmrblock.request.RequestDtos.CreateRequest;
import com.asmrblock.request.RequestDtos.SoundRequestResponse;
import com.asmrblock.request.RequestDtos.VoteResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** "이런 소리 들려주세요" 요청판: 보기는 누구나, 올리기·"나도"·지우기는 로그인 */
@RestController
@RequestMapping("/api/v1/sound-requests")
@RequiredArgsConstructor
public class SoundRequestController {

    private final SoundRequestService requestService;

    @GetMapping
    public ApiResponse<PageResponse<SoundRequestResponse>> list(@AuthenticationPrincipal Long userId,
                                                                @RequestParam(defaultValue = "popular") String sort,
                                                                @RequestParam(defaultValue = "0") int page,
                                                                @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(requestService.list(userId, sort, PageQuery.of(page, size)));
    }

    @GetMapping("/{id}")
    public ApiResponse<SoundRequestResponse> get(@AuthenticationPrincipal Long userId, @PathVariable Long id) {
        return ApiResponse.ok(requestService.get(id, userId));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<SoundRequestResponse>> create(@AuthenticationPrincipal Long userId,
                                                                    @Valid @RequestBody CreateRequest request) {
        SoundRequestService.Created created = requestService.create(userId, request);
        if (created.duplicate()) {
            return ResponseEntity.ok(ApiResponse.ok("이미 같은 요청이 있어서 '나도'를 눌렀어요.", created.request()));
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok("요청을 올렸어요.", created.request()));
    }

    @PutMapping("/{id}/vote")
    public ApiResponse<VoteResponse> vote(@AuthenticationPrincipal Long userId, @PathVariable Long id) {
        return ApiResponse.ok(requestService.vote(id, userId, true));
    }

    @DeleteMapping("/{id}/vote")
    public ApiResponse<VoteResponse> unvote(@AuthenticationPrincipal Long userId, @PathVariable Long id) {
        return ApiResponse.ok(requestService.vote(id, userId, false));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@AuthenticationPrincipal Long userId, @PathVariable Long id) {
        requestService.delete(id, userId);
        return ApiResponse.message("요청을 지웠어요.");
    }
}
