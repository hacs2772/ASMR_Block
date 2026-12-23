import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { coinApi } from '@/api/endpoints';
import { useCoinPacks } from '@/components/coin/ChargePacks';
import { Setting } from '@/components/profile/Setting';
import { TextButton } from '@/components/ui';
import { storeOpen } from '@/lib/coins';
import { colors, display } from '@/theme';
import { useTranslation } from 'react-i18next';

/** 내 정보 "내 코인": 지금 코인 + 코인 내역 보기 (내역과 충전은 내 코인 화면에, 웹 WalletCard와 같은 내용) */
export function WalletCard() {
  const { t } = useTranslation();
  const open = storeOpen(useCoinPacks().data, Platform.OS);
  return (
    <Setting title={t('coin.title')} hint={open ? t('charge.open') : t('coin.chargeSoon')} testID="wallet">
      <WalletBalance />
      <TextButton title={t('coin.history')} role="link" onPress={() => router.push('/coins')} style={{ marginTop: 6 }} testID="open-coins" />
    </Setting>
  );
}

/** 지금 코인(받은 · 충전) + 갚을 코인(스토어 환불, V31) */
export function WalletBalance() {
  const { t } = useTranslation();
  const wallet = useQuery({ queryKey: ['wallet'], queryFn: coinApi.wallet });
  const w = wallet.data;
  return (
    <View>
      <Text style={styles.balance} testID="wallet-balance">{w ? t('common.coins', { count: w.balance }) : '…'}</Text>
      {w ? <Text style={styles.line}>{t('coin.split', { bonus: w.bonus, paid: w.paid })}</Text> : null}
      {w && w.debt > 0 ? (
        <View style={styles.debt} testID="wallet-debt">
          <Text style={styles.debtTitle}>{t('coin.debt', { count: w.debt })}</Text>
          <Text style={styles.line}>{t('coin.debtHelp')}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  balance: display(36, 1.25),
  line: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 4 },
  debt: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 18, paddingTop: 16 },
  debtTitle: { color: colors.warn, fontSize: 16, lineHeight: 22 },
});
