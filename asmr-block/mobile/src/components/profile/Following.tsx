import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';
import { followApi } from '@/api/endpoints';
import { Button } from '@/components/ui';
import { notify } from '@/lib/dialog';
import { colors, plate, space } from '@/theme';

/**
 * 내 정보: 팔로우한 크리에이터 (V26) — @닉네임(누르면 크리에이터 페이지) · 블록 수 + 그만두기.
 * 새 블록이 승인되면 알림함으로 (웹 components/profile/Following.jsx와 같음). 쿼리 키 ['following']
 */
export function Following() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['following'], queryFn: followApi.list });
  const list = query.data ?? [];

  const unfollow = async (id: number) => {
    try {
      await followApi.unfollow(id);
      notify(t('follow.unfollowed'));
      await queryClient.invalidateQueries({ queryKey: ['following'] });
      await queryClient.invalidateQueries({ queryKey: ['creator', id] });
    } catch (e) {
      notify(t('follow.failed'), (e as Error).message);
    }
  };

  if (!query.data) return null;
  return (
    <View style={styles.card} testID="following">
      <Text style={styles.title}>{t('follow.listTitle')}</Text>
      {list.length === 0 ? <Text style={styles.note}>{t('follow.listEmpty')}</Text> : null}
      {list.map((c) => (
        <View key={c.id} style={styles.row}>
          <Pressable accessibilityRole="link" style={{ flex: 1, minWidth: 0 }}
            onPress={() => router.push({ pathname: '/creator/[id]', params: { id: String(c.id) } })}>
            <Text style={styles.name} numberOfLines={1}>@{c.nickname}</Text>
            <Text style={styles.note}>{t('follow.blocks', { count: c.blockCount })}</Text>
          </Pressable>
          <Button title={t('follow.unfollow')} variant="secondary" compact onPress={() => void unfollow(c.id)} testID={`unfollow-${c.id}`} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { ...plate, padding: space.lg, gap: space.sm },
  title: { color: colors.text, fontSize: 15, fontWeight: '800' },
  note: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  name: { color: colors.text, fontSize: 14, fontWeight: '700' },
});
