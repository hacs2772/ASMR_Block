package com.asmrblock.user;

import com.asmrblock.common.ApiException;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * 크리에이터 소개 꾸미기 (V28): 한 줄 소개 · 링크 정리·검사.
 * 소개는 크리에이터 페이지에 그대로 보이므로 보이지 않는 글자·줄바꿈을 막고, 링크는 따로 받음 (소개 안 링크는 안 됨).
 * 링크는 http(s)만, "youtube.com/@me"처럼 앞을 빼고 적어도 https://를 붙여 줌
 */
public final class Profiles {

    static final int BIO_MAX = 100;
    static final int LINKS_MAX = 3;
    static final int LINK_MAX_LENGTH = 300;

    private static final Pattern INVISIBLE = Pattern.compile("[\\p{Cf}\\p{Co}\\p{Cs}\\x{3164}\\x{115F}\\x{1160}\\x{FFA0}\\x{2800}]");
    private static final Pattern SPACES = Pattern.compile("[\\s\\p{Zs}\\p{Cc}\\p{Zl}\\p{Zp}]+");
    private static final Pattern URL_LIKE = Pattern.compile("(?i)(https?://|www\\.|\\b[a-z0-9-]+\\.(com|net|kr|io|me|co|ly|gg|tv)\\b)");
    private static final Pattern BAD_URL_CHARS = Pattern.compile("[\\s<>\"'`\\\\{}|^]");

    private Profiles() {
    }

    /** 한 줄 소개: 줄바꿈·여러 칸은 한 칸으로. 비었으면 null (지우기) */
    public static String normalizeBio(String raw) {
        if (raw == null) {
            return null;
        }
        if (INVISIBLE.matcher(raw).find()) {
            throw ApiException.badRequest("소개에 쓸 수 없는 글자가 있어요.");
        }
        String bio = SPACES.matcher(raw).replaceAll(" ").strip();
        if (bio.isEmpty()) {
            return null;
        }
        if (bio.codePointCount(0, bio.length()) > BIO_MAX) {
            throw ApiException.badRequest("소개는 100자까지 적을 수 있어요.");
        }
        if (URL_LIKE.matcher(bio).find()) {
            throw ApiException.badRequest("소개에는 링크를 넣을 수 없어요. 링크는 링크 칸에 넣어 주세요.");
        }
        return bio;
    }

    /** 링크 목록 → 저장할 글 (줄바꿈으로 나눔, 겹치면 하나, 비었으면 null) */
    public static String normalizeLinks(List<String> raw) {
        if (raw == null) {
            return null;
        }
        LinkedHashSet<String> links = new LinkedHashSet<>();
        for (String item : raw) {
            if (item == null || item.isBlank()) {
                continue;
            }
            links.add(normalizeLink(item.strip()));
        }
        if (links.size() > LINKS_MAX) {
            throw ApiException.badRequest("링크는 3개까지 넣을 수 있어요.");
        }
        return links.isEmpty() ? null : String.join("\n", links);
    }

    static String normalizeLink(String raw) {
        String url = raw.matches("(?i)^https?://.*") ? raw : "https://" + raw;
        if (url.length() > LINK_MAX_LENGTH || BAD_URL_CHARS.matcher(url).find() || INVISIBLE.matcher(url).find()) {
            throw ApiException.badRequest("링크 주소를 확인해 주세요.");
        }
        try {
            URI uri = new URI(url);
            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
            String host = uri.getHost();
            if (!(scheme.equals("http") || scheme.equals("https")) || host == null || !host.contains(".")
                    || uri.getUserInfo() != null) {
                throw ApiException.badRequest("링크 주소를 확인해 주세요.");
            }
            return scheme + url.substring(url.indexOf(':'));
        } catch (URISyntaxException e) {
            throw ApiException.badRequest("링크 주소를 확인해 주세요.");
        }
    }

    /** 저장한 글 → 링크 목록 */
    public static List<String> splitLinks(String stored) {
        if (stored == null || stored.isBlank()) {
            return List.of();
        }
        return new ArrayList<>(Arrays.stream(stored.split("\n")).filter(s -> !s.isBlank()).toList());
    }
}
