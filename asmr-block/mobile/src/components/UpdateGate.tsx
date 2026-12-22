import { useQuery, useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Linking, Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { appApi } from '@/api/endpoints';
import { Text } from '@/components/AppText';
import { BrickStack } from '@/components/Brand';
import { Button, IconButton } from '@/components/ui';
import { releaseFor, showUpdateBanner, storeLink, versionGate } from '@/lib/appVersion';
import { getPref, setPref } from '@/lib/prefs';
import { colors, fonts, plate, space } from '@/theme';

const HOUR = 60 * 60_000;
/** 홈 "새 버전" 띠를 닫은 최신 버전 */
const DISMISSED_KEY = 'asmr.update.dismissed';

/** 지금 앱 버전 (app.json version, 빌드할 때 들어감) */
export const appVersion = (): string | null => Constants.expoConfig?.version ?? null;

/** 앱 버전 안내 (한 시간마다 다시 받음). 못 받으면 늘 ok라 앱을 막지 않음 */
export function useAppRelease() {
  const query = useQuery({ queryKey: ['app-version'], queryFn: appApi.version, staleTime: HOUR, retry: 1 });
  const release = releaseFor(query.data, Platform.OS);
  const current = appVersion();
  return { release, current, gate: versionGate(current, release) };
}

/**
 * 너무 오래된 앱(관리자가 정한 최소 버전보다 낮음)이면 화면 대신 "업데이트가 필요해요" → 스토어로.
 * 앱으로 돌아올 때 한 시간이 지났으면 안내를 다시 받음 (켜 둔 채로 며칠 지나도 막히게)
 */
export function UpdateGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { release, current, gate } = useAppRelease();
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void queryClient.refetchQueries({ queryKey: ['app-version'], stale: true });
    });
    return () => sub.remove();
  }, [queryClient]);

  if (gate !== 'required' || !release) return <>{children}</>;
  return (
    <View style={styles.required} testID="update-required">
      <BrickStack />
      <Text style={styles.title} accessibilityRole="header">{t('update.requiredTitle')}</Text>
      <Text style={styles.body}>{t('update.requiredBody')}</Text>
      <Text style={styles.versions}>{t('update.versions', { current, min: release.minVersion })}</Text>
      <Button title={t('update.button')} onPress={() => void Linking.openURL(storeLink(release))}
        style={{ alignSelf: 'stretch', marginTop: space.md }} testID="update-store" />
    </View>
  );
}

/** 홈 맨 위: 새 버전이 나왔어요 (닫으면 그 버전은 다시 안 나옴) */
export function UpdateBanner() {
  const { t } = useTranslation();
  const { release, gate } = useAppRelease();
  const [dismissed, setDismissed] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    void getPref(DISMISSED_KEY).then(setDismissed);
  }, []);
  if (dismissed === undefined || !release || !showUpdateBanner(gate, release, dismissed)) return null;

  const dismiss = () => {
    setDismissed(release.latestVersion);
    void setPref(DISMISSED_KEY, release.latestVersion);
  };
  return (
    <View style={styles.banner} testID="update-available">
      <Text style={styles.bannerText}>{t('update.available', { version: release.latestVersion })}</Text>
      <Button title={t('update.short')} compact onPress={() => void Linking.openURL(storeLink(release))} testID="update-available-open" />
      <IconButton icon="close" label={t('update.dismiss')} size={20} color={colors.muted} onPress={dismiss} testID="update-available-dismiss" />
    </View>
  );
}

const styles = StyleSheet.create({
  required: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: space.md, backgroundColor: colors.bg },
  title: { color: colors.text, fontFamily: fonts.display, fontSize: 26, lineHeight: 32, textAlign: 'center', marginTop: space.lg },
  body: { color: colors.muted, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  versions: { color: colors.faint, fontSize: 13, textAlign: 'center' },
  banner: { ...plate, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm, paddingLeft: space.lg, paddingRight: space.xs, marginBottom: space.lg },
  bannerText: { flex: 1, color: colors.text, fontSize: 14, fontWeight: '700' },
});
