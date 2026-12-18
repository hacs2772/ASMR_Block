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
 * 환불 확인(V31): 무효화된 구매 목록(purchases.voidedpurchases.list, 최근 30일, 구독 갱신 주문도) — 서비스 계정에 "재무 데이터 보기" 권한이 있어야 함.
 * 코인 패스 구독(V32): purchases.subscriptionsv2.get으로 지금 상태·이번 기간 주문번호를 읽고, 서버가 "받았어요"(acknowledge)도 알림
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

    /**
     * 코인 패스 구독 상태 (V32). 없는 토큰·오래돼서 사라진 토큰이면 null, 다른 상품의 토큰이면 400, 스토어에 못 닿으면 502.
     * 상태 이름: https://developer.android.com/google/play/billing/subscriptions 의 SUBSCRIPTION_STATE_*
     */
    StoreSubscription subscription(String productId, String purchaseToken) {
        if (purchaseToken == null || purchaseToken.isBlank()) {
            throw ApiException.badRequest("결제 토큰이 비어 있어요.");
        }
        String url = trimSlash(config.apiBaseUrl()) + "/androidpublisher/v3/applications/" + enc(config.packageName())
                + "/purchases/subscriptionsv2/tokens/" + enc(purchaseToken);
        HttpResponse<String> response = send(HttpRequest.newBuilder(URI.create(url))
                .timeout(TIMEOUT).header("Authorization", "Bearer " + accessToken()).GET().build());
        if (response.statusCode() == 400 || response.statusCode() == 404 || response.statusCode() == 410) {
            return null;
        }
        if (response.statusCode() != 200) {
            log.warn("구글 플레이 구독 확인 실패: {} {}", response.statusCode(), abbreviate(response.body()));
            throw storeDown();
        }
        JsonNode sub = jsonMapper.readTree(response.body());
        JsonNode item = null;
        for (JsonNode line : sub.path("lineItems")) {
            if (productId.equals(line.path("productId").asString(""))) {
                item = line;
            }
        }
        if (item == null) {
            throw ApiException.badRequest("구독한 상품이 맞지 않아요.");
        }
        SubscriptionStatus status = switch (sub.path("subscriptionState").asString("")) {
            case "SUBSCRIPTION_STATE_ACTIVE" -> SubscriptionStatus.ACTIVE;
            case "SUBSCRIPTION_STATE_CANCELED" -> SubscriptionStatus.CANCELED;
            case "SUBSCRIPTION_STATE_IN_GRACE_PERIOD" -> SubscriptionStatus.GRACE;
            case "SUBSCRIPTION_STATE_ON_HOLD", "SUBSCRIPTION_STATE_PAUSED" -> SubscriptionStatus.ON_HOLD;
            case "SUBSCRIPTION_STATE_PENDING" -> SubscriptionStatus.PENDING;
            default -> SubscriptionStatus.EXPIRED;  // EXPIRED · PENDING_PURCHASE_CANCELED · 모르는 상태
        };
        Instant expires = null;
        try {
            String text = item.path("expiryTime").asString("");
            expires = text.isBlank() ? null : Instant.parse(text);
        } catch (Exception e) {
            log.warn("구글 구독 끝나는 때를 읽지 못했어요: {}", item.path("expiryTime"));
        }
        boolean autoRenew = item.path("autoRenewingPlan").path("autoRenewEnabled").asBoolean(false);
        String linked = sub.path("linkedPurchaseToken").asString("");
        return new StoreSubscription(purchaseToken, productId, sub.path("latestOrderId").asString(""), status, autoRenew, expires,
                sub.hasNonNull("testPurchase"), linked.isBlank() ? null : linked,
                "ACKNOWLEDGEMENT_STATE_PENDING".equals(sub.path("acknowledgementState").asString("")));
    }

    /**
     * 구글에 "구독을 받았어요"(acknowledge) 알림. 3일 안에 안 하면 구글이 저절로 환불함.
     * 앱도 결제를 마무리하면서 알리지만, 앱이 꺼져도 되게 서버가 먼저. 실패해도 멈추지 않음 (다음 확인 때 다시)
     */
    void acknowledge(String productId, String purchaseToken) {
        String url = trimSlash(config.apiBaseUrl()) + "/androidpublisher/v3/applications/" + enc(config.packageName())
                + "/purchases/subscriptions/" + enc(productId) + "/tokens/" + enc(purchaseToken) + ":acknowledge";
        try {
            HttpResponse<String> response = send(HttpRequest.newBuilder(URI.create(url))
                    .timeout(TIMEOUT).header("Authorization", "Bearer " + accessToken())
                    .header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString("{}")).build());
            if (response.statusCode() / 100 != 2) {
                log.warn("구글 구독 받음 알림 실패: {} {}", response.statusCode(), abbreviate(response.body()));
            }
        } catch (ApiException e) {
            log.warn("구글 구독 받음 알림 실패 (다음에 다시): {}", e.getMessage());
        }
    }

    /** 최근 30일 동안 무효화된(환불·차지백·취소된) 구매 전부 (type=1: 일회성 상품 + 구독 갱신 주문) */
    List<Voided> voidedPurchases() {
        List<Voided> all = new ArrayList<>();
        String base = trimSlash(config.apiBaseUrl()) + "/androidpublisher/v3/applications/" + enc(config.packageName())
                + "/purchases/voidedpurchases?maxResults=1000&type=1";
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
