import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { errorMessage, sleepApi } from '../../api/api';
import { listenedLabel, nightLabel, RATINGS, thanksOf } from '../../lib/sleepLog';
import { SLEEP_RATED } from './GoodNightCombos';
import useAuthStore from '../../store/authStore';

/**
 * 아침 한 번: "어젯밤 잘 잤어요?" (어젯밤 조합을 틀었고 아직 답하지 않았으면, 새벽 4시부터 — 서버가 정함).
 * 답하면 잘 잔 밤의 소리를 취향·오늘 밤 조합에 반영. 건너뛰기를 누르면 그 밤은 다시 안 물어봄 (앱 components/sleep/SleepCheck.tsx와 같음)
 */
function SleepCheck({ className = '' }) {
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [pending, setPending] = useState(null);
  const [answered, setAnswered] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setAnswered(null);
    if (!isAuthenticated) { setPending(null); return; }
    sleepApi.pending().then(setPending).catch(() => setPending(null));
  }, [isAuthenticated]);

  const answer = async (rating) => {
    if (busy || !pending) return;
    setBusy(true);
    try {
      await sleepApi.rate(pending.night, rating);
      // 홈 "잘 잤던 날 들은 조합"이 바로 새로 받게 (components/sleep/GoodNightCombos.jsx)
      window.dispatchEvent(new Event(SLEEP_RATED));
      if (rating === 0) setPending(null);
      else setAnswered(rating);
    } catch (e) {
      toast.error(errorMessage(e, t('sleepLog.failed')));
    } finally {
      setBusy(false);
    }
  };

  if (!pending) return null;
  const combos = pending.combos.map((c) => c.title).join(', ');
  const longest = Math.max(0, ...pending.combos.map((c) => c.minutes));
  return (
    <div className={`border-y border-line py-5 ${className}`} data-testid="sleep-check">
      {answered ? (
        <p className="text-ink" data-testid="sleep-thanks">{thanksOf(answered)}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-x-10 gap-y-3">
          <div className="min-w-0 flex-1 basis-[260px]">
            <p className="text-[19px] font-medium">{t('sleepLog.askTitle')}</p>
            <p className="mt-0.5 truncate text-[14px] text-muted">
              {nightLabel(pending.night)} · {listenedLabel(longest)} · {t('sleepLog.listenedCombos', { combos })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('sleepLog.askTitle')}>
            {RATINGS.map((r) => (
              <button key={r.value} type="button" onClick={() => answer(r.value)} disabled={busy} className="btn-line btn-sm" data-testid={`sleep-${r.key}`}>{t(`sleepLog.${r.key}`)}</button>
            ))}
            <button type="button" className="btn-ghost btn-sm px-3 text-faint" onClick={() => answer(0)} disabled={busy} data-testid="sleep-skip">{t('sleepLog.skip')}</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default SleepCheck;
