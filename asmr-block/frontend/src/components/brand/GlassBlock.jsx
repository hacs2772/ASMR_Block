import React from 'react';
import { glassOf, lightOf, photoOf, studsOf } from '../../lib/glass';

const MAX_PANES = 12;

/**
 * 유리 블록: 진짜 사진이 든 유리 블록 하나 (그림은 styles/blocks.css, 모양 규칙은 global.css .gb).
 * - 길이 = 소리 길이 (1분 = 돌기 한 칸 = u). seconds를 주거나 n(칸)을 바로 줌
 * - on = 켜진 정도 0~1. 안 주면 바깥 요소의 --on을 따라감 (선반·나무판에서 한 번에 켜고 끔)
 * - repeat = 이어진 같은 블록: 유리 하나에 사진을 되풀이해서 보여 줌
 * - glow = 번지는 빛: 's' 선반 · 'b' 나무판 첫째 줄 · 'u' 둘째 줄 (x = 왼쪽에서 몇 칸째)
 */
function GlassBlock({ category, cover, seconds, n: studs, u, on, repeat = 1, x, row = 0, glow, className = '', style, children, ...rest }) {
  const n = studs ?? studsOf(seconds * repeat);
  // 트리거를 아직 안 고른 블록(올리기 미리보기)은 빈 유리
  const photo = cover || !category ? '' : `ph ph-${photoOf(category)}`;
  const picture = cover ? { backgroundImage: `url("${String(cover).replace(/["\\\n]/g, encodeURIComponent)}")` } : undefined;
  const place = {
    '--n': n,
    ...(u ? { '--u': `${u}px` } : null),
    ...(on === undefined ? null : { '--on': on }),
    ...(x === undefined ? null : { '--x': x }),
    ...(row ? { '--row': row } : null),
  };
  const panes = Math.min(repeat, MAX_PANES);
  return (
    <>
      {glow && <Glow kind={glow} category={category} n={n} place={place} x={x} />}
      <span className={`gb gl-${glassOf(category)} ${n > 3 ? 'gb-long' : `gb-${n}`} ${className}`} style={{ ...place, ...style }} {...rest}>
        {panes > 1
          ? <i className="gb-panes">{Array.from({ length: panes }, (_, k) => <s key={k} className={photo} style={picture} />)}</i>
          : <i className={photo} style={picture} />}
        <b />
        {children}
      </span>
    </>
  );
}

/** 켜진 블록이 벽과 나무에 번지는 빛 */
function Glow({ kind, category, n, place, x }) {
  const style = { ...place, '--g': lightOf(category) };
  const size = n > 3 ? 'gw-long' : `gw-n${n}`;
  if (kind !== 'b' || x === undefined || x >= 4) return <span className={`gw gw-${kind} ${size}`} style={style} aria-hidden="true" />;
  // 나무판 왼쪽 끝 가까이: 판 위는 돌기에 닿은 빛, 판 바깥은 매끈한 탁자 빛
  return (
    <>
      <span className={`gw gw-b gw-in ${size}`} style={style} aria-hidden="true" />
      <span className={`gw gw-e gw-out ${size}`} style={style} aria-hidden="true" />
    </>
  );
}

export default GlassBlock;
