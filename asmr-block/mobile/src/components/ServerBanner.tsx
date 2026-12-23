import { useEffect, type ReactNode } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/AppText';
import { Button } from '@/components/ui';
import { retryServerNow, useServerStatus } from '@/lib/serverStatus';
import { colors, space } from '@/theme';

/**
 * 화면 맨 위 띠: 잠깐 점검 중이에요 / 인터넷에 연결되지 않았어요 + 다시 해 보기 (lib/serverStatus가 10초마다 저절로도 확인).
 * 띠가 상태 표시줄 자리를 차지하는 동안 아래 화면 머리는 위 여백을 빼서 두 번 띄워지지 않게 함 (늘 같은 모양으로 감싸 화면이 다시 만들어지지 않음)
 */
export function ServerBannerFrame({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const trouble = useServerStatus((s) => s.trouble);
  const checking = useServerStatus((s) => s.checking);
  const insets = useSafeAreaInsets();
  // 앱으로 돌아오면 바로 다시 확인
  useEffect(() => {
    if (!trouble) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void retryServerNow();
    });
    return () => sub.remove();
  }, [trouble]);

  return (
    <View style={styles.frame}>
      {trouble ? (
        <View style={[styles.bar, { paddingTop: insets.top + 8 }]} testID="server-banner"
          accessibilityRole="alert" accessibilityLiveRegion="polite">
          <View style={styles.dot} />
          <Text style={styles.text} testID={`server-${trouble}`}>
            {t(trouble === 'maintenance' ? 'server.maintenance' : 'server.offline')}
          </Text>
          <Button title={t('server.retry')} variant="secondary" compact onPress={() => void retryServerNow()} loading={checking} testID="server-retry" />
        </View>
      ) : null}
      <SafeAreaInsetsContext.Provider value={trouble ? { ...insets, top: 0 } : insets}>
        {children}
      </SafeAreaInsetsContext.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 8, paddingHorizontal: space.page, backgroundColor: colors.cardActive },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.warn },
  text: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 21 },
});
