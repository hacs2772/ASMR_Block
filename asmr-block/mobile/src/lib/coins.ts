import type { ChargeBody, CoinPacks, CoinSubscription, CoinTransaction } from '@/api/types';
import { serverTime } from '@/lib/time';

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

/** 이 휴대폰에서 코인 패스(구독) 버튼을 보여 줄지: 서버가 열었고 이 휴대폰의 스토어 확인 키가 있고 구독 상품이 있을 때만 */
export function passOpen(packs: CoinPacks | undefined, os: string): boolean {
  if (!packs?.enabled || !packs.subscriptions?.length) return false;
  if (os === 'android') return packs.android;
  if (os === 'ios') return packs.ios;
  return false;
}

/**
 * 코인 패스 카드 모양: offer 구독하기 · active 구독 중(다음 갱신) · canceled 해지함(이번 기간 끝까지) ·
 * problem 결제 문제(유예·멈춤) · pending 결제 대기 · hidden 안 보임 (구독이 끝났고 구독 버튼도 없을 때)
 */
export type PassView = 'hidden' | 'offer' | 'active' | 'canceled' | 'problem' | 'pending';

export function passView(open: boolean, sub: Pick<CoinSubscription, 'status'> | null | undefined): PassView {
  switch (sub?.status) {
    case 'ACTIVE':
      return 'active';
    case 'CANCELED':
      return 'canceled';
    case 'GRACE':
    case 'ON_HOLD':
      return 'problem';
    case 'PENDING':
      return 'pending';
    default:
      return open ? 'offer' : 'hidden';
  }
}

/** 구글 구독 결제에 넣을 offer 토큰 (기본 요금제 하나라 첫 번째). 없으면 null */
export function pickOfferToken(offers: { offerTokenAndroid?: string | null }[] | null | undefined): string | null {
  return offers?.find((o) => o.offerTokenAndroid)?.offerTokenAndroid ?? null;
}

/**
 * "구독 되찾기"(스토어 심사의 구매 복원): 스토어가 돌려준 결제 중 이 코인 패스의 가장 최근 것.
 * 아직 기다리는 결제는 빼고 (그건 결제가 끝나면 저절로 들어옴)
 */
export function pickRestore<T extends { productId: string; transactionDate: number; purchaseState?: string | null }>(
  purchases: T[] | null | undefined,
  productId: string,
): T | null {
  let best: T | null = null;
  for (const p of purchases ?? []) {
    if (p.productId !== productId || p.purchaseState === 'pending') continue;
    if (!best || p.transactionDate > best.transactionDate) best = p;
  }
  return best;
}

/** 다음 갱신일·끝나는 날 ("12월 18일" · "December 18"). 모르면 빈 칸 */
export function passDate(expiresAt: string | null | undefined, lang: string): string {
  const d = serverTime(expiresAt);
  return d ? d.toLocaleDateString(lang === 'en' ? 'en-US' : 'ko-KR', { month: 'long', day: 'numeric' }) : '';
}
