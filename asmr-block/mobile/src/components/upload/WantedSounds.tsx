import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';
import { requestApi } from '@/api/endpoints';
import type { SoundRequest } from '@/api/types';
import { MiniBrick } from '@/components/ui';
import { colors, plate, space } from '@/theme';

/**
 * 블록 판매 탭 "많이 원하는 소리": 요청판에서 "나도"가 많은 요청 몇 개 + 이 소리로 올리기.
 * 요청이 없으면 요청판 링크만 (웹 components/sell/WantedSounds.jsx와 같음)
 */
export function WantedSounds({ onAnswer }: { onAnswer: (r: SoundRequest) => void }) {
  const { t } = useTranslation();
  const query = useQuery({ queryKey: ['sound-requests', 'wanted'], queryFn: () => requestApi.list('popular', 0, 4) });
  if (!query.data) return null;
  const list = query.data.content;
  return (
    <View style={styles.card} testID="wanted-sounds">
      <View style={styles.head}>
        <Text style={styles.title}>{t('requests.sellTitle')}</Text>
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push('/requests')} testID="wanted-all">
          <Text style={styles.all}>{t('requests.sellAll')}</Text>
        </Pressable>
      </View>
      <Text style={styles.hint}>{t('requests.sellHint')}</Text>
      {list.length === 0 ? <Text style={styles.empty}>{t('requests.sellEmpty')}</Text> : list.map((r) => (
        <View key={r.id} style={styles.row}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.text} numberOfLines={1}>{r.text}</Text>
            <View style={styles.wants}>
              <Ionicons name="hand-left-outline" size={11} color={colors.faint} />
              <Text style={styles.wantsText}>{t('requests.wants', { count: r.votes })}</Text>
            </View>
          </View>
          <MiniBrick label={t('requests.recordShort')} icon="cloud-upload" onPress={() => onAnswer(r)} testID={`wanted-record-${r.id}`} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { ...plate, padding: space.lg, gap: space.sm, marginBottom: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  title: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '800' },
  all: { color: colors.primaryText, fontSize: 12, fontWeight: '700' },
  hint: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  empty: { color: colors.faint, fontSize: 13 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border,
  },
  text: { color: colors.text, fontSize: 14, fontWeight: '700' },
  wants: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 1 },
  wantsText: { color: colors.faint, fontSize: 12 },
});
