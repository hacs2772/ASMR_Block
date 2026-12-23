import { useQuery } from '@tanstack/react-query';
import { FlatList, Platform, RefreshControl, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { coinApi } from '@/api/endpoints';
import type { CoinTransaction } from '@/api/types';
import { BlockLoader } from '@/components/BlockLoader';
import { ChargePacks, useCoinPacks } from '@/components/coin/ChargePacks';
import { CoinPass } from '@/components/coin/CoinPass';
import { WalletBalance } from '@/components/coin/WalletCard';
import { LoginNeeded } from '@/components/LoginNeeded';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { signed, storeOpen, txKey, txMeta } from '@/lib/coins';
import { ago } from '@/lib/time';
import { currentLang } from '@/locales';
import { useAuth } from '@/store/auth';
import { colors, display, space } from '@/theme';
import { useTranslation } from 'react-i18next';

/** 내 코인 + 코인 패스·코인 충전(서버가 열었을 때만) + 코인 내역 (최근 50개) */
export default function CoinsScreen() {
  const { t } = useTranslation();
  const status = useAuth((s) => s.status);
  const signedIn = status === 'signedIn';
  const guest = status === 'guest';
  const list = useQuery({ queryKey: ['wallet', 'transactions'], queryFn: () => coinApi.transactions(), enabled: signedIn });
  const pull = usePullRefresh(() => list.refetch());
  const open = storeOpen(useCoinPacks().data, Platform.OS);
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
      refreshControl={<RefreshControl {...pull} />}
      ListHeaderComponent={
        <>
          <View style={styles.balance} testID="wallet">
            <WalletBalance />
            {open ? null : <Text style={styles.soon}>{t('coin.chargeSoon')}</Text>}
          </View>
          <CoinPass />
          <ChargePacks />
          <Text style={styles.section} accessibilityRole="header">{t('coin.history')}</Text>
          {list.isLoading ? <BlockLoader size="small" /> : null}
          {!list.isLoading && (list.data?.content ?? []).length === 0 ? <Text style={styles.empty}>{t('coin.historyEmpty')}</Text> : null}
        </>
      }
      renderItem={({ item }) => (
        <View style={styles.row} testID={`coin-tx-${item.type}`}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.label} numberOfLines={1}>{label(item)}</Text>
            <Text style={styles.meta} numberOfLines={1}>{meta(item)}</Text>
          </View>
          <Text style={[styles.amount, item.amount > 0 && { color: colors.primaryText }]}>{signed(item.amount)}</Text>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingTop: 14, paddingBottom: 48 },
  balance: { marginHorizontal: space.page, paddingBottom: 32 },
  soon: { color: colors.faint, fontSize: 14, lineHeight: 21, marginTop: 12 },
  section: { ...display(22), marginHorizontal: space.page, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 30, paddingBottom: 14 },
  empty: { color: colors.faint, fontSize: 15, lineHeight: 22, marginHorizontal: space.page },
  row: { flexDirection: 'row', alignItems: 'center', gap: 18, minHeight: 66, marginHorizontal: space.page, borderTopWidth: 1, borderTopColor: colors.border },
  label: { color: colors.text, fontSize: 16, lineHeight: 22 },
  meta: { color: colors.faint, fontSize: 14, lineHeight: 20 },
  amount: { color: colors.muted, fontSize: 16, lineHeight: 22, fontVariant: ['tabular-nums'] },
});
