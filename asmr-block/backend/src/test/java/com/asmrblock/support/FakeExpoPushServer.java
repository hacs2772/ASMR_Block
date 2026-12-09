package com.asmrblock.support;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 테스트용 가짜 Expo 푸시 서버 (POST /--/api/v2/push/send). 받은 본문은 requests()에.
 * 토큰에 "Gone"이 들어 있으면 DeviceNotRegistered(앱을 지운 기기), 나머지는 ok. 본문에 "BOOM"이 있으면 500
 */
public final class FakeExpoPushServer implements AutoCloseable {

    private static final Pattern TO = Pattern.compile("\"to\"\\s*:\\s*\"([^\"]+)\"");

    private final HttpServer server;
    private final List<String> requests = new CopyOnWriteArrayList<>();

    public FakeExpoPushServer() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", this::handle);
        server.setExecutor(Executors.newFixedThreadPool(2, r -> {
            Thread t = new Thread(r, "fake-expo");
            t.setDaemon(true);
            return t;
        }));
        server.start();
    }

    public String url() {
        return "http://127.0.0.1:" + server.getAddress().getPort() + "/--/api/v2/push/send";
    }

    public List<String> requests() {
        return requests;
    }

    /** 지금까지 받은 메시지 중 이 토큰으로 간 본문들 */
    public List<String> messagesTo(String token) {
        return requests.stream().flatMap(body -> splitMessages(body).stream()).filter(m -> m.contains("\"" + token + "\"")).toList();
    }

    private static List<String> splitMessages(String body) {
        // [{"to":…},{"to":…}] → 메시지마다 (중괄호 깊이로 나눔)
        List<String> out = new java.util.ArrayList<>();
        int depth = 0;
        int start = -1;
        for (int i = 0; i < body.length(); i++) {
            char c = body.charAt(i);
            if (c == '{') {
                if (depth++ == 0) start = i;
            } else if (c == '}') {
                if (--depth == 0) out.add(body.substring(start, i + 1));
            }
        }
        return out;
    }

    private void handle(HttpExchange ex) throws IOException {
        try (ex) {
            String body = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            if (!"POST".equals(ex.getRequestMethod()) || !ex.getRequestURI().getPath().equals("/--/api/v2/push/send")) {
                send(ex, 404, "{\"errors\":[{\"code\":\"NOT_FOUND\"}]}");
                return;
            }
            requests.add(body);
            if (body.contains("BOOM")) {
                send(ex, 500, "{\"errors\":[{\"code\":\"INTERNAL_SERVER_ERROR\"}]}");
                return;
            }
            StringBuilder data = new StringBuilder("[");
            Matcher m = TO.matcher(body);
            int i = 0;
            while (m.find()) {
                if (i++ > 0) data.append(',');
                data.append(m.group(1).contains("Gone")
                        ? "{\"status\":\"error\",\"message\":\"not registered\",\"details\":{\"error\":\"DeviceNotRegistered\"}}"
                        : "{\"status\":\"ok\",\"id\":\"ticket-" + i + "\"}");
            }
            send(ex, 200, "{\"data\":" + data.append(']') + "}");
        }
    }

    private static void send(HttpExchange ex, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().add("Content-Type", "application/json");
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(bytes);
        }
    }

    @Override
    public void close() {
        server.stop(0);
    }
}
