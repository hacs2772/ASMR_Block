import { LinearGradient } from 'expo-linear-gradient';
import { memo, useMemo, type ReactNode } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Category } from '@/api/types';
import { comboLayout, type ComboLayout, type GlassCategory, type Placed, type RowItem } from '@/lib/glass';
import { colors } from '@/theme';
import { GlassBlock, Glow, snapUnit } from './GlassBlock';
import { benchImage, benchStartImage } from './glassImages';
import type { Light } from './light';

/** 나무판에 놓을 블록 하나: 조합 상세의 블록이든 목록 미리보기(preview) 블록이든 */
export type BenchItem = RowItem & {
  category?: Category | null;
  design?: { coverUrl: string | null } | null;
  code?: string | null;
  groupCode?: string | null;
  color?: string | null;
  coverUrl?: string | null;
};
/** 나무판 그림에 필요한 것만 (목록 요약의 preview · 재생 중인 것 · 휴대폰에 저장한 것) */
export type BenchArt = { main: BenchItem[]; mix: BenchItem[] };
export type BenchRow = BenchItem[] | { items: BenchItem[] } | null | undefined;
export type BenchCombo = { main?: BenchRow; mix?: BenchRow; preview?: BenchArt | null } | null | undefined;

const rowOf = (row: BenchRow): BenchItem[] => (Array.isArray(row) ? row : row?.items ?? []);
/** 조합 상세(main.items)·목록 요약(preview.main)·재생 중인 것(art) 어느 쪽이든 → 두 줄 */
export function benchRows(combo: BenchCombo) {
  const source = combo?.preview ?? combo;
  return { main: rowOf(source?.main), mix: rowOf(source?.mix) };
}
const slim = (item: BenchItem): BenchItem => ({
  code: item.category?.code ?? item.code, groupCode: item.category?.groupCode ?? item.groupCode, color: item.category?.color ?? item.color,
  coverUrl: coverOfItem(item), duration: item.duration, repeat: item.repeat, startSeconds: item.startSeconds,
});
/** 조합 → 저장해 두기 좋은 작은 그림 정보 */
export function artOf(combo: BenchCombo): BenchArt {
  const { main, mix } = benchRows(combo);
  return { main: main.map(slim), mix: mix.map(slim) };
}
export const categoryOfItem = (item: BenchItem): GlassCategory => (item.category !== undefined ? item.category : { code: item.code, groupCode: item.groupCode, color: item.color });
export const coverOfItem = (item: BenchItem) => item.design?.coverUrl ?? item.coverUrl ?? null;

/** 첫째 줄·둘째 줄 블록 바닥이 판 아래에서 몇 칸 위인지 */
export const ROW_BOTTOM = [1.73, 1.73 + 1.871] as const;
/** 나무판 그림 전체 높이(칸). 판 높이(h)가 더 낮으면 위쪽 벽이 잘림 */
export const BENCH_HEIGHT = 8.95;

/** 벽 + 나무판. s = 첫 돌기 앞에 비우는 칸, from~to = 보이는 칸 (긴 판은 보이는 조각만) */
export const BenchPlate = memo(function BenchPlate({ u, s, from = -99, to }: { u: number; s: number; from?: number; to: number }) {
  const height = BENCH_HEIGHT * u;
  const first = Math.max(0, Math.floor((from - 4) / 16));
  const tiles: number[] = [];
  for (let k = first; 4 + k * 16 < to; k += 1) tiles.push(k);
  return (
    <View style={[StyleSheet.absoluteFill, styles.noTouch]}>
      {from < 5 && <Image source={benchStartImage} resizeMode="stretch" fadeDuration={0} style={[styles.plate, { left: (s - 2) * u, width: 6 * u, height }]} />}
      {tiles.map((k) => (
        <Image key={k} source={benchImage} resizeMode="stretch" fadeDuration={0} style={[styles.plate, { left: (s + 4 + k * 16) * u, width: 16 * u, height }]} />
      ))}
    </View>
  );
});

/** 켜진 블록이 판에 번지는 빛. 판 왼쪽 끝 가까운 블록은 판 위 빛과 판 바깥 빛을 판 끝에서 나눔 */
export function BenchGlow({ category, x, n, row, u, s, on, from, to }: {
  category: GlassCategory; x: number; n: number; row: 0 | 1; u: number; s: number; on: Light;
  /** 아주 긴 블록에서 보이는 칸만 (블록 왼쪽에서 몇 칸째부터 몇 칸째까지) */
  from?: number; to?: number;
}) {
  if (row || x >= 4) return <Glow kind={row ? 'u' : 'b'} category={category} n={n} u={u} on={on} from={from} to={to} style={{ left: (s + x - 4) * u, bottom: 0 }} />;
  return (
    <>
      <View style={[styles.cut, styles.noTouch, { left: s * u, right: 0 }]}><Glow kind="b" category={category} n={n} u={u} on={on} from={from} to={to} style={{ left: (x - 4) * u, bottom: 0 }} /></View>
      <View style={[styles.cut, styles.noTouch, { left: 0, width: s * u }]}><Glow kind="e" category={category} n={n} u={u} on={on} from={from} to={to} style={{ left: (s + x - 4) * u, bottom: 0 }} /></View>
    </>
  );
}

/** 판 + 번지는 빛 + 블록. from~to 칸만 그림 (긴 조합도 보이는 만큼만). between = 빛과 블록 사이에 놓을 것 (판 뒤에 서 있는 전등) */
export function BenchScene({ layout, u, s, from = -99, to, on, glow = true, between }: {
  layout: ComboLayout<BenchItem>; u: number; s: number; from?: number; to: number; on: Light | ((row: 0 | 1, index: number) => Light); glow?: boolean; between?: ReactNode;
}) {
  const light = (row: 0 | 1, i: number): Light => (typeof on === 'function' ? on(row, i) : on);
  const rows = ([[layout.main, 0], [layout.mix, 1]] as [Placed<BenchItem>[], 0 | 1][])
    .map(([list, row]) => list.map((b, i) => ({ ...b, i, row })).filter((b) => b.x < to && b.x + b.n > from));
  return (
    <>
      <BenchPlate u={u} s={s} from={from} to={to} />
      {glow && rows.flat().map((b) => <BenchGlow key={`g${b.row}-${b.i}`} category={categoryOfItem(b.item)} x={b.x} n={b.n} row={b.row} u={u} s={s} on={light(b.row, b.i)}
        from={from - b.x - 4} to={to - b.x + 4} />)}
      {between}
      {/* 옆 블록의 옆면은 왼쪽 블록에 가려지고, 둘째 줄은 첫째 줄보다 앞 → 오른쪽 블록부터 그림 */}
      {rows.map((list) => [...list].reverse().map((b) => (
        <GlassBlock key={`${b.row}-${b.i}`} category={categoryOfItem(b.item)} cover={coverOfItem(b.item)} n={b.n} repeat={b.item.repeat ?? 1} u={u}
          on={light(b.row, b.i)} from={from - b.x - 1} to={to - b.x + 1} style={{ position: 'absolute', left: (s + b.x) * u, bottom: ROW_BOTTOM[b.row] * u }} />
      )))}
    </>
  );
}

/** 판을 낮게 잘라 쓸 때 위쪽 벽이 바탕 어둠으로 이어지게 (BenchScene의 between에: 빛보다 앞, 블록보다 뒤) */
export const BenchSky = ({ u, height }: { u: number; height: number }) => <FadeEdge side="top" size={1.8 * u} style={{ top: BENCH_HEIGHT * u - height }} />;

/** 목록의 작은 그림: 판 앞부분만 (아래쪽 나무를 조금 잘라서 두 줄도 들어가게) */
export function BenchThumb({ combo, u: want = 12, width = 116, height = 66, on = 0.6, style }: {
  combo: BenchCombo; u?: number; width?: number; height?: number; on?: Light; style?: StyleProp<ViewStyle>;
}) {
  const u = snapUnit(want);
  const cut = 0.62;
  return (
    <View style={[styles.thumb, { width, height }, style]}>
      <Bench combo={combo} u={u} s={0.9} h={height / u + cut} width={width} on={on} fade={false} melt={false} style={{ position: 'absolute', left: 0, bottom: -cut * u }} />
    </View>
  );
}

type BenchProps = {
  combo?: BenchCombo;
  layout?: ComboLayout<BenchItem>;
  /** 돌기 한 칸 */
  u: number;
  s?: number;
  /** 높이(칸). 안 주면 줄 수에 맞게 */
  h?: number;
  /** 보이는 폭 (이만큼만 그림) */
  width: number;
  /** 켜진 정도: 모두 같게, 또는 블록마다 */
  on?: Light | ((row: 0 | 1, index: number) => Light);
  glow?: boolean;
  /** 오른쪽 끝을 어둠으로 (바탕색으로 이어짐) */
  fade?: boolean;
  /** 위쪽 벽이 잘린 자리를 어둠으로 (테두리 있는 그림 안에 넣을 때는 끔) */
  melt?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

/** 나무판 위에 끼운 조합 한 장 (보기만): 첫째 줄 위 돌기에 둘째 줄이 얹힘. 판은 오른쪽으로 이어지고 넘치면 잘림 */
export const Bench = memo(function Bench({ combo, layout: given, u: want, s = 2, h, width, on = 0.45, glow = true, fade = true, melt = true, style, children }: BenchProps) {
  const made = useMemo(() => { const { main, mix } = benchRows(combo); return comboLayout(main, mix); }, [combo]);
  const layout = given ?? made;
  const u = snapUnit(want);
  const height = (h ?? (layout.mix.length ? 6.7 : 4.85)) * u;
  return (
    <View style={[{ width, height }, styles.bench, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.floor, { height: BENCH_HEIGHT * u }]}>
        <BenchScene layout={layout} u={u} s={s} to={Math.ceil(width / u) - s} on={on} glow={glow} between={melt && height < BENCH_HEIGHT * u ? <BenchSky u={u} height={height} /> : null} />
      </View>
      {fade && <FadeEdge side="right" size={Math.min(width * 0.22, 5 * u)} />}
      {children}
    </View>
  );
});

/** 그림 한쪽 끝을 바탕 어둠으로 스르르 (color = 이어질 바탕색) */
export function FadeEdge({ side, size, color = colors.bg, style }: { side: 'left' | 'right' | 'top' | 'bottom'; size: number; color?: string; style?: StyleProp<ViewStyle> }) {
  const flat = side === 'left' || side === 'right';
  const place = flat ? { top: 0, bottom: 0, width: size, [side]: 0 } : { left: 0, right: 0, height: size, [side]: 0 };
  const clear = `${color}00`;
  const dark = side === 'left' || side === 'top';
  return (
    <LinearGradient colors={dark ? [color, clear] : [clear, color]} start={{ x: 0, y: 0 }} end={flat ? { x: 1, y: 0 } : { x: 0, y: 1 }}
      style={[styles.edge, place, style]} />
  );
}

const styles = StyleSheet.create({
  bench: { overflow: 'hidden' },
  thumb: { overflow: 'hidden', borderRadius: 8, backgroundColor: colors.plate },
  floor: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  plate: { position: 'absolute', bottom: 0 },
  cut: { position: 'absolute', top: 0, bottom: 0, overflow: 'hidden' },
  edge: { position: 'absolute', pointerEvents: 'none' },
  noTouch: { pointerEvents: 'none' },
});
