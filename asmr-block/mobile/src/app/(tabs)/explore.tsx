import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { BlockLoader } from '@/components/BlockLoader';
import { catalogApi, libraryApi, recommendApi } from '@/api/endpoints';
import { queries } from '@/api/queries';
import type { Block, TalkType } from '@/api/types';
import { usePreview } from '@/audio/usePreview';
import { ShelfRow, useShelves } from '@/components/BlockShelf';
import { LargeTitle, useTabScroll } from '@/components/TabScreen';
import { Button, Chip, ChipRow, EmptyState, IconButton, LitDot, SearchField, TextButton, TextTabs } from '@/components/ui';
import { useAuth } from '@/store/auth';
import { colors, space } from '@/theme';
import { useTranslation } from 'react-i18next';
import { categoryLabel, groupDescription } from '@/lib/labels';
import { recommendLine } from '@/lib/recommend';
import { useFeelTags } from '@/components/upload/FeelTags';

type Shelf = ReturnType<typeof useShelves>[number];
type Tab = 'hot' | 'forYou' | 'all' | 'free' | 'mine';
/** 이름 = 사전 shop.tabs.{key} · shop.talk.{key ?? ALL}. forYou(내 취향)는 로그인했을 때만 */
const TABS: Tab[] = ['hot', 'all', 'free', 'mine'];
const SIGNED_IN_TABS: Tab[] = ['hot', 'forYou', 'all', 'free', 'mine'];
const TALKS: (TalkType | null)[] = [null, 'NONE', 'WHISPER'];

/** 요즘 뜨는 / 내 블록함은 서버 필터가 없어서 화면에서 거름 */
function matches(b: Block, groupId: number | null, subId: number | null, talk: TalkType | null, tagId: number | null, keyword: string) {
  if (subId !== null && b.category?.id !== subId) return false;
  if (subId === null && groupId !== null && b.category?.parentId !== groupId && b.category?.id !== groupId) return false;
  if (talk && b.talkType !== talk) return false;
  if (tagId !== null && !b.tags?.some((tg) => tg.id === tagId)) return false;
  if (keyword) {
    const text = `${b.title} ${b.uploader.nickname} ${b.recordedPlace ?? ''}`.toLowerCase();
    if (!text.includes(keyword.toLowerCase())) return false;
  }
  return true;
}

/**
 * 블록 상점: 벽에 달린 원목 선반에 블록이 놓여 있고, 누르면 불이 켜지며 먼저 들려줌. 이름표에서 담기·사기.
 * 트리거(탭핑·바스락·귓속말 …)로 고르고, 이름·크리에이터·녹음한 곳으로 찾고, 말소리·소리 느낌으로 좁히기(접어 둠).
 * 담은 블록은 내 블록함에 들어가고, 편집기에서는 담은 블록만 써요 (몇 번 복제해도 무료)
 */
export default function ShopScreen() {
  const { t } = useTranslation();
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const { ref, scroll } = useTabScroll<FlatList<Shelf>>('explore');
  const [picked, setTab] = useState<Tab>('hot');
  const tab = picked === 'forYou' && !signedIn ? 'hot' : picked; // 로그아웃하면 "내 취향" 칸이 없음
  const [groupId, setGroupId] = useState<number | null>(null);
  const [subId, setSubId] = useState<number | null>(null);
  const [narrow, setNarrow] = useState(false);
  const [talk, setTalk] = useState<TalkType | null>(null);
  const [tagId, setTagId] = useState<number | null>(null);
  const feelTags = useFeelTags();
  const [typed, setTyped] = useState('');
  const [keyword, setKeyword] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setKeyword(typed.trim()), 300);
    return () => clearTimeout(timer);
  }, [typed]);

  const categories = useQuery(queries.categories);
  // 블록이 하나도 없는 트리거·태그 버튼은 숨김 (내 블록함 탭·못 받았을 때는 다 보여 줌, 고른 버튼은 그대로)
  const counts = useQuery({ queryKey: ['blocks', 'shop-counts'], queryFn: catalogApi.shopCounts, staleTime: 60_000 });
  const shopCounts = tab === 'mine' ? undefined : counts.data;
  const has = (kind: 'categories' | 'tags', id: number, picked: boolean) => picked || !shopCounts || (shopCounts[kind][id] ?? 0) > 0;
  const filterId = subId ?? groupId;
  const serverFiltered = tab === 'all' || tab === 'free';

  const trending = useQuery({ queryKey: ['blocks', 'trending', 30], queryFn: () => catalogApi.trending(30), enabled: tab === 'hot' });
  const mine = useQuery({ queryKey: ['library'], queryFn: libraryApi.mine, enabled: signedIn });
  const forYou = useQuery({ queryKey: ['blocks', 'forYou'], queryFn: () => recommendApi.blocks(30), enabled: signedIn && tab === 'forYou' });
  const tabs = signedIn ? SIGNED_IN_TABS : TABS;
  const blocks = useQuery({
    queryKey: ['blocks', tab, filterId, talk, tagId, keyword],
    queryFn: () => catalogApi.blocks({ categoryId: filterId, talkType: talk, tagIds: tagId, keyword: keyword || undefined, free: tab === 'free' ? true : undefined }),
    enabled: serverFiltered,
  });

  const preview = usePreview();
  const group = categories.data?.find((g) => g.id === groupId);
  const shownGroups = (categories.data ?? []).filter((g) => has('categories', g.id, g.id === groupId));
  const shownSubs = (group?.children ?? []).filter((c) => has('categories', c.id, c.id === subId));
  const shownTags = feelTags.filter((tag) => has('tags', tag.id, tag.id === tagId));
  const query = tab === 'hot' ? trending : tab === 'forYou' ? forYou : tab === 'mine' ? mine : blocks;
  const raw: Block[] = tab === 'hot' ? trending.data ?? [] : tab === 'forYou' ? forYou.data?.blocks ?? []
    : tab === 'mine' ? mine.data ?? [] : blocks.data?.content ?? [];
  const data = serverFiltered ? raw : raw.filter((b) => matches(b, groupId, subId, talk, tagId, keyword));
  const shelves = useShelves(data);
  const pickGroup = (id: number | null) => { setGroupId(id); setSubId(null); };
  const hint = tab === 'hot' ? t('shop.hintHot')
    : tab === 'forYou' ? recommendLine(forYou.data)
      : tab === 'mine' ? t('shop.hintMine')
        : tab === 'free' ? t('shop.hintFree')
          : (group && groupDescription(group)) || t('shop.lead');

  return (
    <FlatList
      ref={ref}
      {...scroll}
      style={styles.screen}
      keyboardShouldPersistTaps="handled"
      data={shelves}
      keyExtractor={(row) => row.map((p) => p.block.id).join('-')}
      renderItem={({ item }) => <ShelfRow items={item} preview={preview} full inLibraryView={tab === 'mine'} />}
      ListHeaderComponent={
        <View>
          <LargeTitle>{t('nav.shopTitle')}</LargeTitle>
          <View style={styles.find}>
            <SearchField value={typed} onChangeText={setTyped} placeholder={t('shop.searchPh')} clearLabel={t('shop.searchClear')} style={{ flex: 1 }}
              accessibilityLabel={t('shop.searchA11y')} testID="shop-search" />
            {/* 말소리·소리 느낌으로 좁히기 (접어 둠). 좁혀 둔 채로 접으면 불빛 점 */}
            <View>
              <IconButton icon="options-outline" size={23} color={narrow ? colors.primaryText : colors.text} label={t(narrow ? 'shop.narrowClose' : 'shop.narrow')}
                onPress={() => setNarrow(!narrow)} style={styles.options} testID="shop-narrow" />
              {!narrow && (talk || tagId !== null) ? <LitDot style={styles.narrowed} /> : null}
            </View>
          </View>
          <TextTabs style={styles.tabs} value={tab} onChange={setTab}
            items={tabs.map((key) => ({ key, label: `${t(`shop.tabs.${key}`)}${key === 'mine' && mine.data?.length ? ` ${mine.data.length}` : ''}`, testID: `tab-${key}` }))} />
          <ChipRow>
            <Chip label={t('shop.allTriggers')} active={groupId === null} onPress={() => pickGroup(null)} />
            {shownGroups.map((g) => (
              <Chip key={g.id} label={categoryLabel(g)} color={g.color} active={groupId === g.id} onPress={() => pickGroup(g.id)} testID={`group-${g.code}`} />
            ))}
          </ChipRow>
          {group && (
            <ChipRow style={{ marginTop: 8 }}>
              <Chip label={t('shop.groupAll', { name: categoryLabel(group) })} active={subId === null} onPress={() => setSubId(null)} small />
              {shownSubs.map((c) => <Chip key={c.id} label={categoryLabel(c)} active={subId === c.id} onPress={() => setSubId(c.id)} small />)}
            </ChipRow>
          )}
          {narrow && (
            <View style={styles.narrow}>
              <ChipRow>
                {TALKS.map((key) => (
                  <Chip key={key ?? 'ALL'} label={t(`shop.talk.${key ?? 'ALL'}`)} active={talk === key} onPress={() => setTalk(key)} small testID={`talk-${key ?? 'ALL'}`} />
                ))}
              </ChipRow>
              {/* 소리 느낌 태그로 찾기 (하나만) */}
              {shownTags.length > 0 && (
                <ChipRow testID="shop-feel">
                  <Chip label={t('feel.all')} active={tagId === null} onPress={() => setTagId(null)} small />
                  {shownTags.map((tag) => (
                    <Chip key={tag.id} label={`#${tag.name}`} active={tagId === tag.id} onPress={() => setTagId(tagId === tag.id ? null : tag.id)} small
                      testID={`shop-feel-${tag.code}`} />
                  ))}
                </ChipRow>
              )}
            </View>
          )}
          {hint ? <Text style={styles.hint}>{hint}</Text> : null}
        </View>
      }
      // 선반이 뜬 다음에 (먼저 뜨면 선반이 들어오면서 저 아래로 밀려남)
      ListFooterComponent={tab === 'mine' || query.isLoading ? undefined : (
        <View style={styles.ask}>
          <Text style={styles.askText}>{t('requests.shopAsk')}</Text>
          <TextButton title={t('requests.shopLink')} onPress={() => router.push('/requests')} role="link" testID="shop-request-link" />
        </View>
      )}
      ListEmptyComponent={
        <View style={styles.inset}>
          {tab === 'mine' && !signedIn ? (
            <EmptyState title={t('shop.loginTitle')}>
              <Button title={t('shop.login')} onPress={() => router.push('/login')} style={{ marginTop: space.md }} />
            </EmptyState>
          ) : query.isLoading ? <BlockLoader style={{ marginTop: 40 }} />
            : query.isError ? <EmptyState title={t('errors.offline')} message={(query.error as Error).message} />
              : tab === 'mine' && raw.length === 0 ? <EmptyState title={t('shop.mineEmptyTitle')} message={t('shop.mineEmptyBody')} />
                : <EmptyState title={t('shop.notFoundTitle')} message={t('shop.notFoundBody')} />}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  inset: { marginHorizontal: space.page },
  find: { flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: space.page, marginRight: space.page - 8 },
  options: { width: 44, height: 44 },
  narrowed: { position: 'absolute', right: 6, top: 7 },
  tabs: { marginTop: 8, marginBottom: 4 },
  narrow: { gap: 10, paddingTop: 10 },
  hint: { color: colors.muted, fontSize: 15, lineHeight: 23, marginHorizontal: space.page, marginTop: 14 },
  ask: { marginHorizontal: space.page, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 22 },
  askText: { color: colors.muted, fontSize: 15, lineHeight: 22 },
});
