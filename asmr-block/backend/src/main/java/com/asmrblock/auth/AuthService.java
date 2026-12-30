package com.asmrblock.auth;

import com.asmrblock.auth.AuthDtos.BetaLoginResponse;
import com.asmrblock.auth.AuthDtos.BetaStatus;
import com.asmrblock.auth.AuthDtos.ClaimRequest;
import com.asmrblock.auth.AuthDtos.LoginRequest;
import com.asmrblock.auth.AuthDtos.LoginResponse;
import com.asmrblock.auth.AuthDtos.SignupRequest;
import com.asmrblock.auth.AuthDtos.TokenResponse;
import com.asmrblock.block.Block;
import com.asmrblock.block.BlockMapper;
import com.asmrblock.block.BlockSearchCondition;
import com.asmrblock.block.BlockStatus;
import com.asmrblock.common.ApiException;
import com.asmrblock.common.RateLimiter;
import com.asmrblock.config.AppProperties;
import com.asmrblock.library.LibraryService;
import com.asmrblock.security.JwtTokenProvider;
import com.asmrblock.user.Role;
import com.asmrblock.user.Nicknames;
import com.asmrblock.user.User;
import com.asmrblock.user.UserMapper;
import com.asmrblock.user.UserResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final RefreshTokenService refreshTokenService;
    private final AppProperties properties;
    private final BlockMapper blockMapper;
    private final LibraryService libraryService;
    private final RateLimiter rateLimiter;
    private final com.asmrblock.user.UserResponses userResponses;
    private final SecureRandom random = new SecureRandom();

    @Transactional
    public User signup(SignupRequest request, String clientIp) {
        rateLimiter.check("signup:" + clientIp, properties.limits().signupPerHourPerIp(), Duration.ofHours(1),
                "가입이 너무 많이 몰렸어요. 잠시 후 다시 시도해 주세요.");
        return signup(request);
    }

    public User signup(SignupRequest request) {
        String email = normalizeEmail(request.email());
        String nickname = Nicknames.normalize(request.nickname());
        checkNewLogin(email, request.password());
        User user = User.builder()
                .email(email)
                .password(passwordEncoder.encode(request.password()))
                .nickname(nickname)
                .language(request.language() != null ? request.language() : "ko")
                .role(Role.USER)
                .isActive(true)
                .build();
        userMapper.insert(user);
        return userMapper.findById(user.getId()).orElseThrow();
    }

    /** 새로 정하는 이메일·비밀번호 확인 (가입 · 손님 → 내 계정) */
    private void checkNewLogin(String email, String password) {
        // BCrypt는 72바이트까지만 받음 (넘으면 서버 오류 500이 났음). 한글은 한 글자가 3바이트라 24자까지
        if (password.getBytes(StandardCharsets.UTF_8).length > MAX_PASSWORD_BYTES) {
            throw ApiException.badRequest("비밀번호가 너무 길어요. 영문은 72자, 한글은 24자까지 쓸 수 있어요.");
        }
        // 손님 계정 주소로 정하면 여전히 손님으로 보여서 안 됨
        if (email.endsWith(User.GUEST_DOMAIN)) {
            throw ApiException.badRequest("올바른 이메일 형식이 아닙니다.");
        }
        if (userMapper.existsByEmail(email)) {
            throw ApiException.conflict("이미 사용 중인 이메일입니다.");
        }
    }

    /** 베타 손님 → 내 계정: 같은 사람 그대로 이메일·비밀번호만 정함 (조합·담은 블록·코인·로그인 유지) */
    @Transactional
    public User claim(Long userId, ClaimRequest request, String clientIp) {
        User user = userMapper.findById(userId).orElseThrow(() -> ApiException.unauthorized("사용할 수 없는 계정입니다."));
        if (!user.isGuest()) {
            throw ApiException.badRequest("이미 이메일이 있는 계정이에요.");
        }
        rateLimiter.check("signup:" + clientIp, properties.limits().signupPerHourPerIp(), Duration.ofHours(1),
                "가입이 너무 많이 몰렸어요. 잠시 후 다시 시도해 주세요.");
        String email = normalizeEmail(request.email());
        checkNewLogin(email, request.password());
        if (userMapper.claimGuest(userId, email, passwordEncoder.encode(request.password())) == 0) {
            throw ApiException.badRequest("이미 이메일이 있는 계정이에요.");
        }
        return userMapper.findById(userId).orElseThrow();
    }

    /** BCrypt가 받는 비밀번호 최대 길이 (UTF-8 바이트) */
    static final int MAX_PASSWORD_BYTES = 72;

    static final Duration LOGIN_FAIL_WINDOW = Duration.ofMinutes(15);
    static final String LOGIN_LOCKED = "비밀번호를 여러 번 틀려서 잠깐 막았어요. 15분 뒤에 다시 해 주세요.";

    @Transactional
    public LoginResponse login(LoginRequest request) {
        return login(request, null);
    }

    /** 로그인. 15분 동안 같은 이메일·같은 접속 주소로 너무 많이 틀리면 429 (비밀번호 마구 넣어 보기 막기) */
    @Transactional
    public LoginResponse login(LoginRequest request, String clientIp) {
        String email = normalizeEmail(request.email());
        String emailKey = "login-fail:email:" + email;
        String ipKey = "login-fail:ip:" + clientIp;
        rateLimiter.ensureUnder(emailKey, properties.limits().loginFailsPerEmail(), LOGIN_FAIL_WINDOW, LOGIN_LOCKED);
        if (clientIp != null) {
            rateLimiter.ensureUnder(ipKey, properties.limits().loginFailsPerIp(), LOGIN_FAIL_WINDOW, LOGIN_LOCKED);
        }
        User user = userMapper.findByEmail(email)
                .filter(u -> passwordEncoder.matches(request.password(), u.getPassword()))
                .orElse(null);
        if (user == null) {
            rateLimiter.record(emailKey);
            if (clientIp != null) {
                rateLimiter.record(ipKey);
            }
            throw ApiException.unauthorized("이메일 또는 비밀번호가 일치하지 않습니다.");
        }
        rateLimiter.clear(emailKey);

        return new LoginResponse(
                jwtTokenProvider.createAccessToken(user.getId(), user.getRole().name()),
                refreshTokenService.issue(user.getId()),
                userResponses.of(user));
    }

    public BetaStatus betaStatus() {
        return new BetaStatus(properties.beta().quickLogin());
    }

    /**
     * 베타 손님 계정 만들기 + 로그인. 바로 조합을 만들어 볼 수 있게 인기 무료 블록을 몇 개 담아 줌.
     * 정식 출시 때는 app.beta.quick-login=false 로 끄면 404
     */
    public BetaLoginResponse betaLogin(String clientIp) {
        return betaLogin(clientIp, null);
    }

    /** lang = 화면 언어 (en이면 손님 이름도 영어 "Guest1234", 계정 언어도 en) */
    @Transactional
    public BetaLoginResponse betaLogin(String clientIp, String lang) {
        boolean english = "en".equals(lang);
        if (!properties.beta().quickLogin()) {
            throw ApiException.notFound("베타 로그인은 끝났어요. 회원가입 후 이용해 주세요.");
        }
        // 같은 곳에서 너무 많이 / 사이트 전체로 하루에 너무 많이 → 잠깐 막음 (장난으로 손님 계정을 마구 만드는 것 방지)
        rateLimiter.check("beta:" + clientIp, properties.limits().betaLoginPerHourPerIp(), Duration.ofHours(1),
                "베타 손님 만들기가 잠깐 몰렸어요. 조금 뒤에 다시 눌러 주세요.");
        rateLimiter.check("beta:all", properties.limits().betaLoginPerDay(), Duration.ofDays(1),
                "오늘 베타 손님 자리가 다 찼어요. 회원가입으로 시작하거나 내일 다시 와 주세요.");
        String email = "beta-" + randomText(10).toLowerCase(Locale.ROOT) + User.GUEST_DOMAIN;
        String password = randomText(20);
        User user = User.builder()
                .email(email)
                .password(passwordEncoder.encode(password))
                .nickname((english ? "Guest" : "베타손님") + (1000 + random.nextInt(9000))) // i18n-ok (저장되는 이름)
                .language(english ? "en" : "ko")
                .role(Role.USER)
                .isActive(true)
                .build();
        userMapper.insert(user);

        int starter = properties.beta().starterBlocks();
        if (starter > 0) {
            List<Long> freeBlocks = blockMapper.search(BlockSearchCondition.builder()
                    .free(true).status(BlockStatus.APPROVED).listedOnly(true).sort("popular").offset(0).limit(starter).build())
                    .stream().map(Block::getId).toList();
            libraryService.addFree(user.getId(), freeBlocks);
        }
        User saved = userMapper.findById(user.getId()).orElseThrow();
        return new BetaLoginResponse(
                jwtTokenProvider.createAccessToken(saved.getId(), saved.getRole().name()),
                refreshTokenService.issue(saved.getId()),
                userResponses.of(saved), email, password);
    }

    /** 영문 대소문자 + 숫자 */
    private String randomText(int length) {
        String chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
        StringBuilder sb = new StringBuilder(length);
        for (int i = 0; i < length; i++) {
            sb.append(chars.charAt(random.nextInt(chars.length())));
        }
        return sb.toString();
    }

    // 토큰 갱신 (Refresh Token도 새로 발급)
    @Transactional(noRollbackFor = ApiException.class)
    public TokenResponse refresh(String refreshToken) {
        Long userId = refreshTokenService.consume(refreshToken);
        User user = userMapper.findById(userId)
                .orElseThrow(() -> ApiException.unauthorized("사용할 수 없는 계정입니다."));
        return new TokenResponse(
                jwtTokenProvider.createAccessToken(user.getId(), user.getRole().name()),
                refreshTokenService.issue(user.getId()));
    }

    // 로그아웃 (Refresh Token 폐기 - Access Token은 짧게(30분) 살아있다가 만료됨)
    @Transactional
    public void logout(String refreshToken) {
        refreshTokenService.revoke(refreshToken);
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
