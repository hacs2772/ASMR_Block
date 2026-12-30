import React, { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import useWidth from '../../hooks/useWidth';
import { formatDuration } from '../../lib/blocks';
import { comboLayout, studAt, timeAtStud } from '../../lib/glass';
import GlassBlock from '../brand/GlassBlock';
import { benchEdge, benchRows, benchUnit, categoryOfItem, coverOfItem } from '../brand/Bench';

const calm = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const holds = (b, t) => t >= b.start && t < b.start + b.length;

/** 블록들만 따로: 재생 위치는 1초에 몇 번씩 바뀌지만, 블록은 켜진 블록이 바뀔 때만 다시 그림 (밤새 켜 둬도 가볍게) */
const Blocks = React.memo(({ layout, lit, others, built }) => [layout.main, layout.mix].map((list, row) => list.map((b, i) => (
  <GlassBlock key={`${row}-${i}`} category={categoryOfItem(b.item)} cover={coverOfItem(b.item)} n={b.n} repeat={b.item.repeat} x={b.x} row={row} glow={row ? 'u' : 'b'}
    on={built !== null ? Math.min(0.85, Math.max(0.04, (built - b.x) / b.n)) : lit.includes(`${row}-${i}`) ? 1 : others} />
))));

/**
 * 듣기 화면의 나무판: 지금 들리는 블록에만 불이 켜지고, 가는 불빛이 지금 위치를 따라감.
 * 누르면 그 시간으로 (마우스는 끌어도 됨, 손가락으로 끌면 판이 옆으로 넘어감). 화살표 키 = 10초씩.
 * progress(0~100)가 있으면 완성본을 만드는 중: 왼쪽 블록부터 차례로 켜짐
 */
function ListenBench({ combo, time, duration, playing, ready, progress, onSeek }) {
  const { t } = useTranslation();
  const [ref, width] = useWidth();
  const scroller = useRef(null);
  const touched = useRef(0);   // 마지막으로 직접 넘긴 시각 (잠깐은 따라가지 않음)
  const layout = useMemo(() => { const { main, mix } = benchRows(combo); return comboLayout(main, mix); }, [combo]);
  const u = benchUnit(width);
  const edge = benchEdge(width);
  const at = time % Math.max(1, combo.totalDuration || 1);
  const lit = [layout.main, layout.mix].flatMap((list, row) => list.map((b, i) => (holds(b, at) ? `${row}-${i}` : null)).filter(Boolean)).join(' ');
  const started = playing || time > 0;
  const litList = useMemo(() => (started && ready ? lit.split(' ') : []), [lit, started, ready]);
  const headX = edge + studAt(layout.main, at) * u;

  // 재생 위치가 화면 밖으로 나가면 따라감
  useEffect(() => {
    const el = scroller.current;
    if (!el || !ready || Date.now() - touched.current < 5000) return;
    const x = headX - el.scrollLeft;
    if (x > el.clientWidth * 0.8 || x < 0) el.scrollTo({ left: headX - el.clientWidth * 0.3, behavior: calm() ? 'auto' : 'smooth' });
  }, [headX, ready]);

  const seek = (clientX, box, play) => {
    const s = (clientX - box.left - edge) / u;
    onSeek(Math.min(duration || 0, Math.max(0, timeAtStud(layout.main, s))), play);
  };
  const onPointerDown = (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = e.currentTarget;
    const move = (ev) => seek(ev.clientX, el.getBoundingClientRect(), false);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const onKeyDown = (e) => {
    const step = { ArrowLeft: -10, ArrowRight: 10 }[e.key];
    if (!step) return;
    e.preventDefault();
    onSeek(Math.min(duration || 0, Math.max(0, time + step)), false);
  };
  const press = ready ? {
    onPointerDown, onKeyDown, onClick: (e) => seek(e.clientX, e.currentTarget.getBoundingClientRect(), true),
    role: 'slider', tabIndex: 0, 'aria-label': t('listen.seekLabel'), 'aria-valuemin': 0, 'aria-valuemax': Math.round(duration || 0), 'aria-valuenow': Math.round(time), 'aria-valuetext': formatDuration(time),
  } : {};
  const touch = () => { touched.current = Date.now(); };

  // 벽 높이(--h): 둘째 줄이 없으면 낮게 → 휴대폰에서도 제목과 재생 버튼까지 한 화면에
  return (
    <div ref={ref} className="relative">
      {width > 0 && (
        <div ref={scroller} className="no-bar overflow-x-auto" onWheel={touch} onTouchMove={touch}>
          <div className={`bench bench-wide bench-cut ${ready ? 'cursor-pointer' : ''}`} data-testid="listen-strip" {...press}
            style={{ '--u': `${u}px`, ...(layout.mix.length > 0 ? { '--h': 7.7 } : { '--h': 6.2, '--head': 2.9 }), '--s': edge / u, minWidth: '100%', width: edge + (layout.studs + 2) * u }}>
            <Blocks layout={layout} lit={litList} others={started && ready ? (playing ? 0.05 : 0.2) : 0.4} built={progress === null ? null : (progress / 100) * layout.studs} />
            {ready && <span className="head listen-head" style={{ transform: `translateX(${headX}px)` }} data-testid="listen-playhead" />}
          </div>
        </div>
      )}
    </div>
  );
}

export default ListenBench;
