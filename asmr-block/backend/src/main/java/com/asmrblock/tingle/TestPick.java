package com.asmrblock.tingle;

import lombok.Getter;
import lombok.Setter;

/** 팅글 찾기 테스트: 트리거 묶음과 들어 볼 블록 (매퍼 결과) */
@Getter
@Setter
public class TestPick {
    private Long groupId;
    private String code;
    private String name;
    private String nameEn;
    private String color;
    private String icon;
    private Long blockId;
}
