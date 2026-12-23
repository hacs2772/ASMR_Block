package com.asmrblock.audio;

import jakarta.annotation.PreDestroy;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.io.BufferedOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.file.Files;
import java.nio.file.StandardOpenOption;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.function.DoubleConsumer;

/**
 * 긴 완성본을 빨리 만들기.
 *
 * mp3로 바꾸는 일은 소리를 섞는 일보다 3배쯤 오래 걸리는데 ffmpeg는 그걸 한 번에 하나씩만 함 (20분짜리가 30초쯤).
 * 그래서 섞는 ffmpeg 하나가 내보내는 소리를 1분쯤씩 나눠 여러 ffmpeg가 동시에 mp3로 바꾸고, 순서대로 붙임.
 * 조각은 서로 3초쯤 겹치게 만들어 이음새 없이 갈아탐 (Mp3Splicer) → 음질·크기는 한 번에 만든 것과 같음.
 */
@Component
public class SplitMp3Encoder {

    /** 조각 하나가 맡는 길이 (mp3 칸, 약 1분) */
    private static final int PIECE_FRAMES = 2300;
    /** 맡은 곳보다 먼저 시작하는 길이 (약 2초) */
    static final int LEAD_FRAMES = 80;
    /** 맡은 곳을 지나서 더 만드는 길이 (약 1초) */
    static final int TAIL_FRAMES = 40;
    /** 16비트 스테레오 */
    private static final int SAMPLE_BYTES = 4;
    private static final int FRAME_BYTES = Mp3Splicer.FRAME_SAMPLES * SAMPLE_BYTES;
    private static final int OVERLAP_BYTES = (LEAD_FRAMES + TAIL_FRAMES) * FRAME_BYTES;
    private static final Duration PIECE_TIMEOUT = Duration.ofMinutes(5);

    private final FfmpegRunner ffmpeg;
    private final int pieceFrames;
    private final int workers;
    /** 완성본 여러 개를 같이 만들어도 mp3로 바꾸는 일은 모두 합쳐 workers개까지만 */
    private final ExecutorService encoders;

    @Autowired
    public SplitMp3Encoder(FfmpegRunner ffmpeg) {
        this(ffmpeg, PIECE_FRAMES, Math.clamp(Runtime.getRuntime().availableProcessors(), 2, 4));
    }

    SplitMp3Encoder(FfmpegRunner ffmpeg, int pieceFrames, int workers) {
        this.ffmpeg = ffmpeg;
        this.pieceFrames = pieceFrames;
        this.workers = workers;
        this.encoders = Executors.newFixedThreadPool(workers, Thread.ofPlatform().daemon().name("mp3-", 1).factory());
    }

    @PreDestroy
    void close() {
        encoders.shutdownNow();
    }

    /** 만드는 중인 조각: 결과, 넣은 소리, 첫 칸과 맡은 첫 칸이 전체에서 몇 번째 칸인지 */
    private record Piece(Future<byte[]> mp3, byte[] sound, int firstFrame, int ownFrame) {
    }

    /** @param onSeconds 지금까지 만든 길이(초) */
    void encode(MixCommandBuilder.Command command, Duration timeout, DoubleConsumer onSeconds) {
        try {
            Mp3Splicer splicer;
            long[] samples = new long[1];
            try (OutputStream out = new BufferedOutputStream(Files.newOutputStream(command.output()), 1 << 16)) {
                splicer = new Mp3Splicer(out, command.kbps());
                ffmpeg.stream(command.pcmArgs(), timeout,
                        sound -> samples[0] = split(sound, command.kbps(), splicer, onSeconds));
                splicer.finish();
            }
            try (FileChannel file = FileChannel.open(command.output(), StandardOpenOption.WRITE)) {
                file.write(ByteBuffer.wrap(splicer.info(samples[0])), 0);
            }
        } catch (IOException e) {
            throw new AudioProcessingException("완성본 파일을 쓸 수 없습니다.", e);
        }
    }

    /** 소리를 끝까지 읽으며 조각마다 mp3로 바꾸고, 앞에서부터 붙임 → 전체 길이(샘플) */
    private long split(InputStream sound, int kbps, Mp3Splicer splicer, DoubleConsumer onSeconds) throws IOException {
        Deque<Piece> making = new ArrayDeque<>();
        Deque<byte[]> spare = new ArrayDeque<>();
        byte[] buffer = new byte[pieceFrames * FRAME_BYTES + OVERLAP_BYTES];
        int filled = 0;
        int first = 0;
        try {
            for (int own = 0; ; own += pieceFrames) {
                int need = (own + pieceFrames + TAIL_FRAMES - first) * FRAME_BYTES;
                filled += sound.readNBytes(buffer, filled, need - filled);
                making.add(new Piece(encodeLater(buffer, filled, kbps), buffer, first, own));

                boolean end = filled < need;
                // 다 된 조각은 바로 붙이고, 너무 많이 쌓이면 기다림 → 메모리에 두는 소리는 많아야 workers + 2조각 (한 조각 11MB)
                while (!making.isEmpty() && (end || making.size() > workers + 1 || making.peek().mp3().isDone())) {
                    Piece piece = making.poll();
                    splicer.add(await(piece.mp3()), piece.firstFrame(), piece.ownFrame());
                    spare.push(piece.sound());
                    onSeconds.accept(splicer.seconds());
                }
                if (end) {
                    return first * (long) Mp3Splicer.FRAME_SAMPLES + filled / SAMPLE_BYTES;
                }

                // 다음 조각은 이 조각의 끝 3초쯤부터
                byte[] next = spare.isEmpty() ? new byte[buffer.length] : spare.pop();
                System.arraycopy(buffer, filled - OVERLAP_BYTES, next, 0, OVERLAP_BYTES);
                buffer = next;
                filled = OVERLAP_BYTES;
                first = own + pieceFrames - LEAD_FRAMES;
            }
        } finally {
            making.forEach(piece -> piece.mp3().cancel(true));
        }
    }

    private Future<byte[]> encodeLater(byte[] sound, int length, int kbps) {
        List<String> args = List.of("-f", "s16le", "-ar", "44100", "-ac", "2", "-i", "pipe:0",
                "-c:a", "libmp3lame", "-b:a", kbps + "k", "-write_xing", "0", "-id3v2_version", "0", "-f", "mp3", "pipe:1");
        return encoders.submit(() -> ffmpeg.convert(args, sound, length, PIECE_TIMEOUT));
    }

    private static byte[] await(Future<byte[]> mp3) {
        try {
            return mp3.get();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new AudioProcessingException("오디오 처리가 중단되었습니다.", e);
        } catch (ExecutionException e) {
            throw new AudioProcessingException("mp3 조각을 만들지 못했습니다: " + e.getCause().getMessage(), e.getCause());
        }
    }
}
