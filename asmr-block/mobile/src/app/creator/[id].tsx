import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Image, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { catalogApi, followApi, hiddenApi } from '@/api/endpoints';
import type { Creator } from '@/api/types';
import { usePreview } from '@/audio/usePreview';
import { BlockLoader } from '@/components/BlockLoader';
import { BlockLabel, ShelfRow, SingleShelf, useShelves } from '@/components/BlockShelf';
import { headerEnd } from '@/components/HeaderActions';
import { Button, EmptyState, IconButton, SectionTitle, TextButton, Segmented } from '@/components/ui';
import { notify } from '@/lib/dialog';
import { shareLink, shareLinks } from '@/lib/share';
import { useAuth } from '@/store/auth';
import { useHidden } from '@/store/hidden';
import { colors, display, space } from '@/theme';
import { useTranslation } from 'react-i18next';
import { keepFacts } from '@/lib/format';
import { categoryName } from '@/lib/labels';
import { SimilarBlocks } from '@/components/SimilarBlocks';
import { CreatorLinks } from '@/components/CreatorLinks';

const PAGE = 24;
/** 이름 = 사전 creator.sort.{key} */
const SORTS = ['latest', 'popular'] as const;

/**
 * 크리에이터 페이지 (이름표의 @닉네임): 그 사람이 올린 블록을 선반에 모아 보기.
 * block 파라미터로 오면 그 블록을 맨 위에 "공유받은 블록"으로, 그 아래 비슷한 소리 (웹 /creator/{id}?block=와 같음)
 */
export default function CreatorScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id: string; block?: string }>();
  const id = Number(params.id);
  const pinnedId = params.block ? Number(params.block) : null;
  const me = useAuth((s) => s.user);
  const queryClient = useQueryClient();
  const addHidden = useHidden((s) => s.add);
  const removeHidden = useHidden((s) => s.remove);
  const [busy, setBusy] = useState(false);
  const [sort, setSort] = useState<'latest' | 'popular'>('latest');
  const preview = usePreview();

  const creator = useQuery({ queryKey: ['creator', id], queryFn: () => catalogApi.creator(id), enabled: Number.isFinite(id) });
  const pinned = useQuery({
    queryKey: ['blocks', 'one', pinnedId], queryFn: () => catalogApi.block(pinnedId!), enabled: !!pinnedId,
    select: (b) => (b.uploader.id === id ? b : null),
  });
  const list = useInfiniteQuery({
    queryKey: ['blocks', 'creator', id, sort],
    queryFn: ({ pageParam }) => catalogApi.blocks({ uploaderId: id, sort, page: pageParam, size: PAGE }),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.pageInfo.hasNext ? last.pageInfo.page + 1 : undefined),
    enabled: Number.isFinite(id),
  });
  const c = creator.data;
  const top = c?.hidden ? null : pinned.data ?? null;
  const blocks = useMemo(() => (c?.hidden ? [] : (list.data?.pages.flatMap((p) => p.content) ?? []).filter((b) => b.id !== top?.id)), [c?.hidden, list.data, top?.id]);
  const shelves = useShelves(blocks);

  if (creator.isError) {
    return (
      <View style={styles.screen}>
        <EmptyState title={t('creator.notFound')} message={(creator.error as Error).message} style={styles.inset}>
          <TextButton title={t('creator.goShop')} onPress={() => router.navigate('/explore')} role="link" />
        </EmptyState>
      </View>
    );
  }
  if (!c) return <View style={styles.screen}><BlockLoader style={{ marginTop: 60 }} /></View>;

  const mine = me?.id === c.id;
  // 크리에이터 숨기기 (V20): 숨기면 이 사람의 블록·조합이 나에게 안 보임, 다시 보기로 되돌림 (목록은 모두 새로 받음)
  const toggleHidden = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (c.hidden) {
        await hiddenApi.unhide(c.id);
        removeHidden(c.id);
        notify(t('hide.undone'));
      } else {
        await hiddenApi.hide(c.id);
        addHidden(c.id);
        notify(t('hide.done'));
      }
      await queryClient.invalidateQueries();
    } catch (e) {
      notify(t('hide.failed'), (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  // 팔로우 (V26): 새 블록이 승인되면 알림. 로그인 안 했으면 안내만
  const toggleFollow = async () => {
    if (busy) return;
    if (!me) {
      notify(t('follow.loginFirst'));
      return;
    }
    setBusy(true);
    try {
      const res = c.following ? await followApi.unfollow(c.id) : await followApi.follow(c.id);
      queryClient.setQueryData<Creator>(['creator', id], (prev) => (prev ? { ...prev, following: res.following, followerCount: res.followerCount } : prev));
      notify(res.following ? t('follow.followed') : t('follow.unfollowed'));
      void queryClient.invalidateQueries({ queryKey: ['following'] });
    } catch (e) {
      notify(t('follow.failed'), (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const share = () => void shareLink(t('creator.shareTitle', { nickname: c.nickname }), shareLinks.creator(c.id), t('creator.shareText', { nickname: c.nickname }));
  const triggers = c.triggers.map((name, i) => categoryName(c.triggerCodes?.[i], name)).join(', ');

  const head = (
    <View>
      <View style={styles.inset}>
        <View style={styles.nameRow}>
          {c.avatarUrl ? <Image source={{ uri: c.avatarUrl }} style={styles.avatar} accessibilityLabel={t('cprofile.avatarAlt', { nickname: c.nickname })} testID="creator-avatar" /> : null}
          <Text style={[styles.name, { flex: 1 }]} accessibilityRole="header" testID="creator-name">@{c.nickname}</Text>
        </View>
        {c.bio ? <Text style={styles.bio} testID="creator-bio">{c.bio}</Text> : null}
        {triggers ? <Text style={styles.records}>{t('creator.records', { triggers })}</Text> : null}
        <CreatorLinks links={c.links} nickname={c.nickname} />
        <Text style={styles.stats} testID="creator-stats">{keepFacts(t('creator.stats', { blocks: c.blockCount, collectors: c.collectorCount, plays: c.playCount }))}</Text>
        <Text style={[styles.stats, { marginTop: 0 }]} testID="creator-follow-stats">{keepFacts(t('creator.more', { followers: c.followerCount ?? 0, tingles: c.tingleCount ?? 0 }))}</Text>
        {mine ? (
          <View style={styles.actions}>
            <Button title={t('creator.upload')} onPress={() => router.navigate('/upload')} />
            <TextButton title={t('cprofile.edit')} onPress={() => router.push('/settings/creator')} testID="creator-edit-profile" />
          </View>
        ) : null}
        {!mine && !c.hidden ? (
          <View style={styles.actions}>
            <Button title={c.following ? t('follow.following') : t('follow.follow')} variant={c.following ? 'secondary' : 'primary'} onPress={() => void toggleFollow()}
              disabled={busy} style={{ minWidth: 120 }} testID="follow-creator" />
            {me ? <TextButton title={t('hide.button')} accessibilityLabel={t('hide.a11y', { nickname: c.nickname })} color={colors.muted} onPress={() => void toggleHidden()} disabled={busy} testID="hide-creator" /> : null}
          </View>
        ) : null}
        {c.hidden ? (
          <View style={styles.hidden} testID="creator-hidden">
            <Text style={styles.hiddenText}>{t('hide.hiddenBanner')}</Text>
            <TextButton title={t('hide.unhide')} onPress={() => void toggleHidden()} disabled={busy} testID="unhide-creator" />
          </View>
        ) : null}
      </View>

      {top ? (
        <View style={styles.section} testID="pinned-block">
          <SectionTitle style={styles.shelfTitle}>{t('creator.pinned')}</SectionTitle>
          <SingleShelf block={top} on={preview.lightOf(top.id)} onPress={() => preview.toggle(top)}><BlockLabel block={top} preview={preview} full hideCreator /></SingleShelf>
          <SimilarBlocks blockId={top.id} />
        </View>
      ) : null}

      {c.hidden ? null : (
        <View style={styles.section}>
          <SectionTitle style={[styles.shelfTitle, { marginBottom: 2 }]}>{top ? t('creator.others') : t('creator.uploaded')}</SectionTitle>
          {blocks.length > 1 ? <Segmented style={styles.sorts} value={sort} onChange={setSort} items={SORTS.map((key) => ({ key, label: t(`creator.sort.${key}`) }))} /> : null}
        </View>
      )}
    </View>
  );

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{
        title: '',
        headerRight: () => <IconButton icon="share-social-outline" label={t('creator.shareA11y')} onPress={share} testID="share-creator" style={headerEnd} />,
      }} />
      <FlatList
        data={shelves}
        keyExtractor={(row) => row.map((p) => p.block.id).join('-')}
        renderItem={({ item }) => <ShelfRow items={item} preview={preview} hideCreator />}
        contentContainerStyle={{ paddingTop: 10, paddingBottom: 48 }}
        onEndReached={() => { if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage(); }}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={head}
        ListEmptyComponent={c.hidden ? undefined : list.isLoading ? <BlockLoader style={{ marginTop: space.xl }} /> : (
          <Text style={[styles.inset, styles.empty]}>{top ? t('creator.emptyOthers') : t('creator.empty')}</Text>
        )}
        ListFooterComponent={list.isFetchingNextPage ? <BlockLoader size="small" /> : undefined}
        testID="creator-blocks"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  inset: { marginHorizontal: space.page },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  avatar: { width: 68, height: 68, borderRadius: 34 },
  name: display(32, 1.25),
  bio: { color: colors.text, fontSize: 16, lineHeight: 25, marginTop: 16 },
  records: { color: colors.muted, fontSize: 15, lineHeight: 23, marginTop: 8 },
  stats: { color: colors.faint, fontSize: 14, lineHeight: 22, marginTop: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 26, rowGap: 6, marginTop: 22 },
  hidden: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border, paddingTop: 16, paddingBottom: 6, marginTop: 24 },
  hiddenText: { color: colors.muted, fontSize: 15, lineHeight: 23 },
  section: { marginTop: 44 },
  shelfTitle: { marginHorizontal: space.page, marginBottom: 0 },
  sorts: { marginHorizontal: space.page, marginTop: 12 },
  empty: { color: colors.muted, fontSize: 15, lineHeight: 23, marginTop: 12 },
});
