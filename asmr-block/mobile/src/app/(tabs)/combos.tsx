import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { playlistApi, recommendApi } from '@/api/endpoints';
import type { PlaylistSummary } from '@/api/types';
import { BlockLoader } from '@/components/BlockLoader';
import { ComboCard } from '@/components/ComboCard';
import { LargeTitle, useTabScroll } from '@/components/TabScreen';
import { EmptyState, TextTabs } from '@/components/ui';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { recommendLine } from '@/lib/recommend';
import { useAuth } from '@/store/auth';
import { colors, space } from '@/theme';
import { useTranslation } from 'react-i18next';

type Sort = 'trending' | 'forYou' | 'latest' | 'popular';
/** 이름 = 사전 combos.sort.{key}. forYou(내 취향)는 로그인했을 때만 */
const SORTS: Sort[] = ['trending', 'forYou', 'latest', 'popular'];

/** 추천 조합: 다른 사람이 쌓은 조합을 들어 보고, 마음에 들면 한 번에 담기 (블록 + 조합) */
export default function CombosScreen() {
  const { t } = useTranslation();
  const userId = useAuth((s) => s.user?.id ?? null);
  const [picked, setSort] = useState<Sort>('trending');
  const sort = picked === 'forYou' && userId === null ? 'trending' : picked; // 로그아웃하면 "내 취향"이 없음
  const forYou = sort === 'forYou';
  const picks = useQuery({ queryKey: ['playlists', 'combos', 'forYou', userId], queryFn: () => recommendApi.combos(20), enabled: forYou });
  const query = useQuery({
    // 보는 사람마다 "이미 담았는지"가 달라서 사용자 id도 키에 넣음
    queryKey: ['playlists', 'combos', sort, userId],
    queryFn: async (): Promise<PlaylistSummary[]> =>
      sort === 'trending' || sort === 'forYou' ? playlistApi.trending(20) : (await playlistApi.public(sort)).content,
    enabled: !forYou,
  });
  const list = forYou ? picks : query;
  const pull = usePullRefresh(() => list.refetch());
  const { ref, top, scroll } = useTabScroll<FlatList<PlaylistSummary>>('combos');

  return (
    <FlatList
      ref={ref}
      {...scroll}
      style={styles.screen}
      data={(forYou ? picks.data?.combos : query.data) ?? []}
      keyExtractor={(p) => String(p.id)}
      refreshControl={<RefreshControl {...pull} progressViewOffset={top} />}
      ListHeaderComponent={
        <View>
          <LargeTitle>{t('nav.combosTitle')}</LargeTitle>
          <Text style={styles.lead}>{t('combos.lead')}</Text>
          <TextTabs style={{ marginTop: 6 }} value={sort} onChange={setSort}
            items={SORTS.filter((key) => key !== 'forYou' || userId !== null).map((key) => ({ key, label: t(`combos.sort.${key}`), testID: `sort-${key}` }))} />
          {forYou && picks.data ? <Text style={styles.reason} testID="rec-line">{recommendLine(picks.data, 'combos')}</Text> : null}
        </View>
      }
      renderItem={({ item }) => <ComboCard playlist={item} style={{ marginBottom: 34 }} />}
      ListEmptyComponent={
        list.isLoading ? <BlockLoader style={{ marginTop: 40 }} /> : (
          <View style={{ marginHorizontal: space.page }}>
            {list.isError ? <EmptyState title={t('errors.offline')} message={(list.error as Error).message} />
              : <EmptyState title={t('combos.emptyTitle')} message={t('combos.emptyBody')} />}
          </View>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  lead: { color: colors.muted, fontSize: 16, lineHeight: 24, marginHorizontal: space.page },
  reason: { color: colors.muted, fontSize: 15, lineHeight: 23, marginHorizontal: space.page, marginTop: 4 },
});
