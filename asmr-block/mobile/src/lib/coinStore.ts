import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';
import type { Purchase as StorePurchase } from 'expo-iap';
import { coinApi } from '@/api/endpoints';
import { ApiError } from '@/api/client';
import { chargeBody, pickOfferToken, pickRestore } from '@/lib/coins';

/**
 * 코인 충전·코인 패스 (인앱결제, expo-iap). 서버가 열었을 때만(GET /coins/packs) 화면에서 부름.
 * 스토어에서 결제 → 서버가 스토어에 직접 확인하고 충전(POST /me/coins/charge) 또는 이번 달 코인(POST /me/coins/subscribe)
 * → 그 뒤에만 결제를 마무리 (충전은 소모, 구독은 소모하지 않음).
 * 서버가 확인하지 못하면 마무리하지 않음: 다음에 "내 코인"을 열 때 다시 보내고, 끝내 안 되면 스토어가 저절로 환불
 */
type Iap = typeof import('expo-iap');

/** 코인 패스(구독) 상품 id: 이 상품의 결제는 구독으로 보내고 소모하지 않음 (화면이 서버 상품 목록으로 알려 줌) */
const subscriptionIds = new Set<string>();
/** 구글 구독 결제에 필요한 offer 토큰 (가격을 받을 때 같이 받아 둠) */
const offerTokens = new Map<string, string>();

export function rememberSubscriptions(productIds: string[]) {
  for (const id of productIds) subscriptionIds.add(id);
}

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
    const subscription = subscriptionIds.has(purchase.productId);
    const result = subscription ? await coinApi.subscribe(body) : await coinApi.charge(body);
    // 코인은 이미 들어갔으니 마무리가 실패해도 성공으로 (구독은 서버가 구글에 먼저 알렸을 수 있고, 충전은 다음에 다시 보내면 마무리됨)
    await I.finishTransaction({ purchase, isConsumable: !subscription }).catch(() => undefined);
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

/** 코인 패스 상품 id → 스토어 가격 글자 ("₩3,900"). 구글 offer 토큰도 받아 둠. 못 받으면 빈 칸 */
export async function storeSubscriptionPrices(productIds: string[]): Promise<Record<string, string>> {
  if (Platform.OS === 'web' || productIds.length === 0) return {};
  rememberSubscriptions(productIds);
  try {
    const I = await connect();
    const products = await I.fetchProducts({ skus: productIds, type: 'subs' });
    const out: Record<string, string> = {};
    for (const p of products ?? []) {
      const offers = 'subscriptionOffers' in p ? p.subscriptionOffers : null;
      const token = pickOfferToken(offers);
      if (token) offerTokens.set(p.id, token);
      const offerPrice = offers?.find((o) => o.offerTokenAndroid === token)?.displayPrice;
      out[p.id] = (Platform.OS === 'android' && offerPrice) || p.displayPrice;
    }
    return out;
  } catch {
    return {};
  }
}

/** 결제 창을 띄우고 끝날 때까지 기다림 (3분이 넘으면 failed, 늦게 끝나도 다음에 "내 코인"을 열면 들어감) */
function startPurchase(productId: string, request: (I: Iap) => Promise<unknown>): Promise<BuyResult> {
  if (Platform.OS === 'web' || waiting.has(productId)) return Promise.resolve({ status: 'failed' });
  return connect().then(
    (I) => new Promise<BuyResult>((resolve) => {
      const timer = setTimeout(() => finish(productId, { status: 'failed' }), WAIT_MS);
      waiting.set(productId, (r) => {
        clearTimeout(timer);
        resolve(r);
      });
      request(I).catch((e: unknown) => finish(productId, I.isUserCancelledError(e) ? { status: 'cancelled' } : { status: 'failed' }));
    }),
    () => ({ status: 'failed' }) as BuyResult,
  );
}

/** 충전 버튼 */
export function buyCoins(productId: string): Promise<BuyResult> {
  return startPurchase(productId, (I) =>
    Promise.resolve(I.requestPurchase({ request: { apple: { sku: productId }, google: { skus: [productId] } }, type: 'in-app' })));
}

/** 코인 패스 구독하기 버튼 (구글은 offer 토큰이 있어야 해서 없으면 먼저 받음) */
export async function subscribeCoinPass(productId: string): Promise<BuyResult> {
  rememberSubscriptions([productId]);
  if (Platform.OS === 'android' && !offerTokens.has(productId)) await storeSubscriptionPrices([productId]);
  const offerToken = offerTokens.get(productId);
  if (Platform.OS === 'android' && !offerToken) return { status: 'failed' };
  return startPurchase(productId, (I) =>
    Promise.resolve(I.requestPurchase({
      request: {
        apple: { sku: productId },
        google: { skus: [productId], subscriptionOffers: offerToken ? [{ sku: productId, offerToken }] : null },
      },
      type: 'subs',
    })));
}

export type RestoreResult =
  | { status: 'ok'; coins: number; active: boolean }
  | { status: 'none' }
  | { status: 'failed'; message?: string };

/**
 * 코인 패스 "구독 되찾기" (애플 심사 3.1.1 구매 복원): 이 스토어 계정에 있는 코인 패스를 지금 로그인한 계정으로 다시 확인.
 * 앱을 다시 깔았거나 휴대폰을 바꿨을 때. 다른 계정에서 쓰던 구독이면 서버가 409로 막음 (코인이 두 번 들어가지 않게)
 */
export async function restoreCoinPass(productId: string): Promise<RestoreResult> {
  if (Platform.OS === 'web') return { status: 'none' };
  rememberSubscriptions([productId]);
  try {
    const I = await connect();
    // 아이폰은 App Store와 다시 맞춰 봄 (애플 계정 로그인 창이 뜰 수 있음). 실패해도 가진 목록으로 계속
    await I.restorePurchases().catch(() => undefined);
    const purchase = pickRestore(await I.getAvailablePurchases({ onlyIncludeActiveItemsIOS: true }), productId);
    if (!purchase) return { status: 'none' };
    const body = chargeBody(Platform.OS, purchase);
    if (!body) return { status: 'failed' };
    const result = await coinApi.subscribe(body);
    await I.finishTransaction({ purchase, isConsumable: false }).catch(() => undefined);
    return { status: 'ok', coins: result.coins, active: result.subscription.active };
  } catch (e) {
    return { status: 'failed', message: e instanceof ApiError ? e.message : undefined };
  }
}

/**
 * 스토어의 구독 관리 화면 (해지·결제 수단). 못 열면 스토어 구독 페이지 주소로.
 * 안드로이드는 그 상품·앱을 알려 줘야 바로 그 구독이 열림
 */
export async function manageSubscriptions(productId: string | null): Promise<void> {
  const packageName = Constants.expoConfig?.android?.package ?? 'com.asmrblock.app';
  try {
    const I = await connect();
    await I.deepLinkToSubscriptions({ skuAndroid: productId, packageNameAndroid: packageName });
  } catch {
    const url = Platform.OS === 'ios'
      ? 'https://apps.apple.com/account/subscriptions'
      : `https://play.google.com/store/account/subscriptions?package=${packageName}${productId ? `&sku=${productId}` : ''}`;
    await Linking.openURL(url).catch(() => undefined);
  }
}

/**
 * "내 코인"을 열 때: 결제는 됐는데 충전이 안 끝난 것(앱이 꺼졌거나 서버가 잠시 안 됐을 때)을 다시 보냄.
 * 구독은 이미 계속 쓰고 있는 것까지 나오니 안드로이드에서 아직 마무리 안 된 것만 (아이폰은 스토어가 앱을 열 때 다시 알려 줌)
 */
export async function recoverPurchases(productIds: string[]): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const I = await connect();
    const purchases = await I.getAvailablePurchases();
    for (const p of purchases ?? []) {
      if (!productIds.includes(p.productId)) continue;
      if (subscriptionIds.has(p.productId) && !(Platform.OS === 'android' && 'isAcknowledgedAndroid' in p && p.isAcknowledgedAndroid === false)) {
        continue;
      }
      await settle(I, p);
    }
  } catch {
    // 다음에 다시
  }
}
