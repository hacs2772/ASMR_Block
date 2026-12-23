import { BetaLoginButton, useBetaOpen } from '@/components/BetaLoginButton';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '@/components/AppText';
import { catalogApi, playlistApi, recommendApi } from '@/api/endpoints';
import type { Block, PlaylistSummary } from '@/api/types';
import { usePlayer } from '@/audio/PlayerProvider';
import { usePreview } from '@/audio/usePreview';
import { AdSlot } from '@/components/AdSlot';
import { BlockLoader } from '@/components/BlockLoader';
import { BlockScroller } from '@/components/BlockShelf';
import { Bench, ROW_BOTTOM } from '@/components/brand/Bench';
import { snapUnit } from '@/components/brand/GlassBlock';
import { useFlicker } from '@/components/brand/light';
import { ComboRow, openCombo, useComboLine } from '@/components/ComboCard';
import { GoodNightCombos } from '@/components/sleep/GoodNightCombos';
import { SleepCheck } from '@/components/sleep/SleepCheck';
import { TriggerPicker } from '@/components/tingle/TriggerPicker';
import { TonightCard } from '@/components/tonight/TonightCard';
import { Button, PlayButton, SectionTitle, TextButton } from '@/components/ui';
import { UpdateBanner } from '@/components/UpdateGate';
import { comboLayout, photoOf } from '@/lib/glass';
import { tasteNames } from '@/lib/recommend';
import { useAuth } from '@/store/auth';
import { colors, display, space } from '@/theme';
import { useTranslation } from 'react-i18next';

const MORE_LIMIT = 3;

/**
 * 홈: 맨 위는 "내 조합 바로 듣기"(가장 많이 쓰는 것) → 오늘 밤 조합 한 줄 → 나머지 조합 → 요즘 팅글 많이 오는 블록 → 광고 자리.
 * 조합이 없으면 트리거 선반(첫 조합 바로 만들기), 로그인 전이면 눌러 볼 수 있는 나무판.
 * 설명·단어장은 오른쪽 위 ? 도움말로, 다른 사람 조합은 추천 탭으로
 */
export default function HomeScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const status = useAuth((s) => s.status);
  const signedIn = status === 'signedIn';
  const mine = useQuery({ queryKey: ['playlists', 'mine'], queryFn: playlistApi.mine, enabled: signedIn });
  const trending = useQuery({ queryKey: ['blocks', 'trending'], queryFn: () => catalogApi.trending(10) });
  // 로그인했고 취향을 알면 "취향 저격 블록"(아직 없는 블록), 아니면 요즘 뜨는 블록
  const forYou = useQuery({ queryKey: ['blocks', 'forYou', 'home'], queryFn: () => recommendApi.blocks(10), enabled: signedIn });
  const picks = signedIn && forYou.data?.personalized ? forYou.data : null;
  const shelf = picks ? picks.blocks : trending.data ?? [];
  const preview = usePreview();
  const combos = mine.data?.content ?? [];
  const [first, ...rest] = combos;

  return (
    <ScrollView
      // 로그인하면 내용이 통째로 바뀌니 맨 위부터 (안 그러면 아래쪽 로그인 버튼까지 내려온 자리에 그대로 있음)
      key={signedIn ? 'mine' : 'welcome'}
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl refreshing={mine.isRefetching}
          onRefresh={() => { void mine.refetch(); void trending.refetch(); void forYou.refetch(); void queryClient.invalidateQueries({ queryKey: ['sleep'] }); }} tintColor={colors.muted} />
      }
    >
      {/* 새 버전이 나왔으면 (닫으면 그 버전은 다시 안 나옴) */}
      <UpdateBanner />
      <View style={styles.inset}>
        {/* 아침 한 번: 어젯밤 잘 잤어요? (어젯밤 조합을 틀었을 때만) */}
        <SleepCheck />
      </View>

      {!signedIn ? <Welcome blocks={trending.data ?? []} preview={preview} />
        : mine.isLoading ? <BlockLoader style={{ marginVertical: 80 }} />
          : !first ? (
            <>
              <View style={styles.inset}>
                <Text style={styles.title} accessibilityRole="header">{t('home.pickTitle')}</Text>
                <Text style={styles.lead}>{t('home.pickBody')}</Text>
              </View>
              <TriggerPicker />
            </>
          ) : <LastCombo playlist={first} />}

      {/* 오늘 밤 조합: 한 줄(AI) 또는 내 취향으로 두 줄을 쌓아 바로 듣기 */}
      {signedIn && !mine.isLoading && <View style={[styles.inset, { marginTop: first ? 26 : 40 }]}><TonightCard /></View>}

      {rest.length > 0 && (
        <View style={[styles.inset, { marginTop: 14 }]}>
          {rest.slice(0, MORE_LIMIT).map((p) => <ComboRow key={p.id} playlist={p} onPress={() => openCombo(p.id, true)} />)}
          {rest.length > MORE_LIMIT && <TextButton title={t('home.seeAll', { count: combos.length })} onPress={() => router.push('/library')} testID="home-all-combos" />}
        </View>
      )}

      {/* 잘 잤던 날 들은 조합 다시 듣기 (잠 기록에서 잘 잤어요라고 답한 밤의 조합, 없으면 안 보임) */}
      <View style={styles.inset}><GoodNightCombos /></View>

      {shelf.length > 0 && (
        <View style={styles.shelf} testID={picks ? 'home-for-you' : 'home-trending'}>
          <SectionTitle style={styles.shelfHead} hint={picks ? t('forYou.homeEyebrow', { triggers: tasteNames(picks) }) : undefined}>
            {picks ? t('forYou.homeTitle') : t('home.trendTitle')}
          </SectionTitle>
          <BlockScroller blocks={shelf} preview={preview} />
          <TextButton title={t('home.moreShop')} onPress={() => router.push('/explore')} style={styles.more} />
        </View>
      )}

      <View style={[styles.inset, { marginTop: 36 }]}><AdSlot index={0} /></View>
    </ScrollView>
  );
}

/** 가장 최근 조합: 나무판에 크게. 누르면 바로 재생 (지금 재생 중이면 멈춤/이어 듣기), 듣는 동안 불빛이 일렁임 */
function LastCombo({ playlist }: { playlist: PlaylistSummary }) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const player = usePlayer();
  const line = useComboLine();
  const current = player.nowPlaying?.playlistId === playlist.id;
  const playing = current && player.status.playing;
  const light = useFlicker(playing, 0.62);
  const press = () => (current ? player.toggle() : openCombo(playlist.id, true));
  const label = t('home.heroA11y', { title: playlist.title });
  const u = snapUnit(29);
  const inner = width - space.page * 2 - 2;
  return (
    <View style={styles.inset}>
      <Text style={styles.title} accessibilityRole="header">{t('home.again')}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={press} style={styles.frame} testID={`hero-${playlist.id}`}>
        {({ pressed }) => <Bench combo={playlist} u={u} s={0.9} h={236 / u} width={inner} on={pressed ? 0.9 : light} fade={false} melt={false} />}
      </Pressable>
      <View style={styles.now}>
        <Pressable onPress={() => openCombo(playlist.id)} style={{ flex: 1, minWidth: 0 }} accessibilityRole="button" accessibilityLabel={t('common.openPlayer', { title: playlist.title })}>
          <Text style={styles.name} numberOfLines={2}>{playlist.title}</Text>
          <Text style={styles.line}>{line(playlist)}</Text>
        </Pressable>
        <PlayButton playing={playing} onPress={press} label={playing ? t('common.pause') : label} size={60} />
      </View>
    </View>
  );
}

/** 로그인 전 첫 화면: 불 꺼진 나무판 위 블록을 누르면 그 소리가 켜짐 → 베타로 바로 시작·로그인 (웹 첫 화면과 같은 말) */
function Welcome({ blocks, preview }: { blocks: Block[]; preview: ReturnType<typeof usePreview> }) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const beta = useBetaOpen();
  const u = snapUnit(Math.min(40, (width - 24) / 11.4));
  // 사진이 서로 다른 짧은 블록 넷: 아래 둘 + 위에 둘
  const layout = useMemo(() => {
    const seen = new Set<string>();
    const four = blocks.filter((b) => {
      const photo = b.design?.coverUrl ?? photoOf(b.category);
      if (seen.has(photo) || !(b.fileUrl ?? b.previewUrl)) return false;
      seen.add(photo);
      return true;
    }).slice(0, 4).map((b, i) => ({ category: b.category, design: b.design, block: b, duration: [5, 4, 3, 3][i] * 60, startSeconds: i === 2 ? 60 : i === 3 ? 300 : null }));
    return four.length < 4 ? null : comboLayout(four.slice(0, 2), four.slice(2));
  }, [blocks]);
  const placed = layout ? [...layout.main.map((b) => ({ ...b, row: 0 as const })), ...layout.mix.map((b) => ({ ...b, row: 1 as const }))] : [];
  const blockAt = (row: 0 | 1, i: number) => (row ? layout!.mix : layout!.main)[i].item.block;
  const lightOf = (id: number) => (preview.lastId === null ? 0.42 : preview.lightOf(id));
  return (
    <View>
      <View style={styles.inset}>
        <Text style={styles.big} accessibilityRole="header">{t('home.welcomeTitle')}</Text>
        <Text style={styles.lead}>{t('home.welcomeLead')}</Text>
      </View>
      {layout ? (
        <Bench layout={layout} u={u} s={1.1} h={8.1} width={width} on={(row, i) => lightOf(blockAt(row, i).id)} style={{ marginTop: 6 }}>
          {placed.map((b) => (
            <Pressable key={b.item.block.id} accessibilityRole="button" onPress={() => preview.toggle(b.item.block)} testID={`welcome-${b.item.block.id}`}
              accessibilityLabel={t(preview.previewId === b.item.block.id ? 'block.a11yStop' : 'block.a11yListen', { title: b.item.block.title })}
              style={{ position: 'absolute', left: (1.1 + b.x) * u, bottom: ROW_BOTTOM[b.row] * u, width: b.n * u, height: 1.851 * u }} />
          ))}
        </Bench>
      ) : <View style={{ height: 8.1 * u }} />}
      <View style={styles.inset}>
        <Text style={styles.tap}>{preview.previewId === null ? t('home.tapHint') : placed.find((b) => b.item.block.id === preview.previewId)?.item.block.title ?? t('home.tapHint')}</Text>
        <BetaLoginButton style={{ marginTop: 22 }} />
        <Button title={t('home.login')} variant={beta ? 'secondary' : 'primary'} onPress={() => router.push('/login')} style={{ marginTop: 14 }} testID="home-login" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingTop: 14, paddingBottom: 48 },
  inset: { paddingHorizontal: space.page },
  title: { ...display(32, 1.36) },
  big: { ...display(42, 1.26) },
  lead: { color: colors.muted, fontSize: 16, lineHeight: 25, marginTop: 12 },
  tap: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 12 },
  frame: { marginTop: 20, height: 238, borderRadius: 18, borderWidth: 1, borderColor: colors.hair, overflow: 'hidden' },
  now: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 18 },
  name: { ...display(24) },
  line: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 3 },
  shelf: { marginTop: 46 },
  shelfHead: { marginHorizontal: space.page, marginBottom: 0 },
  more: { marginLeft: space.page + 4, marginTop: 8 },
});
