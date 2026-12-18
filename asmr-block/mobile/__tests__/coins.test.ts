import { buyPlan, chargeBody, passDate, passOpen, passView, pickOfferToken, pickRestore, signed, storeOpen, txKey, txMeta } from '@/lib/coins';
import ko from '@/locales/ko.json';
import en from '@/locales/en.json';

describe('코인 계산 (웹 BuyModal·WalletCard와 같은 규칙)', () => {
  it('사기 전: 남는 코인 또는 모자란 코인', () => {
    expect(buyPlan(50, 30)).toEqual({ enough: true, after: 20, short: 0 });
    expect(buyPlan(30, 30)).toEqual({ enough: true, after: 0, short: 0 });
    expect(buyPlan(12, 30)).toEqual({ enough: false, after: 12, short: 18 });
  });

  it('내역 이름: 블록 구매는 블록 이름까지, 관리자가 뺀 코인은 회수', () => {
    expect(txKey({ type: 'PURCHASE', amount: -30, blockTitle: '빗소리' })).toEqual({ key: 'coin.txBlock', title: '빗소리' });
    expect(txKey({ type: 'PURCHASE', amount: -30, blockTitle: null })).toEqual({ key: 'coin.tx.PURCHASE' });
    expect(txKey({ type: 'GRANT', amount: 20, blockTitle: null })).toEqual({ key: 'coin.tx.GRANT' });
    expect(txKey({ type: 'GRANT', amount: -5, blockTitle: null })).toEqual({ key: 'coin.tx.REVOKE' });
    expect(txKey({ type: 'CHARGE', amount: 100, blockTitle: null })).toEqual({ key: 'coin.tx.CHARGE' });
    expect(signed(20)).toBe('+20');
    expect(signed(-30)).toBe('-30');
    expect(signed(0)).toBe('0');
  });
});

describe('스토어 환불 (V31)', () => {
  it('환불로 갚을 코인이 생기면 내역 아래에 그 수, 갚은 줄은 DEBT', () => {
    expect(txMeta({ type: 'REFUND', note: 'App Store · refund', debtAmount: 50 })).toEqual({ note: 'App Store · refund', debtAdded: 50 });
    expect(txMeta({ type: 'REFUND', note: 'Google Play · refund', debtAmount: 0 })).toEqual({ note: 'Google Play · refund', debtAdded: 0 });
    expect(txMeta({ type: 'DEBT', note: null, debtAmount: -20 })).toEqual({ note: null, debtAdded: 0 });
    expect(txKey({ type: 'DEBT', amount: -20, blockTitle: null })).toEqual({ key: 'coin.tx.DEBT' });
    expect(ko.coin.tx.DEBT).toBeTruthy();
    expect(en.coin.tx.DEBT).toBeTruthy();
    expect(ko.notif.msg.COIN_REFUNDED).toContain('{{coins}}');
    expect(en.notif.msg.COIN_REFUNDED).toContain('{{coins}}');
  });
});

describe('코인 충전 (인앱결제)', () => {
  const packs = { enabled: true, android: true, ios: false, packs: [{ productId: 'coins_100', coins: 100 }] };

  it('서버가 열었고 그 휴대폰 스토어가 준비됐을 때만 충전 버튼', () => {
    expect(storeOpen(packs, 'android')).toBe(true);
    expect(storeOpen(packs, 'ios')).toBe(false);
    expect(storeOpen(packs, 'web')).toBe(false);
    expect(storeOpen({ ...packs, enabled: false }, 'android')).toBe(false);
    expect(storeOpen({ ...packs, packs: [] }, 'android')).toBe(false);
    expect(storeOpen(undefined, 'android')).toBe(false);
  });

  it('안드로이드는 결제 토큰, 아이폰은 거래 번호를 보냄', () => {
    expect(chargeBody('android', { productId: 'coins_100', id: 'GPA.1', purchaseToken: 'tok.abc' }))
      .toEqual({ platform: 'android', productId: 'coins_100', purchaseToken: 'tok.abc' });
    expect(chargeBody('android', { productId: 'coins_100', id: 'GPA.1', purchaseToken: null })).toBeNull();
    expect(chargeBody('ios', { productId: 'coins_100', id: '2000000000000001', purchaseToken: 'jws' }))
      .toEqual({ platform: 'ios', productId: 'coins_100', transactionId: '2000000000000001' });
    expect(chargeBody('ios', { productId: 'coins_100', id: 'not-a-number' })).toBeNull();
    expect(chargeBody('web', { productId: 'coins_100', id: '1' })).toBeNull();
  });
});

describe('코인 패스 (구독, V32)', () => {
  const packs = {
    enabled: true, android: true, ios: false,
    packs: [{ productId: 'coins_100', coins: 100 }],
    subscriptions: [{ productId: 'coin_pass_monthly', coins: 400 }],
  };

  it('서버가 열었고 그 휴대폰 스토어가 준비됐고 구독 상품이 있을 때만 구독 버튼', () => {
    expect(passOpen(packs, 'android')).toBe(true);
    expect(passOpen(packs, 'ios')).toBe(false);
    expect(passOpen(packs, 'web')).toBe(false);
    expect(passOpen({ ...packs, subscriptions: [] }, 'android')).toBe(false);
    expect(passOpen({ ...packs, subscriptions: undefined }, 'android')).toBe(false);
    expect(passOpen({ ...packs, enabled: false }, 'android')).toBe(false);
    expect(passOpen(undefined, 'android')).toBe(false);
  });

  it('카드 모양: 구독 중이면 스토어가 닫혀도 상태를 보여 주고, 끝났으면 구독 버튼(열렸을 때만)', () => {
    expect(passView(true, null)).toBe('offer');
    expect(passView(false, undefined)).toBe('hidden');
    expect(passView(false, { status: 'ACTIVE' })).toBe('active');
    expect(passView(true, { status: 'CANCELED' })).toBe('canceled');
    expect(passView(true, { status: 'GRACE' })).toBe('problem');
    expect(passView(true, { status: 'ON_HOLD' })).toBe('problem');
    expect(passView(true, { status: 'PENDING' })).toBe('pending');
    expect(passView(true, { status: 'EXPIRED' })).toBe('offer');
    expect(passView(false, { status: 'REVOKED' })).toBe('hidden');
  });

  it('구글 구독은 offer 토큰이 있는 첫 요금제, 갱신일은 화면 언어로', () => {
    expect(pickOfferToken([{ offerTokenAndroid: null }, { offerTokenAndroid: 'tok-base' }, { offerTokenAndroid: 'tok-2' }])).toBe('tok-base');
    expect(pickOfferToken([])).toBeNull();
    expect(pickOfferToken(null)).toBeNull();
    expect(passDate('2027-01-18T03:00:00Z', 'ko')).toBe('1월 18일');
    expect(passDate('2027-01-18T03:00:00Z', 'en')).toBe('January 18');
    expect(passDate(null, 'ko')).toBe('');
  });

  it('내역 이름·갱신 알림 문장 (웹과 같음)', () => {
    expect(txKey({ type: 'SUBSCRIPTION', amount: 400, blockTitle: null })).toEqual({ key: 'coin.tx.SUBSCRIPTION' });
    expect(ko.coin.tx.SUBSCRIPTION).toBe('코인 패스');
    expect(en.coin.tx.SUBSCRIPTION).toBe('Coin Pass');
    expect(ko.notif.msg.COIN_PASS).toContain('{{coins}}');
    expect(en.notif.msg.COIN_PASS).toContain('{{coins}}');
    for (const dict of [ko, en]) {
      expect(dict.pass.price).toContain('{{price}}');
      expect(dict.pass.auto).toContain('{{store}}');
      expect(dict.pass.links).toContain('<terms>');
      expect(dict.pass.links).toContain('<privacy>');
      expect(dict.pass.restored).toContain('{{count}}');
    }
  });

  it('구독 되찾기: 이 코인 패스의 가장 최근 결제만, 기다리는 결제는 빼고', () => {
    const p = (productId: string, transactionDate: number, purchaseState = 'purchased') => ({ productId, transactionDate, purchaseState, id: `${transactionDate}` });
    expect(pickRestore([p('coins_100', 9), p('coin_pass_monthly', 1), p('coin_pass_monthly', 5)], 'coin_pass_monthly')?.id).toBe('5');
    expect(pickRestore([p('coin_pass_monthly', 9, 'pending'), p('coin_pass_monthly', 2)], 'coin_pass_monthly')?.id).toBe('2');
    expect(pickRestore([p('coins_100', 9)], 'coin_pass_monthly')).toBeNull();
    expect(pickRestore(null, 'coin_pass_monthly')).toBeNull();
  });
});
