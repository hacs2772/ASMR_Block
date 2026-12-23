import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { coinApi } from '../../api/api';
import { ago } from '../../lib/time';
import { currentLang, localeOf } from '../../locales';

/**
 * 블록 판매 화면 "내 판매 수익": 팔린 횟수·코인, 정산 대기(내 몫), 정산 받음, 최근 판매.
 * 내 몫 = 충전 코인으로 팔린 부분 × sharePercent (이벤트로 받은 코인으로 팔린 건 정산 안 됨)
 */
function EarningsCard() {
  const { t } = useTranslation();
  const [e, setE] = useState(null);
  useEffect(() => { coinApi.earnings().then(setE).catch(() => {}); }, []);
  if (!e) return null;
  const won = (n) => n.toLocaleString(localeOf());

  return (
    <section className="mt-14" data-testid="earnings">
      <h3 className="text-[19px] font-medium">{t('earn.title')}</h3>
      <div className="figures mt-5">
        <Stat label={t('earn.sales')} value={won(e.salesCount)} />
        <Stat label={t('earn.sold')} value={t('common.coins', { count: e.soldCoins })} />
        <Stat label={t('earn.pending')} value={t('common.coins', { count: e.pendingCoins })} sub={t('earn.krw', { krw: won(e.pendingKrw) })} lit={e.pendingCoins > 0} testId="earn-pending" />
        <Stat label={t('earn.settled')} value={t('common.coins', { count: e.settledCoins })} />
      </div>
      <p className="mt-4 max-w-[52em] text-[14px] leading-relaxed text-faint">{t('earn.rule', { percent: e.sharePercent })}</p>
      {e.recent.length === 0 ? (
        <p className="mt-4 text-[15px] text-muted">{t('earn.empty')}</p>
      ) : (
        <>
          <p className="mb-3 mt-8 font-medium">{t('earn.recent')}</p>
          <ul className="rows">
            {e.recent.slice(0, 5).map((s, i) => (
              <li key={`${s.blockId}-${s.at}-${i}`} className="flex items-center gap-4 py-3">
                <span className="min-w-0 flex-1 truncate">{s.title}</span>
                <span className="shrink-0 text-[14px] text-faint">{ago(s.at, Date.now(), currentLang())}</span>
                <span className="w-28 shrink-0 text-right text-[15px]">{s.share > 0 ? t('earn.share', { count: s.share }) : t('earn.bonusOnly')}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Stat({ label, value, sub, lit, testId }) {
  return (
    <div className="figure">
      <span className="figure-label">{lit && <span className="lit-dot" aria-hidden="true" />}{label}</span>
      <span className="figure-value" data-testid={testId}>{value}</span>
      {sub && <span className="block text-[14px] text-faint">{sub}</span>}
    </div>
  );
}

export default EarningsCard;
