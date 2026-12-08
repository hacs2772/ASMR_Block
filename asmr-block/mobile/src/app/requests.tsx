import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';
import { catalogApi, requestApi } from '@/api/endpoints';
import type { Page, SoundRequest, SoundRequestSort } from '@/api/types';
import { BlockLoader } from '@/components/BlockLoader';
import { RequestCard } from '@/components/request/RequestCard';
import { Button, Chip, EmptyState } from '@/components/ui';
import { notify } from '@/lib/dialog';
import { categoryLabel } from '@/lib/labels';
import { useAuth } from '@/store/auth';
import { colors, plate, radius, space } from '@/theme';

const SORTS: SoundRequestSort[] = ['popular', 'latest', 'answered'];
const MAX_TEXT = 60;

/**
 * 듣고 싶은 소리 요청판 (V23): 한 줄 요청 + 트리거 묶음(선택) → 크리에이터가 보고 녹음해서 올림.
 * 같은 소리를 원하면 "나도". 정렬 = 많이 원하는 · 새로 올라온 · 답이 온 (웹 /requests와 같음)
 */
export default function RequestsScreen() {
  const { t } = useTranslation();
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const queryClient = useQueryClient();
  const [sort, setSort] = useState<SoundRequestSort>('popular');
  const [text, setText] = useState('');
  const [groupId, setGroupId] = useState<number | null>(null);
  const [posting, setPosting] = useState(false);
  const categories = useQuery({ queryKey: ['categories'], queryFn: catalogApi.categories, staleTime: Infinity });
  const key = ['sound-requests', sort];
  const list = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => requestApi.list(sort, pageParam, 20),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.pageInfo.hasNext ? last.pageInfo.page + 1 : undefined),
  });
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
    <View style={{ gap: space.md }}>
      <Text style={styles.lead}>{t('requests.lead')}</Text>
      {signedIn ? (
        <View style={styles.form}>
          <TextInput style={styles.input} value={text} onChangeText={setText} maxLength={MAX_TEXT}
            placeholder={t('requests.placeholder')} placeholderTextColor={colors.faint} accessibilityLabel={t('requests.inputLabel')}
            returnKeyType="send" onSubmitEditing={() => void post()} testID="request-input" />
          <Text style={styles.small}>{t('requests.trigger')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {(categories.data ?? []).map((g) => (
              <Chip key={g.id} label={categoryLabel(g)} color={g.color} small active={groupId === g.id}
                onPress={() => setGroupId(groupId === g.id ? null : g.id)} testID={`request-group-${g.code}`} />
            ))}
          </ScrollView>
          <View style={styles.formFoot}>
            <Text style={[styles.small, { flex: 1 }]}>{t('requests.rules')}</Text>
            <Button title={t('requests.submit')} compact onPress={() => void post()} loading={posting}
              disabled={text.trim().length < 2} testID="request-submit" />
          </View>
        </View>
      ) : (
        <View style={styles.form}>
          <Text style={styles.small}>{t('requests.loginToPost')}</Text>
          <Button title={t('requests.login')} variant="secondary" compact onPress={() => router.push('/login')} style={{ alignSelf: 'flex-start' }} />
        </View>
      )}
      <View style={styles.sorts} accessibilityRole="tablist">
        {SORTS.map((s) => (
          <Pressable key={s} accessibilityRole="tab" accessibilityState={{ selected: sort === s }} onPress={() => setSort(s)}
            hitSlop={6} testID={`requests-sort-${s}`}>
            <Text style={[styles.sort, sort === s && styles.sortOn]}>{t(`requests.sort.${s}`)}</Text>
          </Pressable>
        ))}
      </View>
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
      ListHeaderComponentStyle={{ marginBottom: space.md }}
      renderItem={({ item }) => (
        <RequestCard request={item}
          onChange={(next) => patch((rs) => rs.map((r) => (r.id === next.id ? next : r)))}
          onDelete={(id) => patch((rs) => rs.filter((r) => r.id !== id))} />
      )}
      ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
      onEndReached={() => { if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage(); }}
      onEndReachedThreshold={0.4}
      refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} tintColor={colors.muted} />}
      ListEmptyComponent={list.isLoading ? <BlockLoader style={{ marginTop: space.lg }} />
        : list.isError ? <EmptyState icon="cloud-offline-outline" title={t('errors.offline')} message={(list.error as Error).message} />
          : <EmptyState icon="chatbubble-ellipses-outline" title={sort === 'answered' ? t('requests.emptyAnswered') : t('requests.empty')} />}
      ListFooterComponent={list.isFetchingNextPage ? <BlockLoader size="small" style={{ marginTop: space.md }} /> : undefined}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, paddingBottom: 40 },
  lead: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  form: { ...plate, padding: space.md, gap: space.sm },
  input: {
    backgroundColor: colors.bg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    color: colors.text, fontSize: 15, paddingHorizontal: space.md, paddingVertical: 10,
  },
  small: { color: colors.faint, fontSize: 12, lineHeight: 17 },
  chips: { gap: 6 },
  formFoot: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  sorts: { flexDirection: 'row', gap: space.lg },
  sort: { color: colors.faint, fontSize: 13, fontWeight: '700' },
  sortOn: { color: colors.primaryText, textDecorationLine: 'underline' },
});
