import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, ScrollView, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import { Text } from '@/components/AppText';
import { usePreviewClock } from '@/audio/useMixPreview';
import { BENCH_HEIGHT, BenchGlow, BenchPlate, FadeEdge, ROW_BOTTOM } from '@/components/brand/Bench';
import { GlassBlock } from '@/components/brand/GlassBlock';
import { NATIVE, useFlicker, type Light } from '@/components/brand/light';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { formatDuration } from '@/lib/format';
import { lightOf } from '@/lib/glass';
import { boardLayout, soundBadge, studAtTime, timeOfStud, useEditor, type MainItem, type MixItem, type Place, type RowKey } from '@/store/editor';
import { colors, glow, space } from '@/theme';
import { board, dragHandlers, EDGE, FACE, useBoardScroll, useDrag, useDropPop } from './drag';
import { useTranslation } from 'react-i18next';

/** 나무판 높이(칸): 두 줄 + 위쪽 여유 + 아래 탁자 조금 */
export const BOARD_HEIGHT = 7.2;
const LONG_PRESS_MS = 200;
/** 끄는 블록이 들어갈 자리 */
const SLOT = '__slot';
/** 마지막 블록 뒤에 비워 두는 칸 · 보이는 칸을 몇 칸마다 다시 셀지 */
const ROOM = 4;
const STEP = 6;
/** 고르지 않은 블록의 밝기 */
const REST = 0.42;

type RowPlace = Place & { row: 0 | 1 };
const withRow = (list: Place[], row: 0 | 1) => list.map((b): [string, RowPlace] => [b.key, { ...b, row }]);
const placesOf = (main: MainItem[], mix: MixItem[]) => {
  const l = boardLayout(main, mix);
  return { places: new Map([...withRow(l.main, 0), ...withRow(l.mix, 1)]), studs: l.studs };
};

/**
 * 조합 만들기의 나무판: 첫째 줄은 돌기에 빈틈없이 끼우고, 그 블록들 위 돌기에 둘째 줄을 얹음 (웹 editor/Board.jsx와 같은 규칙).
 * 끄는 동안 다른 블록은 미끄러져 자리를 비켜 줌. 끄는 블록 요소는 없애지 않고 투명하게만 (없애면 끌기가 끊김).
 * 아주 긴 조합도 보이는 칸만 그림. 블록 길이 = 소리 길이 (1분 = 돌기 한 칸)
 */
export function Board({ u, width }: { u: number; width: number }) {
  const { t } = useTranslation();
  const main = useEditor((s) => s.main.items);
  const mix = useEditor((s) => s.mix.items);
  const mixTarget = useEditor((s) => s.mixTarget);
  const setMixTarget = useEditor((s) => s.setMixTarget);
  const added = useEditor((s) => s.added);
  const source = useDrag((s) => s.source);
  const preview = useDrag((s) => s.preview);
  const playing = usePreviewClock((s) => s.lit !== null);
  const flicker = useFlicker(playing, 1);
  const viewportRef = useRef<ComponentRef<typeof View>>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [page, setPage] = useState(0);
  const dragKey = source && source.kind !== 'new' ? source.key : null;

  const still = useMemo(() => placesOf(main, mix), [main, mix]);
  const { places, studs } = useMemo(() => {
    if (!source) return still;
    const first = main.filter((i) => i.key !== dragKey);
    const second = mix.filter((i) => i.key !== dragKey);
    if (preview?.row === 'main') first.splice(preview.index, 0, { key: SLOT, block: source.block });
    if (preview?.row === 'mix') second.push({ key: SLOT, block: source.block, start: preview.start });
    return placesOf(first, second);
  }, [still, main, mix, source, preview, dragKey]);
  const slot = places.get(SLOT);
  const empty = main.length === 0 && mix.length === 0;
  // 끄는 동안 판이 짧아지면 화면이 튀므로 원래 길이보다 줄이지 않음
  const total = Math.max(width, (EDGE + Math.max(studs, still.studs) + ROOM) * u);
  const height = BOARD_HEIGHT * u;

  const measure = useCallback(() => {
    viewportRef.current?.measureInWindow((x, y, w, h) => { board.viewport = { x, y, width: w, height: h }; });
  }, []);
  useLayoutEffect(() => { board.u = u; board.length = total; }, [u, total]);
  useEffect(() => {
    board.measure = measure;
    board.scrollTo = (x, animated = false) => scrollRef.current?.scrollTo({ x, animated });
    board.scrollX = 0;
    useBoardScroll.setState({ x: 0 });
  }, [measure]);

  const from = page * STEP - EDGE - 2;
  const to = page * STEP - EDGE + Math.ceil(width / u) + STEP + 2;
  const blocks = [...main.map((item) => ({ item, row: 'main' as const })), ...mix.map((item) => ({ item, row: 'mix' as const }))]
    .flatMap(({ item, row }) => {
      const place = places.get(item.key) ?? slot ?? still.places.get(item.key);
      return place && (item.key === dragKey || (place.x < to && place.x + place.n > from)) ? [{ item, row, place }] : [];
    });

  return (
    <View ref={viewportRef} style={{ width, height, overflow: 'hidden' }} collapsable={false} onLayout={measure} testID="board">
      <ScrollView ref={scrollRef} horizontal showsHorizontalScrollIndicator={false} scrollEnabled={!source && total > width} scrollEventThrottle={16}
        onScroll={(e) => {
          board.scrollX = e.nativeEvent.contentOffset.x;
          useBoardScroll.setState({ x: board.scrollX });
          setPage(Math.max(0, Math.floor(board.scrollX / (STEP * u))));
        }}>
        <View style={{ width: total, height }}>
          <View style={[styles.floor, { height: BENCH_HEIGHT * u }]}>
            <BenchPlate u={u} s={EDGE} from={from} to={to} />
            {/* 블록 위 빈 곳: 누르면 "여기에 얹기" (끌기가 어려운 사람도 둘째 줄을 쌓을 수 있게) */}
            {main.length > 0 && (
              <Pressable accessibilityRole="button" accessibilityLabel={t('board.airHint')} testID="lane"
                onPress={(e) => { const at = timeOfStud(main, board.studAt(e.nativeEvent.pageX) - 0.5); setMixTarget(mixTarget === at ? null : at); }}
                style={[styles.air, { left: EDGE * u, bottom: 3.6 * u, height: 2.6 * u }]} />
            )}
            {empty && !slot && <Slot x={0} n={8} row={0} u={u}><Text style={styles.emptyText}>{t('board.empty')}</Text></Slot>}
            {slot && <Slot x={slot.x} n={slot.n} row={slot.row} u={u} />}
            {mixTarget !== null && !source && (
              <Slot x={Math.round(studAtTime(main, mixTarget))} n={1} row={1} u={u} front><Bubble text={t('board.insertAt', { time: formatDuration(mixTarget) })} up={6} /></Slot>
            )}
            {blocks.map(({ item, row, place }) => (
              <BoardBlock key={item.key} row={row} item={item} x={place.x} n={place.n} at={place.row} u={u} moving={item.key === dragKey} fresh={item.key === added}
                flicker={flicker} from={from - place.x - 1} to={to - place.x + 1} />
            ))}
            <Playhead u={u} width={width} />
          </View>
        </View>
      </ScrollView>
      <FadeEdge side="top" size={1.8 * u} />
      {total > width * 1.5 && <Overview u={u} width={width} />}
    </View>
  );
}

/** 놓일 자리: 불빛이 살짝 도는 빈 칸. front = 옆 블록보다 앞에 (시간 글씨가 가려지지 않게) */
function Slot({ x, n, row, u, front, children }: { x: number; n: number; row: 0 | 1; u: number; front?: boolean; children?: ReactNode }) {
  return (
    <View style={[styles.slot, front && { zIndex: 8000 }, { left: (EDGE + x) * u, bottom: ROW_BOTTOM[row] * u, width: n * u, height: FACE * u, borderRadius: Math.max(2, 0.06 * u) }]} testID="drop-slot">{children}</View>
  );
}

/** 블록 위 작은 시간 글씨 (블록이 좁아도 한 줄로) */
export function Bubble({ text, up }: { text: string; up: number }) {
  return <View style={[styles.bubbleBox, { marginBottom: up }]}><Text style={styles.bubble} numberOfLines={1}>{text}</Text></View>;
}

/**
 * 블록이 자리를 옮길 때 미끄러지듯 (FLIP: 새 자리에 그리고, 옛 자리만큼 밀어 둔 뒤 0으로 스르륵).
 * 새로 끼운 블록은 위에서 딸깍 내려앉고, 방금 놓은 블록은 살짝 튀어 오름
 */
function useBlockMotion(itemKey: string, left: number, fresh: boolean, still: boolean) {
  const before = useRef(left);
  const calm = useReduceMotion();
  const [slide] = useState(() => new Animated.Value(0));
  const [enter] = useState(() => new Animated.Value(fresh ? 0 : 1));
  const [pop] = useState(() => new Animated.Value(0));
  const popNonce = useDropPop((s) => (s.key === itemKey ? s.nonce : 0));
  const popped = useRef(popNonce);

  useLayoutEffect(() => {
    const dx = before.current - left;
    before.current = left;
    if (dx === 0) return;
    if (still || calm) { slide.setValue(0); return; }
    slide.setValue(dx);
    Animated.spring(slide, { toValue: 0, speed: 24, bounciness: 5, useNativeDriver: NATIVE }).start();
  }, [left, slide, still, calm]);

  useEffect(() => {
    if (fresh) Animated.spring(enter, { toValue: 1, speed: calm ? 100 : 16, bounciness: calm ? 0 : 9, useNativeDriver: NATIVE }).start();
    // 처음 끼울 때 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (popNonce === popped.current || calm) return;
    popped.current = popNonce;
    pop.setValue(1);
    Animated.spring(pop, { toValue: 0, speed: 18, bounciness: 14, useNativeDriver: NATIVE }).start();
  }, [popNonce, pop, calm]);

  return {
    slide,
    style: {
      opacity: enter,
      transform: [
        { translateX: slide },
        { translateY: Animated.add(enter.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }), pop.interpolate({ inputRange: [0, 1], outputRange: [0, -8] })) },
      ],
    },
  };
}

/** 나무판 위 블록: 누르면 고르기, 꾹 눌러서 끌면 옮기기 (블록함으로 끌면 빼기). 전체 듣기 중에는 지금 들리는 블록에만 불 */
const BoardBlock = memo(function BoardBlock({ row, item, x, n, at, u, moving, fresh, flicker, from, to }: {
  row: RowKey; item: MainItem | MixItem; x: number; n: number; at: 0 | 1; u: number; moving: boolean; fresh: boolean; flicker: Light; from: number; to: number;
}) {
  const { t } = useTranslation();
  const { block } = item;
  const selected = useEditor((s) => s.selected?.key === item.key);
  const select = useEditor((s) => s.select);
  const sounding = usePreviewClock((s) => (s.lit === null ? null : s.lit.includes(item.key)));
  const motion = useBlockMotion(item.key, x * u, fresh, moving);
  const badge = soundBadge(item);
  const on: Light = moving ? 0 : sounding === null ? (selected ? 1 : REST) : sounding ? flicker : 0.05;

  const tap = useTapGesture({ runOnJS: true, onActivate: () => select(selected ? null : { row, key: item.key }) });
  const pan = usePanGesture({
    runOnJS: true,
    activateAfterLongPress: LONG_PRESS_MS,
    onActivate: (e) => dragHandlers.onStart({ kind: row, key: item.key, block }, e.absoluteX, e.absoluteY, e.x, e.y),
    onUpdate: (e) => dragHandlers.onMove(e.absoluteX, e.absoluteY),
    onDeactivate: (e) => dragHandlers.onEnd(e.canceled),
    onFinalize: () => { if (useDrag.getState().source) dragHandlers.onEnd(true); },
  });
  const gesture = useCompetingGestures(pan, tap);

  return (
    <>
      <Animated.View style={[styles.glow, { transform: [{ translateX: motion.slide }] }]}>
        <BenchGlow category={block.category} x={x} n={n} row={at} u={u} s={EDGE} on={on} from={from - 3} to={to + 3} />
      </Animated.View>
      <GestureDetector gesture={gesture}>
        <View collapsable={false} testID={`brick-${row}-${block.id}`} accessible accessibilityRole="button" accessibilityState={{ selected }}
          accessibilityLabel={`${row === 'main' ? t('board.mainRow') : t('board.layerRow')} ${block.title}${block.owned ? '' : t('board.notOwned')}`}
          style={[styles.block, { left: (EDGE + x) * u, bottom: ROW_BOTTOM[at] * u, width: n * u, height: FACE * u, zIndex: 2000 + 1000 * at - x, opacity: moving ? 0 : block.owned ? 1 : 0.55 }]}>
          <Animated.View style={motion.style}>
            <GlassBlock category={block.category} cover={block.design?.coverUrl} n={n} u={u} on={on} from={from} to={to} />
          </Animated.View>
          {badge ? (
            <View style={styles.badge} accessibilityLabel={t('blockSound.badgeA11y', { badge })} testID="sound-badge">
              <Text style={styles.badgeText} numberOfLines={1}>{badge}</Text>
            </View>
          ) : null}
        </View>
      </GestureDetector>
    </>
  );
});

/** 전체 듣기 불빛 줄 (이것만 다시 그려서 블록들은 그대로) + 화면 밖으로 나가면 판을 따라 넘김 */
function Playhead({ u, width }: { u: number; width: number }) {
  const t = usePreviewClock((s) => s.t);
  const items = useEditor((s) => s.main.items);
  const calm = useReduceMotion();
  const [value] = useState(() => new Animated.Value(0));
  const shown = useRef<number | null>(null);
  const x = t === null ? null : (EDGE + studAtTime(items, t)) * u;
  useEffect(() => {
    if (x === null || shown.current === null || Math.abs(x - shown.current) > u) value.setValue(x ?? 0);
    else Animated.timing(value, { toValue: x, duration: 250, easing: Easing.linear, useNativeDriver: NATIVE }).start();
    shown.current = x;
    if (x === null) return;
    const at = x - board.scrollX;
    if (at > width * 0.85 || at < 0) board.scrollTo(Math.max(0, x - width * 0.25), !calm);
  }, [x, u, width, value, calm]);
  if (t === null) return null;
  return (
    <Animated.View style={[styles.head, { bottom: 1.45 * u, height: 5 * u, transform: [{ translateX: value }] }]} testID="playhead">
      <View style={styles.headTime}><Text style={styles.bubble}>{formatDuration(t)}</Text></View>
    </Animated.View>
  );
}

/** 전체 보기 줄: 한 바퀴 전체를 가는 빛깔 줄로, 밝은 곳 = 지금 보이는 부분. 누르거나 밀면 그쪽으로 (화면보다 훨씬 긴 조합에만) */
function Overview({ u, width }: { u: number; width: number }) {
  const { t } = useTranslation();
  const main = useEditor((s) => s.main.items);
  const mix = useEditor((s) => s.mix.items);
  const scrollX = useBoardScroll((s) => s.x);
  const inner = width - space.page * 2;
  const { bars, studs } = useMemo(() => {
    const l = boardLayout(main, mix);
    // 이어진 같은 색은 한 조각으로 (긴 조합도 가볍게)
    const list: { x: number; n: number; color: string }[] = [];
    l.main.forEach((b, i) => {
      const color = lightOf(main[i].block.category);
      const last = list[list.length - 1];
      if (last?.color === color) last.n += b.n;
      else list.push({ x: b.x, n: b.n, color });
    });
    return { bars: list, studs: Math.max(1, l.studs) };
  }, [main, mix]);
  const px = inner / studs;
  const left = Math.max(0, Math.min(inner - 12, (scrollX / u) * px));
  const seen = Math.max(12, Math.min(inner - left, ((width / u) - EDGE) * px));
  const go = (x: number) => board.scrollTo(Math.max(0, (x / px + EDGE) * u - width / 2));
  const pan = usePanGesture({ runOnJS: true, minDistance: 0, onBegin: (e) => go(e.x), onUpdate: (e) => go(e.x) });
  const row = bars.map((b) => <View key={b.x} style={[styles.bar, { left: b.x * px, width: Math.max(1, b.n * px - 1), backgroundColor: b.color }]} />);
  return (
    <GestureDetector gesture={pan}>
      <View style={styles.overview} collapsable={false} testID="minimap" accessible accessibilityRole="adjustable" accessibilityLabel={t('board.overview')}
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((left / Math.max(1, inner - seen)) * 100)}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => board.scrollTo(Math.max(0, scrollX + (e.nativeEvent.actionName === 'increment' ? 1 : -1) * width * 0.8), true)}>
        <View style={[styles.strip, { opacity: 0.26 }]}>{row}</View>
        <View style={[styles.strip, styles.seen, { left, width: seen }]}><View style={{ position: 'absolute', left: -left, width: inner, top: 0, bottom: 0 }}>{row}</View></View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  floor: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  air: { position: 'absolute', right: 0, zIndex: 1 },
  glow: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 0, pointerEvents: 'none' },
  block: { position: 'absolute' },
  slot: { position: 'absolute', zIndex: 2, borderWidth: 1.5, borderColor: colors.slotLine, backgroundColor: colors.slotFill, pointerEvents: 'none', justifyContent: 'center' },
  emptyText: { color: colors.muted, fontSize: 15, lineHeight: 21, paddingHorizontal: 14 },
  bubbleBox: { position: 'absolute', bottom: '100%', left: 0, width: 170, flexDirection: 'row', pointerEvents: 'none' },
  bubble: { color: colors.head, fontSize: 14, lineHeight: 20, fontVariant: ['tabular-nums'], textShadowColor: colors.black, textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
  badge: { position: 'absolute', top: 5, right: 5, paddingHorizontal: 5, borderRadius: 4, backgroundColor: colors.shade, pointerEvents: 'none' },
  badgeText: { color: colors.text, fontSize: 11, lineHeight: 17, fontWeight: '600', fontVariant: ['tabular-nums'] },
  head: { position: 'absolute', left: -1, width: 2, zIndex: 9000, borderRadius: 1, backgroundColor: colors.head, boxShadow: glow.head, pointerEvents: 'none' },
  headTime: { position: 'absolute', left: 9, top: -2, width: 80 },
  overview: { position: 'absolute', left: space.page, right: space.page, bottom: 0, height: 34, justifyContent: 'center' },
  strip: { position: 'absolute', left: 0, right: 0, height: 4 },
  seen: { right: undefined, overflow: 'hidden' },
  bar: { position: 'absolute', top: 0, height: 4, borderRadius: 1 },
});
