package com.asmrblock;

import com.asmrblock.support.IntegrationTest;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 웹·앱 오류 기록 (V27): 로그인 없이 받고, 같은 오류는 한 줄로 묶고, 관리자가 해결 표시 → 다시 나면 다시 열림 */
class ClientErrorApiTest extends IntegrationTest {

    private org.springframework.test.web.servlet.ResultActions send(String json, String token, String ip) throws Exception {
        var request = post("/api/v1/client-errors").contentType(MediaType.APPLICATION_JSON).content(json)
                .header("CF-Connecting-IP", ip).header("User-Agent", "TestBrowser/1.0");
        return mvc.perform(token == null ? request : bearer(request, token));
    }

    private static String ip() {
        return "10.7." + (int) (Math.random() * 200) + "." + (int) (Math.random() * 200);
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> find(String admin, String marker, String resolved) throws Exception {
        String list = json(getWithToken("/api/v1/admin/client-errors?size=100" + (resolved == null ? "" : "&resolved=" + resolved), admin)
                .andExpect(status().isOk()));
        List<Map<String, Object>> rows = JsonPath.read(list, "$.data.content[?(@.message =~ /.*%s.*/)]".formatted(marker));
        return rows.isEmpty() ? null : rows.getFirst();
    }

    @Test
    @DisplayName("오류 보내기: 로그인 없이 받고 같은 오류(숫자만 다른 것도)는 한 줄로 hits만 늘림, 관리자 해결 표시 → 다시 나면 다시 열림")
    void recordAndGroup() throws Exception {
        String marker = UUID.randomUUID().toString().substring(0, 8);
        String ip = ip();
        send("""
                {"client":"web","kind":"error","message":"TypeError: x%s is undefined at item 12","stack":"at Foo (main.js:1:20)\\nat Bar","page":"/listen/12","platform":"web"}
                """.formatted(marker), null, ip)
                .andExpect(status().isAccepted());
        String user = newUser().accessToken();
        send("""
                {"client":"web","kind":"error","message":"TypeError: x%s is undefined at item 40","page":"/listen/40"}
                """.formatted(marker), user, ip)
                .andExpect(status().isAccepted());
        // 앱의 같은 문장은 다른 줄
        send("""
                {"client":"app","kind":"render","message":"TypeError: x%s is undefined at item 1","appVersion":"1.0.0","platform":"android 15"}
                """.formatted(marker), null, ip)
                .andExpect(status().isAccepted());

        String admin = admin().accessToken();
        String list = json(getWithToken("/api/v1/admin/client-errors?resolved=false&size=100", admin));
        List<Map<String, Object>> rows = JsonPath.read(list, "$.data.content[?(@.message =~ /.*x%s.*/)]".formatted(marker));
        assertThat(rows).hasSize(2);
        Map<String, Object> web = rows.stream().filter((r) -> "web".equals(r.get("client"))).findFirst().orElseThrow();
        assertThat(web.get("hits")).isEqualTo(2);
        assertThat(web.get("page")).isEqualTo("/listen/40");                 // 마지막 모습
        assertThat(web.get("stack")).asString().contains("main.js");         // 스택이 없는 두 번째는 앞의 스택을 남김
        assertThat(web.get("who")).isEqualTo("테스터");
        assertThat(web.get("userAgent")).isEqualTo("TestBrowser/1.0");
        Map<String, Object> app = rows.stream().filter((r) -> "app".equals(r.get("client"))).findFirst().orElseThrow();
        assertThat(app.get("kind")).isEqualTo("render");
        assertThat(app.get("appVersion")).isEqualTo("1.0.0");

        long id = ((Number) web.get("id")).longValue();
        patchJson("/api/v1/admin/client-errors/" + id, "{\"resolved\":true}", admin)
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.resolved").value(true));
        assertThat(find(admin, "x" + marker + ".*item", "true")).isNotNull();

        send("""
                {"client":"web","kind":"error","message":"TypeError: x%s is undefined at item 7"}
                """.formatted(marker), null, ip)
                .andExpect(status().isAccepted());
        Map<String, Object> again = find(admin, "x" + marker, "false");
        assertThat(again).isNotNull();
        assertThat(again.get("resolved")).isEqualTo(false);
        assertThat(again.get("hits")).isEqualTo(3);

        getWithToken("/api/v1/admin/client-errors", user).andExpect(status().isForbidden());
        patchJson("/api/v1/admin/client-errors/999999999", "{\"resolved\":true}", admin).andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("확장 프로그램·다른 사이트 스크립트 오류는 버림, 이상한 요청은 400, 너무 길면 잘라서 저장")
    void noiseAndValidation() throws Exception {
        String marker = UUID.randomUUID().toString().substring(0, 8);
        String ip = ip();
        send("{\"client\":\"web\",\"message\":\"Script error.\"}", null, ip).andExpect(status().isAccepted());
        send("""
                {"client":"web","message":"oops %s ext","stack":"at chrome-extension://abc/content.js:1:1"}
                """.formatted(marker), null, ip).andExpect(status().isAccepted());
        send("{\"client\":\"tv\",\"message\":\"x\"}", null, ip).andExpect(status().isBadRequest());
        send("{\"client\":\"web\",\"message\":\"  \"}", null, ip).andExpect(status().isBadRequest());
        send("{\"client\":\"web\",\"kind\":\"weird\",\"message\":\"x\"}", null, ip).andExpect(status().isBadRequest());
        String longMessage = "long " + marker + " " + "가".repeat(1500);
        send("{\"client\":\"web\",\"message\":\"" + longMessage + "\"}", null, ip).andExpect(status().isAccepted());

        String admin = admin().accessToken();
        assertThat(find(admin, marker + " ext", null)).isNull();
        Map<String, Object> saved = find(admin, "long " + marker, null);
        assertThat(saved).isNotNull();
        assertThat((String) saved.get("message")).hasSize(500);
        assertThat(saved.get("kind")).isEqualTo("error");
    }

    @Test
    @DisplayName("같은 곳에서 10분에 30번 넘게 보내면 429 (화면이 오류를 계속 내도 서버가 버팀)")
    void rateLimit() throws Exception {
        String ip = ip();
        for (int i = 0; i < 30; i++) {
            send("{\"client\":\"web\",\"message\":\"loop error " + i + "\"}", null, ip).andExpect(status().isAccepted());
        }
        send("{\"client\":\"web\",\"message\":\"loop error 31\"}", null, ip).andExpect(status().isTooManyRequests());
        send("{\"client\":\"web\",\"message\":\"other place\"}", null, ip()).andExpect(status().isAccepted());
    }
}
