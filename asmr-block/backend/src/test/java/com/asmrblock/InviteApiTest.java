package com.asmrblock;

import com.asmrblock.support.IntegrationTest;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 환영 코인 + 친구 초대 (V24): 첫 조합 환영 코인, 초대 코드 넣기 → 친구가 첫 조합을 만들면 두 사람 모두 코인 */
class InviteApiTest extends IntegrationTest {

    @Autowired
    JdbcTemplate jdbc;

    private long userIdOf(String token) throws Exception {
        return ((Number) JsonPath.read(json(getWithToken("/api/v1/users/me", token)), "$.data.id")).longValue();
    }

    private String codeOf(String token) throws Exception {
        return JsonPath.read(json(getWithToken("/api/v1/me/invite", token).andExpect(status().isOk())), "$.data.code");
    }

    private void makeCombo(String token) throws Exception {
        collect(token, 1);
        postJson("/api/v1/playlists", """
                {"title":"초대 확인 조합","main":{"items":[{"blockId":1}]}}
                """, token).andExpect(status().isCreated());
    }

    private int bonusOf(String token) throws Exception {
        return JsonPath.read(json(getWithToken("/api/v1/me/wallet", token)), "$.data.bonus");
    }

    @Test
    @DisplayName("처음 조합을 만들면 환영 코인 30개 (한 번만) + 내역 WELCOME + 알림")
    void welcomeCoins() throws Exception {
        String user = newUser().accessToken();
        getWithToken("/api/v1/me/invite", user)
                .andExpect(jsonPath("$.data.welcomeBonus").value(30))
                .andExpect(jsonPath("$.data.welcomeReceived").value(false));
        makeCombo(user);
        assertThat(bonusOf(user)).isEqualTo(30);
        makeCombo(user);
        assertThat(bonusOf(user)).isEqualTo(30);
        getWithToken("/api/v1/me/invite", user).andExpect(jsonPath("$.data.welcomeReceived").value(true));
        getWithToken("/api/v1/me/wallet/transactions", user)
                .andExpect(jsonPath("$.data.content.length()").value(1))
                .andExpect(jsonPath("$.data.content[0].type").value("WELCOME"))
                .andExpect(jsonPath("$.data.content[0].bonusAmount").value(30));
        String list = json(getWithToken("/api/v1/me/notifications", user));
        assertThat((List<String>) JsonPath.read(list, "$.data.content[?(@.type=='COIN_WELCOME')].message"))
                .containsExactly("조합을 만들어서 환영 코인 30개를 받았어요");
        assertThat((List<String>) JsonPath.read(list, "$.data.content[?(@.type=='COIN_WELCOME')].target.kind"))
                .containsExactly("COINS");
        assertThat((List<String>) JsonPath.read(json(getWithToken("/api/v1/me/notifications?lang=en", user)),
                "$.data.content[?(@.type=='COIN_WELCOME')].message")).containsExactly("You got 30 welcome coins for making a combo");
    }

    @Test
    @DisplayName("초대 코드 넣기 → 친구가 첫 조합을 만들면 두 사람 모두 30코인 + 알림, 링크 미리 보기")
    void inviteFlow() throws Exception {
        String inviter = newUser().accessToken();
        long inviterId = userIdOf(inviter);
        String code = codeOf(inviter);
        assertThat(code).matches("[A-Z2-9]{8}");
        assertThat(codeOf(inviter)).isEqualTo(code);

        // 로그인 없이 링크 미리 보기
        mvc.perform(get("/api/v1/invites/" + code.toLowerCase()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.code").value(code))
                .andExpect(jsonPath("$.data.nickname").value("테스터"))
                .andExpect(jsonPath("$.data.bonus").value(30));
        mvc.perform(get("/api/v1/invites/NOPE0000")).andExpect(status().isNotFound());

        String friend = newUser().accessToken();
        long friendId = userIdOf(friend);
        getWithToken("/api/v1/me/invite", friend).andExpect(jsonPath("$.data.canRedeem").value(true));
        String dashed = code.substring(0, 4).toLowerCase() + "-" + code.substring(4);
        postJson("/api/v1/me/invite/redeem", "{\"code\":\"%s\"}".formatted(dashed), friend)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("초대 코드를 넣었어요. 첫 조합을 만들면 두 분 모두 코인 30개를 받아요."))
                .andExpect(jsonPath("$.data.invitedBy.id").value(inviterId))
                .andExpect(jsonPath("$.data.invitedBy.nickname").value("테스터"))
                .andExpect(jsonPath("$.data.invitedBy.rewarded").value(false))
                .andExpect(jsonPath("$.data.canRedeem").value(false));
        getWithToken("/api/v1/me/invite", inviter)
                .andExpect(jsonPath("$.data.invited").value(1))
                .andExpect(jsonPath("$.data.rewarded").value(0));
        assertThat(bonusOf(inviter)).isZero();

        // 친구가 첫 조합 → 친구는 환영 30 + 초대 30, 초대한 사람은 초대 30
        makeCombo(friend);
        assertThat(bonusOf(friend)).isEqualTo(60);
        assertThat(bonusOf(inviter)).isEqualTo(30);
        makeCombo(friend);
        assertThat(bonusOf(inviter)).isEqualTo(30);
        getWithToken("/api/v1/me/invite", inviter).andExpect(jsonPath("$.data.rewarded").value(1));
        getWithToken("/api/v1/me/invite", friend).andExpect(jsonPath("$.data.invitedBy.rewarded").value(true));
        getWithToken("/api/v1/me/wallet/transactions", inviter)
                .andExpect(jsonPath("$.data.content[0].type").value("INVITE"))
                .andExpect(jsonPath("$.data.content[0].note").value("@테스터"));

        String inviterNotes = json(getWithToken("/api/v1/me/notifications", inviter));
        assertThat((List<String>) JsonPath.read(inviterNotes, "$.data.content[?(@.type=='COIN_INVITE_FRIEND')].message"))
                .containsExactly("@테스터님이 초대로 들어와서 코인 30개를 받았어요");
        String friendNotes = json(getWithToken("/api/v1/me/notifications", friend));
        assertThat((List<String>) JsonPath.read(friendNotes, "$.data.content[?(@.type=='COIN_INVITED')].message"))
                .containsExactly("@테스터님의 초대로 코인 30개를 받았어요");
        assertThat((List<String>) JsonPath.read(json(getWithToken("/api/v1/me/notifications?lang=en", inviter)),
                "$.data.content[?(@.type=='COIN_INVITE_FRIEND')].message"))
                .containsExactly("@테스터 joined with your invite. You got 30 coins");

        // 이미 조합이 있는 사람이 넣으면 바로 코인
        String late = newUser().accessToken();
        makeCombo(late);
        postJson("/api/v1/me/invite/redeem", "{\"code\":\"%s\"}".formatted(code), late)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("초대 코드를 넣었어요. 코인 30개를 받았어요."));
        assertThat(bonusOf(late)).isEqualTo(60);
        assertThat(bonusOf(inviter)).isEqualTo(60);
        assertThat(friendId).isNotEqualTo(inviterId);
    }

    @Test
    @DisplayName("내 코드·두 번·없는 코드·서로 초대·가입 7일 지남·로그인 없이는 안 됨")
    void redeemRules() throws Exception {
        String a = newUser().accessToken();
        String b = newUser().accessToken();
        String codeA = codeOf(a);
        String codeB = codeOf(b);
        postJson("/api/v1/me/invite/redeem", "{\"code\":\"%s\"}".formatted(codeA), a)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("내 초대 코드는 넣을 수 없어요. 친구에게 보내 주세요."));
        postJson("/api/v1/me/invite/redeem", "{\"code\":\"ZZZZ2222\"}", a)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.message").value("초대 코드를 찾을 수 없어요."));
        postJson("/api/v1/me/invite/redeem", "{\"code\":\"\"}", a).andExpect(status().isBadRequest());
        postJson("/api/v1/me/invite/redeem", "{\"code\":\"%s\"}".formatted(codeA)).andExpect(status().isUnauthorized());

        postJson("/api/v1/me/invite/redeem", "{\"code\":\"%s\"}".formatted(codeA), b).andExpect(status().isOk());
        postJson("/api/v1/me/invite/redeem", "{\"code\":\"%s\"}".formatted(codeA), b)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("초대 코드는 한 번만 넣을 수 있어요."));
        postJson("/api/v1/me/invite/redeem", "{\"code\":\"%s\"}".formatted(codeB), a)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("나를 초대한 친구의 코드는 넣을 수 없어요."));

        String old = newUser().accessToken();
        jdbc.update("UPDATE users SET created_at = NOW() - INTERVAL '8 days' WHERE id = ?", userIdOf(old));
        getWithToken("/api/v1/me/invite", old).andExpect(jsonPath("$.data.canRedeem").value(false));
        postJson("/api/v1/me/invite/redeem", "{\"code\":\"%s\"}".formatted(codeA), old)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("초대 코드는 가입하고 7일 안에만 넣을 수 있어요."));
        mvc.perform(bearer(post("/api/v1/me/invite/redeem?lang=en").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"%s\"}".formatted(codeA)), old))
                .andExpect(jsonPath("$.error.message").value("You can enter an invite code only within 7 days of signing up."));
    }

    @Test
    @DisplayName("초대한 사람은 10명까지만 코인을 받고, 그 뒤 친구는 그래도 받음")
    void inviterMax() throws Exception {
        String inviter = newUser().accessToken();
        long inviterId = userIdOf(inviter);
        String code = codeOf(inviter);
        // 이미 10명이 코인을 받은 것으로
        for (int i = 0; i < 10; i++) {
            long id = userIdOf(newUser().accessToken());
            jdbc.update("UPDATE users SET invited_by = ?, invite_rewarded_at = NOW() WHERE id = ?", inviterId, id);
        }
        String friend = newUser().accessToken();
        postJson("/api/v1/me/invite/redeem", "{\"code\":\"%s\"}".formatted(code), friend).andExpect(status().isOk());
        makeCombo(friend);
        assertThat(bonusOf(friend)).isEqualTo(60);
        assertThat(bonusOf(inviter)).isZero();
        getWithToken("/api/v1/me/invite", inviter)
                .andExpect(jsonPath("$.data.invited").value(11))
                .andExpect(jsonPath("$.data.rewarded").value(11))
                .andExpect(jsonPath("$.data.max").value(10));
    }
}
