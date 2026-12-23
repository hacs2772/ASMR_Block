import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Block } from '@/api/types';
import { REST_LIGHT, type usePreview } from '@/audio/usePreview';
import { Text } from '@/components/AppText';
import { BlockCollectButton } from '@/components/BlockCollectButton';
import { BlockVideoModal } from '@/components/BlockVideoModal';
import { GlassBlock, Glow, snapUnit } from '@/components/brand/GlassBlock';
import { NATIVE, type Light } from '@/components/brand/light';
import { Shelf, SHELF_LABEL, SHELF_TOP } from '@/components/brand/Shelf';
import { ReportFlag } from '@/components/ReportSheet';
import { FeelTagLine } from '@/components/upload/FeelTags';
import { WishButton } from '@/components/WishButton';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { formatMinutes } from '@/lib/format';
import { packShelves, studsOf } from '@/lib/glass';
import { groupLabel, talkLabel } from '@/lib/labels';
import { shareLink, shareLinks } from '@/lib/share';
import { useAuth } from '@/store/auth';
import { useHidden } from '@/store/hidden';
import { colors, space } from '@/theme';

/** 선반에 놓을 때 가장 긴 블록 (이보다 긴 소리도 이만큼만 그림, 길이는 글로) */
const MAX_STUDS = 8;
const shelfStuds = (block: Pick<Block, 'duration'>, max = MAX_STUDS) => Math.min(max, studsOf(block.duration));

/** 테스트용 샘플 설명 앞의 표시는 이름표에서 뺌 */
const noteOf = (b: Block) => (b.description ?? '').replace(/^\[[^\]]*\]\s*/, '');
/** 띄어쓰기를 줄바꿈 안 되는 띄어쓰기로 (한 이름이 두 줄로 갈라지지 않게) */
const keepTogether = (text: string | null | undefined) => (text ?? '').replace(/ /g, '\u00A0');

type LabelOptions = {
  /** 한 줄 소개까지 (상점) */
  full?: boolean;
  /** 크리에이터 페이지 안: @닉네임을 빼고 녹음한 곳만 */
  hideCreator?: boolean;
  /** 내 블록함 안: 무료 블록은 뺄 수 있음 */
  inLibraryView?: boolean;
};
type Placed = { block: Block; n: number; width: number };

/** 선반 한 줄: 번지는 빛은 모든 블록 뒤에, 블록은 선반 위에, 이름표는 선반 아래에 */
const ShelfLine = memo(function ShelfLine({ items, u, gap, inset, preview, lightOf, ...label }: {
  items: Placed[]; u: number; gap: number; inset: number; preview: Preview; lightOf: (id: number, index: number) => Light;
} & LabelOptions) {
  const lefts = items.map((_, i) => inset + items.slice(0, i).reduce((sum, it) => sum + it.width + gap, 0));
  return (
    <View style={[styles.line, { gap, paddingHorizontal: inset }]}>
      {items.map((it, i) => (
        <Glow key={`g${it.block.id}`} kind="s" category={it.block.category} n={it.n} u={u} on={lightOf(it.block.id, i)} style={{ left: lefts[i] - 4 * u, top: (SHELF_TOP - 2.969) * u }} />
      ))}
      {items.map((it, i) => (
        <View key={it.block.id} style={{ width: it.width, paddingTop: SHELF_TOP * u }} testID={`block-${it.block.id}`}>
          <PreviewBlock block={it.block} n={it.n} u={u} on={lightOf(it.block.id, i)} playing={preview.previewId === it.block.id} onPress={() => preview.toggle(it.block)} />
          <View style={{ paddingTop: SHELF_LABEL * u }}>
            <BlockLabel block={it.block} preview={preview} {...label} />
          </View>
        </View>
      ))}
    </View>
  );
});

type Preview = ReturnType<typeof usePreview>;

/** 누르면 먼저 들어 보는 유리 블록 (소리가 나는 동안 불이 켜져 일렁임) */
function PreviewBlock({ block, n, u, on, playing, onPress }: { block: Block; n: number; u: number; on: Light; playing: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const canListen = !!(block.fileUrl ?? block.previewUrl);
  const taste = block.price > 0 && !block.owned;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t(playing ? 'block.a11yStop' : taste ? 'block.a11yTaste' : 'block.a11yListen', { title: block.title })}
      onPress={onPress} disabled={!canListen} hitSlop={{ top: u * 0.7, bottom: u * 0.5, left: 6, right: 6 }} style={{ alignSelf: 'flex-start' }} testID={`preview-${block.id}`}>
      {({ pressed }) => <GlassBlock category={block.category} cover={block.design?.coverUrl} n={n} u={u} on={pressed && !playing ? 0.62 : on} />}
    </Pressable>
  );
}

/** 선반 아래 이름표: 이름 · 길이, 값 · 트리거 · 크리에이터 · 녹음한 곳 · 담기. sample = 올리기 미리보기 (누를 것 없이 모양만) */
export function BlockLabel({ block, preview, full, hideCreator, inLibraryView, sample }: { block: Block; preview?: Preview; sample?: boolean } & LabelOptions) {
  const { t } = useTranslation();
  const me = useAuth((s) => s.user);
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const mine = block.uploader.id === me?.id;
  const [watching, setWatching] = useState(false);
  const video = block.design?.hasVideo;
  const playing = preview?.previewId === block.id;
  const closeVideo = () => { setWatching(false); if (playing) preview?.toggle(block); };
  const facts = [groupLabel(block.category), talkLabel(block.talkType), video && !block.design?.videoUrl ? t('common.video') : null].filter(Boolean).map(keepTogether).join('\u00A0· ');
  const note = full ? noteOf(block) : '';
  return (
    <View>
      <Text style={styles.title} numberOfLines={2}>{block.title}</Text>
      <Text style={styles.meta} testID={`price-${block.id}`}>
        {keepTogether(formatMinutes(block.duration))}, {keepTogether(block.price > 0 ? t('common.coins', { count: block.price }) : t('common.free'))}
      </Text>
      <Text style={styles.fact}>{facts}</Text>
      <FeelTagLine tags={block.tags} />
      <Text style={styles.fact} numberOfLines={2}>
        {hideCreator ? null : sample ? `@${block.uploader.nickname}` : (
          <Text accessibilityRole="link" accessibilityLabel={t('block.creatorA11y', { nickname: block.uploader.nickname })} testID={`creator-link-${block.id}`}
            onPress={() => router.push({ pathname: '/creator/[id]', params: { id: String(block.uploader.id) } })}>@{block.uploader.nickname}</Text>
        )}
        {block.recordedPlace ? `${hideCreator ? '' : ', '}${block.recordedPlace}` : null}
      </Text>
      {note ? <Text style={styles.note} numberOfLines={3}>{note}</Text> : null}
      {video && block.design?.videoUrl && !sample ? (
        <Pressable accessibilityRole="button" accessibilityLabel={t('block.videoA11y', { title: block.title })} style={styles.watch} testID={`watch-${block.id}`}
          onPress={() => { setWatching(true); if (!playing) preview?.toggle(block); }}>
          <Text style={styles.watchText}>{t('block.watchVideo')}</Text>
        </Pressable>
      ) : null}
      {sample ? <View style={styles.sampleAdd}><Text style={styles.sampleAddText}>{t('block.add')}</Text></View> : (
        <View style={styles.actions}>
          <View style={{ marginRight: 'auto' }}><BlockCollectButton block={block} inLibraryView={inLibraryView} /></View>
          <View style={styles.icons}>
            {/* 찜하기: 로그인했고, 아직 내 블록함에 없고, 내가 올린 블록이 아닐 때 */}
            {signedIn && !block.owned && !mine ? <WishButton block={block} /> : null}
            <Pressable onPress={() => void shareLink(block.title, shareLinks.block(block.id), t('block.shareText', { title: block.title, nickname: block.uploader.nickname }))}
              hitSlop={5} accessibilityRole="button" accessibilityLabel={t('block.shareA11y', { title: block.title })} testID={`share-block-${block.id}`} style={styles.icon}>
              <Ionicons name="share-social-outline" size={17} color={colors.faint} />
            </Pressable>
            {mine ? null : (
              <View style={styles.icon}><ReportFlag target={{ type: 'BLOCK', id: block.id, title: block.title }} owner={block.uploader} size={16} testID={`report-block-${block.id}`} /></View>
            )}
          </View>
        </View>
      )}
      {block.design?.videoUrl && !sample ? <BlockVideoModal title={block.title} videoUrl={block.design.videoUrl} visible={watching} onClose={closeVideo} /> : null}
    </View>
  );
}

/** 내가 숨긴 크리에이터의 블록은 뺌 */
function useShown(blocks: Block[]) {
  const hidden = useHidden((s) => s.ids);
  return useMemo(() => (hidden.length ? blocks.filter((b) => !hidden.includes(b.uploader.id)) : blocks), [blocks, hidden]);
}

const GAP = 20;

/** 블록 목록을 선반 여러 줄로: 화면 폭에 맞춰 한 줄에 들어가는 만큼 (FlatList의 data). 한 칸 = 1분 */
export function useShelves(blocks: Block[]) {
  const { width } = useWindowDimensions();
  const shown = useShown(blocks);
  const u = snapUnit(32);
  return useMemo(() => {
    const inner = width - space.page * 2;
    const least = Math.min(196, Math.floor((inner - GAP) / 2));
    const max = Math.max(1, Math.min(MAX_STUDS, Math.floor(inner / u)));
    const placed = shown.map((block): Placed => { const n = shelfStuds(block, max); return { block, n, width: Math.max(least, n * u) }; });
    return packShelves(placed, inner, GAP, (p) => p.width);
  }, [shown, width, u]);
}

/** useShelves가 준 한 줄 = 벽에 달린 원목 선반 하나 */
export function ShelfRow({ items, preview, style, ...label }: { items: Placed[]; preview: Preview; style?: StyleProp<ViewStyle> } & LabelOptions) {
  const { width } = useWindowDimensions();
  const u = snapUnit(32);
  return (
    <Shelf u={u} width={width} style={[{ marginBottom: 30 }, style]}>
      <ShelfLine items={items} u={u} gap={GAP} inset={space.page} preview={preview} lightOf={preview.lightOf} {...label} />
    </Shelf>
  );
}

/** 블록 한 줄 = 옆으로 넘기는 긴 선반 하나 (홈·비슷한 소리·찜한 블록). 처음 보일 때 불이 한 번 차르르 지나감 */
export function BlockScroller({ blocks, preview, testID, ...label }: { blocks: Block[]; preview: Preview; testID?: string } & LabelOptions) {
  const { width } = useWindowDimensions();
  const shown = useShown(blocks);
  const u = snapUnit(40);
  const sweep = useSweep(shown.length > 0);
  const items = useMemo(() => shown.map((block): Placed => { const n = shelfStuds(block); return { block, n, width: Math.max(156, n * u) }; }), [shown, u]);
  const lightOf = (id: number, i: number): Light => (preview.lastId === null && i < SWEEP ? sweep[i] : preview.lightOf(id));
  if (!shown.length) return null;
  return (
    <Shelf u={u} width={width}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} testID={testID}>
        <ShelfLine items={items} u={u} gap={30} inset={space.page + 4} preview={preview} lightOf={lightOf} {...label} />
      </ScrollView>
    </Shelf>
  );
}

const SWEEP = 5;
/** 왼쪽부터 다섯 블록에 차례로 불이 켜졌다 꺼짐 (처음 한 번, "동작 줄이기"면 안 함) */
function useSweep(ready: boolean) {
  const [turn] = useState(() => new Animated.Value(0));
  const calm = useReduceMotion();
  useEffect(() => {
    if (!ready || calm) return undefined;
    const run = Animated.timing(turn, { toValue: 1, duration: 1700, delay: 350, easing: Easing.linear, useNativeDriver: NATIVE });
    run.start();
    return () => run.stop();
  }, [ready, calm, turn]);
  return useMemo(() => Array.from({ length: SWEEP }, (_, i) => {
    const at = 0.02 + i * 0.13;
    return turn.interpolate({ inputRange: [0, at, at + 0.14, at + 0.4, 1.01], outputRange: [REST_LIGHT, REST_LIGHT, 0.95, REST_LIGHT, REST_LIGHT] });
  }), [turn]);
}

/** 블록 옆면이 앞면보다 왼쪽으로 나온 만큼 (칸). 선반에 하나만 있을 때는 옆면을 글 왼쪽에 맞춤 */
const SIDE = 0.46;

/** 블록 하나만 놓인 선반 (공유받은 블록 · 올리기 미리보기): 이름표는 선반 아래 */
export function SingleShelf({ block, u: want = 44, on, children, width: given, onPress }: {
  block: Pick<Block, 'duration' | 'category' | 'design'> & { title?: string }; u?: number; on: Light; children?: ReactNode; width?: number;
  /** 주면 블록을 눌러 먼저 들어 볼 수 있음 */
  onPress?: () => void;
}) {
  const { t } = useTranslation();
  const screen = useWindowDimensions();
  const width = given ?? screen.width;
  const u = snapUnit(want);
  const n = shelfStuds(block, Math.floor((width - space.page * 2) / u - SIDE));
  const left = space.page + SIDE * u;
  return (
    <Shelf u={u} width={width}>
      <Glow kind="s" category={block.category} n={n} u={u} on={on} style={{ left: left - 4 * u, top: (SHELF_TOP - 2.969) * u }} />
      <View style={{ paddingHorizontal: space.page, paddingTop: SHELF_TOP * u }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('block.a11yListen', { title: block.title ?? '' })} onPress={onPress} disabled={!onPress} style={{ alignSelf: 'flex-start', marginLeft: SIDE * u }}>
          <GlassBlock category={block.category} cover={block.design?.coverUrl} n={n} u={u} on={on} />
        </Pressable>
        <View style={{ paddingTop: SHELF_LABEL * u }}>{children}</View>
      </View>
    </Shelf>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'flex-start' },
  title: { color: colors.text, fontSize: 16, lineHeight: 22, fontWeight: '500', letterSpacing: -0.2 },
  meta: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  fact: { color: colors.faint, fontSize: 14, lineHeight: 21 },
  note: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 6 },
  watch: { minHeight: 36, justifyContent: 'center', alignSelf: 'flex-start' },
  watchText: { color: colors.primaryText, fontSize: 14, lineHeight: 20 },
  // 좁은 휴대폰·긴 영어: 자리가 모자라면 아이콘 셋이 함께 아랫줄로 (왼쪽 끝은 글자와 맞춤)
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', minHeight: 44 },
  icons: { flexDirection: 'row', marginHorizontal: -6 },
  icon: { width: 28, height: 40, alignItems: 'center', justifyContent: 'center' },
  sampleAdd: { alignSelf: 'flex-start', marginTop: 10, borderBottomWidth: 1, borderBottomColor: colors.underline },
  sampleAddText: { color: colors.primaryText, fontSize: 15, lineHeight: 21 },
});
