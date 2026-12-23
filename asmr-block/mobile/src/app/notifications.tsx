import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Linking, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { notificationApi } from '@/api/endpoints';
import type { NotificationItem, NotificationSettings } from '@/api/types';
import { BlockLoader } from '@/components/BlockLoader';
import { NOTIFICATION_SUMMARY_KEY, useNotificationSummary } from '@/components/NotificationBell';
import { EmptyState, LitDot, SettingRow, Toggle } from '@/components/ui';
import { confirm, notify } from '@/lib/dialog';
import { ago } from '@/lib/time';
import { LoginNeeded } from '@/components/LoginNeeded';
import { useAuth } from '@/store/auth';
import { colors, display, space } from '@/theme';
import { useTranslation } from 'react-i18next';
import { notificationText } from '@/lib/notifications';
import { notificationRoute } from '@/lib/push';
import { disablePush, enablePush, getPushPref, pushSupport } from '@/lib/pushNotice';

/** 종류별 끄기 (끄면 아예 만들지 않음). 이름·설명 = 사전 notif.{key} · notif.{key}Hint. 받은 코인 알림은 끌 수 없음 */
const KINDS = ['review', 'collect', 'request', 'follow'] as const;

/**
 * 알림 화면 (머리 오른쪽 종): 검수 결과(승인·돌려보냄) · 내 블록·조합을 담은 소식 · 요청한 소리 · 새 블록 · 코인.
 * 맨 위 = 휴대폰으로도 받기, 맨 아래 = 종류별 끄기 (웹 알림 창과 같은 순서). 열면 모두 읽음으로
 */
export default function NotificationsScreen() {
  const { t, i18n } = useTranslation();
  const me = useAuth((s) => s.user);
  const status = useAuth((s) => s.status);
  const signedIn = status === 'signedIn';
  const guest = status === 'guest';
  const queryClient = useQueryClient();
  const summary = useNotificationSummary();
  const list = useQuery({ queryKey: ['notifications', 'list'], queryFn: () => notificationApi.list(0), enabled: signedIn });
  const marked = useRef(false);

  // 처음 보여 준 뒤 모두 읽음 (이번 화면에서는 새 알림 표시가 그대로 남음)
  useEffect(() => {
    if (marked.current || !list.data || !summary.data?.unread) return;
    marked.current = true;
    notificationApi.read().then((s) => queryClient.setQueryData(NOTIFICATION_SUMMARY_KEY, s)).catch(() => {});
  }, [list.data, summary.data?.unread, queryClient]);

  const settings = useMutation({
    mutationFn: (next: NotificationSettings) => notificationApi.settings(next),
    onSuccess: (s) => queryClient.setQueryData(NOTIFICATION_SUMMARY_KEY, s),
    onError: (e) => notify(t('notif.changeFailed'), (e as Error).message),
  });

  const open = (n: NotificationItem) => {
    const route = notificationRoute(n.target, me?.id);
    if (!route) return;
    if (route.navigate) router.navigate(route.href);
    else router.push(route.href);
  };

  // 로그아웃한 뒤·주소로 바로 열었을 때: 빈 목록 대신 로그인 안내 (예전엔 뒤에서 401만 났음)
  if (guest) return <LoginNeeded />;

  const s = summary.data?.settings;
  const allOff = s ? KINDS.every((k) => !s[k]) : false;
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={list.data?.content ?? []}
      keyExtractor={(n) => String(n.id)}
      refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} tintColor={colors.muted} />}
      ListHeaderComponent={s ? <PhoneRow /> : undefined}
      renderItem={({ item: n }) => (
        <Pressable accessibilityRole="button" onPress={() => open(n)} disabled={!n.target}
          style={({ pressed }) => [styles.item, pressed && { opacity: 0.6 }]} testID={`notif-${n.id}`}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.message, n.read && { color: colors.muted }]}>{notificationText(n)}</Text>
            {n.note ? <Text style={styles.note}>{t('notif.reason', { note: n.note })}</Text> : null}
            <Text style={styles.time}>{ago(n.at, undefined, i18n.language)}</Text>
          </View>
          {!n.read ? <View style={styles.dot} accessible accessibilityRole="image" accessibilityLabel={t('notif.new')}><LitDot /></View> : null}
        </Pressable>
      )}
      ListEmptyComponent={list.isLoading ? <BlockLoader style={{ marginTop: space.xl }} /> : (
        <EmptyState title={allOff ? t('notif.offAll') : t('notif.emptyTitle')} message={allOff ? undefined : t('notif.emptyBody')} />
      )}
      ListFooterComponent={s ? (
        <View style={styles.settings} testID="notif-settings">
          <Text style={styles.settingsTitle} accessibilityRole="header">{t('notif.settingsTitle')}</Text>
          {KINDS.map((k) => (
            <SettingRow key={k} title={t(`notif.${k}`)} hint={t(`notif.${k}Hint`)}>
              <Toggle value={s[k]} onChange={(v) => settings.mutate({ ...s, [k]: v })} label={t('notif.switchA11y', { title: t(`notif.${k}`) })} testID={`notif-toggle-${k}`} />
            </SettingRow>
          ))}
        </View>
      ) : undefined}
    />
  );
}

/**
 * 휴대폰으로도 받기 (서버 푸시, V30): 켜면 새 알림을 휴대폰에 조용히 띄움.
 * 설치용 앱에서만 켤 수 있고, 허락을 안 했으면 설정 열기 안내
 */
function PhoneRow() {
  const { t } = useTranslation();
  const support = pushSupport();
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    void getPushPref().then((p) => { if (alive) setOn(p.on && support === 'ok'); });
    return () => { alive = false; };
  }, [support]);

  const change = async (next: boolean) => {
    setBusy(true);
    try {
      if (!next) {
        await disablePush();
        setOn(false);
        return;
      }
      const result = await enablePush();
      setOn(result === 'ok');
      if (result === 'denied') {
        if (await confirm(t('push.deniedTitle'), t('push.deniedBody'), t('push.openSettings'))) void Linking.openSettings();
      } else if (result !== 'ok') notify(t('push.failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SettingRow title={t('push.title')} hint={support === 'ok' ? t('push.hint') : t('push.unsupported')} style={styles.phone}>
      <Toggle value={on} onChange={(v) => void change(v)} disabled={support !== 'ok' || busy} label={t('notif.switchA11y', { title: t('push.title') })} testID="notif-toggle-phone" />
    </SettingRow>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.page, paddingBottom: 48 },
  phone: { borderTopWidth: 0, paddingBottom: 18 },
  item: { flexDirection: 'row', gap: 16, borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: 16 },
  message: { color: colors.text, fontSize: 16, lineHeight: 23 },
  note: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 4 },
  time: { color: colors.faint, fontSize: 14, lineHeight: 20, marginTop: 3 },
  dot: { paddingTop: 9 },
  settings: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 28, paddingTop: 30 },
  settingsTitle: { ...display(22), paddingBottom: 14 },
});
