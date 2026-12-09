package com.asmrblock.clienterror;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public final class ClientErrorDtos {

    private ClientErrorDtos() {
    }

    /**
     * 웹·앱이 보내는 오류. kind: error(그냥 오류) · promise(처리 안 된 비동기 오류) · render(화면 그리다 멈춤) · native(앱 전체 오류)
     * 긴 글은 서버가 잘라서 저장 (그래서 크기 제한은 넉넉하게)
     */
    public record ClientErrorRequest(
            @NotBlank @Pattern(regexp = "^(web|app)$", message = "client는 web 또는 app이에요.") String client,
            @Pattern(regexp = "^(error|promise|render|native)?$", message = "kind가 맞지 않아요.") String kind,
            @NotBlank @Size(max = 4000) String message,
            @Size(max = 20000) String stack,
            @Size(max = 1000) String page,
            @Size(max = 100) String appVersion,
            @Size(max = 200) String platform) {
    }

    /** 관리자: 오류 한 줄 (같은 오류 묶음). who = 마지막으로 겪은 사람 닉네임 (로그인 안 했으면 null) */
    public record ClientErrorResponse(Long id, String client, String kind, String message, String stack, String page,
                                      String appVersion, String platform, String userAgent, String who, int hits,
                                      boolean resolved, LocalDateTime firstSeenAt, LocalDateTime lastSeenAt) {
        public static ClientErrorResponse from(ClientError e) {
            return new ClientErrorResponse(e.getId(), e.getClient(), e.getKind(), e.getMessage(), e.getStack(), e.getPage(),
                    e.getAppVersion(), e.getPlatform(), e.getUserAgent(), e.getNickname(),
                    e.getHits() == null ? 0 : e.getHits(), Boolean.TRUE.equals(e.getIsResolved()),
                    e.getFirstSeenAt(), e.getLastSeenAt());
        }
    }

    /** 관리자: 해결 표시 */
    public record ClientErrorResolveRequest(@NotNull(message = "resolved는 필수예요.") Boolean resolved) {
    }
}
