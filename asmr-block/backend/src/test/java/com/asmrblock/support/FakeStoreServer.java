package com.asmrblock.support;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.ECGenParameterSpec;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * 테스트용 가짜 스토어 서버 하나로 구글 플레이 + 애플 App Store 둘 다 흉내냄.
 * <ul>
 *   <li>POST /google/token: 서비스 계정 JWT(RS256) 서명을 진짜로 확인하고 접근 토큰을 줌</li>
 *   <li>GET /google/androidpublisher/v3/applications/{pkg}/purchases/products/{id}/tokens/{token}: googlePurchases에 넣은 결제</li>
 *   <li>GET /google/androidpublisher/v3/applications/{pkg}/purchases/voidedpurchases: googleVoided에 넣은 무효화된 구매 (한 쪽 2개씩 넘겨 쪽 넘기기도 검사)</li>
 *   <li>GET /google/…/purchases/subscriptionsv2/tokens/{token}: googleSubscriptions에 넣은 코인 패스 구독 (V32)</li>
 *   <li>POST /google/…/purchases/subscriptions/{id}/tokens/{token}:acknowledge: googleAcks에 토큰을 적음</li>
 *   <li>GET /apple/inApps/v1/transactions/{id} · /apple-sandbox/…: ES256 토큰 서명·aud·bid를 확인하고 appleTransactions에 넣은 거래</li>
 *   <li>GET /apple/inApps/v1/subscriptions/{처음 거래번호} · /apple-sandbox/…: appleSubscriptions에 넣은 구독 상태 (appleSubscription으로 만듦)</li>
 * </ul>
 * 키는 만들 때 새로 만들어 임시 파일로 (googleKeyFile · appleKeyFile)
 */
public final class FakeStoreServer implements AutoCloseable {

    public static final String PACKAGE = "com.asmrblock.app";
    public static final String ACCESS_TOKEN = "ya29.fake-access";

    private final HttpServer server;
    private final KeyPair google;
    private final KeyPair apple;
    private final Path googleKeyFile;
    private final Path appleKeyFile;
    /** 결제 토큰 → 구글이 돌려줄 JSON */
    public final Map<String, String> googlePurchases = new ConcurrentHashMap<>();
    /** 거래 번호 → 애플 거래 내용(JSON), sandbox면 샌드박스에만 */
    public final Map<String, String> appleTransactions = new ConcurrentHashMap<>();
    public final Map<String, String> appleSandboxTransactions = new ConcurrentHashMap<>();
    public final AtomicInteger tokenRequests = new AtomicInteger();
    /** 구글 무효화된 구매 목록에 나올 것 (JSON 객체 하나씩) */
    public final List<String> googleVoided = new CopyOnWriteArrayList<>();
    /** 애플 거래 조회 횟수 (가짜 알림이면 애플에 묻지도 않는지) */
    public final AtomicInteger appleLookups = new AtomicInteger();
    /** true면 구글 무효화 목록이 500 */
    public volatile boolean googleVoidedDown;
    /** 구독 결제 토큰 → 구글 subscriptionsv2 JSON ("BOOM"이면 500) */
    public final Map<String, String> googleSubscriptions = new ConcurrentHashMap<>();
    /** 구글에 "받았어요"(acknowledge)를 보낸 구독 결제 토큰 */
    public final List<String> googleAcks = new CopyOnWriteArrayList<>();
    /** 처음 거래번호 → 애플 구독 상태 응답 JSON (appleSubscription), sandbox면 샌드박스에만 */
    public final Map<String, String> appleSubscriptions = new ConcurrentHashMap<>();
    public final Map<String, String> appleSandboxSubscriptions = new ConcurrentHashMap<>();

    public FakeStoreServer() throws Exception {
        KeyPairGenerator rsa = KeyPairGenerator.getInstance("RSA");
        rsa.initialize(2048);
        google = rsa.generateKeyPair();
        KeyPairGenerator ec = KeyPairGenerator.getInstance("EC");
        ec.initialize(new ECGenParameterSpec("secp256r1"));
        apple = ec.generateKeyPair();

        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", this::handle);
        server.setExecutor(Executors.newFixedThreadPool(2, r -> {
            Thread t = new Thread(r, "fake-store");
            t.setDaemon(true);
            return t;
        }));
        server.start();

        googleKeyFile = Files.createTempFile("google-sa", ".json");
        Files.writeString(googleKeyFile, """
                {"type":"service_account","client_email":"iap@fake.iam.gserviceaccount.com","private_key":"%s","token_uri":"%s"}
                """.formatted(pem(google.getPrivate().getEncoded()).replace("\n", "\\n"), tokenUrl()));
        appleKeyFile = Files.createTempFile("apple-key", ".p8");
        Files.writeString(appleKeyFile, pem(apple.getPrivate().getEncoded()));
    }

    private static String pem(byte[] der) {
        return "-----BEGIN PRIVATE KEY-----\n" + Base64.getMimeEncoder(64, "\n".getBytes()).encodeToString(der) + "\n-----END PRIVATE KEY-----\n";
    }

    public String base() {
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    public String tokenUrl() {
        return base() + "/google/token";
    }

    public String googleApi() {
        return base() + "/google";
    }

    public String appleApi() {
        return base() + "/apple";
    }

    public String appleSandboxApi() {
        return base() + "/apple-sandbox";
    }

    public Path googleKeyFile() {
        return googleKeyFile;
    }

    public Path appleKeyFile() {
        return appleKeyFile;
    }

    /** 애플 응답·알림 모양: JWS (서명 부분은 가짜) */
    public static String signed(String json) {
        Base64.Encoder url = Base64.getUrlEncoder().withoutPadding();
        return url.encodeToString("{\"alg\":\"ES256\",\"x5c\":[]}".getBytes(StandardCharsets.UTF_8)) + "."
                + url.encodeToString(json.getBytes(StandardCharsets.UTF_8)) + ".c2ln";
    }

    /**
     * 애플 GET /inApps/v1/subscriptions/{id} 응답 모양. status: 1 갱신 중 · 2 끝남 · 3 결제 재시도 · 4 유예 · 5 취소,
     * transaction = 가장 최근 거래 JSON, autoRenew = 다음 달 갱신 켜짐
     */
    public static String appleSubscription(String originalTransactionId, int status, String transaction, boolean autoRenew) {
        String renewal = "{\"originalTransactionId\":\"%s\",\"autoRenewStatus\":%d}".formatted(originalTransactionId, autoRenew ? 1 : 0);
        return ("{\"environment\":\"Production\",\"bundleId\":\"%s\",\"data\":[{\"subscriptionGroupIdentifier\":\"2100\",\"lastTransactions\":["
                + "{\"originalTransactionId\":\"%s\",\"status\":%d,\"signedTransactionInfo\":\"%s\",\"signedRenewalInfo\":\"%s\"}]}]}")
                .formatted(PACKAGE, originalTransactionId, status, signed(transaction), signed(renewal));
    }

    private boolean appleAuthorized(String auth) {
        String jwt = auth == null ? "" : auth.replace("Bearer ", "");
        String claims = claims(jwt);
        return verify(jwt, apple.getPublic(), "SHA256withECDSAinP1363Format")
                && claims.contains("\"aud\":\"appstoreconnect-v1\"") && claims.contains("\"bid\":\"" + PACKAGE + "\"");
    }

    private void handle(HttpExchange ex) throws IOException {
        try (ex) {
            String path = ex.getRequestURI().getRawPath();
            if (path.equals("/google/token") && "POST".equals(ex.getRequestMethod())) {
                tokenRequests.incrementAndGet();
                String form = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
                String assertion = URLDecoder.decode(form.replaceAll(".*assertion=([^&]*).*", "$1"), StandardCharsets.UTF_8);
                if (!form.contains("grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer")
                        || !verify(assertion, google.getPublic(), "SHA256withRSA")
                        || !claims(assertion).contains("\"scope\":\"https://www.googleapis.com/auth/androidpublisher\"")) {
                    reply(ex, 401, "{\"error\":\"invalid_grant\"}");
                    return;
                }
                reply(ex, 200, "{\"access_token\":\"" + ACCESS_TOKEN + "\",\"expires_in\":3599,\"token_type\":\"Bearer\"}");
                return;
            }
            String auth = ex.getRequestHeaders().getFirst("Authorization");
            if (path.equals("/google/androidpublisher/v3/applications/" + PACKAGE + "/purchases/voidedpurchases")) {
                if (!("Bearer " + ACCESS_TOKEN).equals(auth)) {
                    reply(ex, 401, "{}");
                    return;
                }
                if (googleVoidedDown) {
                    reply(ex, 500, "{}");
                    return;
                }
                String query = ex.getRequestURI().getRawQuery() == null ? "" : ex.getRequestURI().getRawQuery();
                int start = query.matches(".*token=\\d+.*") ? Integer.parseInt(query.replaceAll(".*token=(\\d+).*", "$1")) : 0;
                int end = Math.min(start + 2, googleVoided.size());
                String items = String.join(",", googleVoided.subList(Math.min(start, end), end));
                String next = end < googleVoided.size() ? ",\"tokenPagination\":{\"nextPageToken\":\"" + end + "\"}" : "";
                reply(ex, 200, "{\"voidedPurchases\":[" + items + "]" + next + "}");
                return;
            }
            String subsPrefix = "/google/androidpublisher/v3/applications/" + PACKAGE + "/purchases/subscriptionsv2/tokens/";
            if (path.startsWith(subsPrefix) && "GET".equals(ex.getRequestMethod())) {
                if (!("Bearer " + ACCESS_TOKEN).equals(auth)) {
                    reply(ex, 401, "{}");
                    return;
                }
                String token = URLDecoder.decode(path.substring(subsPrefix.length()), StandardCharsets.UTF_8);
                String sub = googleSubscriptions.get(token);
                if (sub == null) {
                    reply(ex, 404, "{\"error\":{\"code\":404}}");
                } else if (sub.equals("BOOM")) {
                    reply(ex, 500, "{}");
                } else {
                    reply(ex, 200, sub);
                }
                return;
            }
            String ackPrefix = "/google/androidpublisher/v3/applications/" + PACKAGE + "/purchases/subscriptions/";
            if (path.startsWith(ackPrefix) && path.endsWith(":acknowledge") && "POST".equals(ex.getRequestMethod())) {
                if (!("Bearer " + ACCESS_TOKEN).equals(auth)) {
                    reply(ex, 401, "{}");
                    return;
                }
                String rest = path.substring(ackPrefix.length(), path.length() - ":acknowledge".length());
                googleAcks.add(URLDecoder.decode(rest.substring(rest.lastIndexOf('/') + 1), StandardCharsets.UTF_8));
                reply(ex, 200, "{}");
                return;
            }
            boolean sandboxSubs = path.startsWith("/apple-sandbox/inApps/v1/subscriptions/");
            if (sandboxSubs || path.startsWith("/apple/inApps/v1/subscriptions/")) {
                if (!appleAuthorized(auth)) {
                    reply(ex, 401, "{}");
                    return;
                }
                appleLookups.incrementAndGet();
                String id = path.substring(path.lastIndexOf('/') + 1);
                String body = (sandboxSubs ? appleSandboxSubscriptions : appleSubscriptions).get(id);
                if (body == null) {
                    reply(ex, 404, "{\"errorCode\":4040005}");
                } else {
                    reply(ex, 200, body);
                }
                return;
            }
            String prefix = "/google/androidpublisher/v3/applications/" + PACKAGE + "/purchases/products/";
            if (path.startsWith(prefix)) {
                if (!("Bearer " + ACCESS_TOKEN).equals(auth)) {
                    reply(ex, 401, "{}");
                    return;
                }
                String[] rest = path.substring(prefix.length()).split("/");
                String token = URLDecoder.decode(rest[rest.length - 1], StandardCharsets.UTF_8);
                String purchase = googlePurchases.get(token);
                if (purchase == null) {
                    reply(ex, 404, "{\"error\":{\"code\":404}}");
                } else if (purchase.equals("BOOM")) {
                    reply(ex, 500, "{}");
                } else {
                    reply(ex, 200, purchase);
                }
                return;
            }
            boolean sandbox = path.startsWith("/apple-sandbox/inApps/v1/transactions/");
            if (sandbox || path.startsWith("/apple/inApps/v1/transactions/")) {
                if (!appleAuthorized(auth)) {
                    reply(ex, 401, "{}");
                    return;
                }
                appleLookups.incrementAndGet();
                String id = path.substring(path.lastIndexOf('/') + 1);
                String info = (sandbox ? appleSandboxTransactions : appleTransactions).get(id);
                if (info == null) {
                    reply(ex, 404, "{\"errorCode\":4040010}");
                } else {
                    reply(ex, 200, "{\"signedTransactionInfo\":\"" + signed(info) + "\"}");
                }
                return;
            }
            reply(ex, 404, "{}");
        }
    }

    private static String claims(String jwt) {
        String[] parts = jwt.split("\\.");
        if (parts.length != 3) return "";
        return new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8);
    }

    private static boolean verify(String jwt, PublicKey key, String algorithm) {
        try {
            String[] parts = jwt.split("\\.");
            if (parts.length != 3) return false;
            Signature s = Signature.getInstance(algorithm);
            s.initVerify(key);
            s.update((parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII));
            return s.verify(Base64.getUrlDecoder().decode(parts[2]));
        } catch (Exception e) {
            return false;
        }
    }

    private static void reply(HttpExchange ex, int status, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "application/json");
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream out = ex.getResponseBody()) {
            out.write(bytes);
        }
    }

    @Override
    public void close() {
        server.stop(0);
    }
}
