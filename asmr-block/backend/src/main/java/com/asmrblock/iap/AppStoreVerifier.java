package com.asmrblock.iap;

import com.asmrblock.common.ApiException;
import com.asmrblock.config.AppProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.PrivateKey;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * 애플 결제 확인 (App Store Server API, Get Transaction Info).
 * 앱 내 구입 키(.p8)로 ES256 JWT를 만들어 거래 번호를 조회 → 실제 서버에 없으면 샌드박스(테스트 결제)에서 다시.
 * 애플 서버에서 직접 받은 거래라 내용(signedTransactionInfo의 가운데)을 그대로 믿고, 번들 id·상품 id·환불 여부를 확인.
 * 환불 확인(V31)도 같은 조회로: 애플이 보낸 알림 내용은 믿지 않고 거래를 다시 읽어 revocationDate가 있는지 봄
 */
@Slf4j
@Component
class AppStoreVerifier {

    private static final Duration TIMEOUT = Duration.ofSeconds(10);
    private static final Pattern TRANSACTION_ID = Pattern.compile("^[0-9]{1,40}$");

    /** 애플 서버에서 읽은 거래 내용 + 샌드박스(테스트 결제)였는지 */
    private record Lookup(JsonNode info, boolean sandbox) {
    }

    private final AppProperties.Iap.Apple config;
    private final JsonMapper jsonMapper;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(TIMEOUT).build();

    AppStoreVerifier(AppProperties properties, JsonMapper jsonMapper) {
        this.config = properties.iap() == null ? null : properties.iap().apple();
        this.jsonMapper = jsonMapper;
    }

    boolean configured() {
        return config != null && config.configured();
    }

    StoreReceipt verify(String productId, String transactionId) {
        if (transactionId == null || transactionId.isBlank()) {
            throw ApiException.badRequest("거래 번호가 비어 있어요.");
        }
        Lookup found = lookup(transactionId);
        if (found == null) {
            throw ApiException.badRequest("결제를 확인하지 못했어요. 결제 정보가 맞지 않아요.");
        }
        JsonNode info = found.info();
        boolean sandbox = found.sandbox();
        if (!config.bundleId().equals(info.path("bundleId").asString(""))) {
            throw ApiException.badRequest("이 앱의 결제가 아니에요.");
        }
        if (!productId.equals(info.path("productId").asString(""))) {
            throw ApiException.badRequest("결제한 상품이 맞지 않아요.");
        }
        if (info.hasNonNull("revocationDate")) {
            throw ApiException.badRequest("환불된 결제예요.");
        }
        String id = info.path("transactionId").asString(transactionId);
        boolean test = sandbox || "Sandbox".equalsIgnoreCase(info.path("environment").asString(""));
        return new StoreReceipt("apple:" + id, productId, test);
    }

    /**
     * 환불 확인 (V31): 애플 서버에서 그 거래를 다시 읽어 이 앱의 거래이고 환불(revocationDate)됐는지.
     * 없는 거래·다른 앱의 거래면 false, 애플 서버에 못 닿으면 502 (알림을 나중에 다시 받음)
     */
    boolean revoked(String transactionId) {
        if (transactionId == null || !TRANSACTION_ID.matcher(transactionId).matches()) {
            return false;
        }
        Lookup found = lookup(transactionId);
        return found != null
                && config.bundleId().equals(found.info().path("bundleId").asString(""))
                && found.info().hasNonNull("revocationDate");
    }

    /** 거래 읽기: 실제 서버 → 없으면 샌드박스. 둘 다 없거나 잘못된 번호면 null */
    private Lookup lookup(String transactionId) {
        String token = bearer();
        boolean sandbox = false;
        HttpResponse<String> response = get(config.apiBaseUrl(), transactionId, token);
        if (response.statusCode() == 404) {
            sandbox = true;
            response = get(config.sandboxApiBaseUrl(), transactionId, token);
        }
        if (response.statusCode() == 400 || response.statusCode() == 404) {
            return null;
        }
        if (response.statusCode() != 200) {
            log.warn("App Store 결제 확인 실패: {} {}", response.statusCode(), GooglePlayVerifier.abbreviate(response.body()));
            throw GooglePlayVerifier.storeDown();
        }
        try {
            String signed = jsonMapper.readTree(response.body()).path("signedTransactionInfo").asString("");
            return new Lookup(jsonMapper.readTree(StoreKeys.payload(signed)), sandbox);
        } catch (Exception e) {
            log.warn("App Store 거래 내용을 읽지 못했어요: {}", e.toString());
            throw GooglePlayVerifier.storeDown();
        }
    }

    private HttpResponse<String> get(String baseUrl, String transactionId, String token) {
        try {
            HttpRequest request = HttpRequest.newBuilder(URI.create(GooglePlayVerifier.trimSlash(baseUrl) + "/inApps/v1/transactions/" + transactionId))
                    .timeout(TIMEOUT).header("Authorization", "Bearer " + token).GET().build();
            return http.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw GooglePlayVerifier.storeDown();
        } catch (Exception e) {
            log.warn("App Store 서버에 닿지 못했어요: {}", e.toString());
            throw GooglePlayVerifier.storeDown();
        }
    }

    /** App Store Server API 토큰 (5분짜리, 요청마다 새로) */
    private String bearer() {
        try {
            PrivateKey key = StoreKeys.privateKey(Files.readString(Path.of(config.privateKeyFile())), "EC");
            long now = Instant.now().getEpochSecond();
            Map<String, Object> header = new LinkedHashMap<>();
            header.put("alg", "ES256");
            header.put("kid", config.keyId());
            header.put("typ", "JWT");
            Map<String, Object> claims = new LinkedHashMap<>();
            claims.put("iss", config.issuerId());
            claims.put("iat", now);
            claims.put("exp", now + 300);
            claims.put("aud", "appstoreconnect-v1");
            claims.put("bid", config.bundleId());
            return StoreKeys.sign(jsonMapper.writeValueAsString(header), jsonMapper.writeValueAsString(claims), key);
        } catch (Exception e) {
            log.warn("App Store 키를 읽지 못했어요: {}", e.toString());
            throw GooglePlayVerifier.storeDown();
        }
    }
}
