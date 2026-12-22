package com.asmrblock.config;

import com.asmrblock.security.JwtAuthenticationFilter;
import com.asmrblock.security.JwtTokenProvider;
import com.asmrblock.security.SecurityErrorResponder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http,
                                           JwtTokenProvider jwtTokenProvider,
                                           SecurityErrorResponder errorResponder) throws Exception {
        http
            .csrf(AbstractHttpConfigurer::disable)
            .cors(Customizer.withDefaults())
            .httpBasic(AbstractHttpConfigurer::disable)
            .formLogin(AbstractHttpConfigurer::disable)
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .exceptionHandling(e -> e
                .authenticationEntryPoint(errorResponder.authenticationEntryPoint())
                .accessDeniedHandler(errorResponder.accessDeniedHandler()))
            .authorizeHttpRequests(auth -> auth
                // 관리자 전용 (블록 승인 등)
                .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
                // 로그인 없이 가능
                .requestMatchers("/api/v1/auth/signup", "/api/v1/auth/login",
                    "/api/v1/auth/refresh", "/api/v1/auth/logout",
                    "/api/v1/auth/beta", "/api/v1/auth/beta-login",
                    "/api/v1/feedback", "/api/v1/reports", "/api/v1/client-errors",
                    "/api/v1/iap/apple/notifications").permitAll()          // 애플 서버 알림 (환불, 애플에 다시 확인)
                .requestMatchers(HttpMethod.GET,
                    "/api/v1/categories", "/api/v1/tags", "/api/v1/stickers",
                    "/api/v1/blocks", "/api/v1/blocks/*",
                    "/api/v1/playlists/public",
                    "/api/v1/playlists/*", "/api/v1/playlists/*/render",  // 공개 플레이리스트 (비공개는 서비스에서 막음)
                    "/api/v1/creators/*",                                   // 크리에이터 페이지
                    "/api/v1/sound-requests", "/api/v1/sound-requests/*",   // 듣고 싶은 소리 요청판 (V23)
                    "/api/v1/invites/*",                                     // 초대 링크 미리 보기 (V24)
                    "/api/v1/blocks/*/similar",                             // 비슷한 소리
                    "/api/v1/tingle-test",                                  // 팅글 찾기 테스트 (V26)
                    "/api/v1/coins/packs",                                  // 코인 충전 상품 (열렸는지)
                    "/api/v1/ads/config", "/app-ads.txt",                   // 앱 광고 설정 · 광고 판매처 파일
                    "/api/v1/app/version",                                  // 앱 버전 안내 (업데이트·점검이 끝났는지)
                    "/s/*", "/s/*/card.png",                                // 공유 링크 미리보기 (공개 조합만 카드)
                    "/s/b/*", "/s/b/*/card.png", "/s/c/*", "/s/c/*/card.png" // 블록·크리에이터 공유 링크
                ).permitAll()
                .requestMatchers(
                    "/files/**",                    // 음원 파일
                    "/swagger-ui.html", "/swagger-ui/**", "/v3/api-docs/**",
                    "/actuator/health", "/error"
                ).permitAll()
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                // 나머지는 로그인 필요 (재생수 올리기 포함)
                .anyRequest().authenticated()
            )
            .addFilterBefore(new JwtAuthenticationFilter(jwtTokenProvider),
                UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource(AppProperties properties) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(properties.cors().allowedOrigins());
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", config);
        source.registerCorsConfiguration("/files/**", config);
        return source;
    }
}
