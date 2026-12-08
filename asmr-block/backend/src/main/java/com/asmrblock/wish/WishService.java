package com.asmrblock.wish;

import com.asmrblock.block.Block;
import com.asmrblock.block.BlockDtos.BlockResponse;
import com.asmrblock.block.BlockService;
import com.asmrblock.common.ApiException;
import com.asmrblock.library.LibraryMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/** 블록 찜하기 (V25): 나중에 사거나 담으려고 표시해 두기. 내 블록함에 들어오면 저절로 빠짐 */
@Service
@RequiredArgsConstructor
public class WishService {

    static final int MAX = 200;

    private final WishMapper wishMapper;
    private final BlockService blockService;
    private final LibraryMapper libraryMapper;

    @Transactional(readOnly = true)
    public List<BlockResponse> list(Long userId) {
        return blockService.responses(wishMapper.findBlocks(userId), userId);
    }

    @Transactional
    public void wish(Long userId, Long blockId) {
        Block block = blockService.findPlayable(blockId);
        if (Boolean.FALSE.equals(block.getIsListed())) {
            throw ApiException.notFound("블록을 찾을 수 없습니다.");
        }
        if (!libraryMapper.findOwnedIds(userId, List.of(blockId)).isEmpty()) {
            throw ApiException.badRequest("이미 내 블록함에 있는 블록이에요.");
        }
        if (wishMapper.count(userId) >= MAX) {
            throw ApiException.badRequest("찜은 %d개까지 할 수 있어요. 안 쓰는 찜을 빼 주세요.".formatted(MAX));
        }
        wishMapper.insert(userId, blockId);
    }

    @Transactional
    public void unwish(Long userId, Long blockId) {
        wishMapper.delete(userId, blockId);
    }

    @Transactional
    public void deleteAllOf(Long userId) {
        wishMapper.deleteAllOf(userId);
    }
}
