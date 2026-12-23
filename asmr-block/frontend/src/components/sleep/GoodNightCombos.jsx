import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { sleepApi } from '../../api/api';
import { goodComboLine } from '../../lib/sleepLog';
import { ComboRow } from '../home/MyCombosNow';

/** "어젯밤 잘 잤어요?"에 답하면 보내는 신호 → 이 줄이 새로 받음 */
export const SLEEP_RATED = 'asmr:sleep-rated';

/**
 * 웹 홈: 잘 잤던 날 들은 조합 (최근 30일 잘 잔 밤이 많은 순, 최대 3개) → 누르면 다시 듣기.
 * 없으면 아무것도 안 보임 (앱 components/sleep/GoodNightCombos.tsx와 같음)
 */
function GoodNightCombos() {
  const { t } = useTranslation();
  const [list, setList] = useState(null);
  useEffect(() => {
    const load = () => sleepApi.goodCombos().then(setList).catch(() => setList([]));
    load();
    window.addEventListener(SLEEP_RATED, load);
    return () => window.removeEventListener(SLEEP_RATED, load);
  }, []);

  if (!list || list.length === 0) return null;
  return (
    <section className="page mt-16 sm:mt-20" data-testid="good-combos">
      <h2 className="h-section">{t('sleepLog.goodTitle')}</h2>
      <p className="mt-2 text-muted">{t('sleepLog.goodLead')}</p>
      <ul className="combo-rows mt-6 grid gap-x-10 md:grid-cols-3">
        {list.map((g) => <li key={g.combo.id}><GoodComboRow good={g} /></li>)}
      </ul>
    </section>
  );
}

/** 잘 잤던 조합 한 줄: 작은 나무판 + 이름 + "잘 잔 밤 2번 · 마지막 11월 15일 밤" (내 정보 이번 주 리포트에서도 씀) */
export function GoodComboRow({ good }) {
  const { t } = useTranslation();
  const c = good.combo;
  // 좁으면 " · " 앞뒤에서만 줄바꿈 ("11월 16일 / 밤"처럼 갈라지지 않게)
  const line = goodComboLine(good).split(' · ').map((part, i) => (
    <React.Fragment key={part}>{i > 0 && ' · '}<span className="whitespace-nowrap">{part}</span></React.Fragment>
  ));
  return <ComboRow combo={c} line={line} label={t('sleepLog.replayA11y', { title: c.title })} testId={`good-combo-${c.id}`} />;
}

export default GoodNightCombos;
