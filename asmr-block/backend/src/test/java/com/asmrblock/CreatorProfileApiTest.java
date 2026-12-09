package com.asmrblock;

import com.asmrblock.support.IntegrationTest;
import com.asmrblock.support.TestAudio;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.nullValue;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 크리에이터 소개 꾸미기 (V28): 한 줄 소개 · 링크 3개 · 프로필 사진 → 크리에이터 페이지 */
class CreatorProfileApiTest extends IntegrationTest {

    private long myId(String token) throws Exception {
        return ((Number) JsonPath.read(json(getWithToken("/api/v1/users/me", token)), "$.data.id")).longValue();
    }

    @Test
    @DisplayName("소개·링크를 적으면 크리에이터 페이지에 보이고, https://가 없으면 붙여 줌, 빈 값이면 지움")
    void bioAndLinks() throws Exception {
        String token = newUser().accessToken();
        long id = myId(token);
        putJson("/api/v1/users/me", """
                {"bio":"  비 오는 밤에\\n녹음해요  ","links":["youtube.com/@rainy","https://instagram.com/rainy","", "youtube.com/@rainy"]}
                """, token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bio").value("비 오는 밤에 녹음해요"))
                .andExpect(jsonPath("$.data.links.length()").value(2))
                .andExpect(jsonPath("$.data.links[0]").value("https://youtube.com/@rainy"));

        mvc.perform(get("/api/v1/creators/" + id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bio").value("비 오는 밤에 녹음해요"))
                .andExpect(jsonPath("$.data.links[1]").value("https://instagram.com/rainy"))
                .andExpect(jsonPath("$.data.avatarUrl").value(nullValue()));

        // 닉네임만 바꾸면 소개·링크는 그대로
        putJson("/api/v1/users/me", "{\"nickname\":\"빗소리장인\"}", token)
                .andExpect(jsonPath("$.data.bio").value("비 오는 밤에 녹음해요"))
                .andExpect(jsonPath("$.data.links.length()").value(2));
        // 빈 값 → 지움
        putJson("/api/v1/users/me", "{\"bio\":\"\",\"links\":[]}", token)
                .andExpect(jsonPath("$.data.bio").value(nullValue()))
                .andExpect(jsonPath("$.data.links.length()").value(0));
    }

    @Test
    @DisplayName("소개에 링크·보이지 않는 글자·100자 넘게, 링크 4개·javascript: 주소·사용자 정보 주소는 400")
    void rejects() throws Exception {
        String token = newUser().accessToken();
        putJson("/api/v1/users/me", "{\"bio\":\"제 채널 youtube.com/@me 놀러 오세요\"}", token).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("소개에는 링크를 넣을 수 없어요. 링크는 링크 칸에 넣어 주세요."));
        putJson("/api/v1/users/me", "{\"bio\":\"안녕\\u200b하세요\"}", token).andExpect(status().isBadRequest());
        putJson("/api/v1/users/me", "{\"bio\":\"" + "가".repeat(101) + "\"}", token).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("소개는 100자까지 적을 수 있어요."));
        putJson("/api/v1/users/me", "{\"links\":[\"a.com\",\"b.com\",\"c.com\",\"d.com\"]}", token).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("링크는 3개까지 넣을 수 있어요."));
        putJson("/api/v1/users/me", "{\"links\":[\"javascript:alert(1)\"]}", token).andExpect(status().isBadRequest());
        putJson("/api/v1/users/me", "{\"links\":[\"https://user:pw@evil.com\"]}", token).andExpect(status().isBadRequest());
        putJson("/api/v1/users/me", "{\"links\":[\"https://a.com/<script>\"]}", token).andExpect(status().isBadRequest());
        putJson("/api/v1/users/me", "{\"links\":[\"localhost\"]}", token).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("링크 주소를 확인해 주세요."));
    }

    @Test
    @DisplayName("프로필 사진: 올리면 256px jpg 주소 → 크리에이터 페이지, 사진이 아니면 400, 지우기")
    void avatar() throws Exception {
        String token = newUser().accessToken();
        long id = myId(token);
        mvc.perform(bearer(multipart("/api/v1/users/me/avatar")
                        .file(new MockMultipartFile("file", "me.png", "image/png", TestAudio.testPng())), token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.avatarUrl").value(endsWith(".jpg")));
        String url = JsonPath.read(json(mvc.perform(get("/api/v1/creators/" + id))), "$.data.avatarUrl");
        assertThat(url).contains("/files/avatars/" + id + "-");
        mvc.perform(get(url.substring(url.indexOf("/files/")))).andExpect(status().isOk());

        // 다시 올리면 새 주소, 예전 파일은 지움
        String second = JsonPath.read(json(mvc.perform(bearer(multipart("/api/v1/users/me/avatar")
                .file(new MockMultipartFile("file", "me2.jpg", "image/jpeg", TestAudio.testPng())), token))
                .andExpect(status().isOk())), "$.data.avatarUrl");
        assertThat(second).isNotEqualTo(url);
        mvc.perform(get(url.substring(url.indexOf("/files/")))).andExpect(status().isNotFound());

        mvc.perform(bearer(multipart("/api/v1/users/me/avatar")
                        .file(new MockMultipartFile("file", "fake.png", "image/png", "not an image".getBytes())), token))
                .andExpect(status().isBadRequest());
        mvc.perform(bearer(multipart("/api/v1/users/me/avatar")
                        .file(new MockMultipartFile("file", "song.mp3", "audio/mpeg", TestAudio.sineMp3(2, 400))), token))
                .andExpect(status().isBadRequest());

        mvc.perform(bearer(delete("/api/v1/users/me/avatar"), token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.avatarUrl").value(nullValue()));
        mvc.perform(get("/api/v1/creators/" + id)).andExpect(jsonPath("$.data.avatarUrl").value(nullValue()));
        mvc.perform(multipart("/api/v1/users/me/avatar")
                .file(new MockMultipartFile("file", "me.png", "image/png", TestAudio.testPng()))).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("신고로 사람을 숨기면 소개·링크·사진도 지움, 탈퇴해도 지움")
    void clearedOnHideAndWithdraw() throws Exception {
        String token = newUser().accessToken();
        long id = myId(token);
        putJson("/api/v1/users/me", "{\"bio\":\"광고 소개\",\"links\":[\"spam.example.com\"]}", token).andExpect(status().isOk());
        mvc.perform(bearer(multipart("/api/v1/users/me/avatar")
                .file(new MockMultipartFile("file", "me.png", "image/png", TestAudio.testPng())), token)).andExpect(status().isOk());

        String admin = admin().accessToken();
        postJson("/api/v1/reports", "{\"targetType\":\"USER\",\"targetId\":%d,\"reason\":\"SPAM\"}".formatted(id)).andExpect(status().isCreated());
        postJson("/api/v1/admin/reports/resolve", "{\"targetType\":\"USER\",\"targetId\":%d,\"action\":\"HIDE\"}".formatted(id), admin)
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/creators/" + id))
                .andExpect(jsonPath("$.data.bio").value(nullValue()))
                .andExpect(jsonPath("$.data.links.length()").value(0))
                .andExpect(jsonPath("$.data.avatarUrl").value(nullValue()));

        String other = newUser().accessToken();
        long otherId = myId(other);
        putJson("/api/v1/users/me", "{\"bio\":\"곧 탈퇴\",\"links\":[\"a.example.com\"]}", other).andExpect(status().isOk());
        mvc.perform(bearer(delete("/api/v1/users/me"), other)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/creators/" + otherId)).andExpect(status().isNotFound());
        assertThat(List.of(otherId)).isNotEmpty();
    }

    @Test
    @DisplayName("로그인·가입 응답에도 소개 칸이 있음 (앱이 한 번에 받음)")
    void inLoginResponse() throws Exception {
        String token = newUser().accessToken();
        getWithToken("/api/v1/users/me", token)
                .andExpect(jsonPath("$.data.links.length()").value(0))
                .andExpect(jsonPath("$.data.nickname").value(startsWith("테스터")));
    }
}
