package com.asmrblock.request;

import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

/** 요청 한 줄 (MyBatis 결과): 쓴 사람·트리거 묶음·표 수·내가 눌렀는지·답한 블록 수까지 */
@Getter
@Setter
public class SoundRequestRow {
    private Long id;
    private Long userId;
    private String text;
    private Long categoryId;
    private boolean hidden;
    private LocalDateTime createdAt;

    private String authorNickname;
    private String categoryCode;
    private String categoryName;
    private String categoryNameEn;
    private String categoryColor;
    private int votes;
    private boolean voted;
    private int answerCount;
}
