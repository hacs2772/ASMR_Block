import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';
import { requestApi } from '@/api/endpoints';
import { queries } from '@/api/queries';
import type { Page, SoundRequest, SoundRequestSort } from '@/api/types';
import { BlockLoader } from '@/components/BlockLoader';
import { RequestCard } from '@/components/request/RequestCard';
import { BetaLoginButton, useBetaOpen } from '@/components/BetaLoginButton';
import { Button, Chip, ChipRow, EmptyState, Field, Segmented } from '@/components/ui';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { notify } from '@/lib/dialog';
import { categoryLabel } from '@/lib/labels';
import { useAuth } from '@/store/auth';
import { colors, space } from '@/theme';

const SORTS: SoundRequestSort[] = ['popular', 'latest', 'answered'];
const MAX_TEXT = 60;

/**
 * 듣고 싶은 소리 요청판 (V23): 한 줄 요청 + 트리거 묶음(선택) → 크리에이터가 보고 녹음해서 올림.
 * 같은 소리를 원하면 "나도". 정렬 = 많이 원하는 · 새로 올라온 · 답이 온 (웹 /requests와 같음)
 */
export default function RequestsScreen() {
  const { t } = useTranslation();
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const beta = useBetaOpen();
  const queryClient = useQueryClient();
  const [sort, setSort] = useState<SoundRequestSort>('popular');
  const [text, setText] = useState('');
  const [groupId, setGroupId] = useState<number | null>(null);
  const [posting, setPosting] = useState(false);
  const categories = useQuery(queries.categories);
  const key = ['sound-requests', sort];
  const list = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => requestApi.list(sort, pageParam, 20),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.pageInfo.hasNext ? last.pageInfo.page + 1 : undefined),
  });
  const pull = usePullRefresh(() => list.refetch());
  const items = list.data?.pages.flatMap((p) => p.content) ?? [];

  // 한 장만 바꾸기 ("나도"·지우기): 다시 받지 않고 그 자리에서
  const patch = (fn: (r: SoundRequest[]) => SoundRequest[]) =>
    queryClient.setQueryData<InfiniteData<Page<SoundRequest>>>(key, (old) => old && {
      ...old, pages: old.pages.map((p) => ({ ...p, content: fn(p.content) })),
    });

  const post = async () => {
    const body = text.trim();
    if (body.length < 2 || posting) return;
    setPosting(true);
    try {
      const created = await requestApi.create(body, groupId);
      setText('');
      setGroupId(null);
      // 같은 요청이 이미 있으면 서버가 그 요청에 "나도"를 눌러 줌
      notify(created.mine ? t('requests.posted') : t('requests.duplicated'));
      void queryClient.invalidateQueries({ queryKey: ['sound-requests'] });
    } catch (e) {
      notify(t('requests.failed'), (e as Error).message);
    } finally {
      setPosting(false);
    }
  };

  const header = (
    <View>
      <Text style={[styles.lead, styles.inset]}>{t('requests.lead')}</Text>
      {signedIn ? (
        <View style={styles.form}>
          <Field style={styles.inset} value={text} onChangeText={setText} maxLength={MAX_TEXT} placeholder={t('requests.placeholder')} accessibilityLabel={t('requests.inputLabel')}
            returnKeyType="send" onSubmitEditing={() => void post()} testID="request-input" />
          <ChipRow style={{ marginTop: 14 }}>
            {(categories.data ?? []).map((g) => (
              <Chip key={g.id} label={categoryLabel(g)} color={g.color} small active={groupId === g.id}
                onPress={() => setGroupId(groupId === g.id ? null : g.id)} testID={`request-group-${g.code}`} />
            ))}
          </ChipRow>
          <View style={styles.inset}>
            <Button title={t('requests.submit')} onPress={() => void post()} loading={posting} disabled={text.trim().length < 2} style={{ marginTop: 16 }} testID="request-submit" />
            <Text style={styles.small}>{t('requests.rules')}</Text>
          </View>
        </View>
      ) : (
        <View style={[styles.form, styles.inset]}>
          <Text style={styles.login}>{t('requests.loginToPost')}</Text>
          <BetaLoginButton style={{ marginTop: 16 }} />
          <Button title={t('requests.login')} variant={beta ? 'secondary' : 'primary'} onPress={() => router.push('/login')} style={{ marginTop: 14 }} />
        </View>
      )}
      <Segmented style={styles.sorts} value={sort} onChange={setSort} items={SORTS.map((key) => ({ key, label: t(`requests.sort.${key}`), testID: `requests-sort-${key}` }))} />
    </View>
  );

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      data={items}
      keyExtractor={(r) => String(r.id)}
      ListHeaderComponent={header}
      renderItem={({ item }) => (
        <RequestCard request={item}
          onChange={(next) => patch((rs) => rs.map((r) => (r.id === next.id ? next : r)))}
          onDelete={(id) => patch((rs) => rs.filter((r) => r.id !== id))} />
      )}
      onEndReached={() => { if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage(); }}
      onEndReachedThreshold={0.4}
      refreshControl={<RefreshControl {...pull} />}
      ListEmptyComponent={list.isLoading ? <BlockLoader style={{ marginTop: space.xl }} />
        : list.isError ? <EmptyState title={t('errors.offline')} message={(list.error as Error).message} style={styles.inset} />
          : <Text style={[styles.inset, styles.empty]}>{sort === 'answered' ? t('requests.emptyAnswered') : t('requests.empty')}</Text>}
      ListFooterComponent={list.isFetchingNextPage ? <BlockLoader size="small" style={{ marginTop: space.md }} /> : undefined}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingTop: 10, paddingBottom: 48 },
  inset: { marginHorizontal: space.page },
  lead: { color: colors.muted, fontSize: 16, lineHeight: 25 },
  form: { marginTop: 24 },
  login: { color: colors.muted, fontSize: 15, lineHeight: 23 },
  small: { color: colors.faint, fontSize: 14, lineHeight: 21, marginTop: 12 },
  sorts: { marginTop: 32, marginBottom: 14, marginHorizontal: space.page },
  empty: { color: colors.muted, fontSize: 15, lineHeight: 23, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 20 },
});
