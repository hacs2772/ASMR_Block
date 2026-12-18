import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { coinApi } from '@/api/endpoints';
import { useCoinPacks } from '@/components/coin/ChargePacks';
import { Button } from '@/components/ui';
import { notify } from '@/lib/dialog';
import { passDate, passOpen, passView } from '@/lib/coins';
import {
  manageSubscriptions, recoverPurchases, rememberSubscriptions, restoreCoinPass, storeSubscriptionPrices, subscribeCoinPass,
} from '@/lib/coinStore';
import { privacyUrl, termsUrl } from '@/lib/links';
import { currentLang } from '@/locales';
import { useAuth } from '@/store/auth';
import { colors, fonts, plate, radius, space } from '@/theme';

export const SUBSCRIPTION_KEY = ['wallet', 'subscription'] as const;

/**
 * "내 코인" 화면의 코인 패스 (자동 갱신 구독 → 매달 충전 코인, V32).
 * 서버가 열고 이 휴대폰 스토어가 준비됐을 때 구독하기, 구독 중이면 다음 갱신일·구독 관리(스토어 화면).
 * 스토어 규칙대로 가격·기간·받는 것·자동 갱신·해지 방법·약관 링크를 버튼 곁에 보여 줌
 */
export function CoinPass() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const packs = useCoinPacks();
  const signedIn = useAuth((s) => s.status) === 'signedIn';
  const sub = useQuery({ queryKey: SUBSCRIPTION_KEY, queryFn: coinApi.subscription, enabled: signedIn });
  const open = passOpen(packs.data, Platform.OS);
  const plan = packs.data?.subscriptions?.[0];
  const productId = plan?.productId ?? null;
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(false);

  // 스토어 가격을 받고, 결제는 됐는데 서버 확인이 안 끝난 구독을 다시 보냄
  useEffect(() => {
    if (!open || !productId) return;
    let alive = true;
    rememberSubscriptions([productId]);
    void storeSubscriptionPrices([productId]).then((p) => { if (alive) setPrice(p[productId] ?? ''); });
    void recoverPurchases([productId]).then(() => { if (alive) void queryClient.invalidateQueries({ queryKey: ['wallet'] }); });
    return () => { alive = false; };
  }, [open, productId, queryClient]);

  const view = passView(open && !!plan, sub.data);
  if (!signedIn || view === 'hidden' || (!sub.data && sub.isLoading)) return null;

  const coins = sub.data?.coins || plan?.coins || 0;
  const date = passDate(sub.data?.expiresAt, currentLang());
  const sameStore = !sub.data?.platform || sub.data.platform === Platform.OS;

  const subscribe = async () => {
    if (!productId) return;
    setBusy(true);
    try {
      const result = await subscribeCoinPass(productId);
      if (result.status === 'ok') {
        void queryClient.invalidateQueries({ queryKey: ['wallet'] });
        notify(t('pass.doneTitle'), result.coins > 0 ? t('pass.done', { count: result.coins }) : t('pass.already'));
      } else if (result.status === 'pending') {
        notify(t('pass.pendingTitle'), t('pass.pending'));
      } else if (result.status === 'failed') {
        notify(t('pass.failed'), result.message ?? t('pass.failedBody'));
      }
    } finally {
      setBusy(false);
    }
  };

  // 구독 되찾기 (스토어 심사의 구매 복원): 앱을 다시 깔았거나 휴대폰을 바꿨을 때
  const restore = async () => {
    if (!productId) return;
    setRestoring(true);
    try {
      const result = await restoreCoinPass(productId);
      if (result.status === 'ok') {
        void queryClient.invalidateQueries({ queryKey: ['wallet'] });
        if (!result.active) notify(t('pass.restoreFailed'), t('pass.restoreEnded'));
        else notify(t('pass.restoredTitle'), result.coins > 0 ? t('pass.restored', { count: result.coins }) : t('pass.restoredSame'));
      } else if (result.status === 'none') {
        notify(t('pass.restoreFailed'), t('pass.restoreNone'));
      } else {
        notify(t('pass.restoreFailed'), result.message ?? t('pass.restoreFailedBody'));
      }
    } finally {
      setRestoring(false);
    }
  };

  const status = {
    active: t('pass.renews', { date, count: coins }),
    canceled: t('pass.canceled', { date }),
    problem: t('pass.problem'),
    pending: t('pass.pending'),
    offer: '',
  }[view];

  return (
    <View style={styles.card} testID="coin-pass">
      <View style={styles.head}>
        <Ionicons name="ticket" size={20} color={colors.primaryText} />
        <Text style={styles.title}>{view === 'offer' ? t('pass.title') : t('pass.activeTitle')}</Text>
        {view === 'offer' && price ? <Text style={styles.price}>{t('pass.price', { price })}</Text> : null}
      </View>
      {view === 'offer' ? (
        <>
          <Text style={styles.coins}>{t('pass.perMonth', { count: coins })}</Text>
          <Button title={t('pass.subscribe')} onPress={() => void subscribe()} loading={busy} testID="pass-subscribe" />
          <Text style={styles.note}>
            {t('pass.auto', { store: Platform.OS === 'ios' ? t('pass.storeIos') : t('pass.storeAndroid') })}{' '}
            <Trans i18nKey="pass.links" components={{
              terms: <Text style={styles.link} onPress={() => void Linking.openURL(termsUrl())} accessibilityRole="link" />,
              privacy: <Text style={styles.link} onPress={() => void Linking.openURL(privacyUrl())} accessibilityRole="link" />,
            }} />
          </Text>
          <Button variant="ghost" title={t('pass.restore')} onPress={() => void restore()} loading={restoring} disabled={busy}
            style={styles.restore} testID="pass-restore" />
        </>
      ) : (
        <>
          <Text style={[styles.status, view === 'problem' && styles.warn]} testID="pass-status">{status}</Text>
          {sameStore ? (
            <Button compact variant="secondary" title={t('pass.manage')} onPress={() => void manageSubscriptions(sub.data?.productId ?? productId)}
              testID="pass-manage" />
          ) : (
            <Text style={styles.note}>{t('pass.otherStore')}</Text>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { ...plate, padding: space.lg, gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  title: { flex: 1, color: colors.text, fontSize: 18, fontFamily: fonts.display },
  price: { color: colors.muted, fontSize: 13 },
  coins: { color: colors.text, fontSize: 15, fontWeight: '700' },
  status: { color: colors.muted, fontSize: 13, lineHeight: 19, backgroundColor: colors.bg, borderRadius: radius.md, padding: space.sm },
  warn: { color: colors.warn },
  note: { color: colors.faint, fontSize: 12, lineHeight: 17 },
  link: { color: colors.muted, textDecorationLine: 'underline' },
  restore: { alignSelf: 'flex-start' },
});
