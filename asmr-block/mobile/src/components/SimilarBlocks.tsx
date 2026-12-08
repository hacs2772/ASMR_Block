import { useQuery } from '@tanstack/react-query';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';
import { catalogApi } from '@/api/endpoints';
import { usePreview } from '@/audio/usePreview';
import { BlockCard } from '@/components/BlockCard';
import { BlockCollectButton } from '@/components/BlockCollectButton';
import { colors, fonts, space } from '@/theme';

/**
 * 비슷한 소리: 같은 소분류 > 같은 트리거 묶음 > 겹치는 소리 느낌 태그 (상점에 있는 것만, 숨긴 크리에이터 빼고).
 * 옆으로 넘기기. 없으면 안 보임 (웹 components/block/SimilarBlocks.jsx와 같음)
 */
export function SimilarBlocks({ blockId }: { blockId: number }) {
  const { t } = useTranslation();
  const query = useQuery({ queryKey: ['blocks', 'similar', blockId], queryFn: () => catalogApi.similar(blockId, 8) });
  const preview = usePreview();
  const list = query.data ?? [];
  if (list.length === 0) return null;
  return (
    <View style={{ gap: space.sm, marginTop: space.md }} testID="similar-blocks">
      <Text style={styles.title}>{t('similar.title')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {list.map((b) => (
          <BlockCard key={b.id} block={b} style={styles.item} previewing={preview.previewId === b.id} onPreview={() => preview.toggle(b)}
            right={<BlockCollectButton block={b} />} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 18, fontFamily: fonts.display },
  item: { width: 168 },
});
