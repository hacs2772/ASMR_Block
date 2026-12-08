package com.asmrblock.block;

import com.asmrblock.block.BlockDtos.BlockResponse;
import com.asmrblock.block.BlockDtos.MyUploadResponse;
import com.asmrblock.category.CategoryDtos.TagResponse;
import com.asmrblock.category.CategoryService;
import com.asmrblock.common.ApiException;
import com.asmrblock.common.PageQuery;
import com.asmrblock.common.PageResponse;
import com.asmrblock.library.LibraryMapper;
import com.asmrblock.wish.WishMapper;
import com.asmrblock.library.LibrarySource;
import com.asmrblock.play.PlayCountService;
import com.asmrblock.play.PlayResult;
import com.asmrblock.play.PlayTarget;
import com.asmrblock.storage.StorageService;
import com.asmrblock.notification.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.ArrayList;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class BlockService {

    private final BlockMapper blockMapper;
    private final NotificationService notificationService;
    private final CategoryService categoryService;
    private final StorageService storageService;
    private final PlayCountService playCountService;
    private final LibraryMapper libraryMapper;
    private final WishMapper wishMapper;
    private final BlockPreviewService previewService;

    /** 블록 상점 목록 (승인된 것만). viewerId: 로그인 사용자 (owned 표시용, 비로그인 null) */
    @Transactional(readOnly = true)
    public PageResponse<BlockResponse> search(Long categoryId, List<Long> tagIds, String keyword, Boolean free,
                                              TalkType talkType, Long uploaderId, String sort, PageQuery page, Long viewerId) {
        BlockSearchCondition condition = condition(categoryId, tagIds, keyword, free, talkType, BlockStatus.APPROVED, sort, page, true)
                .toBuilder().uploaderId(uploaderId).hiddenFor(viewerId).build();
        List<Block> blocks = blockMapper.search(condition);
        return PageResponse.of(toResponses(blocks, viewerId, false), page, blockMapper.count(condition));
    }

    /** 관리자 검수 목록: 상태별, 전체 음원 주소까지 */
    @Transactional(readOnly = true)
    public PageResponse<BlockResponse> searchForAdmin(BlockStatus status, PageQuery page) {
        BlockSearchCondition condition = condition(null, null, null, null, null, status, "latest", page, false);
        List<Block> blocks = blockMapper.search(condition);
        return PageResponse.of(toResponses(blocks, null, true), page, blockMapper.count(condition));
    }

    /**
     * 요즘 뜨는 소리 (최근 days일 재생 수 기준).
     * 막 연 사이트처럼 재생 기록이 모자라면 많이 들은 순 → 새로 올라온 순으로 나머지를 채움 (recentPlays는 비어 있음)
     */
    @Transactional(readOnly = true)
    public List<BlockResponse> trending(int days, int size, Long viewerId) {
        int limit = Math.min(Math.max(size, 1), 50);
        List<Block> blocks = new ArrayList<>(blockMapper.findTrending(Math.min(Math.max(days, 1), 30), limit, viewerId));
        if (blocks.size() < limit) {
            Set<Long> shown = blocks.stream().map(Block::getId).collect(Collectors.toSet());
            BlockSearchCondition popular = condition(null, null, null, null, null, BlockStatus.APPROVED, "popular",
                    PageQuery.of(0, limit + blocks.size()), true).toBuilder().hiddenFor(viewerId).build();
            blockMapper.search(popular).stream().filter(b -> !shown.contains(b.getId()))
                    .limit(limit - blocks.size()).forEach(blocks::add);
        }
        return toResponses(blocks, viewerId, false);
    }

    /**
     * 비슷한 소리 (V25): 같은 소분류 > 같은 트리거 묶음 > 겹치는 소리 느낌 태그 순, 같으면 많이 들은 순.
     * 상점에 보이는 것만, 보는 사람이 숨긴 크리에이터는 빼고
     */
    @Transactional(readOnly = true)
    public List<BlockResponse> similar(Long id, int size, Long viewerId) {
        findPlayable(id);
        int limit = Math.min(Math.max(size, 1), 24);
        return responses(blockMapper.findSimilar(id, viewerId, limit), viewerId);
    }

    /** 공개 상세: 승인 전 블록은 없는 것처럼 처리 */
    @Transactional(readOnly = true)
    public BlockResponse getPlayable(Long id, Long viewerId) {
        return toResponse(findPlayable(id), viewerId);
    }

    /** 플레이리스트에 넣을 수 있는(승인된) 블록만 id → 블록으로 */
    @Transactional(readOnly = true)
    public Map<Long, Block> findPlayableByIds(Collection<Long> ids) {
        if (ids.isEmpty()) {
            return Map.of();
        }
        return blockMapper.findByIds(ids).stream()
                .filter(Block::isPlayable)
                .collect(Collectors.toMap(Block::getId, Function.identity()));
    }

    // 재생 기록 (로그인 사용자만, 30분 내 중복 재생은 세지 않음)
    @Transactional
    public PlayResult recordPlay(Long blockId, Long userId) {
        Block block = findPlayable(blockId);
        boolean counted = playCountService.record(userId, PlayTarget.BLOCK, blockId);
        if (counted) {
            blockMapper.incrementPlayCount(blockId);
        }
        return new PlayResult(block.getPlayCount() + (counted ? 1 : 0), counted);
    }

    // 관리자: 검수 상태 변경. 승인되면 올린 사람의 블록함에 들어가고, 유료면 맛보기를 만듦
    @Transactional
    public BlockResponse updateStatus(Long blockId, BlockStatus status, String note) {
        BlockStatus before = findAny(blockId).getStatus();
        // 메모는 돌려보낼 때만 남김 (승인하면 지움)
        String reviewNote = status == BlockStatus.REJECTED && note != null && !note.isBlank() ? note.trim() : null;
        blockMapper.updateStatus(blockId, status, reviewNote);
        Block block = findAny(blockId);
        // 올린 사람에게 알림 (승인·돌려보냄이 바뀌었을 때만)
        if (before != status && (status == BlockStatus.APPROVED || status == BlockStatus.REJECTED)) {
            notificationService.blockReviewed(block, status == BlockStatus.APPROVED, reviewNote);
        }
        // 요청에 답한 블록이 처음 승인되면 "나도"를 누른 사람들에게 (같은 블록은 한 번만)
        if (before != status && status == BlockStatus.APPROVED) {
            notificationService.requestAnswered(block);
            // 팔로워에게 새 블록 소식 (요청 답변으로 이미 받은 사람은 빼고)
            notificationService.newBlockFromFollowed(block);
        }
        if (status == BlockStatus.APPROVED) {
            libraryMapper.insert(block.getUploaderId(), blockId, LibrarySource.CREATOR);
            previewService.ensurePreview(block);
        }
        return toAdminResponse(block);
    }

    // 관리자: 가격(코인) 정하기. 유료가 되면 맛보기를 만듦
    @Transactional
    public BlockResponse updatePrice(Long blockId, int price) {
        findAny(blockId);
        blockMapper.updatePrice(blockId, price);
        Block block = findAny(blockId);
        previewService.ensurePreview(block);
        return toAdminResponse(block);
    }

    /** 내가 올린 블록 (판매자용): 검수 상태 + 담은 사람 수 */
    @Transactional(readOnly = true)
    public PageResponse<MyUploadResponse> myUploads(Long uploaderId, PageQuery page) {
        List<Block> blocks = blockMapper.findByUploader(uploaderId, page.offset(), page.size());
        List<Long> ids = blocks.stream().map(Block::getId).toList();
        Map<Long, UploadNumbers> numbers = blocks.isEmpty() ? Map.of()
                : blockMapper.uploadNumbers(ids).stream()
                        .collect(Collectors.toMap(UploadNumbers::getBlockId, n -> n));
        Map<Long, List<TagResponse>> tags = categoryService.tagsByBlockIds(ids);
        return PageResponse.of(blocks.stream()
                        .map(b -> MyUploadResponse.from(b, numbers.getOrDefault(b.getId(), UploadNumbers.none(b.getId())),
                                tags.get(b.getId()), storageService))
                        .toList(),
                page, blockMapper.countByUploader(uploaderId));
    }

    public Block findPlayable(Long id) {
        return blockMapper.findById(id)
                .filter(Block::isPlayable)
                .orElseThrow(() -> ApiException.notFound("블록을 찾을 수 없습니다."));
    }

    public BlockResponse toResponse(Block block, Long viewerId) {
        return toResponses(List.of(block), viewerId, false).getFirst();
    }

    /** 여러 블록 응답 (보는 사람의 블록함 여부·태그를 한 번에) */
    public List<BlockResponse> responses(List<Block> blocks, Long viewerId) {
        return blocks.isEmpty() ? List.of() : toResponses(blocks, viewerId, false);
    }

    /** 내 블록함 목록용: 모두 내 것 */
    public List<BlockResponse> toLibraryResponses(List<Block> blocks) {
        Map<Long, List<TagResponse>> tags = categoryService.tagsByBlockIds(blocks.stream().map(Block::getId).toList());
        return blocks.stream()
                .map(block -> BlockResponse.from(block, tags.get(block.getId()), storageService, true, true))
                .toList();
    }

    private BlockResponse toAdminResponse(Block block) {
        return toResponses(List.of(block), null, true).getFirst();
    }

    private List<BlockResponse> toResponses(List<Block> blocks, Long viewerId, boolean revealAll) {
        List<Long> ids = blocks.stream().map(Block::getId).toList();
        Map<Long, List<TagResponse>> tags = categoryService.tagsByBlockIds(ids);
        Set<Long> owned = viewerId == null || ids.isEmpty() ? Set.of() : new HashSet<>(libraryMapper.findOwnedIds(viewerId, ids));
        Set<Long> wished = viewerId == null || ids.isEmpty() ? Set.of() : new HashSet<>(wishMapper.findWishedIds(viewerId, ids));
        return blocks.stream()
                .map(block -> {
                    boolean mine = owned.contains(block.getId());
                    return BlockResponse.from(block, tags.get(block.getId()), storageService, mine, mine || revealAll,
                            wished.contains(block.getId()));
                })
                .toList();
    }

    private Block findAny(Long id) {
        return blockMapper.findById(id).orElseThrow(() -> ApiException.notFound("블록을 찾을 수 없습니다."));
    }

    /** listedOnly: 상점처럼 보이는 곳이면 true (관리자 목록은 false) */
    private static BlockSearchCondition condition(Long categoryId, List<Long> tagIds, String keyword, Boolean free,
                                                  TalkType talkType, BlockStatus status, String sort, PageQuery page,
                                                  boolean listedOnly) {
        return BlockSearchCondition.builder()
                .listedOnly(listedOnly)
                .categoryId(categoryId)
                .tagIds(tagIds == null || tagIds.isEmpty() ? null : tagIds)
                .keyword(keyword == null || keyword.isBlank() ? null : keyword.trim())
                .free(free)
                .talkType(talkType)
                .status(status)
                .sort("popular".equals(sort) ? "popular" : "latest")
                .offset(page.offset())
                .limit(page.size())
                .build();
    }
}
