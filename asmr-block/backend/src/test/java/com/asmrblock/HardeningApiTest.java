package com.asmrblock;

import com.asmrblock.support.IntegrationTest;
import com.asmrblock.support.TestAudio;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 보안 점검 2차: 유료 소리가 완성본으로 새지 않기, 입력값 다듬기(비밀번호·닉네임·프로필 주소·페이지 번호) */
class HardeningApiTest extends IntegrationTest {

    @Test
    @DisplayName("유료 블록이 든 남의 공개 조합: 안 산 사람·비로그인에게는 완성본 주소를 안 주고(LOCKED) 만들지도 않음, 사면 열림")
    void paidComboRenderIsLocked() throws Exception {
        String owner = newUser().accessToken();
        long paid = idOf(upload(owner, TestAudio.sineMp3(12, 735), "paid.mp3", "유료 잠금 톤", 20)
                .andExpect(status().isCreated()));
        patchJson("/api/v1/admin/blocks/" + paid + "/status", "{\"status\":\"APPROVED\"}", admin().accessToken())
                .andExpect(status().isOk());
        collect(owner, 1);
        long combo = idOf(postJson("/api/v1/playlists", """
                {"title":"유료 잠금 조합","isPublic":true,"main":{"items":[{"blockId":%d},{"blockId":1}]}}
                """.formatted(paid), owner).andExpect(status().isCreated()));

        // 만든 사람은 그대로 완성본을 만들고 들을 수 있음
        postJson("/api/v1/playlists/" + combo + "/render", "", owner)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value(not("LOCKED")));

        // 안 산 사람: 상세·상태·만들기 모두 LOCKED, 주소 없음
        String viewer = newUser().accessToken();
        getWithToken("/api/v1/playlists/" + combo, viewer)
                .andExpect(jsonPath("$.data.render.status").value("LOCKED"))
                .andExpect(jsonPath("$.data.render.fileUrl").value(nullValue()))
                .andExpect(jsonPath("$.data.collect.lockedCount").value(1));
        getWithToken("/api/v1/playlists/" + combo + "/render", viewer)
                .andExpect(jsonPath("$.data.status").value("LOCKED"));
        postJson("/api/v1/playlists/" + combo + "/render", "", viewer)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("LOCKED"))
                .andExpect(jsonPath("$.data.fileUrl").value(nullValue()));
        // 로그인 안 한 사람도
        mvc.perform(get("/api/v1/playlists/" + combo))
                .andExpect(jsonPath("$.data.render.status").value("LOCKED"));
        mvc.perform(get("/api/v1/playlists/" + combo + "/render"))
                .andExpect(jsonPath("$.data.status").value("LOCKED"));

        // 그 유료 블록을 사면 열림
        long viewerId = ((Number) JsonPath.read(json(getWithToken("/api/v1/users/me", viewer)), "$.data.id")).longValue();
        postJson("/api/v1/admin/coins/grant", "{\"userId\":%d,\"amount\":20,\"note\":\"잠금 테스트\"}".formatted(viewerId),
                admin().accessToken()).andExpect(status().isOk());
        mvc.perform(bearer(post("/api/v1/blocks/" + paid + "/purchase"), viewer)
                .contentType(org.springframework.http.MediaType.APPLICATION_JSON)).andExpect(status().isOk());
        getWithToken("/api/v1/playlists/" + combo + "/render", viewer)
                .andExpect(jsonPath("$.data.status").value(not("LOCKED")));

        // 무료 블록만 든 공개 조합은 누구나 (지금까지처럼)
        long free = idOf(postJson("/api/v1/playlists", """
                {"title":"무료 조합","isPublic":true,"main":{"items":[{"blockId":1}]}}
                """, owner).andExpect(status().isCreated()));
        mvc.perform(get("/api/v1/playlists/" + free + "/render"))
                .andExpect(jsonPath("$.data.status").value(not("LOCKED")));
    }

    @Test
    @DisplayName("너무 긴 비밀번호(BCrypt 72바이트 넘음): 가입은 500이 아니라 400 + 쉬운 안내, 로그인은 그냥 틀린 비밀번호")
    void longPassword() throws Exception {
        String korean = "가나다라마바사아자차카타파하".repeat(2); // 28자 = 84바이트
        postJson("/api/v1/auth/signup", "{\"email\":\"long-%s@test.com\",\"password\":\"%s\",\"nickname\":\"긴비번\"}"
                .formatted(UUID.randomUUID(), korean))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("비밀번호가 너무 길어요. 영문은 72자, 한글은 24자까지 쓸 수 있어요."));
        // 영문 64자(64바이트)는 그대로 됨
        postJson("/api/v1/auth/signup", "{\"email\":\"long-%s@test.com\",\"password\":\"%s\",\"nickname\":\"긴비번\"}"
                .formatted(UUID.randomUUID(), "a".repeat(64)))
                .andExpect(status().isCreated());

        postJson("/api/v1/auth/login", "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(SEED_USER_EMAIL, "비".repeat(100)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("닉네임: 앞뒤 빈칸은 다듬고, 보이지 않는 글자·운영진 사칭·빈칸뿐인 이름은 400 (가입·내 정보 모두)")
    void nicknames() throws Exception {
        String email = "nick-" + UUID.randomUUID() + "@test.com";
        postJson("/api/v1/auth/signup", "{\"email\":\"%s\",\"password\":\"password123\",\"nickname\":\"  잠꾸러기   토끼 \"}"
                .formatted(email))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.nickname").value("잠꾸러기 토끼"));
        String token = login(email, "password123").accessToken();

        for (String bad : new String[]{"관리자", "ASMR Block", "asmrblock 샘플", "Admin", "운영자 님", "보이지\\u200b않음",
                "거꾸로\\u202e글자", "\\u3164\\u3164", "   가  "}) {
            putJson("/api/v1/users/me", "{\"nickname\":\"%s\"}".formatted(bad), token)
                    .andExpect(status().isBadRequest());
            postJson("/api/v1/auth/signup", "{\"email\":\"bad-%s@test.com\",\"password\":\"password123\",\"nickname\":\"%s\"}"
                    .formatted(UUID.randomUUID(), bad))
                    .andExpect(status().isBadRequest());
        }
        putJson("/api/v1/users/me", "{\"nickname\":\"관리자\"}", token)
                .andExpect(jsonPath("$.error.message").value("운영진이나 서비스 이름처럼 보이는 닉네임은 쓸 수 없어요."));
        mvc.perform(bearer(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/v1/users/me"), token)
                        .header("Accept-Language", "en")
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content("{\"nickname\":\"보이지\\u200b않음\"}"))
                .andExpect(jsonPath("$.error.message").value("That nickname has characters we can't use."));

        // 배드민턴처럼 admin이 들어 있기만 한 평범한 이름은 됨
        putJson("/api/v1/users/me", "{\"nickname\":\" badminton \"}", token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.nickname").value("badminton"));
    }

    @Test
    @DisplayName("프로필 이미지 주소: http(s)만 (javascript: 같은 주소는 400), 빈 값이면 지움")
    void profileImage() throws Exception {
        String token = newUser().accessToken();
        putJson("/api/v1/users/me", "{\"profileImage\":\"javascript:alert(1)\"}", token).andExpect(status().isBadRequest());
        putJson("/api/v1/users/me", "{\"profileImage\":\"data:image/svg+xml,<svg onload=alert(1)>\"}", token)
                .andExpect(status().isBadRequest());
        putJson("/api/v1/users/me", "{\"profileImage\":\"https://asmrblock.com/a.png\"}", token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.profileImage").value("https://asmrblock.com/a.png"));
        putJson("/api/v1/users/me", "{\"profileImage\":\"\"}", token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.profileImage").value(nullValue()));
    }

    @Test
    @DisplayName("아주 큰 page 번호: OFFSET이 넘쳐 500이 나지 않고 빈 목록")
    void hugePage() throws Exception {
        String body = json(mvc.perform(get("/api/v1/blocks?page=2147483647&size=100")).andExpect(status().isOk()));
        assertThat((java.util.List<?>) JsonPath.read(body, "$.data.content")).isEmpty();
        mvc.perform(get("/api/v1/playlists/public?page=2147483647&size=100")).andExpect(status().isOk());
    }

    @Test
    @DisplayName("이상한 요청은 500이 아니라 4xx: 빈 주소 칸 400 · 맞지 않는 요청 형식 415 · 고칠 칸 없는 태그 고치기 200")
    void malformedRequestsAreNot500() throws Exception {
        // 주소 칸이 공백뿐 (/blocks/%20)
        mvc.perform(get("/api/v1/blocks/{id}", " ")).andExpect(status().isBadRequest());
        // JSON 자리에 글자
        mvc.perform(post("/api/v1/feedback").contentType(org.springframework.http.MediaType.TEXT_PLAIN).content("hi"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.error.code").value("UNSUPPORTED_MEDIA_TYPE"));
        // 파일 올리기 자리에 JSON
        String user = newUser().accessToken();
        mvc.perform(bearer(post("/api/v1/blocks/upload-drafts"), user)
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().is4xxClientError());
        // 관리자 태그 고치기에 바꿀 칸이 없음 (예전엔 빈 SET으로 SQL 오류)
        String tags = json(getWithToken("/api/v1/admin/tags", admin().accessToken()));
        long tagId = ((Number) JsonPath.read(tags, "$.data[0].id")).longValue();
        patchJson("/api/v1/admin/tags/" + tagId, "{}", admin().accessToken()).andExpect(status().isOk());
    }
}
