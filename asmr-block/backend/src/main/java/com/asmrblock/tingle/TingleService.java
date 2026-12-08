package com.asmrblock.tingle;

import com.asmrblock.block.Block;
import com.asmrblock.block.BlockDtos.BlockResponse;
import com.asmrblock.block.BlockMapper;
import com.asmrblock.block.BlockService;
import com.asmrblock.common.ApiException;
import com.asmrblock.i18n.Lang;
import com.asmrblock.playlist.PlaylistService;
import com.asmrblock.tingle.TingleDtos.MarkResponse;
import com.asmrblock.tingle.TingleDtos.TestAnswer;
import com.asmrblock.tingle.TingleDtos.TestItem;
import com.asmrblock.tingle.TingleDtos.TestResultResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * 팅글 (V26).
 * - "팅글 왔어요" 표시: 듣다가 팅글이 온 블록에 한 번 (한 사람·한 블록·하루 한 번) → 요즘 팅글 많이 오는 블록·크리에이터 통계·내 취향
 * - 팅글 찾기 테스트: 트리거 묶음마다 블록 하나를 10초씩 들려주고 팅글 와요 / 괜찮아요 / 별로 → 내 취향 (최근 한 번만 저장)
 */
@Service
@RequiredArgsConstructor
public class TingleService {

    private final TingleMapper tingleMapper;
    private final BlockMapper blockMapper;
    private final BlockService blockService;
    private final PlaylistService playlistService;

    // ---------- 팅글 찾기 테스트 ----------

    /** 트리거 묶음마다 들어 볼 블록 (상점에 보이는 블록이 있는 묶음만, 보는 사람이 숨긴 크리에이터는 빼고) */
    @Transactional(readOnly = true)
    public List<TestItem> test(Long viewerId) {
        List<TestPick> picks = tingleMapper.testPicks(viewerId);
        if (picks.isEmpty()) {
            return List.of();
        }
        List<Block> blocks = blockMapper.findByIds(picks.stream().map(TestPick::getBlockId).toList());
        Map<Long, BlockResponse> byId = blockService.responses(blocks, viewerId).stream()
                .collect(Collectors.toMap(BlockResponse::id, Function.identity()));
        List<TestItem> items = new ArrayList<>();
        for (TestPick p : picks) {
            BlockResponse block = byId.get(p.getBlockId());
            if (block != null && block.previewUrl() != null) {
                items.add(new TestItem(p.getCode(), Lang.pick(p.getName(), p.getNameEn()), p.getColor(), p.getIcon(), block));
            }
        }
        return items;
    }

    /** 테스트 답 저장 (지난번 답은 지우고 새로). 같은 묶음을 두 번 보내면 마지막 답 */
    @Transactional
    public TestResultResponse saveTest(Long userId, List<TestAnswer> answers) {
        Map<String, Integer> scores = new LinkedHashMap<>();
        for (TestAnswer a : answers) {
            scores.put(a.code().trim(), a.score());
        }
        List<GroupRef> groups = tingleMapper.groupsByCodes(scores.keySet());
        if (groups.size() != scores.size()) {
            throw ApiException.badRequest("없는 트리거가 있어요.");
        }
        tingleMapper.deleteTest(userId);
        for (GroupRef g : groups) {
            tingleMapper.insertTest(userId, g.id(), scores.get(g.code()));
        }
        List<String> liked = groups.stream()
                .filter(g -> scores.get(g.code()) > 0)
                .sorted(Comparator.comparingInt((GroupRef g) -> -scores.get(g.code()))
                        .thenComparing(g -> g.sortOrder() == null ? Integer.MAX_VALUE : g.sortOrder()))
                .map(GroupRef::code)
                .toList();
        return new TestResultResponse(liked);
    }

    @Transactional
    public void deleteTestOf(Long userId) {
        tingleMapper.deleteTest(userId);
    }

    // ---------- "팅글 왔어요" 표시 ----------

    /**
     * 지금 나오는 블록에 표시 (오늘 이미 했으면 그대로). 내가 올린 블록·들을 수 없는 블록은 조용히 뺌.
     * 듣던 조합을 알려 주면 볼 수 있는 조합인지 확인 (남의 비공개 조합이면 403)
     */
    @Transactional
    public MarkResponse mark(Long userId, List<Long> blockIds, Long playlistId) {
        if (playlistId != null) {
            playlistService.getViewable(playlistId, userId);
        }
        List<Long> ids = List.copyOf(new LinkedHashSet<>(blockIds));
        List<Long> markable = tingleMapper.markable(userId, ids);
        for (Long id : ids) {
            if (markable.contains(id)) {
                tingleMapper.mark(userId, id, playlistId);
            }
        }
        return new MarkResponse(ids.stream().filter(markable::contains).toList());
    }

    /** 잘못 눌렀을 때: 오늘 표시 지우기 */
    @Transactional
    public void unmark(Long userId, List<Long> blockIds) {
        if (blockIds != null && !blockIds.isEmpty()) {
            tingleMapper.unmark(userId, blockIds.stream().limit(3).toList());
        }
    }
}
