package com.asmrblock.share;

import com.asmrblock.block.Block;
import com.asmrblock.category.SoundCategory;
import com.asmrblock.playlist.LayerRole;
import com.asmrblock.playlist.Playlist;
import com.asmrblock.playlist.PlaylistBlock;
import com.asmrblock.playlist.PlaylistLayer;

import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.geom.AffineTransform;
import java.awt.geom.Path2D;
import java.awt.geom.Rectangle2D;
import java.awt.geom.RoundRectangle2D;
import java.awt.image.BufferedImage;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.function.Function;

/**
 * 공유 링크 미리보기 그림 (1200×630): 불 끈 방의 나무판·선반 위에 불 켜진 유리 블록 (웹·앱 화면과 같은 블록, 그림 = {@link GlassArt}).
 * 조합 = 나무판에 끼운 두 줄 / 블록 = 크게 하나 / 크리에이터 = 선반에 놓인 블록들 / 팅글 찾기 = 좋아한 트리거를 긴 것부터.
 * 글자는 쓰지 않음 (제목은 카드 아래 글로 나옴), 왼쪽 위에 로고만 작게. photo = 크리에이터가 올린 사진 (없으면 null → 기본 사진)
 */
final class ShareCardRenderer {

    static final int W = 1200;
    static final int H = 630;
    static final Color NIGHT = new Color(0x0F0C0A);
    private static final Color PAPER = new Color(0xF5F0E7);
    private static final Color LAMP = new Color(0xFFE9C4);

    /** 나무판 그림: 전체 높이(칸), 판 왼쪽 끝까지, 첫째 줄·둘째 줄 블록 바닥 높이 (앱 Bench.tsx와 같은 값) */
    private static final double BENCH_H = 8.95;
    private static final double BENCH_START = 2;
    private static final double[] ROW = {1.73, 1.73 + 1.871};
    /** 선반 그림: 전체 높이, 블록 앞면 위까지 (앱 Shelf.tsx와 같은 값) */
    private static final double SHELF_H = 6.35;
    private static final double SHELF_TOP = 3.369;
    /** 이보다 긴 블록은 이만큼만 (블록 하나·크리에이터 카드. 상점 선반과 같음) */
    private static final int MAX_STUDS = 8;

    private ShareCardRenderer() {
    }

    /** 돌기 자리에 놓인 블록: x = 왼쪽에서 몇 칸째, n = 몇 칸, start·length = 초 */
    record Placed(SoundCategory category, Block block, int repeat, int x, int n, double start, double length) {
    }

    /** 조합: 첫째 줄 + 그 위 돌기에 얹힌 둘째 줄. 짧으면 가운데, 길면 처음부터 보여 주고 오른쪽은 어둠으로 */
    static BufferedImage render(Playlist playlist, Function<Block, BufferedImage> photo) {
        List<Placed> main = mainRow(playlist.layer(LayerRole.MAIN).map(PlaylistLayer::getBlocks).orElse(List.of()));
        List<Placed> mix = mixRow(playlist.layer(LayerRole.MIX).map(PlaylistLayer::getBlocks).orElse(List.of()), main);
        if (main.isEmpty() && mix.isEmpty()) {
            return renderTingle(List.of());
        }
        int studs = Math.max(end(main), end(mix));
        double most = mix.isEmpty() ? 112 : 84;
        double least = mix.isEmpty() ? 84 : 70;
        double fit = W / (studs + 2.2);
        boolean whole = fit >= least;
        double u = whole ? Math.min(most, fit) : most;
        double middle = ROW[0] + ((mix.isEmpty() ? 0 : ROW[1] - ROW[0]) + GlassArt.FACE + GlassArt.ABOVE) / 2;
        return scene(g -> {
            // 켜진 블록이 화면 가운데보다 살짝 아래에 오게 (위쪽 벽에 빛이 번질 자리)
            double floor = H * 0.56 + middle * u;
            double left = whole ? (W - studs * u) / 2 + 0.2 * u : 1.7 * u;
            bench(g, left, floor, u, whole);
            glows(g, main, 0, left, floor, u, whole);
            glows(g, mix, 1, left, floor, u, whole);
            side(g, true, whole ? 230 : 90);
            side(g, false, 230);
            bricks(g, main, 0, left, floor, u, photo);
            bricks(g, mix, 1, left, floor, u, photo);
            if (!whole) {
                side(g, false, 340);
            }
        });
    }

    /** 블록 하나를 크게 (길이 = 소리 길이) */
    static BufferedImage renderBlock(Block block, Function<Block, BufferedImage> photo) {
        int n = Math.min(MAX_STUDS, GlassArt.studs(seconds(block)));
        return row(List.of(new Placed(block.getCategory(), block, 1, 0, n, 0, 0)), Math.min(168, W / (n + 3.4)), photo);
    }

    /** 크리에이터: 선반 하나에 그 사람 블록을 들어가는 만큼 (블록이 없으면 빗소리·탭핑·귓속말 기본 블록) */
    static BufferedImage renderCreator(List<Block> blocks, Function<Block, BufferedImage> photo) {
        double least = 72;
        double gap = 0.95;
        List<Placed> placed = new ArrayList<>();
        double width = 0;
        for (Block b : blocks) {
            int n = Math.min(MAX_STUDS, GlassArt.studs(seconds(b)));
            double next = width + (placed.isEmpty() ? 0 : gap) + n;
            if (!placed.isEmpty() && next > W / least - 1.6) {
                break;
            }
            placed.add(new Placed(b.getCategory(), b, 1, 0, n, 0, 0));
            width = next;
        }
        if (placed.isEmpty()) {
            for (SoundCategory c : DEFAULTS) {
                width += (placed.isEmpty() ? 0 : gap) + 3;
                placed.add(new Placed(c, null, 1, 0, 3, 0, 0));
            }
        }
        double total = width;
        double u = Math.min(112, W / (total + 1.6));
        return scene(g -> {
            double top = H * 0.56 - (SHELF_TOP + GlassArt.FACE / 2 - GlassArt.ABOVE / 2) * u;
            GlassArt.place(g, GlassArt.shelf(), -2 * u, top, u / GlassArt.WOOD_U);
            fade(g, top, top + SHELF_H * u, 4.0 * u, 0.62 * u);
            double left = (W - total * u) / 2 + 0.2 * u;
            double[] xs = new double[placed.size()];
            for (int i = 0; i < xs.length; i++) {
                xs[i] = i == 0 ? left : xs[i - 1] + (placed.get(i - 1).n() + gap) * u;
            }
            for (int i = 0; i < xs.length; i++) {
                GlassArt.glow(g, "s", placed.get(i).category(), placed.get(i).n(), MAX_STUDS, xs[i] - 4 * u, top + (SHELF_TOP - 2.969) * u, u);
            }
            side(g, true, 230);
            side(g, false, 230);
            for (int i = xs.length - 1; i >= 0; i--) {
                Placed p = placed.get(i);
                GlassArt.block(g, p.category(), p.block() == null ? null : photo.apply(p.block()), p.n(), 1, MAX_STUDS + 2, xs[i], top + SHELF_TOP * u, u);
            }
        });
    }

    /** 팅글 찾기 결과 (V26): 좋아한 트리거를 한 줄로, 많이 좋아한 것일수록 길게 (1~3개, 없으면 기본 블록 셋) */
    static BufferedImage renderTingle(List<SoundCategory> liked) {
        List<SoundCategory> picks = liked.isEmpty() ? DEFAULTS : liked.stream().limit(3).toList();
        int[] lengths = liked.isEmpty() ? new int[]{3, 3, 3} : new int[]{5, 4, 3};
        List<Placed> placed = new ArrayList<>();
        int x = 0;
        for (int i = 0; i < picks.size(); i++) {
            placed.add(new Placed(picks.get(i), null, 1, x, lengths[i], 0, 0));
            x += lengths[i];
        }
        return row(placed, Math.min(140, W / (x + 2.0)), b -> null);
    }

    /** 나무판 가운데 한 줄 */
    private static BufferedImage row(List<Placed> placed, double u, Function<Block, BufferedImage> photo) {
        int studs = end(placed);
        return scene(g -> {
            double floor = H * 0.555 + (ROW[0] + (GlassArt.FACE + GlassArt.ABOVE) / 2) * u;
            double left = (W - studs * u) / 2 + 0.2 * u;
            bench(g, left, floor, u, true);
            glows(g, placed, 0, left, floor, u, true);
            side(g, true, 230);
            side(g, false, 230);
            bricks(g, placed, 0, left, floor, u, photo);
        });
    }

    /** 벽 + 나무판. left = 첫 돌기 자리, floor = 판 그림의 맨 아래. whole이면 판이 양쪽으로 이어지고, 아니면 판의 왼쪽 끝이 보임 */
    private static void bench(Graphics2D g, double left, double floor, double u, boolean whole) {
        double top = floor - BENCH_H * u;
        // 이어지는 판은 돌기 자리만 맞춰서 그림 가운데 쪽을 씀
        double from = whole ? left / u - Math.floor(left / u) - 7 : left / u - BENCH_START;
        GlassArt.place(g, GlassArt.bench(), from * u, top, u / GlassArt.WOOD_U);
        fade(g, top, floor, 5.2 * u, 1.05 * u);
    }

    /** 한 줄의 블록이 벽과 판에 번지는 빛 (모든 블록 뒤에) */
    private static void glows(Graphics2D g, List<Placed> placed, int row, double left, double floor, double u, boolean whole) {
        int right = (int) Math.ceil((W - left) / u);
        for (Placed p : placed.stream().filter(b -> b.x() < right).toList()) {
            int visible = right - p.x() + 4;
            double x = left + (p.x() - 4) * u;
            if (row == 1) {
                GlassArt.glow(g, "u", p.category(), p.n(), visible, x, floor - GlassArt.glowHeight("u", u), u);
            } else if (whole || p.x() >= 4) {
                GlassArt.glow(g, "b", p.category(), p.n(), visible, x, floor - GlassArt.glowHeight("b", u), u);
            } else {
                // 판 왼쪽 끝 가까이: 판 위의 빛과 판 바깥의 빛을 판 끝에서 나눔
                for (String kind : new String[]{"b", "e"}) {
                    Graphics2D part = (Graphics2D) g.create();
                    part.clip(kind.equals("b") ? new Rectangle2D.Double(left, 0, W - left, H) : new Rectangle2D.Double(0, 0, left, H));
                    GlassArt.glow(part, kind, p.category(), p.n(), visible, x, floor - GlassArt.glowHeight(kind, u), u);
                    part.dispose();
                }
            }
        }
    }

    /** 한 줄의 블록: 오른쪽부터 (옆 블록의 옆면이 왼쪽 블록에 가려짐) */
    private static void bricks(Graphics2D g, List<Placed> placed, int row, double left, double floor, double u, Function<Block, BufferedImage> photo) {
        int right = (int) Math.ceil((W - left) / u);
        for (Placed p : placed.reversed()) {
            if (p.x() >= right) {
                continue;
            }
            GlassArt.block(g, p.category(), p.block() == null ? null : photo.apply(p.block()), p.n(), p.repeat(), right - p.x() + 1,
                    left + p.x() * u, floor - (ROW[row] + GlassArt.FACE) * u, u);
        }
    }

    // ---- 두 줄 → 돌기 자리 (웹 lib/glass.js comboLayout과 같은 규칙) ----

    /** 첫째 줄: 왼쪽부터 빈틈없이 */
    static List<Placed> mainRow(List<PlaylistBlock> items) {
        List<Placed> out = new ArrayList<>();
        int x = 0;
        double time = 0;
        for (PlaylistBlock pb : items) {
            if (pb.getBlock() == null) {
                continue;
            }
            double length = (double) seconds(pb.getBlock()) * repeat(pb);
            int n = GlassArt.studs(Math.round(length));
            out.add(new Placed(pb.getBlock().getCategory(), pb.getBlock(), repeat(pb), x, n, time, length));
            x += n;
            time += length;
        }
        return out;
    }

    /** 둘째 줄: 시작 시각에 가장 가까운 돌기에, 앞 블록과 겹치지 않게 */
    static List<Placed> mixRow(List<PlaylistBlock> items, List<Placed> main) {
        List<Placed> out = new ArrayList<>();
        int end = 0;
        for (PlaylistBlock pb : items.stream().filter(b -> b.getBlock() != null).sorted(Comparator.comparingInt(ShareCardRenderer::start)).toList()) {
            double length = (double) seconds(pb.getBlock()) * repeat(pb);
            int n = GlassArt.studs(Math.round(length));
            int x = (int) Math.max(end, Math.round(studAt(main, start(pb))));
            end = x + n;
            out.add(new Placed(pb.getBlock().getCategory(), pb.getBlock(), repeat(pb), x, n, start(pb), length));
        }
        return out;
    }

    /** t초가 왼쪽에서 몇 칸째인지 (첫째 줄 블록 폭 기준, 줄이 끝난 뒤는 1분 = 한 칸) */
    private static double studAt(List<Placed> main, double t) {
        for (Placed p : main) {
            if (t < p.start() + p.length()) {
                return p.x() + (t - p.start()) / p.length() * p.n();
            }
        }
        if (main.isEmpty()) {
            return t / 60.0;
        }
        Placed last = main.getLast();
        return last.x() + last.n() + (t - last.start() - last.length()) / 60.0;
    }

    private static int end(List<Placed> placed) {
        return placed.stream().mapToInt(p -> p.x() + p.n()).max().orElse(0);
    }

    private static int seconds(Block b) {
        return b.getDuration() == null ? 180 : b.getDuration();
    }

    private static int repeat(PlaylistBlock pb) {
        return pb.getRepeatCount() == null ? 1 : Math.max(1, pb.getRepeatCount());
    }

    private static int start(PlaylistBlock pb) {
        return pb.getStartSeconds() == null ? 0 : pb.getStartSeconds();
    }

    // ---- 그림판 ----

    /** 블록이 하나도 없을 때 놓는 블록 셋 */
    private static final List<SoundCategory> DEFAULTS = List.of(sound("tap.tapping"), sound("rain.rain"), sound("whisper.whisper"));

    private static SoundCategory sound(String code) {
        return SoundCategory.builder().code(code).build();
    }

    private static BufferedImage scene(java.util.function.Consumer<Graphics2D> painter) {
        BufferedImage image = new BufferedImage(W, H, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = image.createGraphics();
        try {
            GlassArt.smooth(g);
            g.setColor(NIGHT);
            g.fillRect(0, 0, W, H);
            painter.accept(g);
            logo(g, 52, 46, 60);
        } finally {
            g.dispose();
        }
        return image;
    }

    /** 벽·나무 그림의 위아래를 밤으로 스르르 (웹의 투명한 나무판 그림과 같은 모양) */
    private static void fade(Graphics2D g, double top, double bottom, double above, double below) {
        for (int y = 0; y < H; y++) {
            double c = y + 0.5;
            double alpha = c < top || c > bottom ? 1 : 1 - ease((c - top) / above) * ease((bottom - c) / below);
            if (alpha > 0) {
                g.setColor(new Color(NIGHT.getRed(), NIGHT.getGreen(), NIGHT.getBlue(), (int) Math.round(alpha * 255)));
                g.fillRect(0, y, W, 1);
            }
        }
    }

    private static double ease(double t) {
        double q = Math.min(1, Math.max(0, t));
        return q * q * (3 - 2 * q);
    }

    /** 왼쪽이나 오른쪽 끝을 어둠으로 스르르 */
    private static void side(Graphics2D g, boolean atLeft, int width) {
        for (int i = 0; i < width; i++) {
            int alpha = (int) Math.round(255 * (1 - ease((i + 0.5) / width)));
            g.setColor(new Color(NIGHT.getRed(), NIGHT.getGreen(), NIGHT.getBlue(), alpha));
            g.fillRect(atLeft ? i : W - 1 - i, 0, 1, H);
        }
    }

    /** 로고: 돌기 셋 달린 블록 하나, 안에 불이 켜져 있음 (웹 LogoMark.jsx와 같은 모양, 32×22) */
    private static void logo(Graphics2D g, double x, double y, double width) {
        Graphics2D a = (Graphics2D) g.create();
        a.transform(new AffineTransform(width / 32, 0, 0, width / 32, x, y));
        a.setStroke(new BasicStroke(1.5f));
        a.setColor(PAPER);
        for (int left : new int[]{5, 13, 21}) {
            Path2D stud = new Path2D.Double();
            stud.moveTo(left, 4.6);
            stud.lineTo(left, 2.4);
            stud.quadTo(left, 1, left + 1.4, 1);
            stud.lineTo(left + 4.6, 1);
            stud.quadTo(left + 6, 1, left + 6, 2.4);
            stud.lineTo(left + 6, 4.6);
            a.draw(stud);
        }
        a.draw(new RoundRectangle2D.Double(1, 4.8, 30, 16.2, 4, 4));
        a.setColor(LAMP);
        a.fill(new Rectangle2D.Double(4.4, 8.2, 23.2, 9.4));
        a.dispose();
    }
}
