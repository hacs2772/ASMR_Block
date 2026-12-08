package com.asmrblock;

import com.asmrblock.support.IntegrationTest;
import com.asmrblock.support.TestAudio;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** "이런 소리 들려주세요" 요청판 (V23): 올리기·같은 요청은 "나도"·제한, 답한 블록이 승인되면 "나도" 누른 사람에게 알림, 신고·숨기기 */
class SoundRequestApiTest extends IntegrationTest {

    private static String unique(String text) {
        return text + " " + ThreadLocalRandom.current().nextInt(100000, 999999);
    }

    private long userIdOf(String token) throws Exception {
        return ((Number) JsonPath.read(json(getWithToken("/api/v1/users/me", token)), "$.data.id")).longValue();
    }

    private long topCategoryId() throws Exception {
        return ((Number) JsonPath.read(json(mvc.perform(get("/api/v1/categories"))), "$.data[0].id")).longValue();
    }

    private long createRequest(String token, String text) throws Exception {
        return idOf(postJson("/api/v1/sound-requests", "{\"text\":\"%s\"}".formatted(text), token).andExpect(status().isCreated()));
    }

    /** 요청에 답하는 블록 올리기 + 승인 */
    private long answer(String token, long requestId) throws Exception {
        var request = bearer(multipart("/api/v1/blocks")
                .file(new MockMultipartFile("file", "tone.mp3", "audio/mpeg", TestAudio.sineMp3(12, 640))), token)
                .param("title", "요청 답 블록")
                .param("categoryId", String.valueOf(leafCategoryId()))
                .param("tagIds", "1")
                .param("license", "OWN")
                .param("requestId", String.valueOf(requestId));
        long id = idOf(mvc.perform(request).andExpect(status().isCreated()));
        patchJson("/api/v1/admin/blocks/" + id + "/status", "{\"status\":\"APPROVED\"}", admin().accessToken())
                .andExpect(status().isOk());
        return id;
    }

    @Test
    @DisplayName("올리기·같은 요청은 '나도'로·링크/길이/묶음 확인·하루 5개, 보기는 로그인 없이")
    void createAndValidate() throws Exception {
        String author = newUser().accessToken();
        String text = unique("비 오는 날 우산 위 빗소리");
        long category = topCategoryId();
        String created = json(postJson("/api/v1/sound-requests",
                "{\"text\":\"  %s  \",\"categoryId\":%d}".formatted(text, category), author)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message").value("요청을 올렸어요.")));
        long id = ((Number) JsonPath.read(created, "$.data.id")).longValue();
        assertThat((String) JsonPath.read(created, "$.data.text")).isEqualTo(text);
        assertThat((Integer) JsonPath.read(created, "$.data.votes")).isEqualTo(1);
        assertThat((Boolean) JsonPath.read(created, "$.data.voted")).isTrue();
        assertThat((Boolean) JsonPath.read(created, "$.data.mine")).isTrue();
        assertThat(((Number) JsonPath.read(created, "$.data.category.id")).longValue()).isEqualTo(category);

        // 다른 사람이 띄어쓰기·대소문자만 다른 같은 글 → 새로 안 만들고 "나도"
        String other = newUser().accessToken();
        String dup = json(postJson("/api/v1/sound-requests", "{\"text\":\"%s\"}".formatted(text.replace(" ", "")), other)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("이미 같은 요청이 있어서 '나도'를 눌렀어요.")));
        assertThat(((Number) JsonPath.read(dup, "$.data.id")).longValue()).isEqualTo(id);
        assertThat((Integer) JsonPath.read(dup, "$.data.votes")).isEqualTo(2);
        assertThat((Boolean) JsonPath.read(dup, "$.data.mine")).isFalse();

        // 확인
        postJson("/api/v1/sound-requests", "{\"text\":\"이거 https://example.com 처럼\"}", author).andExpect(status().isBadRequest());
        postJson("/api/v1/sound-requests", "{\"text\":\"youtube.com 에 있는 소리\"}", author).andExpect(status().isBadRequest());
        postJson("/api/v1/sound-requests", "{\"text\":\"가\"}", author)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("요청은 2~60자로 적어 주세요."));
        postJson("/api/v1/sound-requests", "{\"text\":\"%s\"}".formatted("가".repeat(61)), author).andExpect(status().isBadRequest());
        postJson("/api/v1/sound-requests", "{\"text\":\"\"}", author).andExpect(status().isBadRequest());
        postJson("/api/v1/sound-requests", "{\"text\":\"묶음 아닌 소분류\",\"categoryId\":%d}".formatted(leafCategoryId()), author)
                .andExpect(status().isBadRequest());
        postJson("/api/v1/sound-requests", "{\"text\":\"로그인 없이\"}").andExpect(status().isUnauthorized());

        // 하루 5개까지 (이미 1개 올림)
        for (int i = 0; i < 4; i++) {
            createRequest(author, unique("하루 제한 확인 " + i));
        }
        postJson("/api/v1/sound-requests", "{\"text\":\"%s\"}".formatted(unique("여섯 번째")), author)
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.error.message").value("요청은 하루에 5개까지 올릴 수 있어요."));
        // 같은 요청에 "나도"는 제한과 상관없음
        postJson("/api/v1/sound-requests", "{\"text\":\"%s\"}".formatted(text), author).andExpect(status().isOk());

        // 보기는 로그인 없이
        mvc.perform(get("/api/v1/sound-requests/" + id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.votes").value(2))
                .andExpect(jsonPath("$.data.voted").value(false))
                .andExpect(jsonPath("$.data.mine").value(false));
        String latest = json(mvc.perform(get("/api/v1/sound-requests?sort=latest&size=50")).andExpect(status().isOk()));
        assertThat((List<Integer>) JsonPath.read(latest, "$.data.content[*].id")).contains((int) id);
    }

    @Test
    @DisplayName("'나도' 누르기·빼기, 많이 원하는 순, 내 요청만 지우기")
    void voteSortAndDelete() throws Exception {
        String author = newUser().accessToken();
        long popular = createRequest(author, unique("고양이 골골송 가까이"));
        String a = newUser().accessToken();
        String b = newUser().accessToken();
        mvc.perform(bearer(put("/api/v1/sound-requests/" + popular + "/vote"), a))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.votes").value(2))
                .andExpect(jsonPath("$.data.voted").value(true));
        // 두 번 눌러도 한 번
        mvc.perform(bearer(put("/api/v1/sound-requests/" + popular + "/vote"), a)).andExpect(jsonPath("$.data.votes").value(2));
        mvc.perform(bearer(put("/api/v1/sound-requests/" + popular + "/vote"), b)).andExpect(jsonPath("$.data.votes").value(3));
        mvc.perform(bearer(delete("/api/v1/sound-requests/" + popular + "/vote"), b))
                .andExpect(jsonPath("$.data.votes").value(2))
                .andExpect(jsonPath("$.data.voted").value(false));
        mvc.perform(put("/api/v1/sound-requests/" + popular + "/vote")).andExpect(status().isUnauthorized());
        mvc.perform(bearer(put("/api/v1/sound-requests/999999999/vote"), a)).andExpect(status().isNotFound());

        // 많이 원하는 순: 표가 많은 요청이 표 1개 요청보다 앞
        long quiet = createRequest(author, unique("조용한 요청"));
        String list = json(getWithToken("/api/v1/sound-requests?size=100", a));
        List<Integer> ids = JsonPath.read(list, "$.data.content[*].id");
        assertThat(ids.indexOf((int) popular)).isLessThan(ids.indexOf((int) quiet));
        assertThat((List<Boolean>) JsonPath.read(list, "$.data.content[?(@.id==%d)].voted".formatted(popular))).containsExactly(true);

        // 남의 요청은 못 지움, 내 것은 지움
        mvc.perform(bearer(delete("/api/v1/sound-requests/" + popular), a)).andExpect(status().isForbidden());
        mvc.perform(bearer(delete("/api/v1/sound-requests/" + popular), author))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("요청을 지웠어요."));
        mvc.perform(get("/api/v1/sound-requests/" + popular)).andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("요청에 답한 블록이 승인되면 '나도' 누른 사람에게 알림 (올린 사람·끈 사람 빼고), 목록에 답한 블록")
    void answerNotifiesVoters() throws Exception {
        String author = newUser().accessToken();
        String voter = newUser().accessToken();
        String muted = newUser().accessToken();
        String creatorTokens = newUser().accessToken();
        long creatorId = userIdOf(creatorTokens);
        long request = createRequest(author, unique("눈 밟는 소리 뽀드득"));
        mvc.perform(bearer(put("/api/v1/sound-requests/" + request + "/vote"), voter)).andExpect(status().isOk());
        mvc.perform(bearer(put("/api/v1/sound-requests/" + request + "/vote"), muted)).andExpect(status().isOk());
        mvc.perform(bearer(put("/api/v1/sound-requests/" + request + "/vote"), creatorTokens)).andExpect(status().isOk());
        putJson("/api/v1/me/notifications/settings", "{\"review\":true,\"collect\":true,\"request\":false}", muted)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.settings.request").value(false));
        // request를 안 보내면 그대로
        putJson("/api/v1/me/notifications/settings", "{\"review\":true,\"collect\":true}", muted)
                .andExpect(jsonPath("$.data.settings.request").value(false));

        // 없는 요청에 답하면 400
        mvc.perform(bearer(multipart("/api/v1/blocks")
                        .file(new MockMultipartFile("file", "tone.mp3", "audio/mpeg", TestAudio.sineMp3(12, 500))), creatorTokens)
                        .param("title", "없는 요청")
                        .param("categoryId", String.valueOf(leafCategoryId()))
                        .param("tagIds", "1")
                .param("license", "OWN")
                        .param("requestId", "999999999"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("답할 요청을 찾을 수 없어요."));

        long block = answer(creatorTokens, request);

        for (String token : List.of(author, voter)) {
            String list = json(getWithToken("/api/v1/me/notifications", token));
            assertThat((List<String>) JsonPath.read(list, "$.data.content[?(@.type=='REQUEST_ANSWERED')].message"))
                    .containsExactly("@테스터님이 요청한 소리를 올렸어요: ‘요청 답 블록’");
            assertThat((List<String>) JsonPath.read(list, "$.data.content[?(@.type=='REQUEST_ANSWERED')].target.kind"))
                    .containsExactly("CREATOR_BLOCK");
            assertThat((List<Integer>) JsonPath.read(list, "$.data.content[?(@.type=='REQUEST_ANSWERED')].target.id"))
                    .containsExactly((int) block);
            assertThat((List<Integer>) JsonPath.read(list, "$.data.content[?(@.type=='REQUEST_ANSWERED')].target.creatorId"))
                    .containsExactly((int) creatorId);
        }
        assertThat((List<?>) JsonPath.read(json(getWithToken("/api/v1/me/notifications", muted)),
                "$.data.content[?(@.type=='REQUEST_ANSWERED')]")).isEmpty();
        assertThat((List<?>) JsonPath.read(json(getWithToken("/api/v1/me/notifications", creatorTokens)),
                "$.data.content[?(@.type=='REQUEST_ANSWERED')]")).isEmpty();

        // 다시 승인돼도 두 번 안 감 (돌려보냈다가 다시 승인)
        String admin = admin().accessToken();
        patchJson("/api/v1/admin/blocks/" + block + "/status", "{\"status\":\"REJECTED\",\"reviewNote\":\"확인\"}", admin);
        patchJson("/api/v1/admin/blocks/" + block + "/status", "{\"status\":\"APPROVED\"}", admin);
        assertThat((List<?>) JsonPath.read(json(getWithToken("/api/v1/me/notifications", voter)),
                "$.data.content[?(@.type=='REQUEST_ANSWERED')]")).hasSize(1);

        // 요청 목록: 답한 블록 + "답이 온 요청" 정렬
        String one = json(mvc.perform(get("/api/v1/sound-requests/" + request)));
        assertThat((Integer) JsonPath.read(one, "$.data.answerCount")).isEqualTo(1);
        assertThat((List<Integer>) JsonPath.read(one, "$.data.answers[*].blockId")).containsExactly((int) block);
        assertThat((List<String>) JsonPath.read(one, "$.data.answers[*].uploaderNickname")).containsExactly("테스터");
        String answered = json(mvc.perform(get("/api/v1/sound-requests?sort=answered&size=100")));
        assertThat((List<Integer>) JsonPath.read(answered, "$.data.content[*].id")).contains((int) request);
        assertThat((List<Integer>) JsonPath.read(answered, "$.data.content[*].answerCount")).doesNotContain(0);

        // 크리에이터를 숨긴 사람에게는 답한 블록이 안 보임
        mvc.perform(bearer(put("/api/v1/me/hidden-creators/" + creatorId), voter)).andExpect(status().isOk());
        getWithToken("/api/v1/sound-requests/" + request, voter)
                .andExpect(jsonPath("$.data.answerCount").value(0))
                .andExpect(jsonPath("$.data.answers").isEmpty());

        // 영어
        mvc.perform(get("/api/v1/sound-requests/999999999").header("Accept-Language", "en"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error.message").value("We couldn't find that request."));
        String en = json(getWithToken("/api/v1/me/notifications?lang=en", author));
        assertThat((List<String>) JsonPath.read(en, "$.data.content[?(@.type=='REQUEST_ANSWERED')].message"))
                .containsExactly("@테스터 posted a sound you asked for: ‘요청 답 블록’");
    }

    @Test
    @DisplayName("요청 신고 → 관리자가 숨기면 목록에서 빠지고 되돌리면 다시 보임")
    void reportAndHide() throws Exception {
        String author = newUser().accessToken();
        long request = createRequest(author, unique("광고 같은 요청"));
        postJson("/api/v1/reports", "{\"targetType\":\"REQUEST\",\"targetId\":%d,\"reason\":\"SPAM\"}".formatted(request))
                .andExpect(status().isCreated());
        postJson("/api/v1/reports", "{\"targetType\":\"REQUEST\",\"targetId\":999999999,\"reason\":\"SPAM\"}")
                .andExpect(status().isNotFound());
        String admin = admin().accessToken();
        String open = json(getWithToken("/api/v1/admin/reports?status=OPEN", admin));
        assertThat((List<String>) JsonPath.read(open,
                "$.data[?(@.targetType=='REQUEST' && @.targetId==%d)].state".formatted(request))).containsExactly("PUBLIC");
        assertThat((List<String>) JsonPath.read(open,
                "$.data[?(@.targetType=='REQUEST' && @.targetId==%d)].ownerNickname".formatted(request))).containsExactly("테스터");

        postJson("/api/v1/admin/reports/resolve",
                "{\"targetType\":\"REQUEST\",\"targetId\":%d,\"action\":\"HIDE\"}".formatted(request), admin)
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/sound-requests/" + request)).andExpect(status().isNotFound());
        String list = json(mvc.perform(get("/api/v1/sound-requests?sort=latest&size=100")));
        assertThat((List<Integer>) JsonPath.read(list, "$.data.content[*].id")).doesNotContain((int) request);
        // 숨긴 요청에는 답할 수 없음
        String creator = newUser().accessToken();
        mvc.perform(bearer(multipart("/api/v1/blocks")
                        .file(new MockMultipartFile("file", "tone.mp3", "audio/mpeg", TestAudio.sineMp3(12, 500))), creator)
                        .param("title", "숨긴 요청에 답")
                        .param("categoryId", String.valueOf(leafCategoryId()))
                        .param("tagIds", "1")
                .param("license", "OWN")
                        .param("requestId", String.valueOf(request)))
                .andExpect(status().isBadRequest());

        postJson("/api/v1/admin/reports/resolve",
                "{\"targetType\":\"REQUEST\",\"targetId\":%d,\"action\":\"RESTORE\"}".formatted(request), admin)
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/sound-requests/" + request)).andExpect(status().isOk());
    }
}
