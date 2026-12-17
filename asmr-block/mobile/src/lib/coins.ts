import type { ChargeBody, CoinPacks, CoinTransaction } from '@/api/types';

/**
 * 코인 계산 (화면 없이, jest로 검사). 웹 components/coin/BuyModal.jsx · WalletCard.jsx와 같은 규칙
 */

/** 사기 전에 보여 줄 것: 남는 코인 또는 모자란 코인 */
export function buyPlan(balance: number, price: number): { enough: boolean; after: number; short: number } {
  const enough = balance >= price;
  return { enough, after: enough ? balance - price : balance, short: enough ? 0 : price - balance };
}

/** 코인 내역 한 줄 이름(사전 키): 블록 구매면 블록 이름까지, 관리자가 뺀 코인은 "회수" */
export function txKey(tx: Pick<CoinTransaction, 'type' | 'amount' | 'blockTitle'>): { key: string; title?: string } {
  if (tx.type === 'PURCHASE') return tx.blockTitle ? { key: 'coin.txBlock', title: tx.blockTitle } : { key: 'coin.tx.PURCHASE' };
  if (tx.type === 'GRANT' && tx.amount < 0) return { key: 'coin.tx.REVOKE' };
  return { key: `coin.tx.${tx.type}` };
}

/** 코인 내역 한 줄 아래 작은 글: 스토어 이름·이유(note) + 환불로 갚을 코인이 생겼으면 그 수 (웹 WalletCard와 같음) */
export function txMeta(tx: Pick<CoinTransaction, 'type' | 'note' | 'debtAmount'>): { note: string | null; debtAdded: number } {
  return { note: tx.note, debtAdded: tx.type === 'REFUND' && tx.debtAmount > 0 ? tx.debtAmount : 0 };
}

/** "+20" · "-30" */
export const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** 이 휴대폰에서 충전 버튼을 보여 줄지: 서버가 열었고 이 휴대폰의 스토어 확인 키가 있고 상품이 있을 때만 */
export function storeOpen(packs: CoinPacks | undefined, os: string): boolean {
  if (!packs?.enabled || packs.packs.length === 0) return false;
  if (os === 'android') return packs.android;
  if (os === 'ios') return packs.ios;
  return false;
}

/** 스토어 결제 → 서버에 보낼 것 (안드로이드 = 결제 토큰, 아이폰 = 거래 번호). 모양이 이상하면 null */
export function chargeBody(os: string, purchase: { productId: string; id: string; purchaseToken?: string | null }): ChargeBody | null {
  if (os === 'android') {
    return purchase.purchaseToken ? { platform: 'android', productId: purchase.productId, purchaseToken: purchase.purchaseToken } : null;
  }
  if (os === 'ios') {
    return /^[0-9]{1,40}$/.test(purchase.id) ? { platform: 'ios', productId: purchase.productId, transactionId: purchase.id } : null;
  }
  return null;
}
