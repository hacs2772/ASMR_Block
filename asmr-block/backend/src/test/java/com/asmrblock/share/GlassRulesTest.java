package com.asmrblock.share;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Map;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;

/** 서버가 그리는 블록(공유 카드)과 웹 화면의 블록이 같은 유리 색·같은 사진인지 (앱은 앱 jest가 웹과 비교) */
class GlassRulesTest {

    private static final Path WEB = Path.of("../frontend/src/lib");

    /** 자바스크립트 파일에서 {@code export const 이름 = { '열쇠': '값', … }} 를 읽음 */
    private static Map<String, String> table(String file, String name) throws IOException {
        Matcher body = Pattern.compile("const " + name + " = \\{(.*?)};", Pattern.DOTALL).matcher(Files.readString(WEB.resolve(file)));
        assertThat(body.find()).as(name).isTrue();
        Map<String, String> out = new HashMap<>();
        Matcher pair = Pattern.compile("'?([a-z.]+)'?: '([^']+)'").matcher(body.group(1));
        while (pair.find()) {
            out.put(pair.group(1), pair.group(2));
        }
        return out;
    }

    @Test
    @DisplayName("유리 색·번지는 빛·기본 사진 표가 웹 lib/glass.js와 같음")
    void sameAsWeb() throws IOException {
        assertThat(GlassArt.LIGHT).isEqualTo(table("glass.js", "GLASS_LIGHT"));
        assertThat(GlassArt.GLASS_BY_CODE).isEqualTo(table("glass.js", "GLASS_BY_CODE"));
        assertThat(GlassArt.PHOTO_BY_CODE).isEqualTo(table("glass.js", "PHOTO_BY_CODE"));
        assertThat(GlassArt.PHOTO_BY_GROUP).isEqualTo(table("glass.js", "PHOTO_BY_GROUP"));
        assertThat(GlassArt.TRIGGER).isEqualTo(table("blocks.js", "TRIGGER_COLOR"));
    }

    @Test
    @DisplayName("표에 있는 유리·사진은 조각 그림이 모두 있음")
    void everyPartExists() {
        for (String glass : GlassArt.LIGHT.keySet()) {
            assertThat(GlassArt.class.getResource("/share/b/" + glass + ".jpg")).as(glass).isNotNull();
            assertThat(GlassArt.class.getResource("/share/b/" + glass + "_a.jpg")).as(glass).isNotNull();
        }
        TreeSet<String> photos = new TreeSet<>(GlassArt.PHOTO_BY_CODE.values());
        photos.addAll(GlassArt.PHOTO_BY_GROUP.values());
        photos.forEach(p -> assertThat(GlassArt.class.getResource("/share/p/" + p + ".jpg")).as(p).isNotNull());
    }
}
