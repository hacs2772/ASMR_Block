import React, { useMemo } from 'react';
import { comboLayout } from '../../lib/glass';
import GlassBlock from './GlassBlock';

/** 조합 상세(main.items)·목록 요약(preview.main) 어느 쪽이든 → 나무판에 그릴 두 줄 */
export function benchRows(combo) {
  const list = (row) => (Array.isArray(row) ? row : row?.items || []);
  const source = combo?.preview || combo;
  return { main: list(source?.main), mix: list(source?.mix) };
}
export const categoryOfItem = (item) => (item.category !== undefined ? item.category : { code: item.code, groupCode: item.groupCode, color: item.color });
export const coverOfItem = (item) => item.design?.coverUrl ?? item.coverUrl;

/** 화면 끝까지 이어지는 나무판: 폭마다 한 칸 크기(8의 배수), 첫 블록이 본문 왼쪽 끝에 오는 자리(px) */
export const benchUnit = (width) => (width >= 1640 ? 56 : width >= 1100 ? 48 : 40);
export const benchEdge = (width) => (width - Math.min(width, 1240)) / 2 + (width >= 640 ? 32 : 20);

/**
 * 나무판 위에 끼운 조합 한 장 (보기만): 첫째 줄 위 돌기에 둘째 줄이 얹힘. 판은 오른쪽으로 끝없이 이어지고 넘치면 어둠으로 사라짐.
 * u = 돌기 한 칸(px, 8의 배수). glow면 번지는 빛까지, drop이면 왼쪽부터 차례로 딸깍 끼워짐. 켜진 정도는 바깥 --on, 판 높이는 --h
 */
function Bench({ combo, u = 24, glow = false, drop = false, className = '', style, children }) {
  const layout = useMemo(() => { const { main, mix } = benchRows(combo); return comboLayout(main, mix); }, [combo]);
  const rows = layout.mix.length ? 2 : 1;
  let order = 0;
  return (
    <div className={`bench ${className}`} style={{ '--u': `${u}px`, '--h': rows === 2 ? 6.7 : 4.85, ...style }} aria-hidden="true">
      {[layout.main, layout.mix].map((list, row) => list.map((b, i) => {
        order += 1;
        return (
          <GlassBlock key={`${row}-${i}`} category={categoryOfItem(b.item)} cover={coverOfItem(b.item)} n={b.n} repeat={b.item.repeat} x={b.x} row={row}
            glow={glow ? (row ? 'u' : 'b') : undefined} className={drop ? 'drop-in' : ''} style={drop ? { animationDelay: `${order * 70}ms` } : undefined} />
        );
      }))}
      {children}
    </div>
  );
}

export default Bench;
