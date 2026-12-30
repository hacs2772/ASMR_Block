package com.asmrblock.audio;

import com.asmrblock.config.AppProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.io.BufferedInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.Set;
import java.util.Locale;
import java.util.function.DoubleConsumer;
import java.util.function.IntConsumer;

/** 오디오 처리 기능 모음 (업로드 정규화, 믹싱) */
@Slf4j
@Service
public class AudioService {

    /** 이보다 짧은 완성본은 나눠서 만들어도 별로 안 빨라서 한 번에 (초) */
    private static final int SPLIT_FROM_SECONDS = 90;

    private final FfmpegRunner ffmpeg;
    private final SplitMp3Encoder splitEncoder;
    private final AppProperties.Audio audio;
    private final MixCommandBuilder mixCommandBuilder;

    public AudioService(FfmpegRunner ffmpeg, SplitMp3Encoder splitEncoder, AppProperties properties) {
        this.ffmpeg = ffmpeg;
        this.splitEncoder = splitEncoder;
        this.audio = properties.audio();
        this.mixCommandBuilder = new MixCommandBuilder(
                properties.render().crossfadeSeconds(), properties.render().fadeSeconds());
    }

    /**
     * 업로드된 음원을 서비스 표준 형식으로 변환: 44.1kHz 스테레오 MP3 192kbps, 음량 -24 LUFS.
     * 모든 블록의 음량이 같아서, 섞거나 이어 붙여도 갑자기 커지거나 작아지지 않음.
     * 먼저 크기를 재고(Loudness) 처음부터 끝까지 똑같이 키움. (예전 loudnorm은 크기를 계속 바꿔서, 앞에 "달칵" 한 번만 있어도
     * 40초 동안 안 들리다가 갑자기 커졌음) 튀는 소리만 -2dB에서 눌러 줌
     *
     * @return 변환된 파일 길이(초)
     */
    public int normalize(Path input, Path output) {
        return normalize(input, output, null);
    }

    /**
     * normalize + 구간 자르기: trim이 있으면 그 부분만 쓰고, 잘린 앞뒤가 '뚝' 하지 않게 TRIM_FADE초씩 서서히 커지고 작아짐.
     * 자르기는 -ss가 아니라 atrim 필터로 (압축된 소리도 딱 그 자리에서 잘림)
     */
    public int normalize(Path input, Path output, Trim trim) {
        requireFormat(input, SOUND_FORMATS);
        String cut = "";
        if (trim != null) {
            double fade = Math.min(TRIM_FADE_SECONDS, trim.length() / 4);
            cut = String.format(Locale.ROOT,
                    "atrim=start=%.3f:end=%.3f,asetpts=PTS-STARTPTS,afade=t=in:st=0:d=%.2f,afade=t=out:st=%.3f:d=%.2f,",
                    trim.start(), trim.end(), fade, trim.length() - fade, fade);
        }
        Loudness[] measured = new Loudness[1];
        ffmpeg.stream(List.of("-i", input.toString(), "-vn", "-map", "0:a:0", "-af", cut + Loudness.MEASURE, "-f", "null", "-"),
                audio.processTimeout(), report -> measured[0] = Loudness.read(report));
        if (measured[0] == null) {
            throw new SilentAudioException();
        }
        String level = String.format(Locale.ROOT, "aformat=channel_layouts=stereo:sample_rates=44100,volume=%.2fdB,alimiter=limit=%.3f:attack=5:release=60:level=0",
                measured[0].gainTo(audio.targetLufs(), CEILING_DB), Math.pow(10, CEILING_DB / 20));
        ffmpeg.ffmpeg(List.of("-i", input.toString(), "-vn", "-map", "0:a:0", "-af", cut + level,
                "-ac", "2", "-c:a", "libmp3lame", "-b:a", "192k", output.toString()), audio.processTimeout());
        return duration(output);
    }

    /** 원본 보관용: 다시 인코딩하지 않고 고른 구간만 잘라 냄 (형식 그대로, 경계는 몇 ms 차이 날 수 있음) */
    public void trimCopy(Path input, Path output, Trim trim) {
        requireFormat(input, SOUND_FORMATS);
        ffmpeg.ffmpeg(List.of("-ss", seconds(trim.start()), "-i", input.toString(), "-t", seconds(trim.length()),
                "-vn", "-map", "0:a:0", "-c", "copy", output.toString()), audio.processTimeout());
    }

    /**
     * 업로드 전 "구간 고르기" 화면의 파형: 소리 크기(절댓값)를 1초에 WAVE_RATE개로 줄여서 buckets칸마다 가장 큰 값.
     * 먼저 절댓값을 쓰니 줄여도 탭핑·바스락 같은 높은 소리의 크기가 그대로 남음 (그냥 줄이면 높은 소리가 사라짐).
     * 0~1 (평소 가장 큰 소리 = 1), 작은 소리도 보이게 살짝 키움. 길이는 소수점까지. 10분짜리에 3초쯤.
     *
     * @param pcmFile 잠깐 쓰는 파일 (부르는 쪽에서 지움)
     */
    public Waveform waveform(Path input, Path pcmFile, int buckets) {
        requireFormat(input, SOUND_FORMATS);
        ffmpeg.ffmpeg(List.of("-i", input.toString(), "-vn", "-map", "0:a:0", "-af", "aeval=abs(val(0))", "-ac", "1",
                "-ar", String.valueOf(WAVE_RATE), "-f", "s16le", "-c:a", "pcm_s16le", pcmFile.toString()), audio.processTimeout());
        try {
            long samples = Files.size(pcmFile) / 2;
            if (samples < WAVE_RATE) {
                throw new AudioProcessingException("소리가 너무 짧거나 없습니다.");
            }
            float[] peaks = new float[buckets];
            int slotSize = WAVE_RATE / 10;
            double[] slots = new double[(int) (samples / slotSize) + 1]; // 0.1초마다 가장 큰 값
            try (InputStream in = new BufferedInputStream(Files.newInputStream(pcmFile), 1 << 16)) {
                long index = 0;
                int lo;
                while ((lo = in.read()) >= 0) {
                    int hi = in.read();
                    if (hi < 0) {
                        break;
                    }
                    int value = Math.abs((short) ((hi << 8) | lo));
                    int bucket = (int) Math.min(buckets - 1, index * buckets / samples);
                    peaks[bucket] = Math.max(peaks[bucket], value);
                    int slot = (int) Math.min(slots.length - 1, index / slotSize);
                    slots[slot] = Math.max(slots[slot], value);
                    index++;
                }
            }
            // 평소 가장 큰 소리를 1로 (녹음 버튼 "달칵"처럼 튀는 순간이 1이 되면 나머지가 납작해져서 어디를 자를지 안 보임)
            double usual = Loudness.usualPeak(slots);
            for (int i = 0; i < buckets; i++) {
                double level = usual > 0 ? Math.pow(Math.min(1, peaks[i] / usual), 0.6) : 0;
                peaks[i] = Math.round(level * 1000) / 1000f;
            }
            double length = samples / (double) WAVE_RATE;
            double[] clean = withoutClicks(slots, usual, length);
            return new Waveform(length, peaks, clean[0], clean[1]);
        } catch (IOException e) {
            throw new AudioProcessingException("파형을 만들 수 없습니다.", e);
        }
    }

    /**
     * 앞뒤 CLICK_WITHIN초 안에 평소보다 훨씬 큰 소리(녹음 버튼을 누르거나 휴대폰을 내려놓는 "달칵")가 있으면 그걸 뺀 구간, 없으면 처음~끝.
     * 짧은 녹음은 남는 게 없을 수 있어서 그대로 둠
     */
    static double[] withoutClicks(double[] slots, double usual, double length) {
        double start = 0;
        double end = length;
        if (usual > 0 && length >= CLICK_WITHIN * 2 + 14) {
            int near = (int) (CLICK_WITHIN * 10);
            int last = (int) (length * 10);
            for (int i = 0; i < near; i++) {
                if (slots[i] > usual * CLICK_RATIO) {
                    start = (i + 4) / 10.0; // 울림까지 지나서
                }
            }
            for (int i = Math.min(slots.length - 1, last); i > last - near; i--) {
                if (slots[i] > usual * CLICK_RATIO) {
                    end = (i - 2) / 10.0;
                }
            }
        }
        return new double[]{start, end};
    }

    private static String seconds(double value) {
        return String.format(Locale.ROOT, "%.3f", value);
    }

    /** 가장 큰 순간도 이만큼은 아래로 (dB) */
    private static final double CEILING_DB = -2;
    /** 잘린 앞뒤를 부드럽게 (초) */
    public static final double TRIM_FADE_SECONDS = 0.5;
    /** 파형용으로 줄인 1초당 소리 개수 (1시간 = 7MB 정도) */
    static final int WAVE_RATE = 1000;

    /** 녹음 버튼 소리를 찾아보는 앞뒤 시간(초) · 평소 가장 큰 소리의 몇 배부터 그 소리로 볼지 (2.5배 = 8dB) */
    private static final double CLICK_WITHIN = 3;
    private static final double CLICK_RATIO = 2.5;

    /** 고른 구간 (초) */
    public record Trim(double start, double end) {
        public double length() {
            return end - start;
        }
    }

    /** 파형: 길이(초, 소수점) + 칸마다 0~1 + 앞뒤 녹음 버튼 소리를 뺀 구간 (없으면 0 ~ 길이) */
    public record Waveform(double durationSeconds, float[] peaks, double start, double end) {
    }

    /**
     * 플레이리스트 구성을 하나의 파일로 합침.
     * @param onProgress 진행률(0~99) 알림. 끝나면 호출하는 쪽에서 100으로
     * @return 결과 파일 길이(초)
     */
    public int mix(MixPlan plan, IntConsumer onProgress) {
        MixCommandBuilder.Command command = mixCommandBuilder.build(plan);
        double total = Math.max(1, command.durationSeconds());
        // 긴 조합(최대 10시간)도 끝낼 수 있게: 기본 제한시간과 "길이의 1/5" 중 큰 값
        Duration timeout = Duration.ofSeconds(Math.max(audio.processTimeout().toSeconds(), (long) (total / 5)));
        DoubleConsumer progress = seconds -> onProgress.accept((int) Math.min(99, Math.floor(seconds * 100 / total)));
        if (total < SPLIT_FROM_SECONDS || !mixInPieces(command, timeout, progress)) {
            ffmpeg.ffmpeg(command.args(), timeout, progress);
        }
        return duration(plan.output());
    }

    /** 나눠서 빨리 만들기. 무슨 이유로든 안 되면 false → 예전처럼 한 번에 (느릴 뿐 결과는 같음) */
    private boolean mixInPieces(MixCommandBuilder.Command command, Duration timeout, DoubleConsumer progress) {
        try {
            splitEncoder.encode(command, timeout, progress);
            return true;
        } catch (RuntimeException | OutOfMemoryError e) {
            if (Thread.currentThread().isInterrupted()) {
                throw e; // 서버를 끄는 중
            }
            log.warn("완성본을 나눠서 만들지 못해 한 번에 만들어요: {}", e.toString());
            return false;
        }
    }

    /**
     * 맛보기 파일: 앞 seconds초만 잘라 끝 3초를 서서히 줄임 (128kbps).
     */
    public void preview(Path input, Path output, int seconds) {
        int length = Math.max(1, Math.min(seconds, duration(input)));
        double fade = Math.min(3.0, length / 3.0);
        ffmpeg.ffmpeg(List.of(
                "-i", input.toString(),
                "-t", String.valueOf(length),
                "-af", String.format(Locale.ROOT, "afade=t=out:st=%.2f:d=%.2f", length - fade, fade),
                "-ac", "2", "-c:a", "libmp3lame", "-b:a", "128k",
                output.toString()), audio.processTimeout());
    }

    /**
     * 블록 영상: "진짜 그 장소·그 장면이구나" 하고 보는 용도라 화질보다 가볍게.
     * 480p · 24fps · 소리 없음(소리는 블록 음원) · 휴대폰에서 바로 재생되는 mp4
     */
    public void blockVideo(Path input, Path output) {
        blockVideo(input, output, null);
    }

    /**
     * blockVideo + 구간 자르기: 소리(normalize의 atrim)와 같은 구간을 잘라 싱크가 맞음.
     * 영상은 소리를 빼고(-an) 다시 인코딩하니 -ss로 빠르고 정확하게
     */
    public void blockVideo(Path input, Path output, Trim trim) {
        requireFormat(input, VIDEO_FORMATS);
        List<String> args = new java.util.ArrayList<>();
        if (trim != null) {
            args.addAll(List.of("-ss", seconds(trim.start())));
        }
        args.addAll(List.of("-i", input.toString()));
        if (trim != null) {
            args.addAll(List.of("-t", seconds(trim.length())));
        }
        args.addAll(List.of(
                "-an", "-map", "0:v:0",
                "-vf", "scale=-2:'min(480,ih)':flags=bicubic,fps=24",
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "32", "-pix_fmt", "yuv420p",
                "-movflags", "+faststart",
                output.toString()));
        ffmpeg.ffmpeg(args, audio.processTimeout());
    }

    /** 블록 겉면 사진: 가로 최대 640px jpg (블록 모양에 맞게 자르는 건 화면에서) */
    public void coverImage(Path input, Path output) {
        requireFormat(input, IMAGE_FORMATS);
        ffmpeg.ffmpeg(List.of(
                "-i", input.toString(),
                "-vf", "scale='min(640,iw)':-2",
                "-frames:v", "1", "-q:v", "4",
                output.toString()), audio.processTimeout());
    }

    /** 크리에이터 프로필 사진 (V28): 가운데를 정사각형으로 잘라 256px jpg */
    public void avatarImage(Path input, Path output) {
        requireFormat(input, IMAGE_FORMATS);
        ffmpeg.ffmpeg(List.of(
                "-i", input.toString(),
                "-vf", "crop='min(iw,ih)':'min(iw,ih)',scale=256:256",
                "-frames:v", "1", "-q:v", "4",
                output.toString()), audio.processTimeout());
    }

    /** 스티커 그림 (관리자 업로드): 256px 안으로 줄인 투명 배경 PNG */
    public void stickerImage(Path input, Path output) {
        requireFormat(input, IMAGE_FORMATS);
        ffmpeg.ffmpeg(List.of(
                "-i", input.toString(),
                "-vf", "scale=w='min(256,iw)':h='min(256,ih)':force_original_aspect_ratio=decrease",
                "-frames:v", "1", "-pix_fmt", "rgba",
                output.toString()), audio.processTimeout());
    }

    /**
     * 보안: 올린 파일이 진짜 소리·영상·사진 형식인지 (ffprobe가 알아낸 형식 이름으로).
     * 확장자는 mp3인데 속은 재생목록(hls)·이어 붙이기 목록(concat)·글자 파일 같은 것이면 처리하지 않음
     */
    static final Set<String> SOUND_FORMATS = Set.of("mp3", "wav", "flac", "ogg", "mov", "mp4", "m4a", "3gp", "3g2", "mj2",
            "aac", "matroska", "webm", "aiff", "amr", "avi", "caf", "w64");
    static final Set<String> VIDEO_FORMATS = Set.of("mov", "mp4", "m4a", "3gp", "3g2", "mj2", "matroska", "webm", "avi");
    static final Set<String> IMAGE_FORMATS = Set.of("image2", "jpeg_pipe", "png_pipe", "webp_pipe", "gif");

    void requireFormat(Path input, Set<String> allowed) {
        String format = ffmpeg.probeFormat(input);
        if (!isAllowed(format, allowed)) {
            throw new AudioProcessingException("올릴 수 없는 파일 형식이에요: " + (format.isBlank() ? "알 수 없음" : format));
        }
    }

    static boolean isAllowed(String formatName, Set<String> allowed) {
        if (formatName == null || formatName.isBlank()) {
            return false;
        }
        for (String part : formatName.split(",")) {
            if (allowed.contains(part.trim())) {
                return true;
            }
        }
        return false;
    }

    public int duration(Path file) {
        return ffmpeg.probeDurationSeconds(file);
    }

    /** 길이(초, 소수점) */
    public double exactDuration(Path file) {
        return ffmpeg.probeDuration(file);
    }

    public Duration timeout() {
        return audio.processTimeout();
    }
}
