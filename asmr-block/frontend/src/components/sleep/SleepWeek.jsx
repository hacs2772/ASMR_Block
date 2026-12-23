import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { errorMessage, sleepApi } from '../../api/api';
import { categoryName, unbroken } from '../../lib/blocks';
import { compareOf, listenedLabel, listenedShort, nightLabel, RATINGS, ratingOf, weekdayOf } from '../../lib/sleepLog';
import Setting from '../profile/Setting';
import { GoodComboRow } from './GoodNightCombos';

/** 답 → 창문에 켜진 불 (높이·밝기): 잘 잔 밤일수록 환함 */
const LIGHT = { 3: ['100%', 1], 2: ['56%', 0.72], 1: ['16%', 0.5] };

/**
 * 내 정보: 최근 7일 잠 기록. 밤마다 창문 하나(잘 잔 밤일수록 환함, 틀었는데 답이 없으면 작은 불빛)를 누르면 그 밤을 기록하거나 바꿈,
 * 이번 주 리포트(잘 잔 밤·틀어 본 밤·들은 시간 + 지난주와 비교), 이번 주 가장 잘 잔 조합(다시 듣기),
 * 잘 잔 밤에 많이 들은 소리 (앱 components/sleep/SleepWeek.tsx와 같음)
 */
function SleepWeek() {
  const { t } = useTranslation();
  const [week, setWeek] = useState(null);
  const [open, setOpen] = useState(null);
  const load = () => sleepApi.week().then(setWeek).catch(() => setWeek({ nights: [], goodTriggers: [] }));
  useEffect(() => { load(); }, []);

  const rate = async (night, rating) => {
    try {
      await sleepApi.rate(night, rating);
      setOpen(null);
      load();
    } catch (e) {
      toast.error(errorMessage(e, t('sleepLog.failed')));
    }
  };

  if (!week) return null;
  const selected = week.nights.find((n) => n.night === open);
  const anything = week.nights.some((n) => n.rating != null || n.combos.length > 0);
  const report = week.report;
  return (
    <Setting title={t('sleepLog.weekTitle')} hint={anything ? t('sleepLog.weekHint') : t('sleepLog.weekEmpty')} testId="sleep-week">
      <div className="nights">
        {week.nights.map((n) => {
          const r = ratingOf(n.rating);
          const [lit, glow] = LIGHT[n.rating] || ['0%', 0];
          return (
            <button key={n.night} type="button" onClick={() => setOpen(open === n.night ? null : n.night)}
              aria-pressed={open === n.night} aria-label={`${nightLabel(n.night)} · ${r ? t(`sleepLog.${r.key}`) : t('sleepLog.noRecord')}`}
              className="night" data-testid={`sleep-night-${n.night}`}>
              <i className={n.rating === 3 ? 'night-lit' : ''} style={{ '--lit': lit, '--glow': glow }}>{!r && n.combos.length > 0 && <b className="lit-dot" />}</i>
              <span>{weekdayOf(n.night)}</span>
            </button>
          );
        })}
      </div>
      {selected && (
        <div className="fade-in mt-5" data-testid="sleep-night-detail">
          <p>{nightLabel(selected.night)}
            {selected.combos.length > 0 && <span className="text-muted"> · {listenedLabel(selected.minutes)}</span>}
          </p>
          {selected.combos.length > 0 && (
            <p className="mt-0.5 truncate text-[15px] text-muted">{t('sleepLog.listenedCombos', { combos: selected.combos.map((c) => c.title).join(', ') })}</p>
          )}
          <div className="mt-1 flex flex-wrap gap-x-7">
            {RATINGS.map((r) => (
              <button key={r.value} type="button" onClick={() => rate(selected.night, r.value)} aria-pressed={selected.rating === r.value}
                className="tab" data-testid={`sleep-rate-${r.key}`}>{t(`sleepLog.${r.key}`)}</button>
            ))}
          </div>
        </div>
      )}
      {anything && report && <Report report={report} />}
      {week.goodTriggers.length > 0 && (
        <p className="mt-6 text-[15px] text-muted">{t('sleepLog.goodWith', { triggers: week.goodTriggers.map((g) => unbroken(categoryName(g.code, g.name))).join(', ') })}</p>
      )}
      {report?.best && (
        <div className="mt-8 max-w-[560px]" data-testid="sleep-best">
          <p className="mb-3 font-medium">{t('sleepLog.best')}</p>
          <GoodComboRow good={report.best} />
        </div>
      )}
    </Setting>
  );
}

/** 이번 주 리포트: 숫자 세 칸 + 지난주와 비교한 한 줄 (지난주 기록이 없으면 비교 줄은 안 보임) */
function Report({ report }) {
  const { t } = useTranslation();
  const compare = compareOf(report);
  return (
    <div className="mt-9" data-testid="sleep-report">
      <div className="figures figures-3">
        <Stat label={t('sleepLog.statGood')} value={t('sleepLog.nights', { n: report.good })} testId="report-good" />
        <Stat label={t('sleepLog.statPlayed')} value={t('sleepLog.nights', { n: report.playedNights })} testId="report-played" />
        <Stat label={t('sleepLog.statListened')} value={listenedShort(report.minutes)} testId="report-listened" />
      </div>
      {compare && <p className="mt-4 text-[15px] text-muted" data-testid="report-compare">{compare.text}</p>}
    </div>
  );
}

function Stat({ label, value, testId }) {
  return (
    <div className="figure">
      <span className="figure-label">{label}</span>
      <span className="figure-value" data-testid={testId}>{value}</span>
    </div>
  );
}

export default SleepWeek;
