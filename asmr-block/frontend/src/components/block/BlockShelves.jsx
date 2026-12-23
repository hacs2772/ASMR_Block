import React, { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { usePreviewStore } from '../../hooks/usePreview';
import useWidth from '../../hooks/useWidth';
import { packShelves } from '../../lib/glass';
import ShelfBlock, { MAX_SHELF_STUDS, shelfStuds } from './ShelfBlock';

const calm = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** 블록 목록 = 벽에 달린 원목 선반 여러 줄. 화면 너비에 맞춰 한 줄에 들어가는 만큼 올림 (한 칸 = 1분) */
export function BlockShelves({ blocks, className = '', ...rest }) {
  const [ref, width] = useWidth();
  const phone = width < 560;
  const u = phone ? 32 : 48;
  const gap = phone ? 20 : 44;
  const least = phone ? Math.floor((width - gap) / 2) - 4 : 196;   // 이름표가 읽히는 너비
  const max = Math.min(MAX_SHELF_STUDS, Math.max(1, Math.floor(width / u)));
  const widthOf = (b) => Math.max(least, shelfStuds(b, max) * u);
  const rows = useMemo(() => (width ? packShelves(blocks, width, gap, widthOf) : []), [blocks, width]);
  const playing = usePreviewStore((s) => s.playingId !== null);
  return (
    <div className={className} data-playing={playing || undefined}>
      <div className="page"><div ref={ref} /></div>
      {rows.map((row) => (
        <div key={row[0].id} className="shelf mb-8 sm:mb-10" style={{ '--u': `${u}px` }}>
          <div className="page"><div className="shelf-line" style={{ gap }}>
            {row.map((b) => <ShelfBlock key={b.id} block={b} width={widthOf(b)} maxStuds={max} {...rest} />)}
          </div></div>
        </div>
      ))}
    </div>
  );
}

/** 블록 한 줄 = 옆으로 넘기는 긴 선반 하나 (첫 화면·비슷한 소리). 처음 보일 때 불이 한 번 차르르 지나감 */
export function BlockRow({ blocks, label, className = '', testId, ...rest }) {
  const { t } = useTranslation();
  const [ref, width] = useWidth();
  const rowRef = useRef(null);
  const phone = width < 720;
  const u = phone ? 40 : 56;
  const playing = usePreviewStore((s) => s.playingId !== null);

  useEffect(() => {
    const row = rowRef.current;
    if (!row || calm()) return undefined;
    const timers = [];
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      if (usePreviewStore.getState().now) return;
      [...row.querySelectorAll('.shelf-block')].slice(0, 6).forEach((el, i) => {
        timers.push(setTimeout(() => el.classList.add('glint'), 200 + i * 190));
        timers.push(setTimeout(() => el.classList.remove('glint'), 620 + i * 190));
      });
    }, { threshold: 0.6 });
    seen.observe(row);
    return () => { seen.disconnect(); timers.forEach(clearTimeout); };
  }, [blocks]);

  const slide = (d) => rowRef.current?.scrollBy({ left: d * Math.max(280, window.innerWidth * 0.6), behavior: calm() ? 'auto' : 'smooth' });
  return (
    <div ref={ref} className={`relative ${className}`} data-playing={playing || undefined} data-testid={testId}>
      <div className="page pointer-events-none absolute inset-x-0 z-10 hidden justify-end gap-2.5 md:flex" style={{ top: -34 }}>
        {[-1, 1].map((d) => (
          <button key={d} type="button" onClick={() => slide(d)} aria-label={t(d < 0 ? 'shelfNav.prev' : 'shelfNav.next')}
            className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-[9px] shadow-[inset_0_0_0_1px_rgba(245,240,231,.16)] transition hover:bg-ink/10">
            <svg viewBox="0 0 18 18" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={d < 0 ? 'M11.5 3 5.5 9l6 6' : 'm6.5 3 6 6-6 6'} /></svg>
          </button>
        ))}
      </div>
      <div className="shelf" style={{ '--u': `${u}px` }}>
        <div ref={rowRef} className="shelf-line shelf-scroll no-bar" style={{ gap: u }} role="group" aria-label={label}>
          {blocks.map((b) => <ShelfBlock key={b.id} block={b} width={Math.max(phone ? 156 : 196, shelfStuds(b) * u)} {...rest} />)}
        </div>
      </div>
    </div>
  );
}

export default BlockShelves;
