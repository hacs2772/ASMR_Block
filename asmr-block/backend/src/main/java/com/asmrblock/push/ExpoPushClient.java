package com.asmrblock.push;

import com.asmrblock.config.AppProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Expo 푸시 서버로 보내기 (https://exp.host/--/api/v2/push/send, 한 번에 100개까지).
 * 돌아온 표(ticket)는 보낸 순서와 같음. 기기에서 앱을 지웠으면 DeviceNotRegistered
 */
@Slf4j
@Component
public class ExpoPushClient {

    static final int MAX_PER_REQUEST = 100;

    /** 보낸 결과 하나: ok, 또는 그 기기가 더는 없음(gone) */
    public record Ticket(boolean ok, boolean gone, String error) {
    }

    private final AppProperties.Push config;
    private final JsonMapper jsonMapper;
    private final HttpClient http;

    public ExpoPushClient(AppProperties properties, JsonMapper jsonMapper) {
        this.config = properties.push();
        this.jsonMapper = jsonMapper;
        this.http = HttpClient.newBuilder().connectTimeout(config.timeout()).build();
    }

    /** messages를 100개씩 나눠 보내고 표를 같은 순서로 돌려줌 (서버가 안 받으면 그 묶음은 전부 실패) */
    public List<Ticket> send(List<Map<String, Object>> messages) {
        List<Ticket> tickets = new ArrayList<>();
        for (int from = 0; from < messages.size(); from += MAX_PER_REQUEST) {
            List<Map<String, Object>> chunk = messages.subList(from, Math.min(messages.size(), from + MAX_PER_REQUEST));
            tickets.addAll(sendChunk(chunk));
        }
        return tickets;
    }

    private List<Ticket> sendChunk(List<Map<String, Object>> chunk) {
        try {
            HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(config.url()))
                    .timeout(config.timeout())
                    .header("Content-Type", "application/json")
                    .header("Accept", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(jsonMapper.writeValueAsString(chunk)));
            if (config.accessToken() != null && !config.accessToken().isBlank()) {
                request.header("Authorization", "Bearer " + config.accessToken());
            }
            HttpResponse<String> response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() / 100 != 2) {
                log.warn("휴대폰 알림을 보내지 못했어요: HTTP {} {}", response.statusCode(), cut(response.body()));
                return failed(chunk.size(), "HTTP " + response.statusCode());
            }
            JsonNode data = jsonMapper.readTree(response.body()).path("data");
            List<Ticket> tickets = new ArrayList<>();
            for (int i = 0; i < chunk.size(); i++) {
                JsonNode t = data.path(i);
                boolean ok = "ok".equals(t.path("status").asString(""));
                String error = t.path("details").path("error").asString(t.path("message").asString(null));
                tickets.add(new Ticket(ok, !ok && "DeviceNotRegistered".equals(t.path("details").path("error").asString("")), ok ? null : error));
            }
            return tickets;
        } catch (IOException e) {
            log.warn("휴대폰 알림을 보내지 못했어요: {}", e.getMessage());
            return failed(chunk.size(), e.getMessage());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return failed(chunk.size(), "interrupted");
        } catch (RuntimeException e) {
            log.warn("휴대폰 알림 응답을 읽지 못했어요: {}", e.getMessage());
            return failed(chunk.size(), e.getMessage());
        }
    }

    private static List<Ticket> failed(int size, String error) {
        List<Ticket> tickets = new ArrayList<>();
        for (int i = 0; i < size; i++) {
            tickets.add(new Ticket(false, false, error));
        }
        return tickets;
    }

    private static String cut(String body) {
        return body == null ? "" : body.length() > 300 ? body.substring(0, 300) : body;
    }
}
