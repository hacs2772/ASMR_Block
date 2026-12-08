package com.asmrblock.block;

import com.asmrblock.category.SoundCategory;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Block {

    private Long id;
    private String title;
    private String description;
    private String titleEn;          // 영어 제목·소개·녹음한 곳 (V15, 지금은 샘플만 — 영어 화면에서, 비면 원래 글)
    private String descriptionEn;
    private String fileKey;          // 서비스용 음원 (samples/rain.mp3, blocks/xxx.mp3)
    private String masterFileKey;    // 업로드 원본
    private String thumbnailKey;     // 블록 겉면 사진 (V7부터 크리에이터가 올림)
    private String stickers;         // 겉면 스티커 코드 (쉼표로, 최대 3개)
    private String stickerPattern;   // 스티커 무늬 dots | lines | none
    private String videoKey;         // 같이 보는 영상 (480p, 소리 없음)
    private String previewKey;       // 유료 블록 맛보기(앞 30초) 파일
    private Integer duration;        // 재생 시간 (초)
    private Integer price;           // 가격 (코인, 0이면 무료)
    private TalkType talkType;       // 말소리 (노토킹 / 속삭임 / 말하기)
    private String recordedPlace;    // 녹음한 곳 (선택)
    private String recordedPlaceEn;
    private Long categoryId;
    private Long uploaderId;
    private Long requestId;          // 이 블록이 답한 요청 (V23, 올릴 때 고름)
    private License license;
    private String sourceUrl;
    private String attribution;
    private Integer playCount;
    private BlockStatus status;
    private String reviewNote;       // 관리자 검수 메모 (돌려보낸 이유)
    private Boolean isActive;
    private Boolean isListed;         // 상점에 보이는지 (V11, 크리에이터가 내리면 false)
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    // 조인 데이터
    private SoundCategory category;
    private String uploaderNickname;
    private Integer recentPlays;     // 요즘 뜨는 소리 조회 시 최근 재생 수

    public boolean isPaid() {
        return price != null && price > 0;
    }

    public boolean isPlayable() {
        return status == BlockStatus.APPROVED && Boolean.TRUE.equals(isActive);
    }
}
