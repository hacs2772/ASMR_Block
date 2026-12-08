package com.asmrblock.tingle;

import com.asmrblock.block.BlockDtos.BlockResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class TingleDtos {

    private TingleDtos() {
    }

    /**
     * "팅글 왔어요" 표시: 지금 나오는 블록(첫째 줄 + 둘째 줄, 1~3개). playlistId = 듣던 조합 (없어도 됨)
     */
    public record MarkRequest(
            @NotEmpty(message = "팅글이 온 블록을 알려 주세요.")
            @Size(max = 3, message = "한 번에 블록 3개까지 표시할 수 있어요.")
            List<@NotNull(message = "블록이 비어 있어요.") Long> blockIds,
            Long playlistId) {
    }

    /** marked = 오늘 표시된 블록 (이미 표시했던 것 포함, 내 블록·들을 수 없는 블록은 빠짐) */
    public record MarkResponse(List<Long> marked) {
    }

    /**
     * 팅글 찾기 테스트 한 칸: 트리거 묶음 하나 + 들어 볼 블록 (previewUrl을 10초쯤 들려줌).
     * name = 묶음 이름(요청 언어), code = tap·rain…
     */
    public record TestItem(String code, String name, String color, String icon, BlockResponse block) {
    }

    /** 테스트 답 한 개: score 2 = 팅글 와요 · 1 = 괜찮아요 · 0 = 별로 */
    public record TestAnswer(@NotBlank(message = "트리거가 비어 있어요.") String code,
                             @NotNull(message = "답을 골라 주세요.")
                             @Min(value = 0, message = "답은 0~2 중에서 골라 주세요.")
                             @Max(value = 2, message = "답은 0~2 중에서 골라 주세요.") Integer score) {
    }

    public record TestAnswersRequest(
            @NotEmpty(message = "답을 하나 이상 골라 주세요.")
            @Size(max = 30, message = "답이 너무 많아요.")
            List<@Valid @NotNull(message = "답이 비어 있어요.") TestAnswer> answers) {
    }

    /** 저장한 결과: 좋아한 트리거 묶음 코드 (팅글 와요 → 괜찮아요 순, 같으면 묶음 순서) */
    public record TestResultResponse(List<String> liked) {
    }
}
