import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/AppText';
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
        <View style={[styles.bar, { paddingTop: insets.top + 6 }]} testID="server-banner"
          accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Text style={styles.text} testID={`server-${trouble}`}>
            {t(trouble === 'maintenance' ? 'server.maintenance' : 'server.offline')}
          </Text>
          <Pressable onPress={() => void retryServerNow()} disabled={checking} accessibilityRole="button"
            style={styles.retry} testID="server-retry">
            {checking ? <ActivityIndicator size="small" color={colors.text} /> : <Text style={styles.retryText}>{t('server.retry')}</Text>}
          </Pressable>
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
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingBottom: 6, paddingHorizontal: space.lg,
    backgroundColor: colors.card, borderBottomWidth: 1.5, borderBottomColor: colors.warn,
  },
  text: { flex: 1, color: colors.text, fontSize: 14, fontWeight: '700' },
  retry: { minHeight: 36, minWidth: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: space.sm },
  retryText: { color: colors.primaryText, fontSize: 14, fontWeight: '800' },
});
