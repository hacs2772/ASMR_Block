package com.asmrblock.category;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** 분류·태그 하나에 상점에 보이는 블록이 몇 개인지 */
@Getter
@Setter
@NoArgsConstructor
public class IdCount {
    private Long id;
    private int count;
}
