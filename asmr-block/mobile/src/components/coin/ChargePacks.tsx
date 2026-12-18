import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { coinApi } from '@/api/endpoints';
import { Button } from '@/components/ui';
import { notify } from '@/lib/dialog';
import { storeOpen } from '@/lib/coins';
import { buyCoins, recoverPurchases, rememberSubscriptions, storePrices } from '@/lib/coinStore';
import { colors, plate, space, fonts } from '@/theme';
import { useTranslation } from 'react-i18next';

export const COIN_PACKS_KEY = ['coin', 'packs'] as const;

/** 충전 상품 (서버가 열었는지). 닫혀 있으면 화면에 충전 버튼이 없음 */
export function useCoinPacks() {
  return useQuery({ queryKey: COIN_PACKS_KEY, queryFn: coinApi.packs, staleTime: 5 * 60_000 });
}

/**
 * "내 코인" 화면의 코인 충전 (인앱결제). 서버가 열고(app.iap.enabled) 이 휴대폰 스토어가 준비됐을 때만 보임.
 * 결제 → 서버 확인 → 코인이 들어간 뒤에만 결제를 마무리 (lib/coinStore.ts)
 */
export function ChargePacks() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const packs = useCoinPacks();
  const open = storeOpen(packs.data, Platform.OS);
  const ids = (packs.data?.packs ?? []).map((p) => p.productId);
  const idsKey = ids.join(',');
  const subsKey = (packs.data?.subscriptions ?? []).map((p) => p.productId).join(',');
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const refreshWallet = () => {
    void queryClient.invalidateQueries({ queryKey: ['wallet'] });
  };

  // 가격을 스토어에서 받고, 결제는 됐는데 충전이 안 끝난 것을 다시 보냄
  useEffect(() => {
    if (!open) return;
    let alive = true;
    // 코인 패스 결제가 먼저 도착해도 충전으로 잘못 보내지 않게 (lib/coinStore.ts)
    if (subsKey) rememberSubscriptions(subsKey.split(','));
    const list = idsKey.split(',');
    void storePrices(list).then((p) => { if (alive) setPrices(p); });
    void recoverPurchases(list).then(() => { if (alive) void queryClient.invalidateQueries({ queryKey: ['wallet'] }); });
    return () => { alive = false; };
  }, [open, idsKey, subsKey, queryClient]);

  if (!open || !packs.data) return null;

  const buy = async (productId: string) => {
    setBusy(productId);
    try {
      const result = await buyCoins(productId);
      if (result.status === 'ok') {
        refreshWallet();
        notify(t('charge.doneTitle'), result.coins > 0 ? t('charge.done', { count: result.coins }) : t('charge.already'));
      } else if (result.status === 'pending') {
        notify(t('charge.pendingTitle'), t('charge.pending'));
      } else if (result.status === 'failed') {
        notify(t('charge.failed'), result.message ?? t('charge.failedBody'));
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.card} testID="coin-charge">
      <View style={styles.head}>
        <Ionicons name="add-circle" size={20} color={colors.primaryText} />
        <Text style={styles.title}>{t('charge.title')}</Text>
      </View>
      {packs.data.packs.map((p) => (
        <View key={p.productId} style={styles.row}>
          <Text style={styles.coins}>{t('common.coins', { count: p.coins })}</Text>
          <Text style={styles.price}>{prices[p.productId] ?? ''}</Text>
          <Button compact title={t('charge.buy')} onPress={() => void buy(p.productId)}
            loading={busy === p.productId} disabled={busy !== null && busy !== p.productId} testID={`charge-${p.productId}`} />
        </View>
      ))}
      <Text style={styles.note}>{Platform.OS === 'ios' ? t('charge.noteIos') : t('charge.noteAndroid')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { ...plate, padding: space.lg, gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  title: { flex: 1, color: colors.text, fontSize: 18, fontFamily: fonts.display },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 2 },
  coins: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '700' },
  price: { color: colors.muted, fontSize: 13 },
  note: { color: colors.faint, fontSize: 12, lineHeight: 17 },
});
