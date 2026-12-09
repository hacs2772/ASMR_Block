package com.asmrblock.clienterror;

import com.asmrblock.clienterror.ClientErrorDtos.ClientErrorRequest;
import com.asmrblock.clienterror.ClientErrorDtos.ClientErrorResponse;
import com.asmrblock.common.ApiException;
import com.asmrblock.common.PageQuery;
import com.asmrblock.common.PageResponse;
import com.asmrblock.common.RateLimiter;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.HexFormat;
import java.util.List;
import java.util.regex.Pattern;

/**
 * 웹·앱 오류 기록 (V27, 베타 운영용). 로그인 없이도 받음.
 * 같은 오류는 한 줄로 묶어 hits만 늘림 → 화면이 계속 오류를 내도 표가 커지지 않음.
 * 브라우저 확장 프로그램·다른 사이트 스크립트에서 난 오류처럼 우리 코드와 상관없는 것은 버림.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ClientErrorService {

    static final int LIMIT = 30;                         // 접속 주소마다 WINDOW 동안 30번
    static final Duration WINDOW = Duration.ofMinutes(10);
    static final int MAX_ROWS = 2000;                     // 서로 다른 오류가 이만큼 쌓이면 새 오류는 받지 않음 (있던 오류는 계속 셈)
    static final int KEEP_DAYS = 30;

    /** 우리 코드와 상관없는 오류 (확장 프로그램, 다른 사이트 스크립트, 브라우저 자체 경고) */
    private static final List<String> NOISE = List.of(
            "chrome-extension://", "moz-extension://", "safari-extension://", "safari-web-extension://",
            "ResizeObserver loop");
    private static final Pattern NUMBERS = Pattern.compile("\\d+");
    private static final Pattern SPACES = Pattern.compile("\\s+");

    private final ClientErrorMapper clientErrorMapper;
    private final RateLimiter rateLimiter;

    /** @return 저장했으면 true (버린 오류·제한에 걸린 것은 false, 보낸 쪽에는 똑같이 "받았어요") */
    @Transactional
    public boolean record(Long userId, String clientIp, String userAgent, ClientErrorRequest request) {
        String message = clean(request.message(), 500);
        String stack = clean(request.stack(), 8000);
        if (message == null || isNoise(message, stack)) {
            return false;
        }
        rateLimiter.check("client-error:ip" + clientIp, LIMIT, WINDOW, "오류를 너무 자주 보냈어요.");
        String kind = request.kind() == null || request.kind().isBlank() ? "error" : request.kind();
        String fingerprint = fingerprint(request.client(), kind, message);
        if (clientErrorMapper.countAll() >= MAX_ROWS && !clientErrorMapper.exists(fingerprint)) {
            return false;
        }
        clientErrorMapper.upsert(ClientError.builder()
                .fingerprint(fingerprint)
                .client(request.client())
                .kind(kind)
                .message(message)
                .stack(stack)
                .page(clean(request.page(), 200))
                .appVersion(clean(request.appVersion(), 40))
                .platform(clean(request.platform(), 60))
                .userAgent(clean(userAgent, 300))
                .lastUserId(userId)
                .build());
        return true;
    }

    @Transactional(readOnly = true)
    public PageResponse<ClientErrorResponse> list(Boolean resolved, PageQuery page) {
        return PageResponse.of(clientErrorMapper.findAll(resolved, page.offset(), page.size()).stream()
                .map(ClientErrorResponse::from).toList(), page, clientErrorMapper.count(resolved));
    }

    @Transactional
    public ClientErrorResponse resolve(Long id, boolean resolved) {
        if (clientErrorMapper.findById(id) == null) {
            throw ApiException.notFound("오류 기록을 찾을 수 없어요.");
        }
        clientErrorMapper.updateResolved(id, resolved);
        return ClientErrorResponse.from(clientErrorMapper.findById(id));
    }

    /** 30일 동안 다시 안 난 오류는 지움 (매일 새벽 4시 55분, 한국 시간) */
    @Scheduled(cron = "0 55 4 * * *", zone = "Asia/Seoul")
    @Transactional
    public void purgeOld() {
        int deleted = clientErrorMapper.deleteNotSeenForDays(KEEP_DAYS);
        if (deleted > 0) {
            log.info("{}일 동안 다시 안 난 오류 기록 {}개를 지웠어요", KEEP_DAYS, deleted); // i18n-ok
        }
    }

    static boolean isNoise(String message, String stack) {
        if ("Script error.".equals(message) || "Script error".equals(message)) {
            return true;  // 다른 사이트 스크립트 (내용을 볼 수 없음)
        }
        String all = message + "\n" + (stack == null ? "" : stack);
        return NOISE.stream().anyMatch(all::contains);
    }

    /** 같은 오류 = 웹/앱 + 종류 + 오류 문장(숫자는 빼고: "id 12"와 "id 13"은 같은 오류) */
    static String fingerprint(String client, String kind, String message) {
        String key = client + "|" + kind + "|" + NUMBERS.matcher(message).replaceAll("#");
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(key.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** 앞뒤 공백을 다듬고(한 줄 글은 줄바꿈도 한 칸으로) 길면 자름. 비었으면 null */
    static String clean(String s, int max) {
        if (s == null) {
            return null;
        }
        String t = s.strip();
        if (max <= 500) {
            t = SPACES.matcher(t).replaceAll(" ");
        }
        if (t.isEmpty()) {
            return null;
        }
        return t.length() > max ? t.substring(0, max) : t;
    }
}
