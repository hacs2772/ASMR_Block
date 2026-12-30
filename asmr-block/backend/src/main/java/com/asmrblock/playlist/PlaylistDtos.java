package com.asmrblock.playlist;

import com.asmrblock.block.Block;
import com.asmrblock.block.BlockDtos.DesignResponse;
import com.asmrblock.category.CategoryDtos.CategoryResponse;
import com.asmrblock.category.SoundCategory;
import com.asmrblock.i18n.Lang;
import com.asmrblock.render.RenderResponse;
import com.asmrblock.storage.StorageService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.stream.IntStream;

public final class PlaylistDtos {

    private PlaylistDtos() {
    }

    /** 최대 길이: 10시간 (밤새 자는 사람 고려) */
    public static final int MAX_TOTAL_SECONDS = 10 * 60 * 60;
    public static final int MAX_REPEAT = 200;
    public static final int MAX_LISTEN_MINUTES = 600;

    // ===================== 요청 =====================

    /**
     * 조합 저장 (생성/수정 동일) = 두 줄로 쌓은 블록.
     * main: 메인 트랙 (필수) - 순서대로 이어 재생
     * mix:  믹스 트랙 (선택) - startSeconds 위치에만 블록을 놓아 겹쳐 재생, 사이사이 빈칸 가능
     * listenMinutes: 얼마나 들을까요? 0(또는 생략) = 한 바퀴만, 그 외 = 그 시간 동안 이어서 반복 재생
     * 블록은 내 블록함에 있는 것만 쓸 수 있음 (같은 블록 여러 번은 자유)
     */
    public record PlaylistSaveRequest(
            @NotBlank(message = "제목은 필수입니다.")
            @Size(max = 100, message = "제목은 100자 이내여야 합니다.")
            String title,

            @Size(max = 1000, message = "설명은 1000자 이내여야 합니다.")
            String description,

            Boolean isPublic,

            @NotNull(message = "메인 트랙(main)은 필수입니다.")
            @Valid
            TrackRequest main,

            @Valid
            TrackRequest mix,

            @Min(value = 0, message = "재생 시간은 0분 이상이어야 합니다.")
            @Max(value = MAX_LISTEN_MINUTES, message = "재생 시간은 최대 10시간까지 고를 수 있습니다.")
            Integer listenMinutes) {
    }

    /** 트랙 하나. volume 0.0~1.0 (생략 시 메인 1.0 / 믹스 0.5) */
    public record TrackRequest(
            @DecimalMin(value = "0.0", message = "볼륨은 0.0~1.0 사이여야 합니다.")
            @DecimalMax(value = "1.0", message = "볼륨은 0.0~1.0 사이여야 합니다.")
            Double volume,

            @NotEmpty(message = "트랙에는 블록이 1개 이상 있어야 합니다.")
            @Size(max = 200, message = "한 트랙에는 블록을 최대 200개까지 놓을 수 있습니다.")
            List<@Valid @NotNull(message = "블록 정보가 비어 있습니다.") ItemRequest> items) {
    }

    /**
     * 줄에 놓는 블록 하나.
     * repeat: 연속 반복 횟수 (생략 시 1, 최대 200)
     * startSeconds: 믹스 트랙에서 시작 시각(초) - 믹스 트랙에서는 필수, 메인 트랙에서는 무시
     * pan: 소리 위치 -100(왼쪽 귀) ~ 0(가운데, 생략 시) ~ 100(오른쪽 귀), volume: 이 블록만의 크기 10~150%(생략 시 100) (V29)
     */
    public record ItemRequest(
            @NotNull(message = "blockId는 필수입니다.")
            Long blockId,

            @Min(value = 1, message = "반복은 1번 이상이어야 합니다.")
            @Max(value = MAX_REPEAT, message = "반복은 최대 200번까지 가능합니다.")
            Integer repeat,

            @Min(value = 0, message = "시작 시간은 0초 이상이어야 합니다.")
            Integer startSeconds,

            @Min(value = -100, message = "소리 위치는 -100(왼쪽)~100(오른쪽) 사이여야 합니다.")
            @Max(value = 100, message = "소리 위치는 -100(왼쪽)~100(오른쪽) 사이여야 합니다.")
            Integer pan,

            @Min(value = 10, message = "블록 크기는 10~150 사이여야 합니다.")
            @Max(value = 150, message = "블록 크기는 10~150 사이여야 합니다.")
            Integer volume) {

        /** 위치·크기는 기본값으로 (조합을 저절로 만들 때) */
        public ItemRequest(Long blockId, Integer repeat, Integer startSeconds) {
            this(blockId, repeat, startSeconds, null, null);
        }

        public int repeatOrOne() {
            return repeat == null ? 1 : repeat;
        }

        public int panOrCenter() {
            return pan == null ? 0 : pan;
        }

        public int volumeOrFull() {
            return volume == null ? 100 : volume;
        }
    }

    // ===================== 응답 =====================

    public record OwnerResponse(Long id, String nickname) {

        /** 담아 온 복사본이면 원본을 만든 사람, 아니면 null */
        static OwnerResponse sourceOf(Playlist playlist) {
            return playlist.getSourceOwnerId() == null ? null
                    : new OwnerResponse(playlist.getSourceOwnerId(), playlist.getSourceOwnerNickname());
        }
    }

    /**
     * 조합 담기 정보 (보는 사람 기준).
     * sourcePlaylistId/sourceOwner: 담아 온 복사본이면 원본과 원작자.
     * collectCount: 이 조합을 담아 간 사람 수. collectedId: 보는 사람이 이미 담았으면 그 복사본 id.
     * lockedCount: 보는 사람이 아직 갖지 않은 유료 블록 수 (0이어야 한 번에 담을 수 있음)
     */
    public record CollectInfo(Long sourcePlaylistId, OwnerResponse sourceOwner, int collectCount,
                              Long collectedId, int lockedCount, int lockedPrice) {

        /** lockedCount·lockedPrice = 보는 사람에게 아직 없는 유료 블록 수와 다 사는 데 드는 코인 (V16) */
        static CollectInfo of(Playlist playlist, Long collectedId, Set<Long> ownedBlockIds) {
            return new CollectInfo(playlist.getSourcePlaylistId(), OwnerResponse.sourceOf(playlist),
                    playlist.getCollectCount() == null ? 0 : playlist.getCollectCount(), collectedId,
                    playlist.lockedCount(ownedBlockIds), playlist.lockedPrice(ownedBlockIds));
        }
    }

    /**
     * 트랙에 놓인 블록. duration은 블록 1번 길이, totalDuration = duration x repeat.
     * pan(-100 왼쪽 ~ 100 오른쪽)·volume(10~150%) = 이 블록의 소리 위치·크기 (V29).
     * owned: 보는 사람의 블록함에 있는지. fileUrl은 무료이거나 owned일 때만 (유료 원본 보호)
     */
    public record TrackItemResponse(
            int position,
            Long blockId,
            String title,
            String fileUrl,
            Integer duration,
            int repeat,
            Integer startSeconds,
            int pan,
            int volume,
            int totalDuration,
            boolean playable,
            boolean owned,
            Integer price,
            CategoryResponse category,
            DesignResponse design) {
    }

    public record TrackResponse(
            LayerRole role,
            double volume,
            int duration,
            List<TrackItemResponse> items) {

        static TrackResponse from(PlaylistLayer layer, StorageService storage, Set<Long> ownedBlockIds) {
            List<PlaylistBlock> blocks = layer.getBlocks();
            return new TrackResponse(layer.getRole(), layer.getVolume(), layer.duration(),
                    IntStream.range(0, blocks.size()).mapToObj(i -> {
                        PlaylistBlock pb = blocks.get(i);
                        var block = pb.getBlock();
                        boolean owned = ownedBlockIds.contains(block.getId());
                        return new TrackItemResponse(i + 1, block.getId(), Lang.pick(block.getTitle(), block.getTitleEn()),
                                owned || !block.isPaid() ? storage.publicUrl(block.getFileKey()) : null,
                                block.getDuration(),
                                pb.getRepeatCount(), layer.getRole() == LayerRole.MIX ? pb.getStartSeconds() : null,
                                pb.getPan() == null ? 0 : pb.getPan(), pb.getVolume() == null ? 100 : pb.getVolume(),
                                pb.totalSeconds(), block.isPlayable(), owned, block.getPrice(),
                                CategoryResponse.from(block.getCategory()),
                                DesignResponse.of(block, storage, owned || !block.isPaid()));
                    }).toList());
        }
    }

    public record PlaylistDetailResponse(
            Long id,
            String title,
            String description,
            Boolean isPublic,
            Integer playCount,
            Integer totalDuration,
            Integer listenMinutes,
            OwnerResponse owner,
            TrackResponse main,
            TrackResponse mix,
            RenderResponse render,
            CollectInfo collect,
            LocalDateTime createdAt,
            LocalDateTime updatedAt) {

        public static PlaylistDetailResponse from(Playlist playlist, RenderResponse render, StorageService storage,
                                                  Set<Long> ownedBlockIds, Long collectedId) {
            return new PlaylistDetailResponse(
                    playlist.getId(), Lang.pick(playlist.getTitle(), playlist.getTitleEn()),
                    Lang.pick(playlist.getDescription(), playlist.getDescriptionEn()), playlist.getIsPublic(),
                    playlist.getPlayCount(), playlist.getTotalDuration(), playlist.getListenMinutes(),
                    new OwnerResponse(playlist.getUserId(), playlist.getOwnerNickname()),
                    playlist.layer(LayerRole.MAIN).map(l -> TrackResponse.from(l, storage, ownedBlockIds)).orElse(null),
                    playlist.layer(LayerRole.MIX).map(l -> TrackResponse.from(l, storage, ownedBlockIds)).orElse(null),
                    render, CollectInfo.of(playlist, collectedId, ownedBlockIds),
                    playlist.getCreatedAt(), playlist.getUpdatedAt());
        }
    }

    /**
     * 조합 카드에 그리는 작은 블록: 색(묶음 색)·분류 코드(기본 사진 고르기)·겉면 사진·길이(초)·반복.
     * startSeconds: 둘째 줄에서만 (시작 시각)
     */
    public record PreviewBlock(String code, String groupCode, String color, String coverUrl, int duration, int repeat,
                               Integer startSeconds) {

        static PreviewBlock of(PlaylistBlock item, StorageService storage) {
            Block block = item.getBlock();
            SoundCategory category = block.getCategory();
            return new PreviewBlock(
                    category == null ? null : category.getCode(),
                    category == null ? null : category.getParentCode() == null ? category.getCode() : category.getParentCode(),
                    category == null ? null : category.getColor(),
                    storage.publicUrl(block.getThumbnailKey()), block.getDuration(), item.getRepeatCount(), item.getStartSeconds());
        }
    }

    /** 조합 미리보기: 첫째 줄·둘째 줄 앞부분 블록 (줄마다 최대 8개) */
    public record PreviewResponse(List<PreviewBlock> main, List<PreviewBlock> mix) {

        private static final int MAX_BLOCKS = 8;

        static PreviewResponse of(Playlist playlist, StorageService storage) {
            return new PreviewResponse(row(playlist, LayerRole.MAIN, storage), row(playlist, LayerRole.MIX, storage));
        }

        private static List<PreviewBlock> row(Playlist playlist, LayerRole role, StorageService storage) {
            return playlist.layer(role).map(PlaylistLayer::getBlocks).orElse(List.of()).stream()
                    .limit(MAX_BLOCKS).map(item -> PreviewBlock.of(item, storage)).toList();
        }
    }

    /** 목록용 요약. preview: 카드에 그릴 블록 (줄마다 최대 8개), recentPlays: 요즘 뜨는 조합에서만 */
    public record PlaylistSummaryResponse(
            Long id,
            String title,
            String description,
            Boolean isPublic,
            Integer playCount,
            Integer totalDuration,
            Integer listenMinutes,
            OwnerResponse owner,
            int blockCount,
            boolean hasMix,
            List<String> previewColors,
            PreviewResponse preview,
            Integer recentPlays,
            CollectInfo collect,
            LocalDateTime createdAt) {

        public static PlaylistSummaryResponse from(Playlist playlist, Long collectedId, Set<Long> ownedBlockIds, StorageService storage) {
            List<PlaylistBlock> mainBlocks = playlist.layer(LayerRole.MAIN)
                    .map(PlaylistLayer::getBlocks).orElse(List.of());
            return new PlaylistSummaryResponse(
                    playlist.getId(), Lang.pick(playlist.getTitle(), playlist.getTitleEn()),
                    Lang.pick(playlist.getDescription(), playlist.getDescriptionEn()), playlist.getIsPublic(),
                    playlist.getPlayCount(), playlist.getTotalDuration(), playlist.getListenMinutes(),
                    new OwnerResponse(playlist.getUserId(), playlist.getOwnerNickname()),
                    playlist.getLayers().stream().mapToInt(l -> l.getBlocks().size()).sum(),
                    playlist.layer(LayerRole.MIX).isPresent(),
                    mainBlocks.stream().limit(8)
                            .map(pb -> pb.getBlock().getCategory() == null ? "#666666"
                                    : pb.getBlock().getCategory().getColor())
                            .toList(),
                    PreviewResponse.of(playlist, storage),
                    playlist.getRecentPlays(),
                    CollectInfo.of(playlist, collectedId, ownedBlockIds),
                    playlist.getCreatedAt());
        }
    }

    /** 공개·비공개만 바꾸기 */
    public record VisibilityRequest(@jakarta.validation.constraints.NotNull(message = "isPublic은 필수입니다.") Boolean isPublic) {
    }

    /** 오래 들음 기록: 듣기 화면이 minutes분 넘게 재생했을 때 (지금은 10분에 한 번) */
    public record ListenedRequest(
            @jakarta.validation.constraints.Min(value = 1, message = "1분 이상이어야 해요.")
            @jakarta.validation.constraints.Max(value = 600, message = "600분까지만 적을 수 있어요.")
            int minutes) {
    }

    /** counted: 새로 셌으면 true (같은 조합·같은 시간은 6시간에 한 번) */
    public record ListenedResponse(boolean counted) {
    }

    /**
     * 첫 조합 바로 만들기: 트리거 묶음 코드(tap·rain…) 1~5개 → 무료 블록을 담고 조합을 쌓아 완성본까지 바로 시작.
     * listenMinutes 생략 시 60분. title = 조합 이름 (화면 언어로, 생략하면 "나의 첫 팅글: 빗소리, 탭핑")
     */
    public record QuickStartRequest(
            @jakarta.validation.constraints.NotEmpty(message = "트리거를 하나 이상 골라 주세요.")
            @Size(max = 5, message = "트리거는 5개까지 고를 수 있어요.")
            List<@NotBlank(message = "트리거가 비어 있어요.") String> triggers,

            @Min(value = 0, message = "재생 시간은 0분 이상이어야 합니다.")
            @Max(value = MAX_LISTEN_MINUTES, message = "재생 시간은 최대 10시간까지 고를 수 있습니다.")
            Integer listenMinutes,

            @Size(max = 100, message = "조합 이름은 100자까지예요.")
            String title) {
    }
}
