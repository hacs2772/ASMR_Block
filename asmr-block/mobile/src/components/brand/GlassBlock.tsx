import { memo, useState, type ReactNode } from 'react';
import { Animated, Image, PixelRatio, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { glassOf, lightOf, photoOf, studsOf, type GlassCategory } from '@/lib/glass';
import { colors } from '@/theme';
import { glassImages, glowImages, photoImages, type GlowKind, type Strip } from './glassImages';
import { useLight, type Light } from './light';

const MAX_PANES = 12;
/** 가운데 이음 조각 하나 = 8칸 */
const TILE = 8;

/** 한 칸 크기(u)를 화면 화소에 딱 맞게: 이어 붙인 자리가 안 보임 */
export const snapUnit = (u: number) => PixelRatio.roundToNearestPixel(u);

/** 왼쪽 끝 + 가운데 이음 조각 + 오른쪽 끝. pad = 블록 바깥으로 더 그리는 칸 (블록 1, 번지는 빛 4). from~to 칸 밖의 조각은 그리지 않음 */
const Strips = memo(function Strips({ set, n, u, pad, height, tint, from = 0, to = Infinity }: {
  set: Strip; n: number; u: number; pad: number; height: number; tint?: string; from?: number; to?: number;
}) {
  const end = pad + 2;
  const common = { resizeMode: 'stretch', fadeDuration: 0, tintColor: tint } as const;
  if (n <= 3) {
    return <Image {...common} source={n === 1 ? set.n1 : n === 2 ? set.n2 : set.n3} style={{ width: (n + pad * 2) * u, height }} />;
  }
  const tiles: number[] = [];
  for (let k = 0; k * TILE < n - 4; k += 1) if ((k + 1) * TILE + 2 > from && k * TILE + 2 < to) tiles.push(k);
  return (
    <>
      {from < 3 && <Image {...common} source={set.l} style={[styles.piece, { left: 0, width: end * u, height }]} />}
      {tiles.length > 0 && (
        <View style={[styles.piece, styles.clip, { left: end * u, width: (n - 4) * u, height }]}>
          {tiles.map((k) => <Image key={k} {...common} source={set.s} style={[styles.piece, { left: k * TILE * u, width: TILE * u, height }]} />)}
        </View>
      )}
      {to > n - 3 && <Image {...common} source={set.r} style={[styles.piece, { left: (n + pad - 2) * u, width: end * u, height }]} />}
    </>
  );
});

type BlockProps = {
  /** 분류를 아직 안 고른 블록(올리기 미리보기)은 빈 유리 */
  category?: GlassCategory;
  /** 크리에이터가 올린 사진. 없으면 소리에 어울리는 기본 사진 */
  cover?: string | null;
  /** 몇 칸인지. 안 주면 seconds × repeat로 (1분 = 한 칸) */
  n?: number;
  seconds?: number;
  /** 이어진 같은 블록: 유리 하나에 사진을 되풀이 */
  repeat?: number;
  /** 돌기 한 칸 (snapUnit으로 맞춘 값) */
  u: number;
  on?: Light;
  /** 아주 긴 블록에서 화면에 보이는 칸만 그릴 때 (블록 왼쪽에서 몇 칸째부터 몇 칸째까지) */
  from?: number;
  to?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  testID?: string;
};

/**
 * 유리 블록: 진짜 사진이 든 유리 블록 하나 (웹 components/brand/GlassBlock.jsx와 같은 모양).
 * 앞면은 네모(n칸 × 1.851칸), 깊이는 왼쪽 위로. 꺼진 그림 위에 켜진 그림을 on(0~1)만큼 얹음
 */
export const GlassBlock = memo(function GlassBlock({ category, cover, n: studs, seconds, repeat = 1, u, on = 0, from, to, style, children, testID }: BlockProps) {
  const n = studs ?? studsOf((seconds ?? 0) * repeat);
  const light = useLight(on);
  // 한 번도 안 켜진 블록은 켜진 그림을 불러오지 않음
  const [lit, setLit] = useState(false);
  if (!lit && (typeof on !== 'number' || on > 0)) setLit(true);
  const set = glassImages[glassOf(category)];
  const panes = Math.min(repeat, MAX_PANES);
  const photo = cover ? { uri: cover } : category ? photoImages[photoOf(category)] : null;
  const layer = { left: -u, top: -0.9 * u, width: (n + 2) * u, height: 3 * u };
  return (
    <View style={[{ width: n * u, height: 1.851 * u }, style]} testID={testID}>
      <View style={[styles.window, { left: 0.165 * u, right: 0.165 * u, top: 0.155 * u, bottom: 0.125 * u, gap: Math.max(1, 0.045 * u) }]}>
        {photo ? Array.from({ length: panes }, (_, k) => (
          <View key={k} style={styles.pane}><Image source={photo} resizeMode="cover" fadeDuration={0} style={styles.photo} /></View>
        )) : null}
        <Animated.View style={[StyleSheet.absoluteFill, styles.dim, { opacity: light.interpolate({ inputRange: [0, 1], outputRange: [0.46, 0] }) }]} />
      </View>
      <View style={[styles.piece, styles.noTouch, layer]}><Strips set={set.off} n={n} u={u} pad={1} height={3 * u} from={from} to={to} /></View>
      {lit && (
        <Animated.View style={[styles.piece, styles.noTouch, layer, { opacity: light }]}><Strips set={set.on} n={n} u={u} pad={1} height={3 * u} from={from} to={to} /></Animated.View>
      )}
      {children}
    </View>
  );
});

/** 켜진 블록이 벽과 나무에 번지는 빛 (선반 s · 판 첫째 줄 b · 판 바깥 e · 둘째 줄 u). 자리는 부르는 쪽이 정함 */
export const Glow = memo(function Glow({ kind, category, n, u, on = 0, from, to, style }: {
  kind: GlowKind; category?: GlassCategory; n: number; u: number; on?: Light; from?: number; to?: number; style?: StyleProp<ViewStyle>;
}) {
  const light = useLight(on);
  const [lit, setLit] = useState(false);
  if (!lit && (typeof on !== 'number' || on > 0)) setLit(true);
  if (!lit) return null;
  const height = (kind === 's' ? 5.95 : 6.55) * u;
  return (
    <Animated.View style={[styles.piece, styles.noTouch, { width: (n + 8) * u, height, opacity: light }, style]}>
      <Strips set={glowImages[kind]} n={n} u={u} pad={4} height={height} tint={lightOf(category)} from={from} to={to} />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  piece: { position: 'absolute' },
  clip: { overflow: 'hidden' },
  noTouch: { pointerEvents: 'none' },
  window: { position: 'absolute', flexDirection: 'row', overflow: 'hidden', backgroundColor: colors.glassInside },
  pane: { flex: 1, minWidth: 0, overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },
  dim: { backgroundColor: colors.glassDim, pointerEvents: 'none' },
});
