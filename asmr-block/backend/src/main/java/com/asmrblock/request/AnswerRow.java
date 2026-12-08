package com.asmrblock.request;

import lombok.Getter;
import lombok.Setter;

/** 요청에 답한 블록 (요청마다 최근 3개까지) */
@Getter
@Setter
public class AnswerRow {
    private Long requestId;
    private Long blockId;
    private String title;
    private String titleEn;
    private Long uploaderId;
    private String uploaderNickname;
}
