import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '@/components/AppText';
import { authApi } from '@/api/endpoints';
import { LegalNote } from '@/components/LegalNote';
import { Button } from '@/components/ui';
import { notify } from '@/lib/dialog';
import { useAuth } from '@/store/auth';
import { colors } from '@/theme';
import { useTranslation } from 'react-i18next';

/** 지금 "베타로 바로 시작"이 열려 있는지 (열려 있으면 그게 주요 버튼, 로그인은 얇은 선 버튼) */
export function useBetaOpen() {
  const status = useQuery({ queryKey: ['beta-status'], queryFn: authApi.betaStatus, staleTime: 10 * 60_000, retry: false });
  return !!status.data?.quickLogin;
}

/**
 * 베타 기간에만 보이는 "베타로 바로 시작" (가입 없이 손님 계정으로 바로 로그인, 무료 블록 몇 개를 미리 담아 줌).
 * 서버 설정 app.beta.quick-login=false 가 되면 저절로 사라짐
 */
export function BetaLoginButton({ onDone, style }: { onDone?: () => void; style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  const open = useBetaOpen();
  const betaLogin = useAuth((s) => s.betaLogin);
  const [busy, setBusy] = useState(false);
  if (!open) return null;

  const start = async () => {
    setBusy(true);
    try {
      await betaLogin();
      onDone?.();
    } catch (e) {
      notify(t('beta.failed'), (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.wrap, style]}>
      <Button title={t('beta.button')} onPress={() => void start()} loading={busy} testID="beta-login" />
      <Text style={styles.note}>{t('beta.note')}</Text>
      <LegalNote kind="beta" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'stretch' },
  note: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 12 },
});
