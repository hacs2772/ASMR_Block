package com.asmrblock.release;

import com.asmrblock.common.ApiException;
import com.asmrblock.release.AppReleaseDtos.AdminReleaseResponse;
import com.asmrblock.release.AppReleaseDtos.AppVersionResponse;
import com.asmrblock.release.AppReleaseDtos.PlatformRelease;
import com.asmrblock.release.AppReleaseDtos.UpdateReleaseRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * 앱 버전 안내 (V33). 너무 오래된 앱은 업데이트하게 하고, 새 버전이 나오면 알려 줌.
 * 버전 비교는 앱 lib/appVersion.ts와 같은 규칙 (점으로 나눈 숫자를 앞에서부터, 빈 자리는 0)
 */
@Service
@RequiredArgsConstructor
public class AppReleaseService {

    public static final List<String> PLATFORMS = List.of("android", "ios");
    /** 1 · 1.2 · 1.2.3 (자리마다 숫자 4개까지) */
    private static final Pattern VERSION = Pattern.compile("^\\d{1,4}(\\.\\d{1,4}){0,2}$");

    private final AppReleaseMapper appReleaseMapper;

    @Transactional(readOnly = true)
    public AppVersionResponse current() {
        Map<String, AppRelease> rows = byPlatform();
        return new AppVersionResponse(view(rows.get("android")), view(rows.get("ios")));
    }

    @Transactional(readOnly = true)
    public List<AdminReleaseResponse> adminList() {
        return appReleaseMapper.findAll().stream().map(AppReleaseService::admin).toList();
    }

    @Transactional
    public AdminReleaseResponse update(String platform, UpdateReleaseRequest request) {
        if (!PLATFORMS.contains(platform)) throw ApiException.notFound("android 또는 ios만 있어요.");
        String min = request.minVersion().trim();
        String latest = request.latestVersion().trim();
        if (!VERSION.matcher(min).matches() || !VERSION.matcher(latest).matches()) {
            throw ApiException.badRequest("버전은 1.2.3처럼 숫자와 점으로 적어 주세요.");
        }
        if (compare(min, latest) > 0) throw ApiException.badRequest("최소 버전은 최신 버전보다 높을 수 없어요.");
        String url = request.storeUrl() == null || request.storeUrl().isBlank() ? null : request.storeUrl().trim();
        if (url != null && (!url.startsWith("https://") || url.chars().anyMatch(Character::isWhitespace))) {
            throw ApiException.badRequest("스토어 주소는 https://로 시작해야 해요.");
        }
        appReleaseMapper.update(AppRelease.builder().platform(platform).minVersion(min).latestVersion(latest).storeUrl(url).build());
        return admin(byPlatform().get(platform));
    }

    /** a가 b보다 낮으면 음수, 같으면 0, 높으면 양수 (1.2 == 1.2.0) */
    static int compare(String a, String b) {
        String[] x = a.split("\\.");
        String[] y = b.split("\\.");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int p = i < x.length ? Integer.parseInt(x[i]) : 0;
            int q = i < y.length ? Integer.parseInt(y[i]) : 0;
            if (p != q) return Integer.compare(p, q);
        }
        return 0;
    }

    private Map<String, AppRelease> byPlatform() {
        return appReleaseMapper.findAll().stream().collect(Collectors.toMap(AppRelease::getPlatform, Function.identity()));
    }

    private static PlatformRelease view(AppRelease r) {
        if (r == null) return new PlatformRelease("0.0.0", "0.0.0", null);
        return new PlatformRelease(r.getMinVersion(), r.getLatestVersion(), r.getStoreUrl());
    }

    private static AdminReleaseResponse admin(AppRelease r) {
        return new AdminReleaseResponse(r.getPlatform(), r.getMinVersion(), r.getLatestVersion(), r.getStoreUrl(), r.getUpdatedAt());
    }
}
