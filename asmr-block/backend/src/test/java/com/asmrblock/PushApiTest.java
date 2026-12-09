package com.asmrblock;

import com.asmrblock.push.PushMapper;
import com.asmrblock.push.PushService;
import com.asmrblock.support.FakeExpoPushServer;
import com.asmrblock.support.IntegrationTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.io.IOException;
import java.io.UncheckedIOException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 휴대폰 푸시 알림 (V30): 기기 등록·해제, 새 알림 → 가짜 Expo 서버, 언어, 앱을 지운 기기 정리, 탈퇴 */
class PushApiTest extends IntegrationTest {

    private static final FakeExpoPushServer EXPO;

    static {
        try {
            EXPO = new FakeExpoPushServer();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @DynamicPropertySource
    static void push(DynamicPropertyRegistry registry) {
        registry.add("app.push.enabled", () -> true);
        registry.add("app.push.url", EXPO::url);
        // 저절로 보내기는 멀리 (테스트가 직접 sendPending을 부름)
        registry.add("app.push.interval", () -> "1h");
    }

    @Autowired
    PushService pushService;
    @Autowired
    PushMapper pushMapper;
    @Autowired
    JdbcTemplate jdbc;

    private static String token(String name) {
        return "ExponentPushToken[" + name + "xxxxxxxxxx]";
    }

    private void register(String access, String token) throws Exception {
        putJson("/api/v1/me/push-token", "{\"token\":\"%s\",\"platform\":\"android\"}".formatted(token), access)
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("기기를 등록하면 새 알림이 휴대폰으로 (한 번만, 받는 사람 언어로, 누르면 갈 곳 포함)")
    void sendsNewNotifications() throws Exception {
        pushService.sendPending(); // 앞서 쌓인 알림 비우기
        Tokens creator = newUser();
        String phone = token("Creator1");
        register(creator.accessToken(), phone);

        long blockId = uploadApprovedBlock(creator.accessToken(), 10, 440);
        assertThat(pushService.sendPending()).isEqualTo(1);
        var messages = EXPO.messagesTo(phone);
        assertThat(messages).hasSize(1);
        assertThat(messages.getFirst()).contains("\"title\":\"ASMR Block\"", "블록이 승인돼서", "\"kind\":\"BLOCK\"",
                "\"id\":" + blockId, "\"channelId\":\"alerts\"").doesNotContain("\"sound\"");

        // 다시 불러도 같은 알림은 또 안 감
        assertThat(pushService.sendPending()).isZero();
        assertThat(EXPO.messagesTo(phone)).hasSize(1);

        // 영어 계정이면 영어로, 기기가 둘이면 둘 다
        String tablet = token("Creator2");
        register(creator.accessToken(), tablet);
        putJson("/api/v1/users/me", "{\"language\":\"en\"}", creator.accessToken()).andExpect(status().isOk());
        uploadApprovedBlock(creator.accessToken(), 10, 550);
        assertThat(pushService.sendPending()).isEqualTo(2);
        assertThat(EXPO.messagesTo(tablet).getFirst()).contains("was approved and is now in the Block Shop");
        assertThat(EXPO.messagesTo(phone)).hasSize(2);

        // 기기가 없는 사람의 알림은 잡기만 하고 보내지 않음
        Tokens quiet = newUser();
        uploadApprovedBlock(quiet.accessToken(), 10, 660);
        int before = EXPO.requests().size();
        assertThat(pushService.sendPending()).isZero();
        assertThat(EXPO.requests()).hasSize(before);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM notification WHERE pushed_at IS NULL", Integer.class)).isZero();
    }

    @Test
    @DisplayName("앱을 지운 기기는 지우고, 같은 기기로 다른 계정이 켜면 옮겨 가고, 끄기·탈퇴하면 사라짐")
    void deviceLifecycle() throws Exception {
        pushService.sendPending();
        Tokens a = newUser();
        Tokens b = newUser();
        long aId = userIdOf(a);
        long bId = userIdOf(b);

        String gone = token("Gone1");
        register(a.accessToken(), gone);
        uploadApprovedBlock(a.accessToken(), 10, 440);
        assertThat(pushService.sendPending()).isZero();
        assertThat(pushMapper.countByUser(aId)).isZero();

        String shared = token("Shared1");
        register(a.accessToken(), shared);
        register(b.accessToken(), shared);
        assertThat(pushMapper.countByUser(aId)).isZero();
        assertThat(pushMapper.countByUser(bId)).isEqualTo(1);

        mvc.perform(bearer(delete("/api/v1/me/push-token").param("token", shared), b.accessToken())).andExpect(status().isOk());
        assertThat(pushMapper.countByUser(bId)).isZero();

        register(b.accessToken(), token("Again1"));
        mvc.perform(bearer(delete("/api/v1/users/me"), b.accessToken())).andExpect(status().isOk());
        assertThat(pushMapper.countByUser(bId)).isZero();
    }

    @Test
    @DisplayName("이상한 토큰·로그인 없이는 안 됨, 한 사람 기기는 10개까지")
    void validation() throws Exception {
        Tokens user = newUser();
        putJson("/api/v1/me/push-token", "{\"token\":\"hello\"}", user.accessToken()).andExpect(status().isBadRequest());
        putJson("/api/v1/me/push-token", "{\"token\":\"%s\",\"platform\":\"web\"}".formatted(token("Ok1")), user.accessToken())
                .andExpect(status().isBadRequest());
        mvc.perform(put("/api/v1/me/push-token").contentType("application/json").content("{\"token\":\"%s\"}".formatted(token("Ok2"))))
                .andExpect(status().isUnauthorized());
        for (int i = 0; i < 12; i++) {
            register(user.accessToken(), token("Many" + i));
        }
        assertThat(pushMapper.countByUser(userIdOf(user))).isEqualTo(10);
    }

    private long userIdOf(Tokens tokens) throws Exception {
        return ((Number) com.jayway.jsonpath.JsonPath.read(json(getWithToken("/api/v1/users/me", tokens.accessToken())), "$.data.id")).longValue();
    }
}
