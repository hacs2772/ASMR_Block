package com.asmrblock.share;

import com.asmrblock.block.Block;
import com.asmrblock.category.SoundCategory;
import com.asmrblock.playlist.LayerRole;
import com.asmrblock.playlist.Playlist;
import com.asmrblock.playlist.PlaylistBlock;
import com.asmrblock.playlist.PlaylistLayer;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;

/** 공유 카드 그림: 불 켜진 블록이 화면 안에 있고, 모서리는 밤. SHARE_OUT=폴더 를 주면 그림을 저장해서 눈으로 볼 수 있음 */
class ShareCardRendererTest {

    private static Block block(String code, int seconds) {
        return Block.builder().id(1L).title(code).duration(seconds).category(SoundCategory.builder().code(code).parentCode(code.split("\\.")[0]).build()).build();
    }

    private static PlaylistBlock at(Block b, int repeat, Integer start) {
        return PlaylistBlock.builder().block(b).repeatCount(repeat).startSeconds(start).build();
    }

    private static Playlist combo(List<PlaylistBlock> main, List<PlaylistBlock> mix) {
        Playlist p = new Playlist();
        List<PlaylistLayer> layers = new ArrayList<>();
        layers.add(PlaylistLayer.builder().role(LayerRole.MAIN).blocks(main).build());
        layers.add(PlaylistLayer.builder().role(LayerRole.MIX).blocks(mix).build());
        p.setLayers(layers);
        return p;
    }

    /** 가운데 띠에 불빛이 있고(밝은 점이 많음) 네 모서리는 밤 색 */
    private static void check(BufferedImage image, String name) throws IOException {
        String out = System.getenv("SHARE_OUT");
        if (out != null) {
            ImageIO.write(image, "png", new File(out, name + ".png"));
        }
        assertThat(image.getWidth()).isEqualTo(1200);
        assertThat(image.getHeight()).isEqualTo(630);
        long bright = IntStream.range(0, 1200 * 240).filter(i -> luma(image.getRGB(i % 1200, 240 + i / 1200)) > 110).count();
        assertThat(bright).as(name + " 불빛").isGreaterThan(3000);
        for (int[] c : new int[][]{{2, 2}, {1197, 2}, {2, 627}, {1197, 627}}) {
            assertThat(luma(image.getRGB(c[0], c[1]))).as(name + " 모서리").isLessThan(30);
        }
    }

    private static int luma(int rgb) {
        return ((rgb >> 16 & 255) * 3 + (rgb >> 8 & 255) * 6 + (rgb & 255)) / 10;
    }

    @Test
    @DisplayName("조합: 짧은 것·두 줄·아주 긴 것(8시간)·블록이 없는 것")
    void combos() throws IOException {
        check(ShareCardRenderer.render(combo(List.of(at(block("rain.rain", 200), 1, null), at(block("tap.tapping", 180), 1, null), at(block("whisper.whisper", 240), 1, null)), List.of()), b -> null), "combo_short");
        check(ShareCardRenderer.render(combo(List.of(at(block("tap.keyboard", 180), 2, null), at(block("crinkle.leaf", 200), 1, null), at(block("cut.soap", 180), 1, null), at(block("slime.slime", 190), 1, null)),
                List.of(at(block("nature.fire", 180), 1, 60), at(block("rain.sea", 240), 1, 480))), b -> null), "combo_two");
        check(ShareCardRenderer.render(combo(List.of(at(block("noise.color", 200), 60, null), at(block("place.cafe", 200), 90, null)),
                List.of(at(block("scratch.brush", 180), 1, 120), at(block("nature.night", 180), 150, 600))), b -> null), "combo_long");
        check(ShareCardRenderer.render(combo(List.of(at(block("tap.tapping", 20), 1, null)), List.of()), b -> null), "combo_tiny");
        check(ShareCardRenderer.render(combo(List.of(), List.of()), b -> null), "combo_none");
    }

    @Test
    @DisplayName("블록 하나·크리에이터·팅글 찾기 결과")
    void others() throws IOException {
        check(ShareCardRenderer.renderBlock(block("whisper.massage", 220), b -> null), "block_4");
        check(ShareCardRenderer.renderBlock(block("rain.tent", 12), b -> null), "block_1");
        check(ShareCardRenderer.renderBlock(block("scratch.comb", 1800), b -> null), "block_long");
        BufferedImage own = new BufferedImage(300, 500, BufferedImage.TYPE_INT_RGB);
        IntStream.range(0, 300 * 500).forEach(i -> own.setRGB(i % 300, i / 300, 0xE8D0A0));
        check(ShareCardRenderer.renderBlock(block("place.street", 180), b -> own), "block_photo");
        check(ShareCardRenderer.renderCreator(List.of(block("tap.nail", 200), block("cut.ice", 180), block("nature.bird", 240), block("place.car", 200)), b -> null), "creator");
        check(ShareCardRenderer.renderCreator(List.of(), b -> null), "creator_none");
        check(ShareCardRenderer.renderTingle(List.of(SoundCategory.builder().code("rain").build(), SoundCategory.builder().code("tap").build(), SoundCategory.builder().code("whisper").build())), "tingle_3");
        check(ShareCardRenderer.renderTingle(List.of(SoundCategory.builder().code("slime").build())), "tingle_1");
        check(ShareCardRenderer.renderTingle(List.of()), "tingle_none");
    }

    @Test
    @DisplayName("관리자가 새로 만든 묶음은 색이 가장 가까운 유리로")
    void newGroup() {
        assertThat(GlassArt.glassOf(SoundCategory.builder().code("magic").color("#58A0F0").build())).isEqualTo("rain");
        assertThat(GlassArt.glassOf(SoundCategory.builder().code("magic.wand").parentCode("magic").color("이상한 색").build())).isEqualTo("noise");
        assertThat(GlassArt.photoOf(SoundCategory.builder().code("magic").color("#58A0F0").build())).isEqualTo("rain");
        assertThat(GlassArt.glassOf(null)).isEqualTo("noise");
    }
}
