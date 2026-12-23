package com.asmrblock;

import com.asmrblock.support.IntegrationTest;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 크리에이터 팔로우 + 새 블록 알림 · "팅글 왔어요" 표시 · 팅글 찾기 테스트 (V26) */
class FollowTingleApiTest extends IntegrationTest {

    @Autowired
    JdbcTemplate jdbc;

    private long userIdOf(String token) throws Exception {
        return ((Number) JsonPath.read(json(getWithToken("/api/v1/users/me", token)), "$.data.id")).longValue();
    }

    private String notifications(String token) throws Exception {
        return json(getWithToken("/api/v1/me/notifications", token).andExpect(status().isOk()));
    }

    // ---------- 팔로우 ----------

    @Test
    @DisplayName("팔로우·그만두기, 크리에이터 머리에 팔로워 수, 내 팔로우 목록, 나 자신·없는 사람·로그인 없이는 안 됨")
    void follow() throws Exception {
        String creator = newUser().accessToken();
        long creatorId = userIdOf(creator);
        uploadApprovedBlock(creator, 12, 610);
        String fan = newUser().accessToken();

        mvc.perform(bearer(put("/api/v1/me/following/" + creatorId), fan))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("팔로우했어요. 새 블록이 올라오면 알려 드릴게요."))
                .andExpect(jsonPath("$.data.following").value(true))
                .andExpect(jsonPath("$.data.followerCount").value(1));
        mvc.perform(bearer(put("/api/v1/me/following/" + creatorId), fan)).andExpect(jsonPath("$.data.followerCount").value(1));

        getWithToken("/api/v1/creators/" + creatorId, fan)
                .andExpect(jsonPath("$.data.following").value(true))
                .andExpect(jsonPath("$.data.followerCount").value(1));
        mvc.perform(get("/api/v1/creators/" + creatorId))
                .andExpect(jsonPath("$.data.following").value(false))
                .andExpect(jsonPath("$.data.followerCount").value(1));

        String list = json(getWithToken("/api/v1/me/following", fan).andExpect(status().isOk()));
        assertThat((List<Integer>) JsonPath.read(list, "$.data[*].id")).containsExactly((int) creatorId);
        assertThat((Integer) JsonPath.read(list, "$.data[0].blockCount")).isEqualTo(1);

        // 판매 화면 통계에도 팔로워
        getWithToken("/api/v1/me/uploads/stats", creator).andExpect(jsonPath("$.data.followers").value(1));

        mvc.perform(bearer(delete("/api/v1/me/following/" + creatorId), fan))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.following").value(false))
                .andExpect(jsonPath("$.data.followerCount").value(0));
        assertThat((List<Object>) JsonPath.read(json(getWithToken("/api/v1/me/following", fan)), "$.data")).isEmpty();

        mvc.perform(bearer(put("/api/v1/me/following/" + creatorId), creator))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("나 자신은 팔로우할 수 없어요."));
        mvc.perform(bearer(put("/api/v1/me/following/999999999"), fan)).andExpect(status().isNotFound());
        mvc.perform(put("/api/v1/me/following/" + creatorId)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/me/following")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("팔로우한 크리에이터의 블록이 승인되면 새 블록 알림 (끈 사람·숨긴 사람은 빼고, 다시 승인해도 한 번만), 영어 문장")
    void newBlockNotification() throws Exception {
        String creator = newUser().accessToken();
        long creatorId = userIdOf(creator);
        String fan = newUser().accessToken();
        String quiet = newUser().accessToken();
        String hider = newUser().accessToken();
        for (String t : List.of(fan, quiet, hider)) {
            mvc.perform(bearer(put("/api/v1/me/following/" + creatorId), t)).andExpect(status().isOk());
        }
        putJson("/api/v1/me/notifications/settings", "{\"review\":true,\"collect\":true,\"follow\":false}", quiet)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.settings.follow").value(false))
                .andExpect(jsonPath("$.data.settings.request").value(true));
        // 숨기면 팔로우도 그만둠
        mvc.perform(bearer(put("/api/v1/me/hidden-creators/" + creatorId), hider)).andExpect(status().isOk());
        assertThat((List<Object>) JsonPath.read(json(getWithToken("/api/v1/me/following", hider)), "$.data")).isEmpty();

        long blockId = uploadApprovedBlock(creator, 12, 620);
        String body = notifications(fan);
        List<Map<String, Object>> news = JsonPath.read(body, "$.data.content[?(@.type=='NEW_BLOCK')]");
        assertThat(news).hasSize(1);
        assertThat(news.get(0).get("message")).asString().contains("새 블록을 올렸어요");
        assertThat(((Number) JsonPath.read(body, "$.data.content[0].target.id")).longValue()).isEqualTo(blockId);
        assertThat((String) JsonPath.read(body, "$.data.content[0].target.kind")).isEqualTo("CREATOR_BLOCK");
        assertThat(((Number) JsonPath.read(body, "$.data.content[0].target.creatorId")).longValue()).isEqualTo(creatorId);
        assertThat((List<Object>) JsonPath.read(notifications(quiet), "$.data.content[?(@.type=='NEW_BLOCK')]")).isEmpty();
        assertThat((List<Object>) JsonPath.read(notifications(hider), "$.data.content[?(@.type=='NEW_BLOCK')]")).isEmpty();

        // 돌려보냈다가 다시 승인해도 같은 블록은 한 번만
        String admin = admin().accessToken();
        patchJson("/api/v1/admin/blocks/" + blockId + "/status", "{\"status\":\"REJECTED\",\"note\":\"확인\"}", admin).andExpect(status().isOk());
        patchJson("/api/v1/admin/blocks/" + blockId + "/status", "{\"status\":\"APPROVED\"}", admin).andExpect(status().isOk());
        assertThat((List<Object>) JsonPath.read(notifications(fan), "$.data.content[?(@.type=='NEW_BLOCK')]")).hasSize(1);

        mvc.perform(bearer(get("/api/v1/me/notifications"), fan).header("Accept-Language", "en"))
                .andExpect(jsonPath("$.data.content[0].message").value(org.hamcrest.Matchers.containsString("posted a new block")));
        mvc.perform(bearer(put("/api/v1/me/following/" + creatorId), fan).header("Accept-Language", "en"))
                .andExpect(jsonPath("$.message").value("Following. We'll let you know when a new block is up."));

        // 숨긴 크리에이터를 팔로우하면 다시 보이게
        mvc.perform(bearer(put("/api/v1/me/following/" + creatorId), hider)).andExpect(status().isOk());
        getWithToken("/api/v1/creators/" + creatorId, hider)
                .andExpect(jsonPath("$.data.hidden").value(false))
                .andExpect(jsonPath("$.data.following").value(true));
    }

    @Test
    @DisplayName("탈퇴하면 팔로우(내가 한 것·나를 한 것)와 팅글 찾기 답이 지워짐")
    void withdrawCleansUp() throws Exception {
        String creator = newUser().accessToken();
        long creatorId = userIdOf(creator);
        String fan = newUser().accessToken();
        long fanId = userIdOf(fan);
        mvc.perform(bearer(put("/api/v1/me/following/" + creatorId), fan)).andExpect(status().isOk());
        mvc.perform(bearer(put("/api/v1/me/following/" + fanId), creator)).andExpect(status().isOk());
        putJson("/api/v1/me/tingle-test", "{\"answers\":[{\"code\":\"rain\",\"score\":2}]}", fan).andExpect(status().isOk());

        mvc.perform(bearer(delete("/api/v1/users/me"), fan)).andExpect(status().isOk());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM user_follow_creator WHERE user_id = ? OR creator_id = ?",
                Long.class, fanId, fanId)).isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM user_tingle_test WHERE user_id = ?", Long.class, fanId)).isZero();
        mvc.perform(get("/api/v1/creators/" + creatorId)).andExpect(jsonPath("$.data.followerCount").value(0));
    }

    // ---------- "팅글 왔어요" 표시 ----------

    @Test
    @DisplayName("팅글 표시: 하루 한 번 셈, 내 블록은 빠짐, 지우기, 크리에이터 머리·통계·내가 올린 블록에 숫자, 남의 비공개 조합은 403")
    void tingleMarks() throws Exception {
        String creator = newUser().accessToken();
        long creatorId = userIdOf(creator);
        long a = uploadApprovedBlock(creator, 12, 630);
        long b = uploadApprovedBlock(creator, 12, 640);
        String listener = newUser().accessToken();

        postJson("/api/v1/me/tingles", "{\"blockIds\":[%d,%d,%d]}".formatted(a, b, a), listener)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.marked.length()").value(2));
        postJson("/api/v1/me/tingles", "{\"blockIds\":[%d]}".formatted(a), listener)
                .andExpect(jsonPath("$.data.marked[0]").value((int) a));
        // 내 블록은 표시해도 세지 않음
        postJson("/api/v1/me/tingles", "{\"blockIds\":[%d]}".formatted(a), creator)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.marked.length()").value(0));

        getWithToken("/api/v1/creators/" + creatorId, listener).andExpect(jsonPath("$.data.tingleCount").value(2));
        getWithToken("/api/v1/me/uploads/stats", creator).andExpect(jsonPath("$.data.tingles").value(2));
        String uploads = json(getWithToken("/api/v1/me/uploads", creator));
        assertThat((List<Integer>) JsonPath.read(uploads, "$.data.content[?(@.id==%d)].tingles".formatted(a))).containsExactly(1);

        mvc.perform(bearer(delete("/api/v1/me/tingles?blockIds=" + a), listener))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("팅글 표시를 지웠어요."));
        getWithToken("/api/v1/creators/" + creatorId, listener).andExpect(jsonPath("$.data.tingleCount").value(1));

        // 남의 비공개 조합에서 왔다고 하면 403, 잘못된 요청은 400, 로그인 없이는 401
        long privateCombo = idOf(postJson("/api/v1/playlists", """
                {"title":"비공개","isPublic":false,"main":{"items":[{"blockId":%d}]}}
                """.formatted(a), creator).andExpect(status().isCreated()));
        postJson("/api/v1/me/tingles", "{\"blockIds\":[%d],\"playlistId\":%d}".formatted(a, privateCombo), listener)
                .andExpect(status().isForbidden());
        postJson("/api/v1/me/tingles", "{\"blockIds\":[]}", listener).andExpect(status().isBadRequest());
        postJson("/api/v1/me/tingles", "{\"blockIds\":[1,2,3,4]}", listener).andExpect(status().isBadRequest());
        postJson("/api/v1/me/tingles", "{\"blockIds\":[%d]}".formatted(a)).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("요즘 팅글 많이 오는 블록: 팅글 표시(3점)가 재생(1점)보다 앞서고, 팅글만 표시한 트리거가 내 첫 취향")
    void tinglesLiftTrendingAndTaste() throws Exception {
        String creator = newUser().accessToken();
        long played = uploadApprovedBlock(creator, 12, 650);
        long tingled = uploadApprovedBlock(creator, 12, 660);
        for (int i = 0; i < 2; i++) {
            postJson("/api/v1/blocks/" + played + "/play", "", newUser().accessToken()).andExpect(status().isOk());
        }
        String fan = null;
        for (int i = 0; i < 6; i++) {
            fan = newUser().accessToken();
            postJson("/api/v1/me/tingles", "{\"blockIds\":[%d]}".formatted(tingled), fan).andExpect(status().isOk());
        }
        List<Integer> trending = JsonPath.read(json(mvc.perform(get("/api/v1/blocks/trending?size=50"))), "$.data[*].id");
        assertThat(trending).contains((int) tingled);
        if (trending.contains((int) played)) {
            assertThat(trending.indexOf((int) tingled)).isLessThan(trending.indexOf((int) played));
        }

        // 팅글 표시만 한 사람: 그 블록의 트리거(탭핑·타건)가 첫 취향
        String body = json(getWithToken("/api/v1/me/recommendations/blocks?size=6", fan));
        assertThat((Boolean) JsonPath.read(body, "$.data.personalized")).isTrue();
        assertThat((String) JsonPath.read(body, "$.data.triggers[0].code")).isEqualTo("tap");
    }

    // ---------- 팅글 찾기 테스트 ----------

    @Test
    @DisplayName("팅글 찾기: 묶음마다 들어 볼 블록(로그인 없이), 답 저장 → 좋아한 순서·내 취향, 별로는 취향에서 빠짐, 잘못된 답은 400")
    void tingleTest() throws Exception {
        String body = json(mvc.perform(get("/api/v1/tingle-test")).andExpect(status().isOk()));
        List<String> codes = JsonPath.read(body, "$.data[*].code");
        assertThat(codes).contains("tap", "rain").doesNotHaveDuplicates();
        assertThat((List<String>) JsonPath.read(body, "$.data[*].block.previewUrl")).doesNotContainNull();
        assertThat((List<String>) JsonPath.read(body, "$.data[*].color")).doesNotContainNull();
        mvc.perform(get("/api/v1/tingle-test").header("Accept-Language", "en"))
                .andExpect(jsonPath("$.data[?(@.code=='rain')].name").value("Rain & Water"));

        String token = newUser().accessToken();
        putJson("/api/v1/me/tingle-test", """
                {"answers":[{"code":"tap","score":1},{"code":"rain","score":2},{"code":"whisper","score":0},{"code":"nature","score":2}]}
                """, token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("팅글 찾기 결과를 내 취향에 담았어요."))
                .andExpect(jsonPath("$.data.liked.length()").value(3))
                .andExpect(jsonPath("$.data.liked[2]").value("tap"));
        String rec = json(getWithToken("/api/v1/me/recommendations/blocks?size=8", token));
        assertThat((Boolean) JsonPath.read(rec, "$.data.personalized")).isTrue();
        List<String> triggers = JsonPath.read(rec, "$.data.triggers[*].code");
        assertThat(triggers).doesNotContain("whisper");
        assertThat(triggers.getFirst()).isIn("rain", "nature");

        // 다시 하면 지난 답은 지워짐
        putJson("/api/v1/me/tingle-test", "{\"answers\":[{\"code\":\"whisper\",\"score\":2}]}", token)
                .andExpect(jsonPath("$.data.liked[0]").value("whisper"));
        long userId = userIdOf(token);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM user_tingle_test WHERE user_id = ?", Long.class, userId)).isEqualTo(1);

        putJson("/api/v1/me/tingle-test", "{\"answers\":[{\"code\":\"nope\",\"score\":2}]}", token)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("없는 트리거가 있어요."));
        putJson("/api/v1/me/tingle-test", "{\"answers\":[{\"code\":\"rain\",\"score\":3}]}", token).andExpect(status().isBadRequest());
        putJson("/api/v1/me/tingle-test", "{\"answers\":[]}", token).andExpect(status().isBadRequest());
        mvc.perform(put("/api/v1/me/tingle-test").contentType("application/json").content("{\"answers\":[{\"code\":\"rain\",\"score\":2}]}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("팅글 찾기 결과 공유 /s/t?r=: 미리보기 글·카드 그림, 누르면 팅글 찾기 테스트로, 이상한 코드는 기본 카드")
    void shareResult() throws Exception {
        String html = json(mvc.perform(get("/s/t?r=rain,tap,nope,rain")).andExpect(status().isOk()));
        assertThat(html).contains("에 팅글이 와요")
                .contains("og:image\" content=\"http://localhost/s/t/card.jpg?r=rain,tap\"")
                .contains("http://localhost/tingle-test?r=rain,tap");
        MockHttpServletResponse card = mvc.perform(get("/s/t/card.jpg?r=rain,tap")).andExpect(status().isOk()).andReturn().getResponse();
        assertThat(card.getContentType()).isEqualTo("image/jpeg");
        assertThat(card.getContentAsByteArray().length).isGreaterThan(1000);

        String english = json(mvc.perform(get("/s/t?r=rain&lang=en")));
        assertThat(english).contains("Rain &amp; Water gives me tingles").contains("/tingle-test?r=rain&amp;lang=en");

        String fallback = json(mvc.perform(get("/s/t?r=%3Cscript%3E")).andExpect(status().isOk()));
        assertThat(fallback).contains("팅글 찾기 테스트").doesNotContain("<script>alert");
        mvc.perform(get("/s/t/card.jpg")).andExpect(status().isOk());
    }
}
