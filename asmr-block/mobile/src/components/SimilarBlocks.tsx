import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { catalogApi } from '@/api/endpoints';
import { usePreview } from '@/audio/usePreview';
import { BlockScroller } from '@/components/BlockShelf';
import { SectionTitle } from '@/components/ui';
import { space } from '@/theme';

/**
 * 비슷한 소리: 같은 소분류 > 같은 트리거 묶음 > 겹치는 소리 느낌 태그 (상점에 있는 것만, 숨긴 크리에이터 빼고).
 * 옆으로 넘기는 선반 하나. 없으면 안 보임 (웹 components/block/SimilarBlocks.jsx와 같음)
 */
export function SimilarBlocks({ blockId }: { blockId: number }) {
  const { t } = useTranslation();
  const query = useQuery({ queryKey: ['blocks', 'similar', blockId], queryFn: () => catalogApi.similar(blockId, 8) });
  const preview = usePreview();
  const list = query.data ?? [];
  if (list.length === 0) return null;
  return (
    <View style={{ marginTop: 40 }} testID="similar-blocks">
      <SectionTitle style={{ marginHorizontal: space.page, marginBottom: 0 }}>{t('similar.title')}</SectionTitle>
      <BlockScroller blocks={list} preview={preview} />
    </View>
  );
}
