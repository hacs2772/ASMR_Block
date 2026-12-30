import { useCallback, useEffect, useRef } from 'react';
import { create } from 'zustand';
import { cycleLength, previewAt } from '../../lib/editorLogic';
import { onQuiet, quiet } from '../../lib/sound';
import useEditorStore from '../../store/editorStore';

/**
 * 전체 듣기: t = 재생 위치(초), lit = 지금 들리는 블록 key들 (둘 다 null이면 멈춤).
 * 불빛 줄은 t만, 블록은 lit만 보고 다시 그림
 */
export const usePreviewClock = create(() => ({ t: null, lit: null }));

/**
 * 편집 중 전체 듣기 (앱 useMixPreview와 같은 생각): 완성본 없이 플레이어 2개로 두 줄을 바로 틀어 봄.
 * 매 순간 "지금 어느 블록의 몇 초"인지 보고, 블록이 바뀌면 그 소리로 갈아 끼움
 */
export function useMixPreview() {
  const audios = useRef(null);
  const timer = useRef(0);
  const clock = useRef({ from: 0, at: 0, mainKey: null, mixKey: null });

  if (!audios.current && typeof Audio !== 'undefined') audios.current = { main: new Audio(), mix: new Audio() };

  const stop = useCallback(() => {
    clearInterval(timer.current);
    if (audios.current) { audios.current.main.pause(); audios.current.mix.pause(); }
    clock.current.mainKey = null;
    clock.current.mixKey = null;
    usePreviewClock.setState({ t: null, lit: null });
  }, []);

  const sync = useCallback((player, keyName, part, layerVolume) => {
    const c = clock.current;
    if (!part || !part.block.fileUrl) {
      if (c[keyName]) { player.pause(); c[keyName] = null; }
      return;
    }
    // 줄 볼륨 × 이 블록 크기 (브라우저는 1까지). 왼쪽·오른쪽 위치는 완성본에서만 들림
    player.volume = Math.min(1, layerVolume * ((part.volume ?? 100) / 100));
    if (c[keyName] === part.key) return;
    c[keyName] = part.key;
    player.src = part.block.fileUrl;
    player.currentTime = part.offset;
    player.play().catch(() => {});
  }, []);

  const tick = useCallback(() => {
    const state = useEditorStore.getState();
    const c = clock.current;
    const t = c.from + (performance.now() - c.at) / 1000;
    if (t >= cycleLength(state)) { stop(); return; }
    const now = previewAt(state, t);
    sync(audios.current.main, 'mainKey', now.main, state.main.volume);
    sync(audios.current.mix, 'mixKey', now.mix, state.mix.volume);
    usePreviewClock.setState({ t, lit: [now.main?.key, now.mix?.key] });
  }, [stop, sync]);

  const start = useCallback((from = 0) => {
    stop();
    quiet('mix'); // 다른 소리와 겹치지 않게
    clock.current = { from, at: performance.now(), mainKey: null, mixKey: null };
    // 다른 탭을 보는 동안에도 다음 블록으로 넘어가게 화면 그리기가 아니라 타이머로
    timer.current = setInterval(tick, 100);
    tick();
  }, [stop, tick]);

  // 다른 소리를 틀면 멈춤, 편집기를 나가도 멈춤
  useEffect(() => {
    onQuiet('mix', stop);
    return () => { onQuiet('mix', () => {}); stop(); };
  }, [stop]);
  return { start, stop };
}
