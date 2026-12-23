import { useQuery } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { coinApi } from '@/api/endpoints';
import { Figures } from '@/components/ui';
import { ago } from '@/lib/time';
import { currentLang, localeOf } from '@/locales';
import { colors } from '@/theme';
import { useTranslation } from 'react-i18next';

/**
 * 블록 판매 탭 "내 판매 수익": 팔린 횟수·코인, 정산 대기(내 몫), 정산 받음, 최근 판매 (웹 EarningsCard와 같은 내용).
 * 내 몫 = 충전 코인으로 팔린 부분 × sharePercent (이벤트로 받은 코인으로 팔린 건 정산 안 됨)
 */
export function EarningsCard() {
  const { t } = useTranslation();
  const query = useQuery({ queryKey: ['earnings'], queryFn: coinApi.earnings });
  const e = query.data;
  if (!e) return null;
  const num = (n: number) => n.toLocaleString(localeOf());
  return (
    <View style={{ marginTop: 44 }} testID="earnings">
      <Text style={styles.title}>{t('earn.title')}</Text>
      <Figures style={{ marginTop: 20 }} items={[
        { key: 'sales', label: t('earn.sales'), value: num(e.salesCount) },
        { key: 'sold', label: t('earn.sold'), value: t('common.coins', { count: e.soldCoins }) },
        { key: 'pending', label: t('earn.pending'), value: t('common.coins', { count: e.pendingCoins }), sub: t('earn.krw', { krw: num(e.pendingKrw) }), active: e.pendingCoins > 0, testID: 'earn-pending' },
        { key: 'settled', label: t('earn.settled'), value: t('common.coins', { count: e.settledCoins }) },
      ]} />
      <Text style={styles.rule}>{t('earn.rule', { percent: e.sharePercent })}</Text>
      {e.recent.length === 0 ? <Text style={styles.empty}>{t('earn.empty')}</Text> : (
        <View style={{ marginTop: 24 }}>
          <Text style={styles.sub}>{t('earn.recent')}</Text>
          {e.recent.slice(0, 5).map((s, i) => (
            <View key={`${s.blockId}-${s.at}-${i}`} style={styles.sale}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.saleTitle} numberOfLines={1}>{s.title}</Text>
                <Text style={styles.saleAt}>{ago(s.at, undefined, currentLang())}</Text>
              </View>
              <Text style={styles.saleShare}>{s.share > 0 ? t('earn.share', { count: s.share }) : t('earn.bonusOnly')}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 18, lineHeight: 25, fontWeight: '500' },
  rule: { color: colors.faint, fontSize: 14, lineHeight: 21, marginTop: 16 },
  empty: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 12 },
  sub: { color: colors.text, fontSize: 16, lineHeight: 22, fontWeight: '500', marginBottom: 10 },
  sale: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 11, borderTopWidth: 1, borderTopColor: colors.border },
  saleTitle: { color: colors.text, fontSize: 16, lineHeight: 22 },
  saleAt: { color: colors.faint, fontSize: 14, lineHeight: 20 },
  saleShare: { color: colors.text, fontSize: 15, lineHeight: 21, textAlign: 'right' },
});
