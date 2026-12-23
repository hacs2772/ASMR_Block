import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Animated, Easing, Image, ScrollView, StyleSheet, View, type AccessibilityActionEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import { BENCH_HEIGHT, benchRows, BenchScene, categoryOfItem, FadeEdge, type BenchCombo } from '@/components/brand/Bench';
import { snapUnit } from '@/components/brand/GlassBlock';
import { lampGlowImage, lampImage } from '@/components/brand/glassImages';
import { NATIVE, useFlicker, useLight, type Light } from '@/components/brand/light';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { formatDuration } from '@/lib/format';
import { comboLayout, lightOf, studAt, timeAtStud, type GlassCategory, type Placed } from '@/lib/glass';
import { colors, glow } from '@/theme';
import { useTranslation } from 'react-i18next';

/** 첫 돌기 앞에 비우는 칸 */
const EDGE = 1.15;
/** 보이는 칸을 몇 칸마다 다시 셀지 (넘길 때마다 다시 그리지 않게) */
const STEP = 6;
const holds = (b: Placed<unknown>, t: number) => t >= b.start && t < b.start + b.length;

type Props = {
  combo: BenchCombo;
  width: number;
  height: number;
  /** 지금 몇 초째인지 · 한 바퀴 몇 초인지 */
  position: number;
  duration: number;
  playing: boolean;
  /** 들을 수 있는지 (완성본이 있거나 휴대폰에 저장함) */
  ready: boolean;
  /** 완성본을 만드는 중이면 0~100: 왼쪽 블록부터 차례로 켜짐 */
  progress: number | null;
  onSeek: (seconds: number) => void;
};

/**
 * 플레이어의 밤 협탁: 지금 들리는 블록에만 불이 켜지고, 가는 불빛이 지금 위치를 따라감. 뒤에는 꺼진 버섯 전등.
 * 블록을 누르면 그 시간으로, 옆으로 끌면 판이 넘어감 (긴 조합은 재생 위치를 저절로 따라감). 웹 ListenBench와 같은 규칙
 */
export function PlayerBench({ combo, width, height, position, duration, playing, ready, progress, onSeek }: Props) {
  const { t } = useTranslation();
  const calm = useReduceMotion();
  const layout = useMemo(() => { const { main, mix } = benchRows(combo); return comboLayout(main, mix); }, [combo]);
  const u = snapUnit(Math.min(40, Math.max(28, width / 11.8)));
  const seen = Math.ceil(width / u);
  const total = Math.max(width, (EDGE + layout.studs + 2) * u);

  // 지금 들리는 블록 ("0-2 1-0" = 첫째 줄 셋째, 둘째 줄 첫째). 바뀔 때만 블록을 다시 그림
  const last = layout.main[layout.main.length - 1];
  const loop = Math.max(1, last ? last.start + last.length : duration);
  const at = position % loop;
  const started = ready && (playing || position > 0);
  const lit = started ? [layout.main, layout.mix].flatMap((list, row) => list.flatMap((b, i) => (holds(b, at) ? [`${row}-${i}`] : []))).join(' ') : '';
  const flicker = useFlicker(playing, 1);
  const others = started ? (playing ? 0.05 : 0.2) : 0.4;
  const built = progress === null ? null : Math.round((progress / 100) * layout.studs * 2) / 2;
  const on = useCallback((row: 0 | 1, i: number): Light => {
    if (built !== null) {
      const b = (row ? layout.mix : layout.main)[i];
      return Math.min(0.85, Math.max(0.04, (built - b.x) / b.n));
    }
    return lit.split(' ').includes(`${row}-${i}`) ? flicker : others;
  }, [built, layout, lit, flicker, others]);

  // 긴 판: 보이는 칸만 그림
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const touched = useRef(0); // 손으로 넘긴 시각 (잠깐은 따라가지 않음)
  const [page, setPage] = useState(0);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = e.nativeEvent.contentOffset.x;
    setPage(Math.max(0, Math.floor(offset.current / (STEP * u))));
  };
  const headX = (EDGE + studAt(layout.main, at)) * u;
  useEffect(() => {
    if (!started || Date.now() - touched.current < 5000) return;
    const x = headX - offset.current;
    if (x > width * 0.8 || x < 0) scroller.current?.scrollTo({ x: Math.max(0, headX - width * 0.3), animated: !calm });
  }, [headX, started, width, calm]);
  const hold = () => { touched.current = Date.now(); };

  const seek = (seconds: number) => onSeek(Math.min(Math.max(0, duration - 0.5), Math.max(0, seconds)));
  const tap = useTapGesture({ runOnJS: true, enabled: ready, onActivate: (e) => seek(timeAtStud(layout.main, e.x / u - EDGE)) });
  const onAction = (e: AccessibilityActionEvent) => seek(position + (e.nativeEvent.actionName === 'increment' ? 10 : -10));

  const from = page * STEP - EDGE - 2;
  const to = page * STEP - EDGE + seen + STEP + 2;
  const [firstLit] = lit.split(' ');
  const lamp = firstLit ? (firstLit[0] === '1' ? layout.mix : layout.main)[Number(firstLit.slice(2))] : null;
  const lampAt = lampPlace(Math.round(width / u - EDGE - 2.7), layout.mix);
  const near = lamp && lampAt !== null ? Math.max(0, 1 - Math.max(0, Math.abs(lamp.x + lamp.n / 2 - lampAt) - lamp.n / 2) / 11) : 0;
  return (
    <View style={{ width, height, overflow: 'hidden' }}>
      <ScrollView ref={scroller} horizontal scrollEnabled={total > width} showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={32}
        onScrollBeginDrag={hold} onMomentumScrollEnd={hold} style={StyleSheet.absoluteFill} contentContainerStyle={{ width: total, height }}>
        <GestureDetector gesture={tap}>
          <View style={{ width: total, height }} collapsable={false} testID="timeline-art" accessible={ready} accessibilityRole={ready ? 'adjustable' : undefined}
            accessibilityLabel={t('player.artA11y')}
            aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(position)} aria-valuetext={formatDuration(position)}
            accessibilityActions={ready ? [{ name: 'increment' }, { name: 'decrement' }] : undefined} onAccessibilityAction={onAction}>
            <View style={[styles.floor, { height: BENCH_HEIGHT * u }]}>
              <BenchScene layout={layout} u={u} s={EDGE} from={from} to={to} on={on}
                between={lampAt !== null && page * STEP < seen + 4 ? <Lamp u={u} x={EDGE + lampAt} category={lamp ? categoryOfItem(lamp.item) : null} on={lamp ? flicker : 0} near={near} /> : null} />
              {started && <Playhead x={headX} u={u} />}
            </View>
          </View>
        </GestureDetector>
      </ScrollView>
      <FadeEdge side="right" size={width * 0.14} />
    </View>
  );
}

/**
 * 전등이 설 돌기 자리 (전등 그림이 나무판 돌기에 맞춰 잘려 있어서 칸에 맞춤): 첫 화면 오른쪽부터 왼쪽으로 찾음.
 * 둘째 줄 블록이 기둥을 가리면 갓만 공중에 뜬 것처럼 보여서, 기둥이 보이는 자리가 없으면 세우지 않음
 */
function lampPlace(right: number, mix: Placed<unknown>[]): number | null {
  for (let x = right; x >= 3; x -= 1) {
    if (!mix.some((b) => b.x < x + 0.9 && b.x + b.n > x - 0.3)) return x;
  }
  return null;
}

/** 판 뒤에 서 있는 꺼진 버섯 전등: 켜진 블록의 빛이 갓 아래와 기둥에 어림 */
function Lamp({ u, x, category, on, near }: { u: number; x: number; category: GlassCategory; on: Light; near: number }) {
  const light = useLight(on);
  const place = { position: 'absolute', left: (x - 3.1) * u, bottom: 2 * u, width: 6.2 * u, height: 6.9 * u, pointerEvents: 'none' } as const;
  return (
    <View style={place}>
      <Image source={lampImage} resizeMode="stretch" fadeDuration={0} style={styles.fill} />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: near > 0 ? Animated.multiply(light, near * 0.8) : 0 }]}>
        <Image source={lampGlowImage} resizeMode="stretch" fadeDuration={0} tintColor={lightOf(category)} style={styles.fill} />
      </Animated.View>
    </View>
  );
}

/** 지금 위치의 가는 불빛 (0.5초마다 오는 재생 위치 사이를 부드럽게 이음) */
function Playhead({ x, u }: { x: number; u: number }) {
  const [value] = useState(() => new Animated.Value(x));
  const shown = useRef(x);
  useEffect(() => {
    const far = Math.abs(x - shown.current) > u;
    shown.current = x;
    const move = Animated.timing(value, { toValue: x, duration: far ? 220 : 500, easing: far ? Easing.out(Easing.quad) : Easing.linear, useNativeDriver: NATIVE });
    move.start();
    return () => move.stop();
  }, [x, u, value]);
  return <Animated.View style={[styles.head, { bottom: 1.45 * u, height: 4.6 * u, transform: [{ translateX: value }] }]} testID="player-playhead" />;
}

const styles = StyleSheet.create({
  floor: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  fill: { width: '100%', height: '100%' },
  head: { position: 'absolute', left: -1, width: 2, borderRadius: 1, backgroundColor: colors.head, boxShadow: glow.head, pointerEvents: 'none' },
});
