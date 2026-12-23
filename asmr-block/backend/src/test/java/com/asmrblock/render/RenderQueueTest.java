package com.asmrblock.render;

import com.asmrblock.playlist.PlaylistService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.core.task.TaskRejectedException;

import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** 완성본 대기열이 꽉 찼을 때: 요청이 실패하지 않고, 자리가 나면 다시 들어감 (예전엔 서버를 다시 켤 때까지 "만드는 중"에 멈췄음) */
class RenderQueueTest {

    @Test
    @DisplayName("대기열이 꽉 차서 못 넣은 완성본은 다음에 다시 넣을 수 있다")
    void rejectedTaskCanBeSubmittedAgain() {
        String hash = "a".repeat(64);
        RenderMapper mapper = mock(RenderMapper.class);
        when(mapper.findPendingHashes()).thenReturn(List.of(hash));
        AtomicInteger tried = new AtomicInteger();
        AtomicInteger accepted = new AtomicInteger();
        RenderService service = new RenderService(mapper, mock(PlaylistService.class), null, null, task -> {
            if (tried.incrementAndGet() == 1) {
                throw new TaskRejectedException("꽉 참");
            }
            accepted.incrementAndGet();
        }, null);

        service.resumePendingRenders();
        assertThat(accepted).hasValue(0);
        service.resumePendingRenders();
        assertThat(accepted).hasValue(1);
        // 이미 줄 서 있으면 두 번 넣지 않음
        service.resumePendingRenders();
        assertThat(tried).hasValue(2);
    }

    @Test
    @DisplayName("만드는 도중 서버를 끄면 실패로 적지 않는다 (다시 켜지면 이어서 만듦), 진짜 실패는 적는다")
    void interruptedRenderIsNotFailed() {
        String hash = "b".repeat(64);
        RenderMapper mapper = mock(RenderMapper.class);
        when(mapper.markProcessing(hash)).thenReturn(1);
        RenderService service = new RenderService(mapper, mock(PlaylistService.class), null, null, Runnable::run, null);

        when(mapper.findByHash(hash)).thenAnswer(call -> {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("서버 끄는 중");
        });
        service.process(hash);
        assertThat(Thread.interrupted()).isTrue();
        verify(mapper, never()).markFailed(any(), any());

        doThrow(new IllegalStateException("진짜 실패")).when(mapper).findByHash(hash);
        service.process(hash);
        verify(mapper).markFailed(hash, "진짜 실패");
    }
}
