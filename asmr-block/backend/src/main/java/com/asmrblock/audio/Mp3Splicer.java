package com.asmrblock.audio;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * 따로 만든 mp3 조각들을 이음새 없이 한 줄로 붙이기 (SplitMp3Encoder가 씀. 44.1kHz 스테레오, 비트레이트 고정).
 *
 * mp3는 1152샘플짜리 칸이 줄줄이 이어진 파일이라, 같은 소리를 조금 겹쳐서 만든 두 조각은 같은 칸에서 갈아탈 수 있음.
 * 그런데 칸마다 남는 자리에 뒤 칸의 내용을 미리 넣어 두기 때문에, 그냥 자르면 앞 칸에 맡겨 둔 내용이 사라져 '틱' 소리가 남.
 * 그래서 앞 조각에 남는 자리가 뒤 조각이 맡겨 둔 내용보다 넉넉한 칸을 골라, 그 내용까지 옮겨 적고 갈아탐.
 * (겹친 곳은 두 조각이 거의 똑같이 만들어져서 이런 칸이 절반쯤 나옴)
 */
final class Mp3Splicer {

    /** 한 칸의 소리 길이 (샘플, 약 26ms) */
    static final int FRAME_SAMPLES = 1152;
    /** 조각의 처음 약 0.5초는 인코더가 소리에 익숙해지는 동안이라 갈아타지 않음 */
    static final int WARM_UP_FRAMES = 20;
    /** 조각의 맨 끝 칸들에는 끝맺음 처리가 섞여 있어서 쓰지 않음 */
    static final int ENDING_FRAMES = 4;
    /** 인코더가 맨 앞에 넣는 빈 소리 (LAME 1105샘플에서 디코더 몫 529를 뺀 값. 재생기가 이만큼 건너뜀) */
    private static final int ENCODER_DELAY = 576;

    private static final int HEADER_BYTES = 4;
    private static final int SIDE_INFO_BYTES = 32;
    private static final int[] KBPS = {0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0};
    private static final int[] CRC16 = crc16Table();

    private final OutputStream out;
    private final int kbps;
    private Piece last;
    /** last에서 아직 내보내지 않은 첫 칸 */
    private int from;
    private int frames;
    private long bytes;
    private int crc;

    /** 맨 앞에는 안내 칸(info) 자리를 비워 둠 → 다 붙인 뒤 부르는 쪽에서 채움 (전체 길이를 알아야 해서) */
    Mp3Splicer(OutputStream out, int kbps) throws IOException {
        this.out = out;
        this.kbps = kbps;
        out.write(new byte[frameBytes(kbps)]);
    }

    /**
     * 다음 조각 붙이기 (순서대로).
     *
     * @param firstFrame 이 조각의 첫 칸이 전체에서 몇 번째 칸인지 (첫 조각은 0)
     * @param joinAt     갈아타고 싶은 칸. 거기부터 가장 가까운 알맞은 칸에서 갈아탐
     */
    void add(byte[] mp3, int firstFrame, int joinAt) throws IOException {
        Piece next = new Piece(mp3, firstFrame, parse(mp3));
        if (last != null) {
            int join = joinPoint(last, next, joinAt);
            copyBorrowed(next, last, join);
            write(last, from, join);
            from = join;
        }
        last = next;
    }

    /** 마지막 조각까지 내보냄 */
    void finish() throws IOException {
        write(last, from, last.end());
    }

    /** 지금까지 내보낸 길이 (초) */
    double seconds() {
        return frames * (double) FRAME_SAMPLES / 44_100;
    }

    /** 갈아탈 칸: 앞 조각에 남는 자리 ≥ 뒤 조각이 맡겨 둔 내용. 원하는 칸부터 뒤로, 없으면 앞으로 찾음 */
    private static int joinPoint(Piece before, Piece after, int wanted) {
        int end = Math.min(before.end() - ENDING_FRAMES, after.end());
        for (int g = wanted; g < end; g++) {
            if (before.frame(g).borrowed() >= after.frame(g).borrowed()) {
                return g;
            }
        }
        for (int g = wanted - 1; g >= after.first() + WARM_UP_FRAMES; g--) {
            if (before.frame(g).borrowed() >= after.frame(g).borrowed()) {
                return g;
            }
        }
        throw new AudioProcessingException("mp3 조각을 이을 자리가 없습니다.");
    }

    /** join 칸이 앞 칸들에 맡겨 둔 내용을, 갈아타기 전 조각의 같은 자리(비어 있음)로 옮겨 적음 */
    private static void copyBorrowed(Piece source, Piece target, int join) {
        int count = source.frame(join).borrowed();
        int[] read = source.bodyBefore(join, count);
        int[] write = target.bodyBefore(join, count);
        for (int i = 0; i < count; i++) {
            target.mp3()[write[i]] = source.mp3()[read[i]];
        }
    }

    private void write(Piece piece, int fromFrame, int toFrame) throws IOException {
        int start = piece.frame(fromFrame).start();
        int end = piece.frame(toFrame - 1).end();
        out.write(piece.mp3(), start, end - start);
        crc = crc16(crc, piece.mp3(), start, end);
        frames += toFrame - fromFrame;
        bytes += end - start;
    }

    /**
     * 맨 앞 안내 칸(Info): 전체 칸 수·크기와 앞뒤에 붙은 빈 소리 길이.
     * 재생기가 길이를 정확히 알고, 반복할 때 빈 소리 없이 이어 틀 수 있음 (ffmpeg가 한 번에 만들 때 넣는 것과 같은 모양)
     *
     * @param samples 원래 소리 길이 (샘플)
     */
    byte[] info(long samples) {
        int size = frameBytes(kbps);
        int total = (int) (size + bytes);
        int padding = Math.clamp((long) frames * FRAME_SAMPLES - ENCODER_DELAY - samples, 0, 4095);
        ByteBuffer info = ByteBuffer.allocate(size);
        info.put((byte) 0xFF).put((byte) 0xFB).put((byte) (Arrays.binarySearch(KBPS, 0, 15, kbps) << 4));
        info.position(HEADER_BYTES + SIDE_INFO_BYTES);
        info.put("Info".getBytes(StandardCharsets.US_ASCII)).putInt(0x0F).putInt(frames).putInt(total);
        for (int percent = 0; percent < 100; percent++) {
            info.put((byte) (percent * 256 / 100)); // 비트레이트가 고정이라 시간과 파일 자리가 같은 비율로 늘어남
        }
        info.putInt(0).put("LAME3.100".getBytes(StandardCharsets.US_ASCII));
        info.put(177, (byte) (ENCODER_DELAY >> 4));
        info.put(178, (byte) ((ENCODER_DELAY & 0x0F) << 4 | padding >> 8));
        info.put(179, (byte) padding);
        info.putInt(184, total);
        info.putShort(188, (short) crc);
        info.putShort(190, (short) crc16(0, info.array(), 0, 190));
        return info.array();
    }

    private static int frameBytes(int kbps) {
        return 144_000 * kbps / 44_100;
    }

    /** mp3 한 칸: 머리글이 시작하는 자리(start), 내용이 시작하는 자리(body), 다음 칸이 시작하는 자리(end), 앞 칸들에 맡겨 둔 바이트 수(borrowed) */
    record Frame(int start, int body, int end, int borrowed) {
    }

    /** mp3 조각과, 그 첫 칸이 전체에서 몇 번째 칸인지. 칸 번호는 모두 전체 기준 */
    private record Piece(byte[] mp3, int first, List<Frame> frames) {

        Frame frame(int g) {
            return frames.get(g - first);
        }

        int end() {
            return first + frames.size();
        }

        /** g번째 칸 바로 앞의 내용 자리 count바이트 (칸마다 있는 머리글은 건너뜀, 앞에서 뒤 순서) */
        int[] bodyBefore(int g, int count) {
            int[] places = new int[count];
            int at = g - 1;
            int place = frame(at).end();
            for (int i = count - 1; i >= 0; i--) {
                while (place == frame(at).body()) {
                    at--;
                    place = frame(at).end();
                }
                places[i] = --place;
            }
            return places;
        }
    }

    static List<Frame> parse(byte[] mp3) {
        List<Frame> frames = new ArrayList<>(mp3.length / 400 + 1);
        int at = 0;
        while (at + HEADER_BYTES + 4 <= mp3.length) {
            int b1 = mp3[at + 1] & 0xFF;
            int b2 = mp3[at + 2] & 0xFF;
            boolean mono = (mp3[at + 3] & 0xC0) == 0xC0;
            int kbps = KBPS[b2 >> 4];
            // MPEG-1 Layer 3, 44.1kHz, 스테레오만 (우리가 만든 조각은 늘 이 모양)
            if ((mp3[at] & 0xFF) != 0xFF || (b1 & 0xFE) != 0xFA || (b2 & 0x0C) != 0 || mono || kbps == 0) {
                break;
            }
            int end = at + frameBytes(kbps) + ((b2 >> 1) & 1);
            int side = at + HEADER_BYTES + ((b1 & 1) == 0 ? 2 : 0);
            int borrowed = (mp3[side] & 0xFF) << 1 | (mp3[side + 1] & 0xFF) >> 7;
            frames.add(new Frame(at, side + SIDE_INFO_BYTES, end, borrowed));
            at = end;
        }
        if (frames.isEmpty() || at != mp3.length) {
            throw new AudioProcessingException("mp3 조각을 읽을 수 없습니다.");
        }
        return frames;
    }

    static int crc16(int crc, byte[] data, int start, int end) {
        for (int i = start; i < end; i++) {
            crc = CRC16[(crc ^ data[i]) & 0xFF] ^ crc >>> 8;
        }
        return crc;
    }

    private static int[] crc16Table() {
        int[] table = new int[256];
        for (int i = 0; i < 256; i++) {
            int value = i;
            for (int bit = 0; bit < 8; bit++) {
                value = (value & 1) != 0 ? value >>> 1 ^ 0xA001 : value >>> 1;
            }
            table[i] = value;
        }
        return table;
    }
}
