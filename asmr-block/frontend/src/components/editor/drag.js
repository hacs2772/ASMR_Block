import { create } from 'zustand';
import { insertIndexAt, snapMixStart, tiltFor } from '../../lib/editorLogic';
import useEditorStore from '../../store/editorStore';

/**
 * 블록 끌어다 놓기 (마우스·터치 둘 다, pointer 이벤트).
 * - 마우스: 누르고 4px 움직이면 들기 시작 / 터치: 0.22초 꾹 누르면 들기 (그 전에 움직이면 화면 스크롤)
 * - 손가락 위치는 화면을 다시 그리지 않고 끄는 블록(DOM)만 직접 옮김 → 부드럽게 따라옴
 * - 놓일 자리(preview)는 바뀔 때만 상태를 바꿈. 늘 돌기에 맞는 자리만 나옴
 * - 낮게 놓으면 첫째 줄에 끼우고, 다른 블록 위로 올리면 그 위에 얹음 (첫째 줄 ↔ 둘째 줄도 오갈 수 있음)
 * source: { kind: 'new' | 'main' | 'mix', key?, block }
 */
export const useDragStore = create(() => ({ drag: null }));

/** 나무판·블록함 DOM과 크기 (각 컴포넌트가 채움). u = 돌기 한 칸 px, edge = 첫 칸이 시작하는 px */
export const geo = { scroller: null, bench: null, shelf: null, ghost: null, u: 48, edge: 0 };
/** 블록 앞면 높이·한 줄 높이·판 바닥에서 첫째 줄까지 (칸, global.css .bench와 같은 값) */
export const FACE = 1.851;
const ROW = 1.871;
const FLOOR = 1.73;
const pointer = { x: 0, y: 0, lastX: 0, settle: null };

const samePreview = (a, b) => a === b || (!!a && !!b && a.row === b.row && a.index === b.index && a.start === b.start);
const inside = (r, x, y) => r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

function hitTest(source, x, y, grabX, grabY, previous) {
  const { main, mix } = useEditorStore.getState();
  if (inside(geo.shelf?.getBoundingClientRect(), x, y)) return source.kind === 'new' ? null : { row: 'box' };
  const view = geo.scroller?.getBoundingClientRect();
  const bench = geo.bench?.getBoundingClientRect();
  if (view && bench && x >= view.left - 30 && x <= view.right + 30) {
    const { u, edge } = geo;
    // 끄는 블록의 바닥이 첫째 줄 바닥에서 몇 칸 위인지 → 더 가까운 줄
    const height = (bench.bottom - (y - grabY + FACE * u)) / u - FLOOR;
    const rest = source.kind === 'main' ? main.items.filter((i) => i.key !== source.key) : main.items;
    const canStack = rest.length > 0;   // 얹을 블록이 있어야 얹음
    if (height > -3 && height < 5.5) {
      if (height > ROW / 2 && canStack) {
        return { row: 'mix', start: snapMixStart((x - grabX - bench.left - edge) / u, source.block.duration, rest, mix.items, source.key) };
      }
      return { row: 'main', index: insertIndexAt(rest, (x - bench.left - edge) / u) };
    }
  }
  // 잠깐 판 밖으로 나가도 놓일 자리는 유지 (블록함에서 끌어온 건 취소)
  return source.kind === 'new' || previous?.row === 'box' ? null : previous;
}

function placeGhost(tilt = 0) {
  const d = useDragStore.getState().drag;
  if (!geo.ghost || !d) return;
  geo.ghost.style.transform = `translate(${pointer.x - d.grabX}px, ${pointer.y - d.grabY - 6}px) rotate(${tilt}deg) scale(1.04)`;
}

function autoScroll(x) {
  const s = geo.scroller;
  if (!s) return;
  const r = s.getBoundingClientRect();
  if (x > r.right - 48) s.scrollLeft += Math.ceil((x - (r.right - 48)) / 3);
  else if (x < r.left + 48) s.scrollLeft -= Math.ceil((r.left + 48 - x) / 3);
}

function commit(source, preview) {
  if (!preview) return;
  const e = useEditorStore.getState();
  if (preview.row === 'box') { if (source.kind !== 'new') e.remove(source.key); return; }
  const toMain = preview.row === 'main';
  if (source.kind === 'new') {
    if (toMain) e.addMain(source.block, preview.index);
    else e.addMix(source.block, preview.start);
  } else if (source.kind === 'main') {
    if (toMain) e.moveMain(source.key, preview.index);
    else e.mainToMix(source.key, preview.start);
  } else if (toMain) e.mixToMain(source.key, preview.index);
  else e.moveMix(source.key, preview.start);
}

/**
 * 끌 수 있는 요소에 붙이는 이벤트. onClick: 끌지 않고 눌렀을 때
 * getSize: () => ({ width, height }) 끄는 블록 크기
 */
export function dragHandlers({ source, getSize, onClick }) {
  return {
    onPointerDown: (e) => {
      if (e.button !== 0) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const startX = e.clientX;
      const startY = e.clientY;
      const touch = e.pointerType !== 'mouse';
      let started = false;
      let holdTimer = null;

      const begin = () => {
        if (started) return;
        started = true;
        const { width, height } = getSize();
        useEditorStore.getState().select(null);
        useDragStore.setState({ drag: {
          source: source(), width, height, preview: null,
          grabX: Math.min(startX - rect.left, width - 4), grabY: Math.min(startY - rect.top, height - 4),
        } });
        pointer.lastX = pointer.x;
        requestAnimationFrame(() => placeGhost());
        if (navigator.vibrate && touch) navigator.vibrate(10);
      };
      const move = (ev) => {
        pointer.x = ev.clientX;
        pointer.y = ev.clientY;
        const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
        if (!started) {
          if (!touch && dist > 4) begin();
          else if (touch && dist > 8) cleanup(); // 꾹 누르기 전에 움직이면 스크롤로 봄
          if (!started) return;
        }
        const d = useDragStore.getState().drag;
        if (!d) return;
        placeGhost(tiltFor(ev.clientX - pointer.lastX));
        pointer.lastX = ev.clientX;
        clearTimeout(pointer.settle);
        pointer.settle = setTimeout(() => placeGhost(0), 90);
        autoScroll(ev.clientX);
        const preview = hitTest(d.source, ev.clientX, ev.clientY, d.grabX, d.grabY, d.preview);
        if (!samePreview(preview, d.preview)) useDragStore.setState({ drag: { ...d, preview } });
      };
      const blockScroll = (ev) => { if (started) ev.preventDefault(); };
      const up = (ev) => {
        const wasClick = !started && ev.type === 'pointerup' && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 8;
        if (started && ev.type === 'pointerup') {
          const d = useDragStore.getState().drag;
          if (d) commit(d.source, d.preview);
        }
        cleanup();
        if (wasClick) onClick?.();
      };
      function cleanup() {
        clearTimeout(holdTimer);
        clearTimeout(pointer.settle);
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        window.removeEventListener('touchmove', blockScroll);
        if (started) useDragStore.setState({ drag: null });
      }

      pointer.x = startX;
      pointer.y = startY;
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
      window.addEventListener('touchmove', blockScroll, { passive: false });
      if (touch) holdTimer = setTimeout(begin, 220);
    },
    // 터치로 꾹 누를 때 휴대폰의 메뉴가 뜨지 않게
    onContextMenu: (e) => e.preventDefault(),
  };
}
