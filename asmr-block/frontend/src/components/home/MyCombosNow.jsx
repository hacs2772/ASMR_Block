import React from 'react';
import { Link } from 'react-router-dom';
import { IoPlay } from 'react-icons/io5';
import { useTranslation } from 'react-i18next';
import useWidth from '../../hooks/useWidth';
import { formatLength, listenLabel } from '../../lib/blocks';
import { comboLayout } from '../../lib/glass';
import Bench, { benchEdge, benchRows, benchUnit } from '../brand/Bench';

const MORE = 3;

/** 조합 한 줄 설명: 한 바퀴 34분, 블록 12개, 8시간 반복 */
export function useComboMeta() {
  const { t } = useTranslation();
  return (c) => [
    t('common.loop', { length: formatLength(c.totalDuration) }),
    t('common.blocks', { count: c.blockCount }),
    c.listenMinutes > 0 ? t('common.repeat', { time: listenLabel(c.listenMinutes) }) : null,
  ].filter(Boolean).join(', ');
}

/**
 * 웹 홈 맨 위 (조합이 있는 사람): 앱 홈처럼 가장 최근 조합을 나무판에 크게 올려 두고 바로 재생 + 나머지 3개 + 전체 보기.
 * 처음 온 사람용 협탁 장면은 이 사람에게는 보이지 않음 (pages/HomePage.jsx)
 */
function MyCombosNow({ combos, nickname }) {
  const { t } = useTranslation();
  const meta = useComboMeta();
  const [ref, width] = useWidth();
  const [first, ...rest] = combos;
  const u = benchUnit(width);
  const edge = benchEdge(width);
  const { main, mix } = benchRows(first);
  const { studs } = comboLayout(main, mix);

  return (
    <section className="pt-8 sm:pt-14" data-testid="home-mine">
      <div className="page relative z-10">
        {nickname && <p className="eyebrow">{t('home.mineOf', { nickname })}</p>}
        <h1 className="h-page">{t('home.again')}</h1>
      </div>
      <div ref={ref} className="-mt-8 sm:-mt-24">
        {width > 0 && (
          <Link to={`/listen/${first.id}`} data-testid={`home-hero-${first.id}`} aria-label={t('combo.listenTo', { title: first.title })} className="no-bar block overflow-x-auto">
            <Bench combo={first} u={u} glow className="bench-lit bench-wide" style={{ '--s': Math.max(1, edge / u), '--h': 8.95, minWidth: '100%', width: edge + (studs + 2) * u }} />
          </Link>
        )}
      </div>
      <div className="page mt-6 flex items-center gap-5">
        <Link to={`/listen/${first.id}`} className="play" aria-label={t('combo.listenTo', { title: first.title })}><IoPlay size={27} className="ml-0.5" /></Link>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[20px] font-medium leading-snug sm:text-[23px]">{first.title}</p>
          <p className="mt-0.5 text-[15px] text-muted">{meta(first)}</p>
        </div>
        <Link to="/create" className="btn-line hidden sm:inline-flex" data-testid="make-combo">{t('myCombos.newCombo')}</Link>
      </div>

      {rest.length > 0 && (
        <ul className="combo-rows page mt-10 grid gap-x-10 md:grid-cols-3">
          {rest.slice(0, MORE).map((c) => <li key={c.id}><ComboRow combo={c} testId={`home-combo-${c.id}`} /></li>)}
        </ul>
      )}

      <div className="page mt-3 flex flex-wrap items-center justify-between gap-x-6">
        <Link to="/me/combos" className="btn-text" data-testid="home-all-combos"><span>{t('home.seeAll', { count: combos.length })}</span></Link>
        <Link to="/create" className="btn-text sm:hidden"><span>{t('myCombos.newCombo')}</span></Link>
      </div>
    </section>
  );
}

/** 조합 한 줄: 작은 나무판 + 이름 + 설명 (누르면 듣기) */
export function ComboRow({ combo, line, testId, label }) {
  const { t } = useTranslation();
  const meta = useComboMeta();
  return (
    <Link to={`/listen/${combo.id}`} data-testid={testId} aria-label={label || t('combo.listenTo', { title: combo.title })}
      className="combo-row lightable group flex items-center gap-4 border-t border-line py-4">
      <span className="bench-thumb"><Bench combo={combo} u={16} glow style={{ '--s': 1, '--h': 5.6 }} /></span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 font-medium leading-snug group-hover:text-lamp-text">{combo.title}</span>
        <span className="mt-0.5 block text-[14px] leading-snug text-muted">{line || meta(combo)}</span>
      </span>
    </Link>
  );
}

export default MyCombosNow;
