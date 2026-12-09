import { Platform } from 'react-native';
import type { Purchase as StorePurchase } from 'expo-iap';
import { coinApi } from '@/api/endpoints';
import { ApiError } from '@/api/client';
import { chargeBody } from '@/lib/coins';

/**
 * 코인 충전 (인앱결제, expo-iap). 서버가 열었을 때만(GET /coins/packs) 화면에서 부름.
 * 스토어에서 결제 → 서버가 스토어에 직접 확인하고 충전(POST /me/coins/charge) → 그 뒤에만 결제를 마무리(소모).
 * 서버가 확인하지 못하면 마무리하지 않음: 다음에 "내 코인"을 열 때 다시 보내고, 끝내 안 되면 스토어가 저절로 환불
 */
type Iap = typeof import('expo-iap');

export type BuyResult =
  | { status: 'ok'; coins: number }
  | { status: 'cancelled' | 'pending' }
  | { status: 'failed'; message?: string };

const WAIT_MS = 3 * 60_000;

let connection: Promise<Iap> | null = null;
const waiting = new Map<string, (r: BuyResult) => void>();

function finish(productId: string, result: BuyResult) {
  const done = waiting.get(productId);
  waiting.delete(productId);
  done?.(result);
}

/** 스토어 결제 하나를 서버에 보내 충전하고, 된 것만 마무리 */
async function settle(I: Iap, purchase: StorePurchase): Promise<void> {
  if (purchase.purchaseState === 'pending') {
    finish(purchase.productId, { status: 'pending' });
    return;
  }
  if (purchase.purchaseState !== 'purchased') return;
  const body = chargeBody(Platform.OS, purchase);
  if (!body) {
    finish(purchase.productId, { status: 'failed' });
    return;
  }
  try {
    const result = await coinApi.charge(body);
    await I.finishTransaction({ purchase, isConsumable: true });
    finish(purchase.productId, { status: 'ok', coins: result.coins });
  } catch (e) {
    finish(purchase.productId, { status: 'failed', message: e instanceof ApiError ? e.message : undefined });
  }
}

function connect(): Promise<Iap> {
  connection ??= (async () => {
    const I = await import('expo-iap');
    await I.initConnection();
    I.purchaseUpdatedListener((p) => { void settle(I, p); });
    I.purchaseErrorListener((e) => {
      const result: BuyResult = I.isUserCancelledError(e) ? { status: 'cancelled' } : { status: 'failed' };
      if (e.productId) finish(e.productId, result);
      else for (const id of [...waiting.keys()]) finish(id, result);
    });
    return I;
  })().catch((e: unknown) => {
    connection = null;
    throw e;
  });
  return connection;
}

/** 상품 id → 스토어 가격 글자 ("₩1,200"). 못 받으면 빈 칸 */
export async function storePrices(productIds: string[]): Promise<Record<string, string>> {
  if (Platform.OS === 'web' || productIds.length === 0) return {};
  try {
    const I = await connect();
    const products = await I.fetchProducts({ skus: productIds, type: 'in-app' });
    const out: Record<string, string> = {};
    for (const p of products ?? []) if ('displayPrice' in p) out[p.id] = p.displayPrice;
    return out;
  } catch {
    return {};
  }
}

/** 충전 버튼: 결제 창을 띄우고 끝날 때까지 기다림 (3분이 넘으면 failed, 늦게 끝나도 다음에 "내 코인"을 열면 들어감) */
export async function buyCoins(productId: string): Promise<BuyResult> {
  if (Platform.OS === 'web' || waiting.has(productId)) return { status: 'failed' };
  let I: Iap;
  try {
    I = await connect();
  } catch {
    return { status: 'failed' };
  }
  return new Promise<BuyResult>((resolve) => {
    const timer = setTimeout(() => finish(productId, { status: 'failed' }), WAIT_MS);
    waiting.set(productId, (r) => {
      clearTimeout(timer);
      resolve(r);
    });
    Promise.resolve(I.requestPurchase({ request: { apple: { sku: productId }, google: { skus: [productId] } }, type: 'in-app' }))
      .catch((e: unknown) => finish(productId, I.isUserCancelledError(e) ? { status: 'cancelled' } : { status: 'failed' }));
  });
}

/** "내 코인"을 열 때: 결제는 됐는데 충전이 안 끝난 것(앱이 꺼졌거나 서버가 잠시 안 됐을 때)을 다시 보냄 */
export async function recoverPurchases(productIds: string[]): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const I = await connect();
    const purchases = await I.getAvailablePurchases();
    for (const p of purchases ?? []) if (productIds.includes(p.productId)) await settle(I, p);
  } catch {
    // 다음에 다시
  }
}
