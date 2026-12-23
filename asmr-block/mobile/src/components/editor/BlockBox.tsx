import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, ScrollView, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { libraryApi } from '@/api/endpoints';
import type { Block } from '@/api/types';
import { REST_LIGHT } from '@/audio/usePreview';
import { Text } from '@/components/AppText';
import { BlockLoader } from '@/components/BlockLoader';
import { GlassBlock, snapUnit } from '@/components/brand/GlassBlock';
import { Button, Chip, ChipRow, LitDot, TextButton } from '@/components/ui';
import { formatDuration, formatMinutes } from '@/lib/format';
import { studsOf } from '@/lib/glass';
import { groupLabel } from '@/lib/labels';
import { boxSnapPoints, snapBoxHeight, toggleBoxHeight } from '@/lib/motion';
import { editorBlockOf, mainLayout, useEditor } from '@/store/editor';
import { colors, space } from '@/theme';
import { board, dragHandlers, EDGE, useDrag } from './drag';
import { useTranslation } from 'react-i18next';

const MIN_BOX = 160;
/** 블록함 블록의 돌기 한 칸(px) · 블록 왼쪽 옆면이 앞면보다 튀어나온 만큼 (이름을 옆면에 맞춤) */
const TRAY_U = snapUnit(20);
const SIDE = 0.46 * TRAY_U;
const GAP = 20;

/**
 * 블록함 높이 조절: 위쪽 손잡이를 위아래로 끌거나, 누르거나, "크게" 버튼으로.
 * 작게 · 중간 · 크게 세 단계에 딱 맞춰 멈춤
 */
function useBoxHeight(onSettled: () => void) {
  const { height: screenH } = useWindowDimensions();
  const points = useMemo(() => boxSnapPoints(screenH), [screenH]);
  const [height] = useState(() => new Animated.Value(points[0]));
  const current = useRef(points[0]);
  const startH = useRef(points[0]);
  const [large, setLarge] = useState(false);

  const animateTo = useCallback((target: number) => {
    current.current = target;
    const bigger = target > points[0] + 8;
    setLarge(bigger);
    Animated.spring(height, { toValue: target, speed: 18, bounciness: 3, useNativeDriver: false }).start(() => {
      onSettled();
      if (bigger) board.revealBoard();
    });
  }, [height, points, onSettled]);

  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 4,
    onBegin: () => { startH.current = current.current; },
    onUpdate: (e) => {
      const h = Math.max(MIN_BOX, Math.min(points[2] + 40, startH.current - e.translationY));
      current.current = h;
      height.setValue(h);
    },
    onDeactivate: (e) => animateTo(snapBoxHeight(current.current, e.velocityY, points)),
  });
  const tap = useTapGesture({ runOnJS: true, onActivate: () => animateTo(toggleBoxHeight(current.current, points)) });
  const handleGesture = useCompetingGestures(pan, tap);
  const toggle = () => animateTo(toggleBoxHeight(current.current, points));
  return { height, large, handleGesture, toggle };
}

/**
 * 내 블록함 (블록 상점에서 담은 블록만): 누르면 첫째 줄 끝에 딸깍, 꾹 눌러 끌면 원하는 자리에.
 * 나무판 블록을 여기로 끌어오면 빼기
 */
export function BlockBox() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const library = useQuery({ queryKey: ['library'], queryFn: libraryApi.mine });
  const [groupId, setGroupId] = useState<number | null>(null);
  const mixTarget = useEditor((s) => s.mixTarget);
  const setMixTarget = useEditor((s) => s.setMixTarget);
  const dragging = useDrag((s) => s.source !== null && s.source.kind !== 'new');
  const dropHere = useDrag((s) => s.preview?.row === 'box');
  const boxRef = useRef<ComponentRef<typeof View>>(null);

  const measureBox = useCallback(() => {
    boxRef.current?.measureInWindow((x, y, width) => { board.box = { x, y, width }; });
  }, []);
  // 나무판 블록을 여기로 끌면 빼기 → 위치를 기록해 둠
  useEffect(() => { board.measureBox = measureBox; }, [measureBox]);
  const box = useBoxHeight(measureBox);

  // 담은 블록의 트리거 묶음만 칩으로
  const mine = library.data;
  const groups = useMemo(() => {
    const map = new Map<number, { id: number; name: string; color: string }>();
    for (const { category: c } of mine ?? []) if (c) map.set(c.parentId ?? c.id, { id: c.parentId ?? c.id, name: groupLabel(c), color: c.color });
    return [...map.values()];
  }, [mine]);
  const blocks = (mine ?? []).filter((b) => groupId === null || (b.category?.parentId ?? b.category?.id) === groupId);

  return (
    <Animated.View style={[styles.box, { height: box.height }]}>
      <View ref={boxRef} collapsable={false} onLayout={measureBox} style={{ flex: 1 }} testID="block-box">
        {/* 손잡이: 위아래로 끌어서 크기 조절, 누르면 작게 ↔ 크게 */}
        <GestureDetector gesture={box.handleGesture}>
          <View collapsable={false} style={styles.handleArea} accessible accessibilityRole="button" accessibilityLabel={t('shelf.sizeA11y')} testID="box-handle">
            <View style={styles.handle} />
          </View>
        </GestureDetector>
        <View style={styles.head}>
          {mixTarget !== null ? (
            <>
              <LitDot />
              <Text style={[styles.title, { color: colors.primaryText, flex: 1 }]} numberOfLines={1}>{t('shelf.forLayer', { time: formatDuration(mixTarget) })}</Text>
              <TextButton title={t('common.cancel')} onPress={() => setMixTarget(null)} />
            </>
          ) : (
            <>
              <Text style={[styles.title, { marginRight: 'auto' }]} accessibilityRole="header">{t('shelf.title')}</Text>
              <TextButton title={box.large ? t('shelf.small') : t('shelf.large')} accessibilityLabel={box.large ? t('shelf.smaller') : t('shelf.larger')} color={colors.muted}
                onPress={box.toggle} testID="box-size" />
              <TextButton title={t('shelf.more')} onPress={() => router.push('/explore')} role="link" testID="go-shop" />
            </>
          )}
        </View>

        {library.isLoading ? <BlockLoader size="small" style={{ marginTop: space.lg }} /> : !mine?.length ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{t('shelf.emptyTitle')}</Text>
            <Text style={styles.emptyText}>{t('shelf.emptyBody')}</Text>
            <Button title={t('shelf.goShop')} variant="secondary" onPress={() => router.push('/explore')} style={{ alignSelf: 'flex-start', marginTop: 12 }} testID="empty-go-shop" />
          </View>
        ) : (
          <>
            {groups.length > 1 && (
              <ChipRow style={{ marginTop: 2 }}>
                <Chip small label={t('shelf.all')} active={groupId === null} onPress={() => setGroupId(null)} />
                {groups.map((g) => <Chip key={g.id} small label={g.name} color={g.color} active={groupId === g.id} onPress={() => setGroupId(g.id)} />)}
              </ChipRow>
            )}
            <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.tiles, { paddingBottom: insets.bottom + 24 }]} scrollEnabled={!dragging} showsVerticalScrollIndicator={false}>
              {blocks.map((b) => <Tile key={b.id} block={b} />)}
            </ScrollView>
          </>
        )}

        {dragging && (
          <View style={styles.drop}>
            {dropHere && <LitDot size={7} />}
            <Text style={[styles.dropText, dropHere && { color: colors.text }]}>{t('shelf.dropToRemove')}</Text>
          </View>
        )}
      </View>
    </Animated.View>
  );
}

/** 방금 끼운 블록이 보이게 판을 넘김 (판이 그만큼 길어진 다음에) */
const showEnd = () => setTimeout(() => {
  const placed = mainLayout(useEditor.getState().main.items);
  const last = placed[placed.length - 1];
  const { width } = board.viewport;
  if (!last || !width) return;
  const end = (EDGE + last.x + last.n) * board.u;
  if (end > board.scrollX + width - 24 || end < board.scrollX) board.scrollTo(Math.max(0, end - width * 0.8), true);
}, 60);

/** 블록함 블록: 누르면 끼우기(얹을 자리를 골라 뒀으면 그 자리에), 꾹 눌러 끌면 원하는 곳에 */
function Tile({ block }: { block: Block }) {
  const { t } = useTranslation();
  const { width: screen } = useWindowDimensions();
  const [down, setDown] = useState(false);
  const room = screen - space.page * 2;
  const n = Math.min(studsOf(block.duration), Math.floor((room - SIDE) / TRAY_U));
  // 짧은 블록은 화면 폭을 똑같이 나눈 칸에 (이름이 되도록 한 줄로)
  const columns = Math.floor((room + GAP) / (92 + GAP));
  const cell = Math.floor((room - GAP * (columns - 1)) / columns);

  const add = () => {
    const editor = useEditor.getState();
    if (editor.mixTarget !== null) editor.addMix(editorBlockOf(block), editor.mixTarget);
    else {
      editor.addMain(editorBlockOf(block));
      showEnd();
    }
  };
  const tap = useTapGesture({ runOnJS: true, onBegin: () => setDown(true), onActivate: add, onFinalize: () => setDown(false) });
  const pan = usePanGesture({
    runOnJS: true,
    activateAfterLongPress: 200,
    onActivate: (e) => dragHandlers.onStart({ kind: 'new', block: editorBlockOf(block) }, e.absoluteX, e.absoluteY, e.x, e.y),
    onUpdate: (e) => dragHandlers.onMove(e.absoluteX, e.absoluteY),
    onDeactivate: (e) => dragHandlers.onEnd(e.canceled),
    onFinalize: () => { if (useDrag.getState().source) dragHandlers.onEnd(true); },
  });
  const gesture = useCompetingGestures(pan, tap);

  return (
    <GestureDetector gesture={gesture}>
      <View style={{ width: Math.max(n * TRAY_U + SIDE, cell), paddingLeft: SIDE }} collapsable={false} accessible accessibilityRole="button"
        accessibilityLabel={t('shelf.insert', { title: `${block.title} ${formatMinutes(block.duration)}` })} testID={`tile-${block.id}`}>
        <GlassBlock category={block.category} cover={block.design?.coverUrl} n={n} u={TRAY_U} on={down ? 0.9 : REST_LIGHT} />
        <Text style={styles.tileName} numberOfLines={2}>{block.title}</Text>
        <Text style={styles.tileTime}>{formatMinutes(block.duration)}</Text>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.border, overflow: 'hidden' },
  handleArea: { alignItems: 'center', paddingTop: 9, paddingBottom: 3 },
  handle: { width: 38, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong },
  head: { flexDirection: 'row', alignItems: 'center', gap: 18, paddingHorizontal: space.page, minHeight: 44 },
  title: { color: colors.text, fontSize: 16, lineHeight: 22, fontWeight: '500', flexShrink: 1 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 28, paddingHorizontal: space.page, paddingTop: 30 },
  tileName: { color: colors.muted, fontSize: 14, lineHeight: 19, marginTop: 10, marginLeft: -SIDE },
  tileTime: { color: colors.faint, fontSize: 13, lineHeight: 18, marginLeft: -SIDE },
  empty: { paddingHorizontal: space.page, paddingTop: 6 },
  emptyTitle: { color: colors.text, fontSize: 16, lineHeight: 22 },
  emptyText: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 4 },
  drop: {
    position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12,
    backgroundColor: colors.veil, pointerEvents: 'none',
  },
  dropText: { color: colors.muted, fontSize: 17, lineHeight: 24 },
});
