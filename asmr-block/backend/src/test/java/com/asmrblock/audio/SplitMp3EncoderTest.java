package com.asmrblock.audio;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;
import static org.junit.jupiter.params.provider.Arguments.arguments;

/** 긴 완성본을 나눠서 만들어도 한 번에 만든 것과 같은 소리인지 (ffmpeg 필요, DB 없이) */
class SplitMp3EncoderTest {

    private static final Duration LIMIT = Duration.ofMinutes(1);
    /** 검사에서는 조각을 짧게(약 5초) 나눠서 이은 자리를 여러 군데 만듦 */
    private static final int PIECE = 200;

    private final FfmpegRunner ffmpeg = new FfmpegRunner("ffmpeg", "ffprobe");

    @TempDir
    Path dir;

    /** 또렷한 화음: 원래 잡음이 거의 없어서 조금만 튀어도 드러남 */
    private static final String CHORD = "aevalsrc='0.2*sin(2*PI*440*t)+0.1*sin(2*PI*3000*t)"
            + "|0.2*sin(2*PI*660*t)+0.1*sin(2*PI*5000*t)':s=44100";
    /** 탭핑 + 양쪽이 다른 잡음: 칸마다 앞에 맡겨 두는 양이 크게 오르내림 */
    private static final String TAPPING = "aevalsrc='0.5*exp(-60*mod(t,0.37))*sin(2*PI*1800*t)+0.04*(random(0)-0.5)"
            + "|0.4*exp(-50*mod(t+0.1,0.53))*sin(2*PI*2300*t)+0.04*(random(1)-0.5)':s=44100";

    static Stream<Arguments> sounds() {
        return Stream.of(arguments("화음", 160, CHORD), arguments("탭핑", 160, TAPPING), arguments("탭핑", 128, TAPPING));
    }

    @ParameterizedTest(name = "{0} {1}kbps")
    @MethodSource("sounds")
    @DisplayName("이은 자리에서 튀는 소리가 없고, 길이가 샘플 하나까지 같음")
    void seamless(String name, int kbps, String sound) throws IOException {
        // 길이가 mp3 칸(1152샘플)으로 딱 나눠떨어지지 않게
        Path source = dir.resolve("source.wav");
        ffmpeg.ffmpeg(List.of("-filter_complex", sound + ":d=33.337[out]", "-map", "[out]", source.toString()), LIMIT);
        List<Double> progress = new ArrayList<>();

        Path split = dir.resolve("split.mp3");
        SplitMp3Encoder encoder = new SplitMp3Encoder(ffmpeg, PIECE, 3);
        encoder.encode(command(source, kbps, split), LIMIT, progress::add);
        encoder.close();
        Path whole = dir.resolve("whole.mp3");
        ffmpeg.ffmpeg(command(source, kbps, whole).args(), LIMIT);

        short[] original = pcm(source);
        short[] joined = pcm(split);
        assertThat(joined).hasSameSizeAs(original);
        assertThat(pcm(whole)).hasSameSizeAs(original);
        assertThat(ffmpeg.probeDuration(split)).isCloseTo(ffmpeg.probeDuration(whole), within(0.05));
        assertThat((double) Files.size(split)).isCloseTo(Files.size(whole), within(2000.0));

        // 조각 6개 = 이은 자리 5곳
        assertThat(progress).hasSize(7).isSorted();

        double[] noise = noise(original, joined);
        double[] usual = noise(original, pcm(whole));
        for (int frame = 0; frame < noise.length; frame++) {
            double limit = 0;
            for (int near = Math.max(0, frame - 3); near <= Math.min(noise.length - 1, frame + 3); near++) {
                limit = Math.max(limit, usual[near]);
            }
            assertThat(noise[frame]).as("%.2f초의 잡음 (한 번에 만들었을 때 %.1f)", frame * 1152 / 44100.0, limit)
                    .isLessThan(limit * 1.8 + 3);
        }
    }

    @Test
    @DisplayName("mp3 조각이 이상하면 이어 붙이지 않고 알림 → AudioService가 한 번에 다시 만듦")
    void broken() {
        assertThatThrownBy(() -> Mp3Splicer.parse(new byte[1000])).isInstanceOf(AudioProcessingException.class);
        assertThatThrownBy(() -> Mp3Splicer.parse(new byte[0])).isInstanceOf(AudioProcessingException.class);

        SplitMp3Encoder encoder = new SplitMp3Encoder(ffmpeg, PIECE, 2);
        assertThatThrownBy(() -> encoder.encode(command(dir.resolve("missing.wav"), 160, dir.resolve("out.mp3")), LIMIT, s -> { }))
                .isInstanceOf(AudioProcessingException.class);
        encoder.close();
    }

    private static MixCommandBuilder.Command command(Path source, int kbps, Path output) {
        return new MixCommandBuilder.Command(List.of("-i", source.toString(), "-map", "0:a"), kbps, 33.3, output);
    }

    /** 풀어서 16비트 스테레오 샘플로 */
    private short[] pcm(Path file) {
        byte[][] bytes = new byte[1][];
        ffmpeg.stream(List.of("-i", file.toString(), "-f", "s16le", "-ar", "44100", "-ac", "2", "pipe:1"), LIMIT,
                output -> bytes[0] = output.readAllBytes());
        short[] samples = new short[bytes[0].length / 2];
        ByteBuffer.wrap(bytes[0]).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer().get(samples);
        return samples;
    }

    /** mp3 한 칸(26ms)마다 원래 소리와 얼마나 다른지 (RMS) */
    private static double[] noise(short[] original, short[] made) {
        int step = Mp3Splicer.FRAME_SAMPLES * 2;
        double[] noise = new double[original.length / step];
        for (int frame = 0; frame < noise.length; frame++) {
            double sum = 0;
            for (int i = frame * step; i < (frame + 1) * step; i++) {
                double diff = original[i] - made[i];
                sum += diff * diff;
            }
            noise[frame] = Math.sqrt(sum / step);
        }
        return noise;
    }
}
