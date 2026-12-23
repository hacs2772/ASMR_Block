import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { coinApi } from '../../api/api';
import { ago } from '../../lib/time';
import { currentLang } from '../../locales';
import useWalletStore from '../../store/walletStore';
import BlockLoader from '../brand/BlockLoader';
import Setting from '../profile/Setting';

/**
 * 내 정보 "내 코인": 지금 코인(받은 코인·충전 코인) + 쓴 내역 (충전은 앱에서, 서버가 열었을 때).
 * 스토어에서 환불된 결제의 코인을 이미 썼으면 "갚을 코인" (다음에 들어오는 코인으로 먼저 갚음, V31)
 */
function WalletCard() {
  const { t } = useTranslation();
  const wallet = useWalletStore((s) => s.wallet);
  const load = useWalletStore((s) => s.load);
  const [items, setItems] = useState(null);
  const [page, setPage] = useState(0);
  const [hasNext, setHasNext] = useState(false);

  const more = useCallback((next) => coinApi.transactions(next).then((p) => {
    setItems((prev) => (next === 0 ? p.content : [...(prev || []), ...p.content]));
    setPage(next);
    setHasNext(p.pageInfo.hasNext);
  }).catch(() => setItems((prev) => prev || [])), []);
  useEffect(() => { load(); more(0); }, [load, more]);
  // 충전이 열렸으면 "앱 출시 때 열려요" 대신 "앱에서 충전" (웹에는 결제가 없음)
  const [chargeOpen, setChargeOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    coinApi.packs().then((p) => { if (alive) setChargeOpen(!!p?.enabled && (p.android || p.ios)); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  return (
    <Setting id="coins" testId="wallet" title={t('coin.title')} hint={chargeOpen ? t('coin.chargeInApp') : t('coin.chargeSoon')}>
      <p className="font-display text-[38px] leading-none tracking-[-0.04em]" data-testid="wallet-balance">{wallet ? t('common.coins', { count: wallet.balance }) : '…'}</p>
      {wallet && <p className="mt-3 text-[15px] text-muted">{t('coin.split', { bonus: wallet.bonus, paid: wallet.paid })}</p>}
      {wallet?.debt > 0 && (
        <div className="mt-5 border-t border-line pt-5" data-testid="wallet-debt">
          <p className="text-warn">{t('coin.debt', { count: wallet.debt })}</p>
          <p className="mt-1 text-[15px] leading-relaxed text-muted">{t('coin.debtHelp')}</p>
        </div>
      )}

      <h3 className="mb-3 mt-9 font-medium">{t('coin.history')}</h3>
      {items === null ? <BlockLoader small /> : items.length === 0 ? (
        <p className="text-[15px] text-faint">{t('coin.historyEmpty')}</p>
      ) : (
        <ul className="rows">
          {items.map((x) => (
            <li key={x.id} className="flex items-center gap-5 py-3" data-testid={`coin-tx-${x.type}`}>
              <div className="min-w-0 flex-1">
                <p className="truncate">{txLabel(t, x)}</p>
                <p className="truncate text-[14px] text-faint">{[x.note, x.type === 'REFUND' && x.debtAmount > 0 ? t('coin.debtAdded', { count: x.debtAmount }) : null, ago(x.at, Date.now(), currentLang())].filter(Boolean).join(' · ')}</p>
              </div>
              <span className={`shrink-0 tabular-nums ${x.amount > 0 ? 'text-lamp-text' : 'text-muted'}`}>{x.amount > 0 ? '+' : ''}{x.amount}</span>
            </li>
          ))}
        </ul>
      )}
      {hasNext && <button type="button" className="btn-text mt-2" onClick={() => more(page + 1)}><span>{t('coin.more')}</span></button>}
    </Setting>
  );
}

/** 내역 한 줄 이름: 블록 구매면 블록 이름까지, 관리자가 뺀 코인은 "회수", 갚을 코인을 갚았으면 DEBT */
function txLabel(t, x) {
  if (x.type === 'PURCHASE') return x.blockTitle ? t('coin.txBlock', { title: x.blockTitle }) : t('coin.tx.PURCHASE');
  if (x.type === 'GRANT' && x.amount < 0) return t('coin.tx.REVOKE');
  return t(`coin.tx.${x.type}`, { defaultValue: x.type });
}

export default WalletCard;
