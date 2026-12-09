package com.asmrblock.audio;

import java.nio.file.Path;
import java.util.List;

/**
 * 믹싱 계획: 메인 트랙 + (선택) 믹스 트랙.
 * 메인 트랙은 조각을 순서대로 이어 붙이고, 믹스 트랙은 조각마다 지정한 시각에 겹쳐 넣습니다.
 */
public record MixPlan(Layer main, Layer mix, Path output) {

    /**
     * 레고 한 조각: file을 repeat번 연속 재생. start는 믹스 트랙에서의 시작 시각(초), 메인은 null.
     * pan = 소리 위치 -100(왼쪽 귀) ~ 0 ~ 100(오른쪽 귀), volume = 이 조각만의 크기(%) (V29)
     */
    public record Clip(Path file, int durationSeconds, int repeat, Integer start, int pan, int volume) {
        public Clip {
            if (repeat < 1) {
                throw new IllegalArgumentException("반복은 1 이상이어야 합니다."); // i18n-ok
            }
            pan = Math.max(-100, Math.min(100, pan));
            volume = Math.max(0, Math.min(200, volume));
        }

        public Clip(Path file, int durationSeconds, int repeat, Integer start) {
            this(file, durationSeconds, repeat, start, 0, 100);
        }
    }

    public record Layer(List<Clip> clips, double volume) {
        public Layer {
            if (clips == null || clips.isEmpty()) {
                throw new IllegalArgumentException("트랙에 블록이 없습니다.");
            }
            clips = List.copyOf(clips);
        }
    }
}
