import { buyPlan, chargeBody, signed, storeOpen, txKey } from '@/lib/coins';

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
