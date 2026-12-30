import { useEffect, useRef } from 'react';
import { create } from 'zustand';
import { onQuiet, quiet } from '../lib/sound';
import { levelAt, lightAt, loadEnvelope } from '../lib/loudness';

/**
 * 블록 미리듣기 (사이트 전체에 하나): 무료·내 블록은 전체, 유료는 앞 30초(previewUrl).
 * 다른 블록을 누르면 앞의 것은 멈춤. now = 지금 들리는 것(아래 "들리는 중" 띠에 보임)
 */
const audio = typeof Audio !== 'undefined' ? new Audio() : null;
let envelope = null;
// 첫 화면 장면(Hero)의 소리처럼 따로 트는 곳이 있으면 멈추는 법을 맡겨 둠
let stopOther = null;

export const usePreviewStore = create((set, get) => ({
  playingId: null,
  now: null,
  toggle: (block) => {
    if (!audio) return;
    if (get().playingId === block.id) {
      get().stop();
      return;
    }
    const url = block.fileUrl || block.previewUrl;
    if (!url) return;
    get().stop();
    quiet('preview');
    audio.src = url;
    audio.play().catch((e) => { if (e?.name !== 'AbortError') set({ playingId: null, now: null }); });
    envelope = null;
    loadEnvelope(url).then((found) => { if (get().playingId === block.id) envelope = found; });
    set({ playingId: block.id, now: { title: block.title, category: block.category, cover: block.design?.coverUrl } });
  },
  /** 다른 곳에서 틀기 시작함 (now = 띠에 보일 것, stop = 멈추는 법) */
  take: (now, stop) => {
    quiet('preview');
    audio?.pause();
    if (stopOther && stopOther !== stop) stopOther();
    stopOther = stop;
    set({ playingId: null, now });
  },
  stop: () => {
    audio?.pause();
    const other = stopOther;
    stopOther = null;
    other?.();
    set({ playingId: null, now: null });
  },
}));

onQuiet('preview', () => usePreviewStore.getState().stop());
if (audio) audio.addEventListener('ended', () => usePreviewStore.setState({ playingId: null, now: null }));

/** 미리듣기의 지금 밝기 0~1 (소리 크기에 맞춰) */
export const previewLight = () => (audio ? lightAt(levelAt(envelope, audio.currentTime)) : 1);

const stillMode = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * playing인 동안 이 요소의 --on을 소리에 맞춰 바꿈 (다시 그리지 않고 바로 넣음).
 * 멈추면 넣은 값을 빼서 원래 밝기로 스르르 돌아감
 */
export function useLiveLight(playing, light = previewLight) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!playing || !el) return undefined;
    if (stillMode()) {
      el.style.setProperty('--on', '1');
      return () => el.style.removeProperty('--on');
    }
    let raf = 0;
    let value = 0.36;
    const began = performance.now();
    const step = () => {
      const want = light();
      value += (want - value) * (want > value ? 0.24 : 0.1);
      el.style.setProperty('--on', value.toFixed(3));
      if (performance.now() - began > 500) el.classList.add('live');
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      el.classList.remove('live');
      el.style.removeProperty('--on');
    };
  }, [playing, light]);
  return ref;
}

/** 화면을 떠나면 미리듣기 멈춤 */
export function useStopPreviewOnLeave() {
  useEffect(() => () => usePreviewStore.getState().stop(), []);
}
