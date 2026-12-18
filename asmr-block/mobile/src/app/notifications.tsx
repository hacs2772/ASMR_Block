import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Linking, Pressable, RefreshControl, StyleSheet, Switch, View } from 'react-native';
import { Text } from '@/components/AppText';
import { notificationApi } from '@/api/endpoints';
import type { NotificationItem, NotificationSettings, NotificationType } from '@/api/types';
import { BlockLoader } from '@/components/BlockLoader';
import { NOTIFICATION_SUMMARY_KEY, useNotificationSummary } from '@/components/NotificationBell';
import { EmptyState } from '@/components/ui';
import { confirm, notify } from '@/lib/dialog';
import { ago } from '@/lib/time';
import { LoginNeeded } from '@/components/LoginNeeded';
import { useAuth } from '@/store/auth';
import { colors, plate, radius, space } from '@/theme';
import { useTranslation } from 'react-i18next';
import { notificationText } from '@/lib/notifications';
import { notificationRoute } from '@/lib/push';
import { disablePush, enablePush, getPushPref, pushSupport } from '@/lib/pushNotice';

const ICON: Record<NotificationType, { name: keyof typeof Ionicons.glyphMap; color: string }> = {
  BLOCK_APPROVED: { name: 'checkmark-circle', color: colors.success },
  BLOCK_REJECTED: { name: 'return-down-back', color: colors.warn },
  BLOCK_COLLECTED: { name: 'cube', color: colors.primaryText },
  COMBO_COLLECTED: { name: 'layers', color: colors.primaryText },
  REQUEST_ANSWERED: { name: 'chatbubble-ellipses', color: colors.primaryText },
  NEW_BLOCK: { name: 'person-add', color: colors.primaryText },
  COIN_WELCOME: { name: 'gift', color: colors.success },
  COIN_INVITED: { name: 'gift', color: colors.success },
  COIN_INVITE_FRIEND: { name: 'gift', color: colors.success },
  COIN_REFUNDED: { name: 'return-down-back', color: colors.warn },
  COIN_PASS: { name: 'ticket', color: colors.success },
};
const FALLBACK_ICON = { name: 'notifications' as const, color: colors.muted };

/**
 * 알림 화면 (머리 오른쪽 종): 검수 결과(승인·돌려보냄) · 내 블록·조합을 담은 소식.
 * 열면 모두 읽음으로. 맨 위에서 종류별로 끌 수 있음 (끄면 아예 만들지 않음)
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
  const allOff = s ? !s.review && !s.collect && !s.request && !s.follow : false;
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={list.data?.content ?? []}
      keyExtractor={(n) => String(n.id)}
      refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} tintColor={colors.muted} />}
      ListHeaderComponent={s ? (
        <View style={styles.settings} testID="notif-settings">
          <PhoneRow />
          <View style={styles.divider} />
          <Text style={styles.settingsTitle}>{allOff ? t('notif.offAll') : t('notif.settingsTitle')}</Text>
          <SettingRow title={t('notif.review')} hint={t('notif.reviewHint')} value={s.review}
            onChange={(v) => settings.mutate({ ...s, review: v })} testID="notif-toggle-review" />
          <SettingRow title={t('notif.collect')} hint={t('notif.collectHint')} value={s.collect}
            onChange={(v) => settings.mutate({ ...s, collect: v })} testID="notif-toggle-collect" />
          <SettingRow title={t('notif.request')} hint={t('notif.requestHint')} value={s.request}
            onChange={(v) => settings.mutate({ ...s, request: v })} testID="notif-toggle-request" />
          <SettingRow title={t('notif.follow')} hint={t('notif.followHint')} value={s.follow}
            onChange={(v) => settings.mutate({ ...s, follow: v })} testID="notif-toggle-follow" />
        </View>
      ) : undefined}
      renderItem={({ item: n }) => {
        const icon = ICON[n.type] ?? FALLBACK_ICON;
        return (
          <Pressable accessibilityRole="button" onPress={() => open(n)} disabled={!n.target}
            style={({ pressed }) => [styles.item, !n.read && styles.unread, pressed && { opacity: 0.8 }]} testID={`notif-${n.id}`}>
            <Ionicons name={icon.name} size={19} color={icon.color} style={{ marginTop: 1 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.message}>{notificationText(n)}</Text>
              {n.note ? <Text style={styles.note}>{t('notif.reason', { note: n.note })}</Text> : null}
              <Text style={styles.time}>{ago(n.at, undefined, i18n.language)}</Text>
            </View>
            {!n.read ? <View style={styles.dot} accessibilityLabel={t('notif.new')} /> : null}
          </Pressable>
        );
      }}
      ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
      ListEmptyComponent={list.isLoading ? <BlockLoader style={{ marginTop: space.lg }} /> : (
        <EmptyState icon="notifications-outline" title={t('notif.emptyTitle')}
          message={t('notif.emptyBody')} />
      )}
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

  const hint = support === 'ok' ? t('push.hint') : t('push.unsupported');
  return (
    <SettingRow title={t('push.title')} hint={hint} value={on} disabled={support !== 'ok' || busy}
      onChange={(v) => void change(v)} testID="notif-toggle-phone" />
  );
}

function SettingRow({ title, hint, value, onChange, testID, disabled }: {
  title: string; hint: string; value: boolean; onChange: (v: boolean) => void; testID: string; disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowHint}>{hint}</Text>
      </View>
      <Switch value={value} onValueChange={onChange} disabled={disabled} trackColor={{ true: colors.primary, false: colors.border }} thumbColor={colors.white}
        accessibilityLabel={t('notif.switchA11y', { title })} testID={testID} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, paddingBottom: 40 },
  settings: { ...plate, padding: space.md, gap: space.sm, marginBottom: space.lg },
  settingsTitle: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rowTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
  rowHint: { color: colors.faint, fontSize: 12, marginTop: 1 },
  item: {
    flexDirection: 'row', gap: space.md, backgroundColor: colors.card, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border, padding: space.md,
  },
  unread: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  message: { color: colors.text, fontSize: 14, lineHeight: 20 },
  note: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 3 },
  time: { color: colors.faint, fontSize: 11, marginTop: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginTop: 6 },
});
