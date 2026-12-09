package com.asmrblock.clienterror;

import com.asmrblock.clienterror.ClientErrorDtos.ClientErrorRequest;
import com.asmrblock.clienterror.ClientErrorDtos.ClientErrorResolveRequest;
import com.asmrblock.clienterror.ClientErrorDtos.ClientErrorResponse;
import com.asmrblock.common.ApiResponse;
import com.asmrblock.common.ClientIp;
import com.asmrblock.common.PageQuery;
import com.asmrblock.common.PageResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class ClientErrorController {

    private final ClientErrorService clientErrorService;

    // 웹·앱 오류 보내기 (로그인 없이도, 화면에는 안 보임)
    @PostMapping("/api/v1/client-errors")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public ApiResponse<Void> send(@AuthenticationPrincipal Long userId, @Valid @RequestBody ClientErrorRequest request,
                                  HttpServletRequest http) {
        clientErrorService.record(userId, ClientIp.of(http), http.getHeader(HttpHeaders.USER_AGENT), request);
        return ApiResponse.message("받았어요.");
    }

    // 관리자: 오류 목록 (resolved=false 아직 안 고친 것, true 해결함, 없으면 전부)
    @GetMapping("/api/v1/admin/client-errors")
    public ApiResponse<PageResponse<ClientErrorResponse>> list(@RequestParam(required = false) Boolean resolved,
                                                               @RequestParam(defaultValue = "0") int page,
                                                               @RequestParam(defaultValue = "30") int size) {
        return ApiResponse.ok(clientErrorService.list(resolved, PageQuery.of(page, size)));
    }

    // 관리자: 해결 표시 (다시 나면 저절로 풀림)
    @PatchMapping("/api/v1/admin/client-errors/{id}")
    public ApiResponse<ClientErrorResponse> resolve(@PathVariable Long id, @Valid @RequestBody ClientErrorResolveRequest request) {
        return ApiResponse.ok(clientErrorService.resolve(id, request.resolved()));
    }
}
