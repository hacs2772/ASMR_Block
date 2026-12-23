import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, useWindowDimensions, View } from 'react-native';
import type { TingleTestItem } from '@/api/types';
import { Bench, BENCH_HEIGHT, BenchScene, BenchSky, type BenchItem } from '@/components/brand/Bench';
import { snapUnit } from '@/components/brand/GlassBlock';
import { NATIVE, useFlicker, type Light } from '@/components/brand/light';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import type { ComboLayout } from '@/lib/glass';
import { SCORE, type Answers } from '@/lib/tingleTest';
import { space } from '@/theme';

/** 블록 하나 = 돌기 세 칸, 사이 한 칸 */
const LENGTH = 3;
const PITCH = 4;
const HEIGHT = 5.6;
const LIT: Record<number, number> = { [SCORE.YES]: 0.85, [SCORE.OKAY]: 0.3, [SCORE.NO]: 0.03 };
const benchItem = (it: TingleTestItem): BenchItem => ({
  category: it.block?.category ?? { id: 0, name: it.name, color: it.color, groupCode: it.code }, design: it.block?.design, duration: LENGTH * 60,
} as BenchItem);

/**
 * 팅글 찾기의 나무판: 트리거마다 블록 하나가 한 줄로. 듣는 블록이 가운데로 오며 켜지고, 팅글이 온 블록은 켜진 채로 남음.
 * step = -1이면 처음 화면(왼쪽부터 은은하게). 웹 components/tingle/TestBench.jsx와 같음
 */
export function TestBench({ items, step, answers, playing }: { items: TingleTestItem[]; step: number; answers: Answers; playing: boolean }) {
  const { width } = useWindowDimensions();
  const calm = useReduceMotion();
  const u = snapUnit(36);
  // 가운데 자리를 돌기 칸 수로 → 멈추면 언제나 돌기에 딱 맞음. lead = 판 왼쪽 끝이 화면 밖에 있도록 앞에 비우는 칸
  const middle = Math.max(1, Math.round(width / 2 / u - LENGTH / 2));
  const lead = middle + 6;
  const shiftOf = (at: number) => -(at < 0 ? lead - 1 : lead + at * PITCH - middle) * u;
  const target = shiftOf(step);
  const [x] = useState(() => new Animated.Value(target));
  const shown = useRef(target);
  useEffect(() => {
    if (shown.current === target) return;
    shown.current = target;
    if (calm) x.setValue(target);
    else Animated.timing(x, { toValue: target, duration: 700, easing: Easing.inOut(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [target, calm, x]);

  const layout = useMemo<ComboLayout<BenchItem>>(() => ({
    main: items.map((it, i) => ({ item: benchItem(it), x: lead + i * PITCH, n: LENGTH, start: 0, length: 0 })), mix: [], studs: lead + items.length * PITCH,
  }), [items, lead]);
  const flicker = useFlicker(playing, 0.5);
  const on = (_row: 0 | 1, i: number): Light => (step < 0 ? 0.42 : i === step ? flicker : LIT[answers[items[i].code]] ?? 0.1);
  const span = Math.ceil(width / u);
  return (
    <View style={{ height: HEIGHT * u, overflow: 'hidden' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Animated.View style={{ position: 'absolute', left: 0, bottom: 0, width: (layout.studs + span) * u, height: BENCH_HEIGHT * u, transform: [{ translateX: x }] }}>
        <BenchScene layout={layout} u={u} s={0} to={layout.studs + span} on={on} between={<BenchSky u={u} height={HEIGHT * u} />} />
      </Animated.View>
    </View>
  );
}

/** 결과: 팅글이 온 블록끼리 딸깍 붙어서 한 줄 (첫째가 가장 길게), 왼쪽부터 불이 켜짐 */
export function ResultBench({ items }: { items: TingleTestItem[] }) {
  const { width } = useWindowDimensions();
  const calm = useReduceMotion();
  const layout = useMemo<ComboLayout<BenchItem>>(() => {
    const lengths = [5, 4, 3].slice(0, items.length);
    const upTo = (i: number) => lengths.slice(0, i).reduce((sum, n) => sum + n, 0);
    return { main: items.map((it, i) => ({ item: benchItem(it), x: upTo(i), n: lengths[i], start: 0, length: 0 })), mix: [], studs: upTo(items.length) };
  }, [items]);
  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (calm) { turn.setValue(1); return undefined; }
    const run = Animated.timing(turn, { toValue: 1, duration: 1300, delay: 200, easing: Easing.linear, useNativeDriver: NATIVE });
    run.start();
    return () => run.stop();
  }, [turn, calm]);
  const lights = useMemo(() => [0, 1, 2].map((i) => turn.interpolate({ inputRange: [0, i * 0.3, i * 0.3 + 0.3, 1.01], outputRange: [0.04, 0.04, 0.9, 0.9] })), [turn]);
  const side = 1.1;
  const u = Math.min(42, (width - space.page) / (layout.studs + side));
  return <Bench layout={layout} u={u} s={side} h={HEIGHT} width={width} on={(_row, i) => lights[i]} fade={false} />;
}
