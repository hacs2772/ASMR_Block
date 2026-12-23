import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { create } from 'zustand';
import { errorMessage } from '../../api/api';
import useWalletStore from '../../store/walletStore';
import Dialog from '../common/Dialog';

/**
 * 코인으로 사기 확인 창 (어디서든 useBuy.getState().open(...)으로 열기).
 * item = { kind: 'block'|'combo', title, price, blocks(조합이면 유료 블록 수), run: async (price) => 결과(지갑 포함 가능), onDone,
 *          reload: async () => ({ price, blocks }) 지금 값 }
 * 창을 연 뒤 크리에이터가 가격을 올렸으면(409 PRICE_CHANGED) 사지 않고 창의 가격을 새로 고침
 * 지금 코인·사고 나면 남는 코인을 보여 주고, 모자라면 사기 버튼을 막음 (충전은 앱 출시 때)
 */
export const useBuy = create((set) => ({
  item: null,
  open: (item) => set({ item }),
  close: () => set({ item: null }),
}));

export function BuyModal() {
  const { t } = useTranslation();
  const { item, close } = useBuy();
  const wallet = useWalletStore((s) => s.wallet);
  const load = useWalletStore((s) => s.load);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!item) return undefined;
    load();
    return undefined;
  }, [item, load]);
  if (!item) return null;

  const balance = wallet?.balance ?? null;
  const enough = balance !== null && balance >= item.price;
  const buy = async () => {
    setBusy(true);
    try {
      const result = await item.run(item.price);
      await load();
      close();
      item.onDone?.(result);
    } catch (e) {
      load();
      const fresh = e?.response?.data?.error?.code === 'PRICE_CHANGED' && item.reload ? await item.reload().catch(() => null) : null;
      if (useBuy.getState().item !== item) return; // 그사이 창을 닫음
      // 새 가격은 창 안에 (알림 띠는 휴대폰에서 사기 버튼을 가림)
      if (fresh) useBuy.getState().open({ ...item, ...fresh, notice: errorMessage(e) });
      else toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog onClose={close} testId="buy-modal" title={item.kind === 'combo' ? t('coin.comboTitle') : t('coin.buyTitle')}
      lead={item.kind === 'combo'
        ? t('coin.comboBody', { blocks: item.blocks, count: item.price })
        : t('coin.buyBody', { title: item.title, count: item.price })}>
      <div className="rows mt-6">
        <Row label={t('coin.have')} value={balance === null ? '…' : t('common.coins', { count: balance })} testId="buy-balance" />
        <Row label={t('coin.price')} value={`-${t('common.coins', { count: item.price })}`} />
        {balance === null || enough
          ? <Row label={t('coin.after')} value={balance === null ? '…' : t('common.coins', { count: balance - item.price })} strong />
          : <p className="py-3 text-warn" data-testid="buy-short">{t('coin.short', { count: item.price - balance })}</p>}
      </div>
      {balance !== null && !enough && <p className="mt-4 text-[14px] leading-relaxed text-faint">{t('coin.chargeSoon')}</p>}
      {item.notice && <p className="mt-4 text-[15px] text-warn" role="alert" data-testid="buy-notice">{item.notice}</p>}

      <div className="mt-7 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <button type="button" className="btn-main" onClick={buy} disabled={busy || !enough} data-testid="buy-confirm">
          {busy ? t('coin.buying') : t('coin.buy', { count: item.price })}
        </button>
        <Link to="/profile#coins" onClick={close} className="btn-text"><span>{t('coin.myWallet')}</span></Link>
      </div>
    </Dialog>
  );
}

function Row({ label, value, strong, testId }) {
  return (
    <p className="flex items-center justify-between gap-3 py-3">
      <span className="text-muted">{label}</span>
      <span className={strong ? 'font-medium text-lamp-text' : ''} data-testid={testId}>{value}</span>
    </p>
  );
}
