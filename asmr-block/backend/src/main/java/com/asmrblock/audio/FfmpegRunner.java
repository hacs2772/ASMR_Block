package com.asmrblock.audio;

import com.asmrblock.config.AppProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.DoubleConsumer;

/** ffmpeg / ffprobe 실행기. 실패하거나 시간이 너무 걸리면 AudioProcessingException. */
@Slf4j
@Component
public class FfmpegRunner {

    /** 소리를 만드는 동안 사이트·DB가 느려지지 않게 뒷순위로 실행 (숫자가 클수록 양보, 리눅스·맥에만 있음) */
    private static final int LOW = 5;
    private static final int LOWEST = 12;
    private static final Path NICE = Path.of("/usr/bin/nice");

    private final String ffmpegPath;
    private final String ffprobePath;

    @Autowired
    public FfmpegRunner(AppProperties properties) {
        this(properties.audio().ffmpegPath(), properties.audio().ffprobePath());
    }

    FfmpegRunner(String ffmpegPath, String ffprobePath) {
        this.ffmpegPath = ffmpegPath;
        this.ffprobePath = ffprobePath;
    }

    /** ffmpeg 실행. args에는 "ffmpeg"를 뺀 나머지 인자를 넣습니다. */
    public void ffmpeg(List<String> args, Duration timeout) {
        ffmpeg(args, timeout, seconds -> { });
    }

    /** onProgress: 처리한 오디오 길이(초). args에 "-progress pipe:1" 이 있을 때 호출됨 */
    public void ffmpeg(List<String> args, Duration timeout, DoubleConsumer onProgress) {
        run(ffmpegCommand(args, LOW), timeout, onProgress);
    }

    private List<String> ffmpegCommand(List<String> args, int nice) {
        List<String> command = new ArrayList<>();
        if (Files.isExecutable(NICE)) {
            command.addAll(List.of(NICE.toString(), "-n", String.valueOf(nice)));
        }
        command.add(ffmpegPath);
        command.addAll(List.of("-nostdin", "-hide_banner", "-loglevel", "error", "-y"));
        command.addAll(localFilesOnly(args));
        return command;
    }

    /**
     * 보안: 모든 입력(-i) 앞에 "-protocol_whitelist file" → 올린 파일 안에 숨긴 인터넷 주소·다른 프로토콜을
     * ffmpeg가 따라가지 못하게 (재생목록으로 위장한 파일로 서버 안쪽을 엿보는 공격 막기).
     * 서버가 직접 넣어 주는 소리(pipe:0, convert)는 pipe만
     */
    static List<String> localFilesOnly(List<String> args) {
        List<String> out = new ArrayList<>(args.size() + 8);
        for (int i = 0; i < args.size(); i++) {
            if ("-i".equals(args.get(i))) {
                out.add("-protocol_whitelist");
                out.add("pipe:0".equals(args.get(i + 1)) ? "pipe" : "file");
            }
            out.add(args.get(i));
        }
        return out;
    }

    /** ffmpeg가 표준 출력(args 끝의 "pipe:1")으로 내보내는 소리를 받아 쓰는 쪽 */
    @FunctionalInterface
    public interface OutputReader {
        void read(InputStream output) throws IOException;
    }

    /** 결과를 파일로 쓰지 않고 바로 넘겨받기: reader가 표준 출력을 끝까지 읽음. reader가 실패하면 ffmpeg도 멈춤 */
    public void stream(List<String> args, Duration timeout, OutputReader reader) {
        stream(ffmpegCommand(args, LOW), null, 0, timeout, reader);
    }

    /**
     * 메모리에 있는 소리(앞에서 length바이트)를 다른 형식으로: args는 "-i pipe:0 … pipe:1".
     * 여러 개가 같이 돌면서 소리를 섞는 쪽(stream)을 기다리게 하지 않도록 더 뒷순위로
     */
    public byte[] convert(List<String> args, byte[] sound, int length, Duration timeout) {
        byte[][] result = new byte[1][];
        stream(ffmpegCommand(args, LOWEST), sound, length, timeout, output -> result[0] = output.readAllBytes());
        return result[0];
    }

    private void stream(List<String> command, byte[] input, int length, Duration timeout, OutputReader reader) {
        Process process = start(new ProcessBuilder(command));
        StringBuilder errors = new StringBuilder();
        Thread errorReader = Thread.ofVirtual().start(() -> {
            try (var in = new BufferedReader(new InputStreamReader(process.getErrorStream(), StandardCharsets.UTF_8))) {
                in.lines().forEach(line -> append(errors, line));
            } catch (IOException | UncheckedIOException ignored) {
                // 프로세스가 강제 종료되면 여기로 옴
            }
        });
        if (input != null) {
            // 넣기와 받기를 같이 해야 함 (한쪽만 하면 통로가 가득 차서 서로 기다림)
            Thread.ofVirtual().start(() -> {
                try (OutputStream in = process.getOutputStream()) {
                    in.write(input, 0, length);
                } catch (IOException ignored) {
                    // ffmpeg가 먼저 끝남 → 아래에서 종료 코드로 알 수 있음
                }
            });
        }
        AtomicBoolean late = new AtomicBoolean();
        Thread watchdog = Thread.ofVirtual().start(() -> {
            try {
                if (!process.waitFor(timeout.toMillis(), TimeUnit.MILLISECONDS)) {
                    late.set(true);
                    process.destroyForcibly();
                }
            } catch (InterruptedException ignored) {
                // 먼저 끝나서 더 지켜볼 필요가 없음
            }
        });

        try (InputStream output = process.getInputStream()) {
            reader.read(output);
            process.waitFor();
            errorReader.join();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new AudioProcessingException("오디오 처리가 중단되었습니다.", e);
        } catch (IOException e) {
            throw new AudioProcessingException("오디오 처리 실패: " + e.getMessage(), e);
        } finally {
            watchdog.interrupt();
            process.destroyForcibly();
        }
        if (late.get()) {
            throw new AudioProcessingException("오디오 처리 시간이 초과되었습니다.");
        }
        if (process.exitValue() != 0) {
            throw new AudioProcessingException("오디오 처리 실패: " + tail(errors.toString()));
        }
    }

    /** 파일 형식 이름 (ffprobe format_name, 예: "mp3", "mov,mp4,m4a,3gp,3g2,mj2") */
    public String probeFormat(Path file) {
        return run(List.of(ffprobePath, "-v", "error", "-protocol_whitelist", "file",
                "-show_entries", "format=format_name", "-of", "csv=p=0", file.toString()), Duration.ofSeconds(30),
                seconds -> { }).trim();
    }

    /** 오디오 길이(초, 반올림) */
    public int probeDurationSeconds(Path file) {
        return (int) Math.round(probeDuration(file));
    }

    /** 오디오 길이(초, 소수점) */
    public double probeDuration(Path file) {
        String output = run(List.of(ffprobePath, "-v", "error", "-protocol_whitelist", "file",
                "-show_entries", "format=duration", "-of", "csv=p=0", file.toString()), Duration.ofSeconds(30),
                seconds -> { });
        try {
            return Double.parseDouble(output.trim());
        } catch (NumberFormatException e) {
            throw new AudioProcessingException("오디오 길이를 읽을 수 없습니다.");
        }
    }

    private String run(List<String> command, Duration timeout, DoubleConsumer onProgress) {
        Process process = start(new ProcessBuilder(command).redirectErrorStream(true));

        // 출력 버퍼가 가득 차서 프로세스가 멈추지 않도록 별도 스레드에서 한 줄씩 계속 읽음
        StringBuilder output = new StringBuilder();
        Thread reader = Thread.ofVirtual().start(() -> {
            try (var in = new BufferedReader(new InputStreamReader(process.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = in.readLine()) != null) {
                    if (line.startsWith("out_time_us=")) {
                        reportProgress(line.substring("out_time_us=".length()), onProgress);
                    } else if (!line.contains("=") || line.startsWith("[")) {
                        // 진행률 줄(key=value)이 아닌 것만 오류 메시지용으로 보관
                        append(output, line);
                    }
                }
            } catch (IOException ignored) {
                // 프로세스가 강제 종료되면 여기로 옴
            }
        });

        try {
            if (!process.waitFor(timeout.toMillis(), TimeUnit.MILLISECONDS)) {
                process.destroyForcibly();
                throw new AudioProcessingException("오디오 처리 시간이 초과되었습니다.");
            }
            reader.join();
        } catch (InterruptedException e) {
            process.destroyForcibly();
            Thread.currentThread().interrupt();
            throw new AudioProcessingException("오디오 처리가 중단되었습니다.", e);
        }

        if (process.exitValue() != 0) {
            throw new AudioProcessingException("오디오 처리 실패: " + tail(output.toString()));
        }
        return output.toString();
    }

    private static Process start(ProcessBuilder builder) {
        log.debug("실행: {}", String.join(" ", builder.command()));
        try {
            return builder.start();
        } catch (IOException e) {
            throw new AudioProcessingException("ffmpeg를 실행할 수 없습니다. 설치되어 있는지 확인하세요.", e);
        }
    }

    /** 오류 메시지용으로 최대 20KB까지만 모음 */
    private static void append(StringBuilder text, String line) {
        if (text.length() < 20_000) {
            text.append(line).append('\n');
        }
    }

    private static void reportProgress(String microseconds, DoubleConsumer onProgress) {
        try {
            long us = Long.parseLong(microseconds.trim());
            if (us > 0) {
                onProgress.accept(us / 1_000_000.0);
            }
        } catch (NumberFormatException ignored) {
            // "N/A" 등은 무시
        }
    }

    private static String tail(String text) {
        String trimmed = text.strip();
        return trimmed.length() <= 500 ? trimmed : trimmed.substring(trimmed.length() - 500);
    }
}
