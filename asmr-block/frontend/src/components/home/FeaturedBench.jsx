import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import useWidth from '../../hooks/useWidth';
import { formatLength, keepFacts, listenLabel } from '../../lib/blocks';
import { comboLayout } from '../../lib/glass';
import useHiddenStore from '../../store/hiddenStore';
import Bench, { benchEdge, benchRows, benchUnit } from '../brand/Bench';
import { CollectComboButton } from '../playlist/ComboCard';

/** 첫 화면 가운데: 추천 조합을 큰 나무판에 올려 보기. 이름을 누르면 그 조합 블록이 딸깍 끼워짐 */
function FeaturedBench({ combos: all }) {
  const { t } = useTranslation();
  const hidden = useHiddenStore((s) => s.ids);
  const combos = all.filter((c) => !hidden.includes(c.owner?.id));
  const [picked, setPicked] = useState(null);
  const [ref, width] = useWidth();
  const combo = combos.find((c) => c.id === picked) || combos[0];
  if (!combo) return null;

  const u = benchUnit(width);
  const edge = benchEdge(width);
  const { main, mix } = benchRows(combo);
  const { studs } = comboLayout(main, mix);

  return (
    <section data-testid="home-combos">
      <div className="page relative z-10 md:flex md:items-start md:justify-between md:gap-14">
        <div>
          <h2 className="h-section">{t('home.benchTitle')}</h2>
          <p className="mt-3 max-w-[27em] text-muted">{t('home.benchLead')}</p>
        </div>
        <ul className="mt-4 flex flex-wrap gap-x-7 md:mt-1.5 md:block md:text-right" aria-label={t('home.benchPick')}>
          {combos.slice(0, 4).map((c) => (
            <li key={c.id}>
              <button type="button" data-testid={`combo-pick-${c.id}`} onClick={() => setPicked(c.id)} aria-pressed={c.id === combo.id} className="lit-name max-w-[17em] truncate">{c.title}</button>
            </li>
          ))}
        </ul>
      </div>
      <div ref={ref} className="relative -mt-6 md:-mt-[clamp(60px,7vw,110px)]">
        {width > 0 && (
          <div className="no-bar overflow-x-auto">
            <Bench key={combo.id} combo={combo} u={u} glow drop className="bench-lit bench-wide" style={{ '--s': Math.max(1, edge / u), '--h': 8.95, minWidth: '100%', width: edge + (studs + 2) * u }} />
          </div>
        )}
      </div>
      <div className="page mt-6 flex flex-wrap items-center gap-x-8 gap-y-3">
        <Link to={`/listen/${combo.id}`} className="btn-main"><span className="sr-only">{combo.title}</span> {t('home.benchListen')}</Link>
        <p className="min-w-0 text-muted max-sm:order-first max-sm:w-full">
          <span className="font-medium text-ink">{combo.title}</span>
          <span className="block text-[15px] sm:ml-3 sm:inline">
            {keepFacts(t('common.loop', { length: formatLength(combo.totalDuration) }))}{combo.listenMinutes > 0 ? `, ${keepFacts(t('common.repeat', { time: listenLabel(combo.listenMinutes) }))}` : ''}{combo.owner?.nickname ? `, @${combo.owner.nickname}` : ''}
          </span>
        </p>
        <span className="sm:ml-auto"><CollectComboButton combo={combo} /></span>
        <Link to="/combos" className="btn-text"><span>{t('home.combosMore')}</span></Link>
      </div>
    </section>
  );
}

export default FeaturedBench;
