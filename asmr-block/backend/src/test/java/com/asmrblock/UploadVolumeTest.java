package com.asmrblock;

import com.asmrblock.audio.AudioService;
import com.asmrblock.audio.AudioService.Trim;
import com.asmrblock.audio.SilentAudioException;
import com.asmrblock.support.IntegrationTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;

import java.nio.file.Path;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

/** 휴대폰 녹음의 음량 맞추기: 처음부터 끝까지 똑같이 키우는지, 어떤 녹음이든 비슷한 크기로 들리는지 */
class UploadVolumeTest extends IntegrationTest {

    /** 멀리서 녹음한 탭핑 + 방 소음 (아주 작게) */
    private static final String TAPPING = "0.03*exp(-60*mod(t,0.37))*sin(2*PI*1200*t)+0.0008*(random(0)-0.5)";
    /** 녹음 버튼을 누르는 "달칵" (0.6초에 한 번, 아주 크게) */
    private static final String CLUNK = "+0.9*between(t,0.6,0.7)*exp(-60*max(0,t-0.6))*sin(2*PI*300*t)";

    @Autowired
    AudioService audio;
    @TempDir
    Path dir;

    @Test
    @DisplayName("시작할 때 달칵 한 번이 들어가도 소리가 작아지거나 듣는 중에 저절로 커지지 않음")
    void clunkDoesNotChangeTheVolume() throws Exception {
        Path plain = normalized("plain", TAPPING, 90, null);
        Path clunk = normalized("clunk", TAPPING + CLUNK, 90, null);

        double early = volume(clunk, 5, 20);
        assertThat(volume(clunk, 60, 20)).as("처음과 끝의 크기").isCloseTo(early, within(0.5));
        assertThat(early).as("달칵이 없는 녹음과 같은 크기").isCloseTo(volume(plain, 5, 20), within(1.0));
        assertThat(peak(clunk)).as("달칵도 너무 크지 않게").isLessThan(-1);
    }

    @Test
    @DisplayName("한쪽(모노)·양쪽(스테레오) 녹음, 작은·큰 녹음이 같은 크기로")
    void sameLoudnessForEveryRecording() throws Exception {
        String rain = "%s*(random(0)-0.5)";
        double mono = volume(normalized("mono", rain.formatted("0.05"), 20, null), 2, 15);
        double stereo = volume(normalized("stereo", rain.formatted("0.05") + "|" + rain.formatted("0.05"), 20, null), 2, 15);
        double loud = volume(normalized("loud", rain.formatted("1.5"), 20, new Trim(3, 18)), 2, 10);

        assertThat(stereo).isCloseTo(mono, within(0.5));
        assertThat(loud).isCloseTo(mono, within(0.5));
    }

    @Test
    @DisplayName("파형: 달칵이 있어도 나머지가 납작해지지 않고, 앞뒤 달칵은 뺀 구간을 미리 골라 줌")
    void waveformWithoutClicks() throws Exception {
        String end = CLUNK.replace("0.6,0.7", "38.6,38.7").replace("t-0.6", "t-38.6");
        var both = wave("both", TAPPING + CLUNK + end, 40);
        assertThat(both.start()).isBetween(0.7, 1.3);
        assertThat(both.end()).isBetween(38.0, 38.6);
        // 한 칸이 0.1초라 탭핑 사이 빈칸이 있음 → 1초쯤에서 가장 큰 칸
        double middleTap = IntStream.range(195, 206).mapToDouble(i -> both.peaks()[i]).max().orElse(0);
        assertThat(middleTap).as("가운데 탭핑도 잘 보임").isGreaterThan(0.6);

        var plain = wave("none", TAPPING, 40);
        assertThat(plain.start()).isZero();
        assertThat(plain.end()).isEqualTo(plain.durationSeconds());
        // 가운데 큰 소리는 녹음의 일부일 수 있어서 그대로
        var middle = wave("middle", TAPPING + CLUNK.replace("0.6,0.7", "20.6,20.7").replace("t-0.6", "t-20.6"), 40);
        assertThat(middle.start()).isZero();
        assertThat(middle.end()).isEqualTo(middle.durationSeconds());
    }

    private AudioService.Waveform wave(String name, String sound, int seconds) throws Exception {
        Path in = dir.resolve(name + ".wav");
        run("-f", "lavfi", "-i", "aevalsrc='" + sound + "':s=44100:d=" + seconds, in.toString());
        return audio.waveform(in, dir.resolve(name + ".pcm"), 400);
    }

    @Test
    @DisplayName("아무 소리도 없는 녹음은 알려 줌")
    void silence() {
        assertThatThrownBy(() -> normalized("silence", "0", 12, null)).isInstanceOf(SilentAudioException.class);
    }

    private Path normalized(String name, String sound, int seconds, Trim trim) throws Exception {
        Path in = dir.resolve(name + ".wav");
        Path out = dir.resolve(name + ".mp3");
        run("-f", "lavfi", "-i", "aevalsrc='" + sound + "':s=44100:d=" + seconds, in.toString());
        assertThat(audio.normalize(in, out, trim)).isEqualTo(trim == null ? seconds : (int) trim.length());
        return out;
    }

    private static double volume(Path file, int from, int seconds) throws Exception {
        return level("mean_volume", "-ss", String.valueOf(from), "-t", String.valueOf(seconds), "-i", file.toString());
    }

    private static double peak(Path file) throws Exception {
        return level("max_volume", "-i", file.toString());
    }

    private static double level(String name, String... input) throws Exception {
        String[] args = java.util.stream.Stream.concat(java.util.Arrays.stream(input),
                java.util.stream.Stream.of("-af", "volumedetect", "-f", "null", "-")).toArray(String[]::new);
        Matcher m = Pattern.compile(name + ": (-?[\\d.]+) dB").matcher(run(args));
        assertThat(m.find()).isTrue();
        return Double.parseDouble(m.group(1));
    }

    private static String run(String... args) throws Exception {
        java.util.List<String> command = new java.util.ArrayList<>(java.util.List.of("ffmpeg", "-nostdin", "-hide_banner", "-y"));
        command.addAll(java.util.List.of(args));
        Process process = new ProcessBuilder(command).redirectErrorStream(true).start();
        String output = new String(process.getInputStream().readAllBytes());
        assertThat(process.waitFor()).as(output).isZero();
        return output;
    }
}
