import { router } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';
import { NotificationBell } from '@/components/NotificationBell';
import { IconButton } from '@/components/ui';
import { colors, space } from '@/theme';
import { useTranslation } from 'react-i18next';

/** 쌓이는 화면(듣기·크리에이터 등)의 오른쪽 위 아이콘: 휴대폰은 시스템이 오른쪽 여백을 주지만 웹 미리보기는 끝에 붙어서 본문 끝에 맞춤 */
export const headerEnd = Platform.OS === 'web' ? { marginRight: space.page - 6 } : null;

/** 화면 오른쪽 위: 알림(로그인했을 때) + 도움말(팅글 설명·단어장) + 내 정보 */
export function HeaderActions() {
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      <NotificationBell />
      <IconButton icon="help-circle-outline" size={24} color={colors.muted} label={t('common.help')} onPress={() => router.push('/help')} testID="open-help" />
      <IconButton icon="person-outline" size={21} color={colors.muted} label={t('common.profile')} onPress={() => router.push('/profile')} testID="open-profile" />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginRight: space.page - 6 },
});
