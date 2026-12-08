package com.asmrblock.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;
import java.util.List;

public final class RequestDtos {

    private RequestDtos() {
    }

    /** 요청 올리기: 듣고 싶은 소리 한 줄 (2~60자, 링크 안 됨) + 트리거 묶음(대분류, 선택) */
    public record CreateRequest(
            @NotBlank(message = "듣고 싶은 소리를 적어 주세요.")
            @Size(max = 200, message = "요청은 60자까지 적을 수 있어요.")
            String text,
            Long categoryId) {
    }

    /** 트리거 묶음 (이름은 화면 언어) */
    public record RequestCategory(Long id, String code, String name, String color) {
    }

    /** 요청에 답한 블록: 누르면 그 크리에이터 페이지의 그 블록으로 */
    public record Answer(Long blockId, String title, Long uploaderId, String uploaderNickname) {
    }

    /**
     * 요청 한 줄. votes = "나도" 수(쓴 사람 포함), voted = 보는 사람이 눌렀는지, mine = 보는 사람이 썼는지,
     * answerCount = 답한 블록 수(상점에 보이는 것만), answers = 그중 최근 3개, at = 올린 때(UTC)
     */
    public record SoundRequestResponse(Long id, String text, RequestCategory category, int votes, boolean voted, boolean mine,
                                       Long authorId, String authorNickname, int answerCount, List<Answer> answers,
                                       OffsetDateTime at) {
    }

    /** "나도" 누르기·빼기 결과 */
    public record VoteResponse(Long id, int votes, boolean voted) {
    }
}
