import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, router, Stack, ThemeProvider, usePathname, type ErrorBoundaryProps } from 'expo-router';
import { DoHyeon_400Regular } from '@expo-google-fonts/do-hyeon/400Regular';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { setSessionExpiredHandler } from '@/api/client';
import { PlayerProvider } from '@/audio/PlayerProvider';
import { StartupScreen } from '@/components/BlockLoader';
import { ServerBannerFrame } from '@/components/ServerBanner';
import { UpdateGate } from '@/components/UpdateGate';
import { onServerRecovered, useServerStatus } from '@/lib/serverStatus';
import { useAuth } from '@/store/auth';
import { colors, fonts } from '@/theme';
import { useTranslation } from 'react-i18next';
import i18n, { loadLang } from '@/locales';
import { listenBedtimeTaps } from '@/lib/bedtimeNotice';
import { listenPushTaps, refreshPush } from '@/lib/pushNotice';
import { installErrorReporting, reportError, setErrorPage } from '@/lib/errorReport';
import { Text } from '@/components/AppText';

installErrorReporting();

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg, primary: colors.primary, border: colors.border, text: colors.text },
};

/** 앱을 켤 때 블록이 딸깍 붙는 모습을 한 번은 보여 주는 최소 시간 */
const STARTUP_MIN_MS = 1100;

/**
 * 화면을 그리다 멈추면 빈 화면 대신 안내 + 다시 해 보기 (오류는 저절로 관리자에게, V27).
 * 어느 화면에서 나도 여기로 옴 (공급자 밖일 수도 있어서 사전·글씨·색만 씀)
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => { reportError('render', error); }, [error]);
  return (
    <View style={styles.crash} testID="crash">
      <Text style={styles.crashTitle}>{i18n.t('crash.title')}</Text>
      <Text style={styles.crashBody}>{i18n.t('crash.body')}</Text>
      <Pressable style={styles.crashButton} onPress={() => void retry()} accessibilityRole="button" testID="crash-retry">
        <Text style={styles.crashButtonText}>{i18n.t('crash.retry')}</Text>
      </Pressable>
      <Pressable onPress={() => { router.replace('/'); void retry(); }} accessibilityRole="button">
        <Text style={styles.crashLink}>{i18n.t('crash.home')}</Text>
      </Pressable>
    </View>
  );
}

export default function RootLayout() {
  const { t } = useTranslation();
  const status = useAuth((s) => s.status);
  const hasUser = useAuth((s) => !!s.user);
  const trouble = useServerStatus((s) => s.trouble);
  const pathname = usePathname();
  useEffect(() => { setErrorPage(pathname); }, [pathname]);
  // 제목·블록 버튼 글씨(도현체): 시작 화면이 떠 있는 동안 불러옴 (실패해도 기본 글씨로 계속)
  const [fontsLoaded, fontError] = useFonts({ [fonts.display]: DoHyeon_400Regular });
  const [introDone, setIntroDone] = useState(false);
  // 전에 고른 언어를 시작 화면이 떠 있는 동안 불러옴 (화면이 한 번 다른 언어로 깜빡이지 않게)
  const [langReady, setLangReady] = useState(false);
  useEffect(() => { void loadLang().finally(() => setLangReady(true)); }, []);
  useEffect(() => {
    const timer = setTimeout(() => setIntroDone(true), STARTUP_MIN_MS);
    return () => clearTimeout(timer);
  }, []);

  // 언어를 바꾸면 서버 글(블록·조합 이름, 트리거 이름)을 새 언어로 다시 받음 (편집 중인 조합은 그대로 — 편집기는 처음 한 번만 불러옴)
  useEffect(() => {
    const refetch = () => { void queryClient.invalidateQueries(); };
    i18n.on('languageChanged', refetch);
    return () => i18n.off('languageChanged', refetch);
  }, []);

  // 점검이 끝나면(서버가 다시 대답하면) 화면 목록을 새로 받음
  useEffect(() => onServerRecovered(() => { void queryClient.invalidateQueries(); }), []);
  // 앱을 켤 때 점검 중·인터넷 끊김이라 내 정보를 못 받았으면 (로그인은 그대로) 다시 될 때 받음
  useEffect(() => {
    if (status === 'signedIn' && !hasUser && !trouble) void useAuth.getState().refreshUser();
  }, [status, hasUser, trouble]);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      useAuth.getState().expire();
      queryClient.removeQueries({ queryKey: ['me'] });
    });
    useAuth.getState().bootstrap();
  }, []);

  const ready = status !== 'loading' && introDone && langReady && (fontsLoaded || !!fontError);
  // 잘 시간 알림을 눌러 앱이 열렸으면 최근 조합으로 (알림을 켜 둔 사람만, 화면이 다 뜬 뒤)
  useEffect(() => {
    if (ready) void listenBedtimeTaps().catch(() => {});
  }, [ready]);
  // 휴대폰 알림(서버 푸시): 켜 둔 사람만 토큰을 다시 올리고, 알림을 눌러 열었으면 그 소식의 화면으로
  useEffect(() => {
    if (!ready || status !== 'signedIn') return;
    void refreshPush().catch(() => {});
    void listenPushTaps(() => useAuth.getState().user?.id).catch(() => {});
  }, [ready, status]);

  if (!ready) return <StartupScreen />;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider value={theme}>
          <PlayerProvider>
            <StatusBar style="light" />
            {/* 점검 중·인터넷 끊김 띠 (맨 위) · 너무 오래된 앱이면 업데이트 안내 화면 */}
            <ServerBannerFrame>
            <UpdateGate>
            <Stack screenOptions={{ headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.text, headerTitleStyle: { fontFamily: fonts.display, fontSize: 20 }, contentStyle: { backgroundColor: colors.bg } }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="login" options={{ title: t('nav.login'), presentation: 'modal' }} />
              <Stack.Screen name="signup" options={{ title: t('nav.signup'), presentation: 'modal' }} />
              <Stack.Screen name="editor/[id]" options={{ title: t('nav.editor'), gestureEnabled: false }} />
              <Stack.Screen name="player/[id]" options={{ title: '', presentation: 'modal' }} />
              <Stack.Screen name="help" options={{ title: t('nav.help'), presentation: 'modal' }} />
              <Stack.Screen name="recording-guide" options={{ title: t('nav.recGuide') }} />
              <Stack.Screen name="creator/[id]" options={{ title: '' }} />
              <Stack.Screen name="notifications" options={{ title: t('nav.notifications') }} />
              <Stack.Screen name="profile" options={{ title: t('nav.profile') }} />
              <Stack.Screen name="coins" options={{ title: t('nav.coins') }} />
              <Stack.Screen name="edit-upload/[id]" options={{ title: t('nav.editUpload') }} />
              <Stack.Screen name="requests" options={{ title: t('nav.requests') }} />
            </Stack>
            </UpdateGate>
            </ServerBannerFrame>
          </PlayerProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  crash: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: colors.bg, gap: 12 },
  crashTitle: { color: colors.text, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  crashBody: { color: colors.muted, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  crashButton: { marginTop: 12, backgroundColor: colors.primary, borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 },
  crashButtonText: { color: colors.white, fontSize: 15, fontWeight: '800' },
  crashLink: { color: colors.muted, fontSize: 14, paddingVertical: 8, textDecorationLine: 'underline' },
});
