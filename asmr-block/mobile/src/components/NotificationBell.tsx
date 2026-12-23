import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { notificationApi } from '@/api/endpoints';
import { useAuth } from '@/store/auth';
import { colors, glow } from '@/theme';
import { useTranslation } from 'react-i18next';

export const NOTIFICATION_SUMMARY_KEY = ['notifications', 'summary'] as const;

/** 안 읽은 알림 수 + 알림 설정 (로그인했을 때만, 1분마다) */
export function useNotificationSummary() {
  const signedIn = useAuth((s) => s.status === 'signedIn');
  return useQuery({
    queryKey: NOTIFICATION_SUMMARY_KEY,
    queryFn: notificationApi.summary,
    enabled: signedIn,
    refetchInterval: 60_000,
  });
}

/** 머리 오른쪽 종 아이콘 (안 읽은 수 배지) → 알림 화면 */
export function NotificationBell() {
  const { t } = useTranslation();
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const summary = useNotificationSummary();
  if (!signedIn) return null;
  const unread = summary.data?.unread ?? 0;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={unread > 0 ? t('common.notifNew', { count: unread }) : t('common.notifications')} hitSlop={8}
      onPress={() => router.push('/notifications')} style={styles.btn} testID="open-notifications">
      <Ionicons name="notifications-outline" size={22} color={unread > 0 ? colors.text : colors.muted} />
      {unread > 0 ? (
        <View style={styles.badge} testID="notif-count"><Text style={styles.badgeText}>{unread > 99 ? '99+' : unread}</Text></View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { padding: 6 },
  badge: {
    position: 'absolute', right: 0, top: 0, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5,
    backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', boxShadow: glow.dot,
  },
  badgeText: { color: colors.opalInk, fontSize: 12, lineHeight: 16, fontWeight: '700' },
});
