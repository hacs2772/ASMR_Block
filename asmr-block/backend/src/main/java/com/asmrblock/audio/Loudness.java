package com.asmrblock.audio;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * 녹음의 크기: 평소 크기(LUFS)와 평소 꼭대기(dB).
 * 녹음 버튼을 누르는 "달칵"이나 한 번 부딪힌 소리에 전체가 흔들리지 않게, 가장 시끄러운 순간(2%, 적어도 1초)은 빼고 잼.
 * 여기서 정한 크기만큼 처음부터 끝까지 똑같이 키움 → 듣는 중에 저절로 커지거나 작아지지 않음
 */
record Loudness(double lufs, double peakDb) {

    /** 0.1초마다 크기(M, 0.4초 평균)와 꼭대기를 표준 출력으로 (스테레오로 바꾼 다음 재야 한쪽 녹음도 같은 크기가 됨) */
    static final String MEASURE = "aformat=channel_layouts=stereo:sample_rates=44100,asetnsamples=4410,ebur128=metadata=1,"
            + "astats=metadata=1:reset=1:measure_perchannel=none:measure_overall=Peak_level,ametadata=print:file=-";

    /** 이보다 작으면 소리가 없는 것 */
    private static final double SILENCE = -70;
    private static final double IGNORE_LOUDEST = 0.02;
    private static final int IGNORE_AT_LEAST = 10;
    /** 튀는 소리를 눌러도 되는 만큼(dB). 띄엄띄엄한 탭핑을 억지로 다른 블록만큼 키우면 소리가 찌그러짐 */
    private static final double MAX_SQUASH = 8;
    private static final double MAX_GAIN = 45;

    /** 거의 아무 소리도 없는 녹음이면 null */
    static Loudness read(InputStream output) throws IOException {
        List<Double> loud = new ArrayList<>();
        List<Double> peaks = new ArrayList<>();
        var in = new BufferedReader(new InputStreamReader(output, StandardCharsets.UTF_8));
        String line;
        while ((line = in.readLine()) != null) {
            collect(line, "lavfi.r128.M=", loud);
            collect(line, "lavfi.astats.Overall.Peak_level=", peaks);
        }
        return of(loud, peaks);
    }

    private static void collect(String line, String key, List<Double> out) {
        if (line.startsWith(key)) {
            String value = line.substring(key.length()).trim();
            if (!value.contains("inf") && !value.contains("nan")) {
                out.add(Double.parseDouble(value));
            }
        }
    }

    static Loudness of(List<Double> loud, List<Double> peaks) {
        List<Double> usual = withoutLoudest(loud.stream().filter(v -> v > SILENCE).toList());
        if (usual.isEmpty() || peaks.isEmpty()) {
            return null;
        }
        // 방송 표준(EBU R128)처럼 평균보다 10 작은 조용한 틈은 빼고 다시 평균
        double gate = average(usual) - 10;
        return new Loudness(average(usual.stream().filter(v -> v > gate).toList()), withoutLoudest(peaks).getLast());
    }

    /** 튀는 순간을 뺀 평소 가장 큰 값 (0.1초마다 가장 큰 값들에서) */
    static double usualPeak(double[] slots) {
        List<Double> usual = withoutLoudest(Arrays.stream(slots).boxed().toList());
        return usual.isEmpty() ? 0 : usual.getLast();
    }

    /** 작은 것부터, 가장 큰 몇 칸은 빼고 (아주 짧은 소리면 10분의 1까지만 뺌) */
    private static List<Double> withoutLoudest(List<Double> values) {
        int ignore = Math.min(values.size() / 10, Math.max(IGNORE_AT_LEAST, (int) (values.size() * IGNORE_LOUDEST)));
        return values.stream().sorted().limit(values.size() - ignore).toList();
    }

    private static double average(List<Double> db) {
        return 10 * Math.log10(db.stream().mapToDouble(v -> Math.pow(10, v / 10)).average().orElseThrow());
    }

    /** 목표 크기로 맞추려면 몇 dB 키울지 (줄여야 하면 음수) */
    double gainTo(double targetLufs, double ceilingDb) {
        return Math.min(MAX_GAIN, Math.min(targetLufs - lufs, ceilingDb + MAX_SQUASH - peakDb));
    }
}
