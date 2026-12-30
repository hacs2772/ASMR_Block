import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, router, Stack, ThemeProvider, usePathname, type ErrorBoundaryProps } from 'expo-router';
import { GowunDodum_400Regular } from '@expo-google-fonts/gowun-dodum/400Regular';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { setSessionExpiredHandler } from '@/api/client';
import { preloadHome, queryClient, watchAppFocus, watchPerson } from '@/api/queryClient';
import { PlayerProvider } from '@/audio/PlayerProvider';
import { StartupScreen } from '@/components/BlockLoader';
import { ServerBannerFrame } from '@/components/ServerBanner';
import { UpdateGate } from '@/components/UpdateGate';
import { onServerRecovered, useServerStatus } from '@/lib/serverStatus';
import { useAuth } from '@/store/auth';
import { colors, display, fonts } from '@/theme';
import { useTranslation } from 'react-i18next';
import i18n, { loadLang } from '@/locales';
import { listenBedtimeTaps } from '@/lib/bedtimeNotice';
import { listenPushTaps, refreshPush } from '@/lib/pushNotice';
import { installErrorReporting, reportError, setErrorPage } from '@/lib/errorReport';
import { Text } from '@/components/AppText';
import { Button, IconButton, TextButton } from '@/components/ui';

installErrorReporting();
watchAppFocus();

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg, primary: colors.primary, border: colors.border, text: colors.text },
};

/** 앱을 켤 때 블록에 불이 켜지는 모습을 한 번은 보여 주는 최소 시간 */
const STARTUP_MIN_MS = 1100;
/** 홈에 보일 것을 미리 받느라 시작 화면을 더 보여 주는 시간은 길어도 이만큼 */
const PRELOAD_MAX_MS = 1500;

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
      <Button title={i18n.t('crash.retry')} onPress={() => void retry()} style={{ marginTop: 16 }} testID="crash-retry" />
      <TextButton title={i18n.t('crash.home')} onPress={() => { router.replace('/'); void retry(); }} />
    </View>
  );
}

/** 아이폰은 아래에서 올라온 화면에 뒤로 화살표가 없어서 닫기 단추를 둠 (안드로이드·웹은 화살표가 나옴) */
function CloseModal() {
  const { t } = useTranslation();
  return <IconButton icon="close" label={t('common.close')} onPress={() => router.back()} testID="modal-close" />;
}
const modal = { presentation: 'modal', ...(Platform.OS === 'ios' ? { headerLeft: () => <CloseModal /> } : null) } as const;

export default function RootLayout() {
  const { t } = useTranslation();
  const status = useAuth((s) => s.status);
  const hasUser = useAuth((s) => !!s.user);
  const trouble = useServerStatus((s) => s.trouble);
  const pathname = usePathname();
  useEffect(() => { setErrorPage(pathname); }, [pathname]);
  // 제목 글씨(고운돋움): 시작 화면이 떠 있는 동안 불러옴 (실패해도 기본 글씨로 계속)
  const [fontsLoaded, fontError] = useFonts({ [fonts.display]: GowunDodum_400Regular });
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

  // 사람이 바뀌면(로그인 · 로그아웃) 앞사람의 조합·코인이 남아 보이지 않게
  useEffect(() => watchPerson(), []);
  useEffect(() => {
    setSessionExpiredHandler(() => useAuth.getState().expire());
    useAuth.getState().bootstrap();
  }, []);
  // 시작 화면이 떠 있는 동안 홈에 보일 것을 미리 받아서, 걷히면 한 번에 다 보이게 (칸이 하나씩 끼어들며 밀리지 않게)
  const [homeReady, setHomeReady] = useState(false);
  const known = status !== 'loading' && langReady;
  useEffect(() => {
    if (!known) return undefined;
    const timer = setTimeout(() => setHomeReady(true), PRELOAD_MAX_MS);
    void preloadHome(useAuth.getState().status === 'signedIn').finally(() => setHomeReady(true));
    return () => clearTimeout(timer);
  }, [known]);

  const ready = known && introDone && homeReady && (fontsLoaded || !!fontError);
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
            <Stack screenOptions={{
              headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.text, headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal', headerTitleAlign: 'center',
              headerTitleStyle: { fontFamily: fonts.display, fontSize: 18 }, contentStyle: { backgroundColor: colors.bg },
              // 안드로이드도 아이폰처럼 옆에서 들어오게 (아이폰은 원래 그렇고, 왼쪽 끝을 밀어 돌아감)
              ...(Platform.OS === 'android' ? { animation: 'ios_from_right' } as const : null),
            }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="login" options={{ title: '', ...modal }} />
              <Stack.Screen name="signup" options={{ title: '', ...modal }} />
              {/* 편집기는 머리글 없이, 플레이어는 그림 위에 겹치게: 처음부터 그래야 떴다가 사라지며 화면이 밀리지 않음 */}
              <Stack.Screen name="editor/[id]" options={{ title: t('nav.editor'), headerShown: false, gestureEnabled: false }} />
              <Stack.Screen name="player/[id]" options={{ title: '', presentation: 'modal', headerTransparent: true, headerStyle: { backgroundColor: 'transparent' } }} />
              <Stack.Screen name="help" options={{ title: '', ...modal }} />
              <Stack.Screen name="recording-guide" options={{ title: t('nav.recGuide') }} />
              <Stack.Screen name="creator/[id]" options={{ title: '' }} />
              <Stack.Screen name="tingle-test" options={{ title: '' }} />
              <Stack.Screen name="notifications" options={{ title: t('nav.notifications') }} />
              <Stack.Screen name="profile" options={{ title: t('nav.profile') }} />
              <Stack.Screen name="settings/[part]" options={{ title: '' }} />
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
  crash: { flex: 1, justifyContent: 'center', padding: 32, backgroundColor: colors.bg, gap: 10 },
  crashTitle: { ...display(26) },
  crashBody: { color: colors.muted, fontSize: 16, lineHeight: 25 },
});
