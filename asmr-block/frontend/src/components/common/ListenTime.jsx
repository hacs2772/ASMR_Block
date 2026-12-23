import React from 'react';
import { useTranslation } from 'react-i18next';
import { listenLabel } from '../../lib/blocks';

const TIMES = [30, 60, 180, 480];

/** 얼마나 들을까요: 30분 · 1시간 · 3시간 · 8시간 (고른 것 아래 작은 불빛). 0 = 한 바퀴만 */
function ListenTime({ value, onChange, times = TIMES, className = '' }) {
  const { t } = useTranslation();
  return (
    <div className={`flex-wrap items-center gap-x-6 ${className.split(' ').includes('hidden') ? '' : 'flex'} ${className}`} role="radiogroup" aria-label={t('quick.howLong')}>
      <span className="w-full text-[15px] text-faint sm:w-auto sm:pb-2">{t('quick.howLong')}</span>
      {times.map((m) => (
        <button key={m} type="button" role="radio" aria-checked={value === m} onClick={() => onChange(m)} className={`tab ${value === m ? 'tab-on' : ''}`}>{m === 0 ? t('time.onceAround') : listenLabel(m)}</button>
      ))}
    </div>
  );
}

export default ListenTime;
