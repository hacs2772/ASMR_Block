package com.asmrblock.share;

import com.asmrblock.category.SoundCategory;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.geom.AffineTransform;
import java.awt.image.BufferedImage;
import java.awt.image.Raster;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.lang.ref.SoftReference;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import static java.util.Map.entry;

/**
 * 유리 블록 그림: 웹 {@code lib/glass.js}·{@code GlassBlock.jsx}, 앱 {@code lib/glass.ts}와 같은 규칙·같은 모양 (GlassRulesTest가 웹 파일과 비교).
 * 1분 = 돌기 한 칸, 유리 색 = 트리거 묶음, 창 안의 사진 = 크리에이터 사진 → 없으면 소리에 어울리는 기본 사진.
 * 조각 그림은 {@code resources/share} (3D로 만든 그림, {@code design/render/share_pack.py}가 만듦. 자바는 WebP를 못 읽어서 JPEG).
 */
final class GlassArt {

    /** 블록 조각의 한 칸(px) */
    static final int U = 120;
    /** 번지는 빛 조각의 한 칸(px) */
    private static final int GLOW_U = 24;
    /** 벽·나무판·선반 그림의 한 칸(px) */
    static final int WOOD_U = 96;
    /** 블록 앞면 높이(칸), 앞면 위로 돌기·윗면이 차지하는 칸 */
    static final double FACE = 1.851;
    static final double ABOVE = 0.9;
    private static final int MAX_PANES = 12;
    private static final Color INSIDE = new Color(0x0C0A09);

    /** 켜졌을 때 번지는 빛 색 (이름 = 유리 색 = 조각 파일 이름) */
    static final Map<String, String> LIGHT = Map.of(
            "tap", "#ffab4d", "scratch", "#ffcf4a", "crinkle", "#b4ea55", "whisper", "#ff7d9c", "slime", "#b07cff",
            "cut", "#ff6a2b", "rain", "#4d8bff", "nature", "#4fd98a", "place", "#2cc4c4", "noise", "#b6c4e6");
    static final Map<String, String> GLASS_BY_CODE = Map.of(
            "nature.fire", "cut", "nature.night", "slime", "rain.sea", "place", "rain.water", "place");
    static final Map<String, String> PHOTO_BY_CODE = Map.ofEntries(
            entry("tap.tapping", "wood"), entry("tap.keyboard", "keyboard"), entry("tap.click", "clock"), entry("tap.nail", "nails"), entry("tap.glass", "glass"),
            entry("scratch.scratch", "rope"), entry("scratch.brush", "brush"), entry("scratch.mic", "mic"), entry("scratch.fabric", "tweed"), entry("scratch.comb", "comb"),
            entry("crinkle.plastic", "foil"), entry("crinkle.paper", "pages"), entry("crinkle.leaf", "leaves"), entry("crinkle.foil", "foil"), entry("crinkle.bubble", "foil"),
            entry("whisper.whisper", "candle"), entry("whisper.breath", "bed"), entry("whisper.massage", "towel"), entry("whisper.mouth", "cherries"), entry("whisper.ear", "headphones"),
            entry("slime.slime", "honey"), entry("slime.wax", "wax"), entry("slime.sand", "sand"), entry("slime.squishy", "honey"),
            entry("cut.cut", "scissors"), entry("cut.crunch", "fries"), entry("cut.cook", "pot"), entry("cut.ice", "frost"), entry("cut.soap", "wax"),
            entry("rain.rain", "rain"), entry("rain.water", "stream"), entry("rain.sea", "wave"), entry("rain.tent", "tent"), entry("rain.thunder", "thunder"),
            entry("nature.wind", "forest"), entry("nature.bird", "bird"), entry("nature.fire", "fire"), entry("nature.night", "stars"), entry("nature.snow", "snow"),
            entry("place.cafe", "coffee"), entry("place.street", "crossing"), entry("place.travel", "market"), entry("place.library", "books"), entry("place.car", "drive"), entry("place.plane", "plane"),
            entry("noise.color", "clouds"), entry("noise.life", "laundry"), entry("noise.bowl", "candles"), entry("noise.radio", "radio"), entry("noise.fan", "clouds"));
    static final Map<String, String> PHOTO_BY_GROUP = Map.of(
            "tap", "wood", "scratch", "brush", "crinkle", "leaves", "whisper", "candle", "slime", "honey",
            "cut", "scissors", "rain", "rain", "nature", "forest", "place", "crossing", "noise", "clouds");
    /** 트리거 묶음 색 (관리자가 새로 만든 묶음은 색이 가장 가까운 유리로) */
    static final Map<String, String> TRIGGER = Map.of(
            "tap", "#FF8A3D", "scratch", "#F2B93B", "crinkle", "#8CCB4E", "whisper", "#FF6FA3", "slime", "#B98CF5",
            "cut", "#F2706B", "rain", "#58A6F2", "nature", "#40BF85", "place", "#25BDB0", "noise", "#9AA0AE");

    /** 조각 그림은 한 번 읽어 두고, 메모리가 모자라면 자바가 알아서 비움 */
    private static final Map<String, SoftReference<BufferedImage>> CACHE = new ConcurrentHashMap<>();

    private GlassArt() {
    }

    static int studs(long seconds) {
        return (int) Math.max(1, Math.round(seconds / 60.0));
    }

    private static String groupOf(SoundCategory c) {
        if (c == null) {
            return null;
        }
        return c.getParentCode() != null ? c.getParentCode() : c.getCode() == null ? null : c.getCode().split("\\.")[0];
    }

    /** 이 분류의 유리 색 이름 */
    static String glassOf(SoundCategory c) {
        if (c != null && c.getCode() != null && GLASS_BY_CODE.containsKey(c.getCode())) {
            return GLASS_BY_CODE.get(c.getCode());
        }
        String group = groupOf(c);
        return group != null && LIGHT.containsKey(group) ? group : nearest(c == null ? null : c.getColor());
    }

    /** 이 분류의 기본 사진 이름 */
    static String photoOf(SoundCategory c) {
        String own = c == null || c.getCode() == null ? null : PHOTO_BY_CODE.get(c.getCode());
        String group = groupOf(c);
        String shared = group == null ? null : PHOTO_BY_GROUP.get(group);
        return own != null ? own : shared != null ? shared : PHOTO_BY_GROUP.get(glassOf(c));
    }

    private static String nearest(String hex) {
        Color a;
        try {
            a = hex == null ? null : Color.decode(hex);
        } catch (NumberFormatException e) {
            a = null;
        }
        String best = "noise";
        if (a == null) {
            return best;
        }
        double least = far(a, TRIGGER.get(best));
        for (Map.Entry<String, String> e : TRIGGER.entrySet()) {
            double d = far(a, e.getValue());
            if (d < least) {
                least = d;
                best = e.getKey();
            }
        }
        return best;
    }

    private static double far(Color a, String hex) {
        Color b = Color.decode(hex);
        return Math.pow(a.getRed() - b.getRed(), 2) + Math.pow(a.getGreen() - b.getGreen(), 2) + Math.pow(a.getBlue() - b.getBlue(), 2);
    }

    /**
     * 불 켜진 블록 하나를 그림: (x, y) = 앞면 왼쪽 위, u = 한 칸(px).
     * 아주 긴 블록은 보이는 칸(visible)까지만 만들고 나머지는 화면 밖이라 그리지 않음
     */
    static void block(Graphics2D g, SoundCategory category, BufferedImage cover, int n, int repeat, int visible, double x, double y, double u) {
        boolean whole = n <= visible;
        int shown = whole ? n : visible;
        BufferedImage glass = glass(glassOf(category));
        BufferedImage art = new BufferedImage((shown + 2) * U, 3 * U, BufferedImage.TYPE_INT_ARGB_PRE);
        Graphics2D a = art.createGraphics();
        try {
            smooth(a);
            photos(a, cover != null ? cover : photo(photoOf(category)), n, repeat);
            if (n <= 3) {
                strip(a, glass, new int[]{7, 10, 14}[n - 1], n + 2, 0);
            } else {
                strip(a, glass, 0, 3, 0);
                for (int i = 3; i < (whole ? n - 1 : shown + 2); i++) {
                    strip(a, glass, 3, 1, i);
                }
                if (whole) {
                    strip(a, glass, 4, 3, n - 1);
                }
            }
        } finally {
            a.dispose();
        }
        place(g, art, x - u, y - ABOVE * u, u / U);
    }

    /** 조각 그림의 from칸부터 size칸을 블록 그림의 at칸에 */
    private static void strip(Graphics2D a, BufferedImage glass, int from, int size, int at) {
        a.drawImage(glass, at * U, 0, (at + size) * U, 3 * U, from * U, 0, (from + size) * U, 3 * U, null);
    }

    /** 창 안의 사진: 이어진 같은 블록(repeat)은 사진을 되풀이. 사진 비율은 지키고 넘치는 쪽을 자름 */
    private static void photos(Graphics2D a, BufferedImage photo, int n, int repeat) {
        double left = U * 1.165;
        double top = U * (ABOVE + 0.155);
        double width = U * (n - 0.33);
        double height = U * (FACE - 0.155 - 0.125);
        a.setColor(INSIDE);
        a.fillRect((int) left, (int) top, (int) Math.ceil(width), (int) Math.ceil(height));
        int panes = Math.max(1, Math.min(repeat, MAX_PANES));
        double gap = U * 0.045;
        double w = (width - gap * (panes - 1)) / panes;
        double scale = Math.max(w / photo.getWidth(), height / photo.getHeight());
        for (int i = 0; i < panes; i++) {
            double x = left + i * (w + gap);
            Graphics2D pane = (Graphics2D) a.create((int) Math.round(x), (int) top, (int) Math.round(w), (int) Math.ceil(height));
            place(pane, photo, (w - photo.getWidth() * scale) / 2, (height - photo.getHeight() * scale) / 2, scale);
            pane.dispose();
        }
    }

    /** 번지는 빛을 블록 앞 4칸부터 그림. kind = b 판 첫째 줄 · e 판 바깥 · u 둘째 줄 · s 선반, (x, y) = 빛 그림의 왼쪽 위 */
    static void glow(Graphics2D g, String kind, SoundCategory category, int n, int visible, double x, double y, double u) {
        Raster map = part("g/" + kind + ".png").getRaster();
        int rgb = Color.decode(LIGHT.get(glassOf(category))).getRGB() & 0xFFFFFF;
        int h = map.getHeight();
        int shown = Math.min(n, visible);
        BufferedImage art = new BufferedImage((shown + 8) * GLOW_U, h, BufferedImage.TYPE_INT_ARGB);
        for (int px = 0; px < art.getWidth(); px++) {
            int from = glowColumn(px, n);
            for (int py = 0; py < h; py++) {
                art.setRGB(px, py, map.getSample(from, py, 0) << 24 | rgb);
            }
        }
        place(g, art, x, y, u / GLOW_U);
    }

    /** 빛 그림의 px번째 세로줄이 조각 그림의 어디인지: 끝 6칸 · 가운데 1칸(되풀이) · 끝 6칸 · 1·2·3칸짜리 */
    private static int glowColumn(int px, int n) {
        if (n <= 3) {
            return new int[]{13, 22, 32}[n - 1] * GLOW_U + px;
        }
        int end = 6 * GLOW_U;
        int right = (n + 2) * GLOW_U;
        return px < end ? px : px < right ? end + (px - end) % GLOW_U : 7 * GLOW_U + px - right;
    }

    static double glowHeight(String kind, double u) {
        return part("g/" + kind + ".png").getHeight() * u / GLOW_U;
    }

    static BufferedImage bench() {
        return part("bench.jpg");
    }

    static BufferedImage shelf() {
        return part("shelf.jpg");
    }

    private static BufferedImage photo(String name) {
        return part("p/" + name + ".jpg");
    }

    /** 색 그림 + 투명도 그림 → 유리 조각 */
    private static BufferedImage glass(String name) {
        return cached("glass/" + name, () -> {
            BufferedImage color = read("b/" + name + ".jpg");
            Raster alpha = read("b/" + name + "_a.jpg").getRaster();
            BufferedImage out = new BufferedImage(color.getWidth(), color.getHeight(), BufferedImage.TYPE_INT_ARGB_PRE);
            for (int y = 0; y < out.getHeight(); y++) {
                for (int x = 0; x < out.getWidth(); x++) {
                    int a = alpha.getSample(x, y, 0);
                    // JPEG이 테두리 바깥에 남긴 아주 옅은 얼룩은 지움
                    out.setRGB(x, y, a < 7 ? 0 : a << 24 | color.getRGB(x, y) & 0xFFFFFF);
                }
            }
            return out;
        });
    }

    private static BufferedImage part(String name) {
        return cached(name, () -> read(name));
    }

    private interface Loader {
        BufferedImage load() throws IOException;
    }

    private static BufferedImage cached(String key, Loader loader) {
        SoftReference<BufferedImage> kept = CACHE.get(key);
        BufferedImage image = kept == null ? null : kept.get();
        if (image == null) {
            try {
                image = loader.load();
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
            CACHE.put(key, new SoftReference<>(image));
        }
        return image;
    }

    private static BufferedImage read(String name) throws IOException {
        try (InputStream in = GlassArt.class.getResourceAsStream("/share/" + name)) {
            if (in == null) {
                throw new IOException("공유 그림 조각이 없어요: " + name); // i18n-ok
            }
            return ImageIO.read(in);
        }
    }

    static void place(Graphics2D g, BufferedImage image, double x, double y, double scale) {
        AffineTransform at = new AffineTransform(scale, 0, 0, scale, x, y);
        g.drawImage(image, at, null);
    }

    static void smooth(Graphics2D g) {
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
        g.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE);
        g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
    }
}
