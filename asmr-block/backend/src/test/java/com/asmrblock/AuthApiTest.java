package com.asmrblock;

import com.asmrblock.auth.RefreshTokenService;
import com.asmrblock.support.IntegrationTest;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AuthApiTest extends IntegrationTest {

    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private RefreshTokenService refreshTokenService;

    @Test
    @DisplayName("샘플 데이터의 테스트 계정으로 로그인할 수 있다")
    void seedUserCanLogin() throws Exception {
        postJson("/api/v1/auth/login", "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(SEED_USER_EMAIL, SEED_PASSWORD))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.user.nickname").value("테스트유저"))
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.data.refreshToken").isNotEmpty());
    }

    @Test
    @DisplayName("비밀번호가 틀리면 401")
    void wrongPassword() throws Exception {
        postJson("/api/v1/auth/login", "{\"email\":\"%s\",\"password\":\"wrong-password\"}".formatted(SEED_USER_EMAIL))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("토큰 없이 / 위조 토큰으로 보호된 API를 부르면 403이 아니라 401 (그래야 앱이 토큰을 갱신함)")
    void missingOrInvalidTokenReturns401() throws Exception {
        mvc.perform(get("/api/v1/playlists"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"));
        getWithToken("/api/v1/playlists", "abc.def.ghi")
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Refresh Token은 Access Token 대신 쓸 수 없다")
    void refreshTokenCannotBeUsedAsAccessToken() throws Exception {
        Tokens tokens = newUser();
        getWithToken("/api/v1/users/me", tokens.refreshToken()).andExpect(status().isUnauthorized());
        getWithToken("/api/v1/users/me", tokens.accessToken()).andExpect(status().isOk());
    }

    @Test
    @DisplayName("토큰 갱신 시 Refresh Token도 새로 바뀌고, 옛 토큰을 재사용하면 전부 폐기된다")
    void refreshRotatesAndDetectsReuse() throws Exception {
        Tokens tokens = newUser();

        String body = json(postJson("/api/v1/auth/refresh", "{\"refreshToken\":\"%s\"}".formatted(tokens.refreshToken()))
                .andExpect(status().isOk()));
        String newAccess = JsonPath.read(body, "$.data.accessToken");
        String newRefresh = JsonPath.read(body, "$.data.refreshToken");
        assertThat(newRefresh).isNotEqualTo(tokens.refreshToken());
        getWithToken("/api/v1/users/me", newAccess).andExpect(status().isOk());

        // 바뀐 지 1분이 지난 옛 토큰 재사용 → 거부 + 새 토큰까지 폐기 (탈취 대응)
        rotatedMinutesAgo(tokens, 2);
        postJson("/api/v1/auth/refresh", "{\"refreshToken\":\"%s\"}".formatted(tokens.refreshToken()))
                .andExpect(status().isUnauthorized());
        postJson("/api/v1/auth/refresh", "{\"refreshToken\":\"%s\"}".formatted(newRefresh))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("방금(1분 안) 바뀐 옛 토큰은 한 번 더 받아 줌: 탭 두 개가 동시에 갱신하거나 대답이 오다가 끊겨도 로그아웃되지 않음")
    void refreshGraceForSecondTab() throws Exception {
        Tokens tokens = newUser();
        String first = refresh(tokens.refreshToken());
        String second = refresh(tokens.refreshToken());
        assertThat(second).isNotEqualTo(first);
        // 두 탭 모두 그대로 이어서 씀
        refresh(first);
        refresh(second);

        // 정말 동시에 와도 둘 다 됨
        Tokens same = newUser();
        java.util.concurrent.Callable<Integer> call = () -> postJson("/api/v1/auth/refresh",
                "{\"refreshToken\":\"%s\"}".formatted(same.refreshToken())).andReturn().getResponse().getStatus();
        try (var pool = java.util.concurrent.Executors.newFixedThreadPool(4)) {
            for (var result : pool.invokeAll(java.util.List.of(call, call, call, call))) {
                assertThat(result.get()).isEqualTo(200);
            }
        }
    }

    @Test
    @DisplayName("로그아웃하면 방금 바뀐 옛 토큰도 여유 시간 없이 바로 못 씀")
    void logoutEndsGrace() throws Exception {
        Tokens tokens = newUser();
        String next = refresh(tokens.refreshToken());
        postJson("/api/v1/auth/logout", "{\"refreshToken\":\"%s\"}".formatted(next)).andExpect(status().isOk());
        postJson("/api/v1/auth/refresh", "{\"refreshToken\":\"%s\"}".formatted(tokens.refreshToken()))
                .andExpect(status().isUnauthorized());
        postJson("/api/v1/auth/refresh", "{\"refreshToken\":\"%s\"}".formatted(next))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("기한이 하루 넘게 지난 토큰은 매일 지우고, 아직 쓸 수 있는 토큰은 그대로")
    void deleteExpiredTokens() throws Exception {
        Tokens old = newUser();
        Tokens live = newUser();
        jdbc.update("UPDATE refresh_token SET expires_at = NOW() - INTERVAL '2 days' WHERE user_id = ?", userId(old));
        refreshTokenService.deleteExpired();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM refresh_token WHERE user_id = ?", Long.class, userId(old))).isZero();
        refresh(live.refreshToken());
    }

    private String refresh(String refreshToken) throws Exception {
        return JsonPath.read(json(postJson("/api/v1/auth/refresh", "{\"refreshToken\":\"%s\"}".formatted(refreshToken))
                .andExpect(status().isOk())), "$.data.refreshToken");
    }

    private long userId(Tokens tokens) throws Exception {
        return ((Number) JsonPath.read(json(getWithToken("/api/v1/users/me", tokens.accessToken())), "$.data.id")).longValue();
    }

    private void rotatedMinutesAgo(Tokens tokens, int minutes) throws Exception {
        jdbc.update("UPDATE refresh_token SET rotated_at = rotated_at - make_interval(mins => ?) WHERE user_id = ?", minutes, userId(tokens));
    }

    @Test
    @DisplayName("로그아웃하면 Refresh Token을 더 쓸 수 없다")
    void logoutRevokesRefreshToken() throws Exception {
        Tokens tokens = newUser();
        postJson("/api/v1/auth/logout", "{\"refreshToken\":\"%s\"}".formatted(tokens.refreshToken()))
                .andExpect(status().isOk());
        postJson("/api/v1/auth/refresh", "{\"refreshToken\":\"%s\"}".formatted(tokens.refreshToken()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("이메일은 대소문자 구분 없이 같은 계정으로 취급")
    void emailIsCaseInsensitive() throws Exception {
        postJson("/api/v1/auth/login", "{\"email\":\"TEST@asmrblock.com\",\"password\":\"%s\"}".formatted(SEED_PASSWORD))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("가입할 때 화면 언어를 주면 계정 언어로 (없으면 ko, ko·en 말고는 400)")
    void signupLanguage() throws Exception {
        String email = "lang-" + java.util.UUID.randomUUID() + "@test.com";
        postJson("/api/v1/auth/signup",
                "{\"email\":\"%s\",\"password\":\"password123\",\"nickname\":\"Tester\",\"language\":\"en\"}".formatted(email))
                .andExpect(status().isCreated());
        getWithToken("/api/v1/users/me", login(email, "password123").accessToken())
                .andExpect(jsonPath("$.data.language").value("en"));
        getWithToken("/api/v1/users/me", newUser().accessToken())
                .andExpect(jsonPath("$.data.language").value("ko"));
        postJson("/api/v1/auth/signup",
                "{\"email\":\"x-%s\",\"password\":\"password123\",\"nickname\":\"Tester\",\"language\":\"fr\"}".formatted(email))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("이미 있는 이메일로 가입하면 409")
    void duplicateEmail() throws Exception {
        postJson("/api/v1/auth/signup",
                "{\"email\":\"%s\",\"password\":\"password123\",\"nickname\":\"중복\"}".formatted(SEED_USER_EMAIL))
                .andExpect(status().isConflict());
    }

    @Test
    @DisplayName("베타로 바로 시작: 손님 계정 + 토큰, 받은 이메일·비밀번호로 다시 로그인, 인기 무료 블록이 담겨 있음")
    void betaQuickLogin() throws Exception {
        mvc.perform(get("/api/v1/auth/beta"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.quickLogin").value(true));

        String body = json(postJson("/api/v1/auth/beta-login", "")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.data.refreshToken").isNotEmpty())
                .andExpect(jsonPath("$.data.user.nickname", startsWith("베타손님")))
                .andExpect(jsonPath("$.data.email", endsWith("@beta.asmrblock.com"))));
        String email = JsonPath.read(body, "$.data.email");
        String password = JsonPath.read(body, "$.data.password");
        String token = JsonPath.read(body, "$.data.accessToken");

        // 담아 준 무료 블록으로 바로 조합을 만들 수 있음
        getWithToken("/api/v1/me/blocks", token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()", greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$.data[*].price", everyItem(is(0))));
        // 영어 화면에서 누르면 손님 이름·계정 언어도 영어
        postJson("/api/v1/auth/beta-login?lang=en", "")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.user.nickname", startsWith("Guest")))
                .andExpect(jsonPath("$.data.user.language").value("en"));
        // 로그아웃 뒤에도 이 기기에 저장한 이메일·비밀번호로 같은 계정에 다시 로그인
        assertThat(login(email, password).accessToken()).isNotBlank();
        // 두 번 누르면 다른 손님 (기기마다 따로)
        postJson("/api/v1/auth/beta-login", "")
                .andExpect(jsonPath("$.data.email", not(email)));
    }

    @Test
    @DisplayName("베타 손님 → 내 계정: 같은 사람 그대로 이메일·비밀번호만 정하고, 새 이메일로만 로그인됨")
    void claimGuest() throws Exception {
        String body = json(postJson("/api/v1/auth/beta-login", "").andExpect(jsonPath("$.data.user.guest").value(true)));
        String token = JsonPath.read(body, "$.data.accessToken");
        String guestEmail = JsonPath.read(body, "$.data.email");
        String guestPassword = JsonPath.read(body, "$.data.password");
        int id = JsonPath.read(body, "$.data.user.id");
        String email = "claim-" + java.util.UUID.randomUUID().toString().substring(0, 8) + "@test.com";
        String request = "{\"email\":\"%s\",\"password\":\"%s\"}";

        // 로그인 필요 · 손님 주소·짧은 비밀번호·이미 있는 이메일은 안 됨 (그대로 손님)
        postJson("/api/v1/auth/claim", request.formatted(email, "password123")).andExpect(status().isUnauthorized());
        postJson("/api/v1/auth/claim", request.formatted("beta-x@beta.asmrblock.com", "password123"), token).andExpect(status().isBadRequest());
        postJson("/api/v1/auth/claim", request.formatted(email, "short"), token).andExpect(status().isBadRequest());
        postJson("/api/v1/auth/claim", request.formatted("test@asmrblock.com", "password123"), token).andExpect(status().isConflict());
        getWithToken("/api/v1/users/me", token).andExpect(jsonPath("$.data.guest").value(true));

        postJson("/api/v1/auth/claim", request.formatted(" " + email.toUpperCase() + " ", "password123").replace(" ", ""), token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(id))
                .andExpect(jsonPath("$.data.email").value(email))
                .andExpect(jsonPath("$.data.guest").value(false));
        // 로그인은 그대로 이어지고 담은 블록도 그대로, 새 이메일로 로그인됨, 예전 손님 정보로는 안 됨
        getWithToken("/api/v1/me/blocks", token).andExpect(status().isOk()).andExpect(jsonPath("$.data.length()", greaterThanOrEqualTo(1)));
        assertThat(login(email, "password123").accessToken()).isNotBlank();
        postJson("/api/v1/auth/login", request.formatted(guestEmail, guestPassword)).andExpect(status().isUnauthorized());
        // 두 번은 안 됨
        postJson("/api/v1/auth/claim", request.formatted("again-" + email, "password123"), token).andExpect(status().isBadRequest());
    }
}
