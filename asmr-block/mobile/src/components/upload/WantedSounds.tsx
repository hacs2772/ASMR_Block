import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { requestApi } from '@/api/endpoints';
import type { SoundRequest } from '@/api/types';
import { Text } from '@/components/AppText';
import { Button, SectionTitle, TextButton } from '@/components/ui';
import { colors, space } from '@/theme';
import { useTranslation } from 'react-i18next';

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
    <View style={styles.box} testID="wanted-sounds">
      <SectionTitle hint={t('requests.sellHint')} style={{ marginBottom: 4 }}>{t('requests.sellTitle')}</SectionTitle>
      <TextButton title={t('requests.sellAll')} role="link" onPress={() => router.push('/requests')} testID="wanted-all" />
      {list.length === 0 ? <Text style={styles.empty}>{t('requests.sellEmpty')}</Text> : (
        <View style={{ marginTop: 10 }}>
          {list.map((r) => (
            <View key={r.id} style={styles.row}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.text} numberOfLines={2}>{r.text}</Text>
                <Text style={styles.wants}>{t('requests.wants', { count: r.votes })}</Text>
              </View>
              <Button title={t('requests.recordShort')} variant="secondary" compact onPress={() => onAnswer(r)} testID={`wanted-record-${r.id}`} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { paddingHorizontal: space.page, marginTop: 60 },
  empty: { color: colors.faint, fontSize: 15, lineHeight: 22, marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.border },
  text: { color: colors.text, fontSize: 16, lineHeight: 23 },
  wants: { color: colors.muted, fontSize: 14, lineHeight: 20 },
});
