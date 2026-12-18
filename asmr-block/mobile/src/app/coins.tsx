import { useQuery } from '@tanstack/react-query';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { coinApi } from '@/api/endpoints';
import type { CoinTransaction } from '@/api/types';
import { BlockLoader } from '@/components/BlockLoader';
import { ChargePacks } from '@/components/coin/ChargePacks';
import { CoinPass } from '@/components/coin/CoinPass';
import { WalletCard } from '@/components/coin/WalletCard';
import { LoginNeeded } from '@/components/LoginNeeded';
import { signed, txKey, txMeta } from '@/lib/coins';
import { ago } from '@/lib/time';
import { currentLang } from '@/locales';
import { useAuth } from '@/store/auth';
import { colors, space, fonts } from '@/theme';
import { useTranslation } from 'react-i18next';

/** 내 코인 + 코인 패스·코인 충전(서버가 열었을 때만) + 코인 내역 (최근 50개) */
export default function CoinsScreen() {
  const { t } = useTranslation();
  const status = useAuth((s) => s.status);
  const signedIn = status === 'signedIn';
  const guest = status === 'guest';
  const list = useQuery({ queryKey: ['wallet', 'transactions'], queryFn: () => coinApi.transactions(), enabled: signedIn });
  const label = (x: CoinTransaction) => {
    const k = txKey(x);
    return t(k.key, { title: k.title, defaultValue: x.type });
  };
  const meta = (x: CoinTransaction) => {
    const m = txMeta(x);
    return [m.note, m.debtAdded > 0 ? t('coin.debtAdded', { count: m.debtAdded }) : null, ago(x.at, undefined, currentLang())].filter(Boolean).join(' · ');
  };
  if (guest) return <LoginNeeded />;
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={list.data?.content ?? []}
      keyExtractor={(x) => String(x.id)}
      refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} tintColor={colors.muted} />}
      ListHeaderComponent={
        <View style={{ gap: space.md }}>
          <WalletCard showLink={false} />
          <CoinPass />
          <ChargePacks />
          <Text style={styles.section}>{t('coin.history')}</Text>
          {list.isLoading ? <BlockLoader size="small" /> : null}
          {!list.isLoading && (list.data?.content ?? []).length === 0 ? <Text style={styles.empty}>{t('coin.historyEmpty')}</Text> : null}
        </View>
      }
      renderItem={({ item }) => (
        <View style={styles.row} testID={`coin-tx-${item.type}`}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label} numberOfLines={1}>{label(item)}</Text>
            <Text style={styles.meta} numberOfLines={1}>{meta(item)}</Text>
          </View>
          <Text style={[styles.amount, item.amount > 0 && { color: colors.success }]}>{signed(item.amount)}</Text>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: 2 },
  section: { color: colors.text, fontSize: 18, marginTop: space.sm, fontFamily: fonts.display },
  empty: { color: colors.faint, fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  label: { color: colors.text, fontSize: 14, fontWeight: '600' },
  meta: { color: colors.faint, fontSize: 12, marginTop: 2 },
  amount: { color: colors.text, fontSize: 15, fontWeight: '800' },
});
