package com.asmrblock.iap;

import com.asmrblock.common.ApiException;
import com.asmrblock.config.AppProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.PrivateKey;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 구글 플레이 결제 확인 (Google Play Developer API, purchases.products.get).
 * 서비스 계정 키(JSON)로 JWT를 만들어 접근 토큰을 받고 → 결제 토큰으로 주문을 조회 → purchaseState 0(결제 완료)만 인정.
 * 소모(consume)는 앱이 finishTransaction으로 함.
 * 환불 확인(V31): 무효화된 구매 목록(purchases.voidedpurchases.list, 최근 30일) — 서비스 계정에 "재무 데이터 보기" 권한이 있어야 함
 */
@Slf4j
@Component
class GooglePlayVerifier {

    private static final String SCOPE = "https://www.googleapis.com/auth/androidpublisher";
    private static final Duration TIMEOUT = Duration.ofSeconds(10);
    /** 무효화된 구매 목록을 몇 쪽까지 읽을지 (한 쪽 1000개) */
    private static final int MAX_VOIDED_PAGES = 20;

    /** 무효화된 구매 한 건 (환불·차지백·취소). orderId가 없을 수도 있음 */
    record Voided(String orderId, String purchaseToken) {
    }

    private final AppProperties.Iap.Google config;
    private final JsonMapper jsonMapper;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(TIMEOUT).build();

    private String accessToken;
    private Instant accessTokenUntil = Instant.EPOCH;

    GooglePlayVerifier(AppProperties properties, JsonMapper jsonMapper) {
        this.config = properties.iap() == null ? null : properties.iap().google();
        this.jsonMapper = jsonMapper;
    }

    boolean configured() {
        return config != null && config.configured();
    }

    StoreReceipt verify(String productId, String purchaseToken) {
        if (purchaseToken == null || purchaseToken.isBlank()) {
            throw ApiException.badRequest("결제 토큰이 비어 있어요.");
        }
        String url = trimSlash(config.apiBaseUrl()) + "/androidpublisher/v3/applications/" + enc(config.packageName())
                + "/purchases/products/" + enc(productId) + "/tokens/" + enc(purchaseToken);
        HttpResponse<String> response = send(HttpRequest.newBuilder(URI.create(url))
                .timeout(TIMEOUT).header("Authorization", "Bearer " + accessToken()).GET().build());
        if (response.statusCode() == 400 || response.statusCode() == 404 || response.statusCode() == 410) {
            throw ApiException.badRequest("결제를 확인하지 못했어요. 결제 정보가 맞지 않아요.");
        }
        if (response.statusCode() != 200) {
            log.warn("구글 플레이 결제 확인 실패: {} {}", response.statusCode(), abbreviate(response.body()));
            throw storeDown();
        }
        JsonNode purchase = jsonMapper.readTree(response.body());
        // 0 결제 완료 · 1 취소 · 2 대기(편의점 결제 등)
        if (purchase.path("purchaseState").asInt(-1) != 0) {
            throw ApiException.badRequest("아직 끝나지 않았거나 취소된 결제예요.");
        }
        String orderId = purchase.path("orderId").asString("");
        String externalId = "google:" + (orderId.isBlank() ? purchaseToken : orderId);
        boolean test = purchase.has("purchaseType") && purchase.path("purchaseType").asInt(-1) == 0;
        return new StoreReceipt(externalId, productId, test);
    }

    /** 최근 30일 동안 무효화된(환불·차지백·취소된) 일회성 구매 전부 */
    List<Voided> voidedPurchases() {
        List<Voided> all = new ArrayList<>();
        String base = trimSlash(config.apiBaseUrl()) + "/androidpublisher/v3/applications/" + enc(config.packageName())
                + "/purchases/voidedpurchases?maxResults=1000";
        String pageToken = "";
        for (int page = 0; page < MAX_VOIDED_PAGES; page++) {
            String url = pageToken.isBlank() ? base : base + "&token=" + enc(pageToken);
            HttpResponse<String> response = send(HttpRequest.newBuilder(URI.create(url))
                    .timeout(TIMEOUT).header("Authorization", "Bearer " + accessToken()).GET().build());
            if (response.statusCode() != 200) {
                log.warn("구글 플레이 환불 목록 받기 실패: {} {}", response.statusCode(), abbreviate(response.body()));
                throw storeDown();
            }
            JsonNode body = jsonMapper.readTree(response.body());
            for (JsonNode v : body.path("voidedPurchases")) {
                all.add(new Voided(v.path("orderId").asString(""), v.path("purchaseToken").asString("")));
            }
            pageToken = body.path("tokenPagination").path("nextPageToken").asString("");
            if (pageToken.isBlank()) {
                break;
            }
        }
        return all;
    }

    /** 접근 토큰 (만료 1분 전까지 다시 씀) */
    private synchronized String accessToken() {
        if (accessToken != null && Instant.now().isBefore(accessTokenUntil)) {
            return accessToken;
        }
        try {
            JsonNode account = jsonMapper.readTree(Files.readString(Path.of(config.serviceAccountFile())));
            PrivateKey key = StoreKeys.privateKey(account.path("private_key").asString(""), "RSA");
            long now = Instant.now().getEpochSecond();
            Map<String, Object> claims = new LinkedHashMap<>();
            claims.put("iss", account.path("client_email").asString(""));
            claims.put("scope", SCOPE);
            claims.put("aud", config.tokenUrl());
            claims.put("iat", now);
            claims.put("exp", now + 3600);
            String assertion = StoreKeys.sign("{\"alg\":\"RS256\",\"typ\":\"JWT\"}", jsonMapper.writeValueAsString(claims), key);
            String form = "grant_type=" + enc("urn:ietf:params:oauth:grant-type:jwt-bearer") + "&assertion=" + enc(assertion);
            HttpResponse<String> response = send(HttpRequest.newBuilder(URI.create(config.tokenUrl()))
                    .timeout(TIMEOUT).header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString(form)).build());
            if (response.statusCode() != 200) {
                log.warn("구글 접근 토큰 받기 실패: {} {}", response.statusCode(), abbreviate(response.body()));
                throw storeDown();
            }
            JsonNode body = jsonMapper.readTree(response.body());
            accessToken = body.path("access_token").asString("");
            accessTokenUntil = Instant.now().plusSeconds(Math.max(60, body.path("expires_in").asLong(3600)) - 60);
            return accessToken;
        } catch (ApiException e) {
            throw e;
        } catch (Exception e) {
            log.warn("구글 서비스 계정 키를 읽지 못했어요: {}", e.toString());
            throw storeDown();
        }
    }

    private HttpResponse<String> send(HttpRequest request) {
        try {
            return http.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw storeDown();
        } catch (Exception e) {
            log.warn("구글 플레이 서버에 닿지 못했어요: {}", e.toString());
            throw storeDown();
        }
    }

    static ApiException storeDown() {
        return new ApiException(HttpStatus.BAD_GATEWAY, "STORE_UNAVAILABLE", "스토어 결제를 확인하지 못했어요. 잠시 뒤에 다시 해 주세요.");
    }

    private static String enc(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8).replace("+", "%20");
    }

    static String trimSlash(String url) {
        return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }

    static String abbreviate(String s) {
        return s == null ? "" : s.length() > 300 ? s.substring(0, 300) + "…" : s;
    }
}
