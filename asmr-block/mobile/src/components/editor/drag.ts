import * as Haptics from 'expo-haptics';
import { Animated, Platform } from 'react-native';
import { create } from 'zustand';
import { NATIVE } from '@/components/brand/light';
import { studsOf } from '@/lib/glass';
import { edgeSpeed, samePreview, tiltFor, type DropPreview } from '@/lib/motion';
import { insertIndexAt, snapMixStart, useEditor, type EditorBlock } from '@/store/editor';

/**
 * 끌어다 놓기. 좌표는 모두 화면(window) 기준 절대 좌표, 놓일 자리는 늘 돌기에 맞는 자리만 나옴.
 * 낮게 놓으면 첫째 줄에 끼우고, 다른 블록 위로 올리면 그 위에 얹음 (첫째 줄 ↔ 둘째 줄도 오갈 수 있음, 웹 editor/drag.js와 같음)
 * - new: 블록함에서 끌어옴 · main/mix: 나무판 위 블록 (블록함으로 끌면 빼기)
 */
export type DragSource =
  | { kind: 'new'; block: EditorBlock }
  | { kind: 'main' | 'mix'; key: string; block: EditorBlock };

export type { DropPreview };

/** 블록 앞면 높이 · 한 줄 높이 · 판 바닥에서 첫째 줄까지 (칸, brand/Bench.tsx와 같은 값) */
export const FACE = 1.851;
const ROW = 1.871;
const FLOOR = 1.73;
/** 나무판에서 첫 돌기 앞에 비우는 칸 */
export const EDGE = 1.15;
/** 들어 올린 블록이 손가락보다 위에 떠 있는 만큼(px) */
export const RISE = 14;

/**
 * 끄는 중인 블록 정보. 손가락 위치(x, y)는 여기 넣지 않고 dragMotion(Animated)으로만 움직임
 * → 손가락이 움직일 때마다 화면 전체를 다시 그리지 않아 끌기가 부드러움.
 * preview(놓일 자리)도 바뀔 때만 바꿈
 */
type DragState = {
  source: DragSource | null;
  /** 블록 안에서 잡은 위치 (블록 왼쪽 위 기준) */
  grabX: number;
  grabY: number;
  preview: DropPreview;
  start: (source: DragSource, grabX: number, grabY: number) => void;
  setPreview: (preview: DropPreview) => void;
  end: () => void;
};

export const useDrag = create<DragState>((set, get) => ({
  source: null,
  grabX: 0,
  grabY: 0,
  preview: null,
  start: (source, grabX, grabY) => set({ source, grabX, grabY, preview: null }),
  setPreview: (preview) => { if (!samePreview(get().preview, preview)) set({ preview }); },
  end: () => set({ source: null, preview: null }),
}));

/** 끄는 블록의 움직임: 손가락 위치 · 들어 올림(0→1) · 기울기(도) */
export const dragMotion = {
  pos: new Animated.ValueXY({ x: 0, y: 0 }),
  lift: new Animated.Value(0),
  tilt: new Animated.Value(0),
};
/** 마지막 손가락 위치와 타이머 (화면에 그리지 않는 것) */
const finger = {
  x: 0,
  y: 0,
  settle: null as ReturnType<typeof setTimeout> | null,
  roll: null as ReturnType<typeof setInterval> | null,
};

/** 방금 놓은 블록: 그 블록이 딸깍 하고 살짝 튀어 오름 (nonce가 바뀔 때마다) */
export const useDropPop = create<{ key: string | null; nonce: number }>(() => ({ key: null, nonce: 0 }));

/** 가로 스크롤 위치 (전체 보기 줄이 따라 그림) */
export const useBoardScroll = create<{ x: number }>(() => ({ x: 0 }));

/** 나무판(가로 스크롤 영역)과 블록함의 화면 위치. 각 컴포넌트가 기록해 둠 */
export const board = {
  /** 돌기 한 칸(px) · 판 전체 길이(px) */
  u: 33,
  length: 0,
  viewport: { x: 0, y: 0, width: 0, height: 0 },
  box: { x: 0, y: Number.MAX_SAFE_INTEGER, width: 0 },
  scrollX: 0,
  measure: () => {},
  measureBox: () => {},
  scrollTo: (_x: number, _animated?: boolean) => {},
  /** 블록함을 키웠을 때 편집 화면을 나무판까지 올려서 판이 가려지지 않게 (편집기 화면이 채움) */
  revealBoard: () => {},

  /** 화면 x → 첫 돌기에서 몇 칸째 (소수) */
  studAt(absX: number) {
    return (absX - this.viewport.x + this.scrollX) / this.u - EDGE;
  },

  hitTest(source: DragSource, absX: number, absY: number, grabX: number, grabY: number, previous: DropPreview): DropPreview {
    const { box, viewport: v, u } = this;
    if (absY >= box.y && absX >= box.x && absX <= box.x + box.width) return source.kind === 'new' ? null : { row: 'box' };
    if (absX >= v.x - 30 && absX <= v.x + v.width + 30) {
      const { main, mix } = useEditor.getState();
      const key = source.kind === 'new' ? undefined : source.key;
      const rest = source.kind === 'main' ? main.items.filter((i) => i.key !== key) : main.items;
      // 눈에 보이는 블록의 바닥이 첫째 줄 바닥에서 몇 칸 위인지 → 더 가까운 줄 (얹을 블록이 있어야 얹음)
      const height = (v.y + v.height - (absY - RISE - grabY + FACE * u)) / u - FLOOR;
      if (height > -3 && height < 5.5) {
        if (height > ROW / 2 && rest.length > 0) {
          return { row: 'mix', start: snapMixStart(this.studAt(absX - grabX), source.block.duration, rest, mix.items, key) };
        }
        return { row: 'main', index: insertIndexAt(rest, this.studAt(absX)) };
      }
    }
    // 끌던 블록이 잠깐 판 밖으로 나가도 놓일 자리는 유지 (블록함에서 끌어온 건 취소)
    return source.kind === 'new' || previous?.row === 'box' ? null : previous;
  },
};

/** 가장자리 가까이 들고 있으면 손가락이 멈춰 있어도 판이 계속 넘어감 */
function roll() {
  const { source, grabX, grabY, preview, setPreview } = useDrag.getState();
  const speed = source && finger.y < board.box.y ? edgeSpeed(finger.x - board.viewport.x, board.viewport.width) : 0;
  const next = Math.max(0, Math.min(Math.max(0, board.length - board.viewport.width), board.scrollX + speed));
  if (!source || next === board.scrollX) return;
  board.scrollX = next;
  board.scrollTo(next);
  setPreview(board.hitTest(source, finger.x, finger.y, grabX, grabY, preview));
}

function commit(source: DragSource, preview: DropPreview) {
  if (!preview) return;
  const editor = useEditor.getState();
  if (preview.row === 'box') {
    if (source.kind !== 'new') editor.remove(source.key);
  } else if (source.kind === 'new') {
    // 새로 넣은 블록은 판에 처음 나타날 때 위에서 딸깍 내려앉음 (Board)
    if (preview.row === 'main') editor.addMain(source.block, preview.index);
    else editor.addMix(source.block, preview.start);
  } else {
    const { key, kind } = source;
    if (preview.row === 'main') {
      if (kind === 'main') editor.moveMain(key, preview.index);
      else editor.mixToMain(key, preview.index);
    } else if (kind === 'main') editor.mainToMix(key, preview.start);
    else editor.moveMix(key, preview.start);
    useDropPop.setState((s) => ({ key, nonce: s.nonce + 1 }));
  }
  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
}

function springTilt(toValue: number) {
  Animated.spring(dragMotion.tilt, { toValue, speed: 40, bounciness: 6, useNativeDriver: NATIVE }).start();
}

function stopTimers() {
  if (finger.settle) clearTimeout(finger.settle);
  if (finger.roll) clearInterval(finger.roll);
  finger.settle = null;
  finger.roll = null;
}

/** 드래그 시작/이동/놓기 (나무판 블록과 블록함 블록이 같이 씀) */
export const dragHandlers = {
  onStart: (source: DragSource, absX: number, absY: number, grabX: number, grabY: number) => {
    board.measure();
    board.measureBox();
    useEditor.getState().select(null);
    // 손가락 아래에서 블록을 쏙 들어 올림
    finger.x = absX;
    finger.y = absY;
    dragMotion.pos.setValue({ x: absX, y: absY });
    dragMotion.tilt.setValue(0);
    dragMotion.lift.setValue(0);
    Animated.spring(dragMotion.lift, { toValue: 1, speed: 20, bounciness: 10, useNativeDriver: NATIVE }).start();
    // 블록함의 작은 블록은 판 위에서 커지므로 잡은 자리가 블록 밖으로 나가지 않게
    const width = studsOf(source.block.duration) * board.u;
    useDrag.getState().start(source, Math.min(grabX, width - 4), Math.min(grabY, FACE * board.u - 4));
    stopTimers();
    finger.roll = setInterval(roll, 16);
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  },
  onMove: (absX: number, absY: number) => {
    const { source, grabX, grabY, preview, setPreview } = useDrag.getState();
    if (!source) return;
    dragMotion.pos.setValue({ x: absX, y: absY });
    // 움직이는 쪽으로 살짝 기울었다가, 멈추면 바로 섬
    springTilt(tiltFor(absX - finger.x));
    finger.x = absX;
    finger.y = absY;
    if (finger.settle) clearTimeout(finger.settle);
    finger.settle = setTimeout(() => springTilt(0), 90);
    setPreview(board.hitTest(source, absX, absY, grabX, grabY, preview));
  },
  onEnd: (canceled: boolean) => {
    const { source, preview, end } = useDrag.getState();
    stopTimers();
    if (source && !canceled) commit(source, preview);
    end();
  },
};
