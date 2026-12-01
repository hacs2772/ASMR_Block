package com.asmrblock.user;

import com.asmrblock.common.ApiException;

import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * 닉네임 정리·검사 (가입·내 정보 바꾸기 둘 다).
 * 닉네임은 블록 카드·크리에이터 페이지·공유 미리보기에 그대로 보이므로
 * 앞뒤 빈칸, 보이지 않는 글자(폭 없는 빈칸·글자 방향 바꾸기), 운영진처럼 보이는 이름을 막음
 */
public final class Nicknames {

    static final int MIN = 2;
    static final int MAX = 20;

    /** 제어 문자·서식 문자(폭 없는 빈칸, 글자 방향 바꾸기 등)·줄 나눔 */
    private static final Pattern INVISIBLE = Pattern.compile("[\\p{Cc}\\p{Cf}\\p{Zl}\\p{Zp}\\p{Co}\\p{Cs}\\x{3164}\\x{115F}\\x{1160}\\x{FFA0}\\x{2800}]");
    private static final Pattern SPACES = Pattern.compile("[\\s\\p{Zs}]+");

    /** 빈칸을 빼고 소문자로 바꾼 이름이 이것과 같으면 안 됨 */
    private static final Set<String> RESERVED = Set.of(
            "admin", "administrator", "root", "system", "official", "support", "staff", "moderator",
            "관리자", "운영자", "운영진", "운영팀", "고객센터", "공식", "시스템"); // i18n-ok (비교용, 화면에 안 나감)
    /** 이 말이 들어가면 안 됨 (서비스 이름·운영진 사칭) */
    private static final Set<String> RESERVED_PARTS = Set.of("asmrblock", "에이에스엠알블록", "관리자", "운영자", "운영팀"); // i18n-ok (비교용)

    private Nicknames() {
    }

    /** 정리한 닉네임을 돌려주거나, 쓸 수 없으면 400 */
    public static String normalize(String raw) {
        if (raw == null) {
            throw ApiException.badRequest("닉네임은 필수입니다.");
        }
        if (INVISIBLE.matcher(raw).find()) {
            throw ApiException.badRequest("닉네임에 쓸 수 없는 글자가 있어요.");
        }
        String name = SPACES.matcher(raw).replaceAll(" ").strip();
        int length = name.codePointCount(0, name.length());
        if (length < MIN || length > MAX) {
            throw ApiException.badRequest("닉네임은 2~20자여야 합니다.");
        }
        String compact = SPACES.matcher(name).replaceAll("").toLowerCase(Locale.ROOT);
        if (RESERVED.contains(compact) || RESERVED_PARTS.stream().anyMatch(compact::contains)) {
            throw ApiException.badRequest("운영진이나 서비스 이름처럼 보이는 닉네임은 쓸 수 없어요.");
        }
        return name;
    }
}
