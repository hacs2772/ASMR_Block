import React from 'react';
import useWidth from '../../hooks/useWidth';
import { benchEdge, benchUnit } from '../brand/Bench';
import GlassBlock from '../brand/GlassBlock';
import { SCORE } from '../../lib/tingle';

const LENGTH = 3;  // 블록 하나 = 돌기 세 칸, 사이 한 칸
const PITCH = 4;
const LIT = { [SCORE.YES]: 0.85, [SCORE.OKAY]: 0.3, [SCORE.NO]: 0.03 };

/**
 * 팅글 찾기의 나무판: 트리거마다 블록 하나가 한 줄로. 듣는 블록이 가운데로 오며 켜지고,
 * 팅글이 온 블록은 켜진 채로 남음. step = -1이면 처음 화면(왼쪽 끝부터 은은하게)
 */
function TestBench({ items, step, answers, playing }) {
  const [ref, width] = useWidth();
  const u = benchUnit(width);
  // 처음 자리(본문 왼쪽 끝)와 가운데 자리를 돌기 칸 수로 → 언제나 돌기에 딱 맞음
  const start = Math.max(1, Math.round(benchEdge(width) / u));
  const middle = Math.max(1, Math.round(width / 2 / u - LENGTH / 2));
  const shift = step < 0 ? 0 : start - middle + step * PITCH;
  const spare = Math.max(0, middle - start);
  return (
    <div ref={ref} className="overflow-hidden" aria-hidden="true">
      {width > 0 && (
        <div className="bench bench-all bench-cut bench-slide" style={{ '--u': `${u}px`, '--h': 5.6, '--s': start + spare, width: width + (items.length * PITCH + spare) * u,
          transform: `translateX(${-(shift + spare) * u}px)` }}>
          {items.map((it, i) => (
            <GlassBlock key={it.code} category={it.block?.category || it} cover={it.block?.design?.coverUrl} n={LENGTH} x={i * PITCH} glow="u"
              on={step < 0 ? 0.42 : i === step ? (playing ? 1 : 0.5) : LIT[answers[it.code]] ?? 0.1} />
          ))}
        </div>
      )}
    </div>
  );
}

/** 결과: 팅글이 온 블록끼리 딸깍 붙어서 한 줄 (첫째가 가장 길게) */
export function ResultBench({ items, className = '' }) {
  const [ref, width] = useWidth();
  const u = benchUnit(width);
  const lengths = [5, 4, 3];
  let x = 0;
  return (
    <div ref={ref} className={`overflow-hidden ${className}`} aria-hidden="true">
      {width > 0 && (
        <div className="bench bench-wide bench-cut bench-lit" style={{ '--u': `${u}px`, '--h': 5.6, '--s': benchEdge(width) / u, '--on': 1 }}>
          {items.map((it, i) => {
            const at = x;
            x += lengths[i];
            return <GlassBlock key={it.code} category={it.block?.category || it} cover={it.block?.design?.coverUrl} n={lengths[i]} x={at} glow="b" className="drop-in" style={{ animationDelay: `${150 + i * 220}ms` }} />;
          })}
        </div>
      )}
    </div>
  );
}

export default TestBench;
