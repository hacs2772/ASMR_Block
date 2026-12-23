import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useWidth from '../../hooks/useWidth';
import { formatDuration } from '../../lib/blocks';
import { boardLayout, soundBadge, studAtTime, timeOfStud } from '../../lib/editorLogic';
import { studsOf } from '../../lib/glass';
import useEditorStore from '../../store/editorStore';
import { benchEdge, benchUnit } from '../brand/Bench';
import GlassBlock from '../brand/GlassBlock';
import { dragHandlers, FACE, geo, useDragStore } from './drag';
import { usePreviewClock } from './useMixPreview';

const SLOT = '__slot';
const calm = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * 조합 만들기의 나무판: 첫째 줄은 돌기에 빈틈없이 끼우고, 그 블록들 위 돌기에 둘째 줄을 얹음.
 * 끄는 동안 다른 블록은 미끄러져 자리를 비켜 줌 (left만 바뀌고 CSS가 스르륵, 끄는 블록 요소는 없애지 않고 투명하게)
 */
function Board() {
  const { t } = useTranslation();
  const main = useEditorStore((s) => s.main.items);
  const mix = useEditorStore((s) => s.mix.items);
  const mixTarget = useEditorStore((s) => s.mixTarget);
  const setMixTarget = useEditorStore((s) => s.setMixTarget);
  const drag = useDragStore((s) => s.drag);
  const [ref, width] = useWidth();
  const source = drag?.source;
  const preview = drag?.preview;
  const u = benchUnit(width);
  const edge = benchEdge(width);
  // 처음부터 있던 블록은 그대로, 나중에 들어오는 블록만 위에서 딸깍 내려앉음
  const [initialKeys] = useState(() => new Set([...main, ...mix].map((i) => i.key)));
  useLayoutEffect(() => { geo.u = u; geo.edge = edge; }, [u, edge]);

  const { places, studs } = useMemo(() => {
    const slot = source && { key: SLOT, block: source.block };
    const first = main.filter((i) => i.key !== source?.key);
    const second = mix.filter((i) => i.key !== source?.key);
    if (preview?.row === 'main') first.splice(preview.index, 0, slot);
    if (preview?.row === 'mix') second.push({ ...slot, start: preview.start });
    const l = boardLayout(first, second);
    return { places: new Map([...l.main.map((b) => [b.key, { ...b, row: 0 }]), ...l.mix.map((b) => [b.key, { ...b, row: 1 }])]), studs: l.studs };
  }, [main, mix, source, preview]);
  const slot = places.get(SLOT);
  const empty = main.length === 0 && mix.length === 0;

  const onAirClick = (e) => {
    const stud = (e.clientX - e.currentTarget.getBoundingClientRect().left) / u - 0.5;
    const seconds = timeOfStud(main, stud);
    setMixTarget(mixTarget === seconds ? null : seconds);
  };

  return (
    <div ref={ref}>
      {width > 0 && (
        <div ref={(el) => { geo.scroller = el; }} className="no-bar overflow-x-auto overflow-y-hidden" data-testid="board">
          <div ref={(el) => { geo.bench = el; }} className="bench bench-wide board bench-low" style={{ '--u': `${u}px`, '--s': edge / u, minWidth: '100%', width: edge + (studs + 8) * u }}>
            {/* 블록 위 빈 곳: 누르면 "여기에 얹기" (끌기가 어려운 사람도 둘째 줄을 쌓을 수 있게) */}
            {main.length > 0 && <div className="board-air" onClick={onAirClick} role="presentation" title={t('board.airHint')} data-testid="lane" />}
            {empty && !slot && (
              <span className="drop-slot" style={{ '--x': 0, '--n': 4 }}><span className="absolute inset-0 flex items-center px-4 text-[15px] leading-snug text-muted">{t('board.empty')}</span></span>
            )}
            {main.map((item) => (
              <BoardBrick key={item.key} row="main" item={item} place={places.get(item.key) || slot} moving={source?.key === item.key} u={u} enter={!initialKeys.has(item.key)} />
            ))}
            {mix.map((item) => (
              <BoardBrick key={item.key} row="mix" item={item} place={places.get(item.key) || slot} moving={source?.key === item.key} u={u} enter={!initialKeys.has(item.key)} />
            ))}
            {slot && <span className="drop-slot" style={{ '--x': slot.x, '--n': slot.n, '--row': slot.row }} />}
            {mixTarget !== null && !source && (
              <span className="drop-slot" style={{ '--x': Math.round(studAtTime(main, mixTarget)), '--n': 1, '--row': 1 }}>
                <Bubble>{t('board.insertAt', { time: formatDuration(mixTarget) })}</Bubble>
              </span>
            )}
            <Playhead edge={edge} u={u} />
          </div>
        </div>
      )}
    </div>
  );
}

/** 나무판 위 블록: 누르면 고르기, 끌면 옮기기 (블록함으로 끌면 빼기). 화살표 키로도 옮김 */
function BoardBrick({ row, item, place, moving, u, enter }) {
  const { t } = useTranslation();
  const selected = useEditorStore((s) => s.selected?.key === item.key);
  const select = useEditorStore((s) => s.select);
  const pop = useEditorStore((s) => (s.pop?.key === item.key ? s.pop.at : 0));
  // 전체 듣기: 지금 들리는 블록에만 불
  const sounding = usePreviewClock((s) => (s.lit === null ? null : s.lit.includes(item.key)));
  const [popping, setPopping] = useState(false);
  const last = useRef(place);
  if (place) last.current = place;
  useEffect(() => {
    if (!pop) return undefined;
    setPopping(true);
    const timer = setTimeout(() => setPopping(false), 340);
    return () => clearTimeout(timer);
  }, [pop]);

  const n = studsOf(item.block.duration);
  const pick = () => select(selected ? null : { row, key: item.key });
  const handlers = dragHandlers({
    source: () => ({ kind: row, key: item.key, block: item.block }),
    getSize: () => ({ width: n * u, height: FACE * u }),
    onClick: pick,
  });
  const onKeyDown = (e) => {
    const side = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); }
    else if (side) { e.preventDefault(); useEditorStore.getState().step(item.key, side); }
  };
  const at = last.current || { x: 0, row: 0, start: 0 };
  const badge = soundBadge(item);
  const light = sounding === null ? (selected ? 1 : 0.42) : sounding ? 1 : 0.05;

  return (
    <GlassBlock category={item.block.category} cover={item.block.design?.coverUrl} n={n} x={at.x} row={at.row} glow={at.row ? 'u' : 'b'} on={moving ? 0 : light}
      {...handlers} onKeyDown={onKeyDown} role="button" tabIndex={0} aria-pressed={selected} title={item.block.title}
      aria-label={`${row === 'main' ? t('board.mainRow') : t('board.layerRow')} ${item.block.title}`} data-testid={`brick-${row}-${item.block.id}`}
      className={`slide ${enter ? 'drop-in' : ''} ${popping ? 'brick-pop' : ''} ${moving ? 'moving' : ''} ${item.block.owned ? '' : 'not-owned'}`}>
      {badge && <span className="gb-tag right-1.5 top-1.5" role="img" aria-label={t('blockSound.badgeA11y', { badge })} data-testid="sound-badge">{badge}</span>}
      {selected && sounding === null && <Bubble low={row === 'main'}>{`${formatDuration(at.start)} ~ ${formatDuration(at.start + item.block.duration)}`}</Bubble>}
    </GlassBlock>
  );
}

/** 블록 위 작은 시간 글씨 */
const Bubble = ({ low, children }) => <span className={`board-time ${low ? 'board-time-low' : ''}`}>{children}</span>;

/** 전체 듣기 불빛 줄 (이것만 다시 그려서 블록들은 그대로). 화면 밖으로 나가면 판을 따라 넘김 */
function Playhead({ edge, u }) {
  const t = usePreviewClock((s) => s.t);
  const items = useEditorStore((s) => s.main.items);
  const x = t === null ? null : edge + studAtTime(items, t) * u;
  useEffect(() => {
    const el = geo.scroller;
    if (x === null || !el) return;
    const at = x - el.scrollLeft;
    if (at > el.clientWidth * 0.85 || at < 0) el.scrollTo({ left: x - el.clientWidth * 0.25, behavior: calm() ? 'auto' : 'smooth' });
  }, [x]);
  if (x === null) return null;
  return <span className="head board-head" style={{ transform: `translateX(${x}px)` }} data-testid="playhead"><span>{formatDuration(t)}</span></span>;
}

export default Board;
