import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { sellerApi } from '../../api/api';
import { barsOf, dayLabel, ticksOf, tipOf } from '../../lib/creatorStats';
import { localeOf } from '../../locales';

/**
 * 블록 판매 화면 "내 블록 통계" (앱 components/upload/CreatorStats.tsx와 같은 내용).
 * 숫자 네 칸(담은 사람 · 쓰인 조합 · 14일 새로 담김 · 14일 들음) + 최근 14일 막대그래프.
 * 막대는 한 번에 하나만 (담김과 들음은 크기가 달라 한 축에 같이 그리지 않음) → 아래 두 칸을 눌러 바꿈.
 * refreshKey가 바뀌면 다시 받음 (새로 올렸을 때)
 */
function CreatorStats({ refreshKey }) {
  const { t } = useTranslation();
  const [s, setS] = useState(null);
  const [metric, setMetric] = useState('collects');
  useEffect(() => { sellerApi.stats().then(setS).catch(() => {}); }, [refreshKey]);
  if (!s) return null;
  const num = (n) => n.toLocaleString(localeOf());
  const total = metric === 'plays' ? s.plays14d : s.collects14d;

  return (
    <section className="mt-10" data-testid="creator-stats">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 className="text-[19px] font-medium">{t('cstats.title')}</h3>
        <p className="text-[15px] text-muted" data-testid="cstats-listed">{t('cstats.listed', { listed: num(s.listedBlocks), pending: num(s.pendingBlocks) })}</p>
      </div>

      <div className="figures mt-5" role="group" aria-label={t('cstats.pick')}>
        <Tile label={t('cstats.collectors')} value={t('cstats.people', { n: num(s.collectors) })} testId="cstats-collectors" />
        <Tile label={t('cstats.combos')} value={t('cstats.count', { n: num(s.usedInCombos) })} testId="cstats-combos" />
        <Tile label={t('cstats.collects')} value={t('cstats.people', { n: num(s.collects14d) })}
          active={metric === 'collects'} onClick={() => setMetric('collects')} testId="cstats-collects" />
        <Tile label={t('cstats.plays')} value={t('cstats.times', { n: num(s.plays14d) })}
          active={metric === 'plays'} onClick={() => setMetric('plays')} testId="cstats-plays" />
      </div>
      <p className="mt-4 text-[15px] text-muted" data-testid="cstats-more">
        {t('cstats.more', { followers: num(s.followers ?? 0), tingles: num(s.tingles ?? 0) })}
      </p>

      <p className="mt-9 font-medium" data-testid="cstats-chart-title">{t(metric === 'plays' ? 'cstats.chartPlays' : 'cstats.chartCollects')}</p>
      {total === 0 ? (
        <p className="mt-2 text-[15px] text-muted" data-testid="cstats-empty">{t('cstats.empty')}</p>
      ) : (
        <Chart days={s.days} metric={metric} />
      )}
      <p className="mt-4 text-[14px] leading-relaxed text-faint">{t('cstats.note')}</p>
    </section>
  );
}

/** 숫자 한 칸. 누를 수 있는 칸은 고르면 작은 불빛 (아래 막대가 그 숫자로 바뀜) */
function Tile({ label, value, active, onClick, testId }) {
  const body = (
    <>
      <span className="figure-label">{active && <span className="lit-dot" aria-hidden="true" />}{label}</span>
      <span className="figure-value" data-testid={testId}>{value}</span>
    </>
  );
  if (!onClick) return <div className="figure">{body}</div>;
  return <button type="button" onClick={onClick} aria-pressed={active} data-testid={`${testId}-tile`} className="figure figure-pick">{body}</button>;
}

/** 최근 14일 막대 (가장 큰 날에만 숫자, 올리거나 누르면 그날 숫자). 화면 읽기용 표도 같이 */
function Chart({ days, metric }) {
  const { t } = useTranslation();
  const [hover, setHover] = useState(null);
  const b = barsOf(days, metric);
  const n = days.length;
  const tickStyle = (i) => (i === 0 ? { left: 0 } : i === n - 1 ? { right: 0 }
    : { left: `${((i + 0.5) / n) * 100}%`, transform: 'translateX(-50%)' });
  // 가장자리 막대의 말풍선은 카드 밖으로 나가지 않게 한쪽으로 붙임
  const tipSide = (i) => (i < 3 ? 'left-0' : i > n - 4 ? 'right-0' : 'left-1/2 -translate-x-1/2');

  return (
    <div className="mt-2">
      <div className="h-40 pt-8">
        <div className="flex h-full items-end gap-1 border-b border-line-strong" onMouseLeave={() => setHover(null)} data-testid="cstats-chart">
          {days.map((d, i) => {
            const h = b.heights[i];
            const showTip = hover === i;
            const showMax = hover === null && i === b.maxIndex;
            return (
              <button type="button" key={d.date} aria-label={tipOf(d.date, metric, b.values[i])}
                className="relative flex h-full flex-1 items-end justify-center rounded-t outline-none focus-visible:bg-ink/10"
                onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                onClick={() => setHover(i)} data-testid={`cstats-bar-${i}`}>
                {h > 0 && (
                  <span className={`block w-full max-w-[30px] rounded-t-[3px] bg-lamp transition-opacity ${hover !== null && hover !== i ? 'opacity-40' : 'opacity-90'}`}
                    style={{ height: `${h * 100}%` }} />
                )}
                {showMax && (
                  <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[14px] tabular-nums text-ink"
                    style={{ bottom: `calc(${h * 100}% + 4px)` }}>{b.values[i].toLocaleString(localeOf())}</span>
                )}
                {showTip && (
                  <span className={`pointer-events-none absolute z-10 whitespace-nowrap rounded-[7px] bg-paper px-2.5 py-1 text-[14px] font-medium text-night ${tipSide(i)}`}
                    style={{ bottom: `calc(${h * 100}% + 6px)` }} data-testid="cstats-tip">{tipOf(d.date, metric, b.values[i])}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div className="relative mt-2 h-5 text-[13px] text-faint" aria-hidden="true">
        {ticksOf(n).map((i) => (
          <span key={i} className="absolute whitespace-nowrap" style={tickStyle(i)}>
            {i === n - 1 ? t('cstats.today') : dayLabel(days[i].date)}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{t(metric === 'plays' ? 'cstats.chartPlays' : 'cstats.chartCollects')}</caption>
        <thead><tr><th scope="col">{t('cstats.dateCol')}</th><th scope="col">{t(metric === 'plays' ? 'cstats.plays' : 'cstats.collects')}</th></tr></thead>
        <tbody>
          {days.map((d, i) => (
            <tr key={d.date}><th scope="row">{dayLabel(d.date)}</th><td>{b.values[i]}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default CreatorStats;
