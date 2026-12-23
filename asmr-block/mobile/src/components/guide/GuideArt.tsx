import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/AppText';
import { Bench, FadeEdge, ROW_BOTTOM, type BenchCombo } from '@/components/brand/Bench';
import { GlassBlock, Glow, snapUnit } from '@/components/brand/GlassBlock';
import { roomLampImage, roomNightImage } from '@/components/brand/glassImages';
import { NATIVE } from '@/components/brand/light';
import { Shelf, SHELF_LABEL, SHELF_TOP } from '@/components/brand/Shelf';
import { LitDot } from '@/components/ui';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import type { GuideArtKind } from '@/lib/guide';
import { colors, display, glow } from '@/theme';

/**
 * 사용법 창 위의 움직이는 그림: 진짜 화면과 같은 선반·나무판 위에서 손가락이 하는 일 (4초마다 되풀이, 웹 GuideArt.jsx와 같은 장면).
 * 45%쯤에 일이 끝난 뒤 92%까지 그대로. "동작 줄이기"를 켠 사람에게는 끝난 모습으로 멈춰 있음
 */
export const ART_H = 240;
const U = snapUnit(32);
const REST = 0.3;
const TURN_MS = 4000;
const DONE = 0.82;

function useTurn() {
  const [p] = useState(() => new Animated.Value(0));
  const calm = useReduceMotion();
  useEffect(() => {
    if (calm) {
      p.setValue(DONE);
      return undefined;
    }
    p.setValue(0);
    const loop = Animated.loop(Animated.timing(p, { toValue: 1, duration: TURN_MS, easing: Easing.linear, useNativeDriver: NATIVE }));
    loop.start();
    return () => loop.stop();
  }, [p, calm]);
  return p;
}

/** 한 바퀴(0~1)의 이 때 이 값. 값이 바뀌는 동안은 부드럽게 출발하고 멈춤 */
function at(p: Animated.Value, when: number[], values: number[]) {
  const xs: number[] = [];
  const ys: number[] = [];
  when.forEach((x, i) => {
    xs.push(x);
    ys.push(values[i]);
    if (i + 1 >= when.length || values[i + 1] === values[i]) return;
    for (const [far, done] of [[0.25, 0.1], [0.5, 0.5], [0.75, 0.9]]) {
      xs.push(x + (when[i + 1] - x) * far);
      ys.push(values[i] + (values[i + 1] - values[i]) * done);
    }
  });
  return p.interpolate({ inputRange: xs, outputRange: ys });
}

const litAt = (p: Animated.Value) => at(p, [0, 0.38, 0.5, 0.92, 1], [REST, REST, 1, 1, REST]);
const lateAt = (p: Animated.Value) => at(p, [0, 0.5, 0.62, 0.92, 1], [0, 0, 1, 1, 0]);

/** 톡: 다가와서 누르고 사라짐 */
function Tap({ p, style }: { p: Animated.Value; style: ViewStyle }) {
  const [v] = useState(() => ({
    opacity: at(p, [0, 0.14, 0.46, 0.58, 1], [0, 1, 1, 0, 0]),
    x: at(p, [0, 0.14, 0.32, 1], [60, 60, 0, 0]),
    y: at(p, [0, 0.14, 0.32, 1], [40, 40, 0, 0]),
    scale: at(p, [0, 0.32, 0.38, 0.46, 1], [1, 1, 0.76, 1, 1]),
  }));
  return <Animated.View style={[styles.finger, style, { opacity: v.opacity, transform: [{ translateX: v.x }, { translateY: v.y }, { scale: v.scale }] }]} />;
}

function Frame({ children, style, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID: string }) {
  return <View style={[styles.art, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden testID={testID}>{children}</View>;
}

const SHELF_BLOCKS = [{ code: 'tap.tapping', n: 3 }, { code: 'rain.rain', n: 4 }, { code: 'crinkle.leaf', n: 3 }].map((b, i) => ({ ...b, x: 40 + i * 168 }));

/** 상점 선반에서 "담기"를 누르면 불이 켜지고 블록함으로 */
function CollectArt({ width }: { width: number }) {
  const { t } = useTranslation();
  const p = useTurn();
  const [v] = useState(() => ({
    lit: litAt(p),
    before: at(p, [0, 0.38, 0.42, 0.94, 1], [1, 1, 0, 0, 1]),
    after: at(p, [0, 0.42, 0.5, 0.9, 0.96, 1], [0, 0, 1, 1, 0, 0]),
  }));
  return (
    <Frame testID="guide-art-collect">
      <Shelf u={U} width={width} style={{ marginTop: -46, height: ART_H + 46 }}>
        {SHELF_BLOCKS.map((b, i) => (
          <Glow key={b.code} kind="s" category={{ code: b.code }} n={b.n} u={U} on={i ? REST : v.lit} style={{ left: b.x - 4 * U, top: (SHELF_TOP - 2.969) * U }} />
        ))}
        {[...SHELF_BLOCKS].reverse().map((b) => (
          <GlassBlock key={b.code} category={{ code: b.code }} n={b.n} u={U} on={b.x === 40 ? v.lit : REST} style={{ position: 'absolute', left: b.x, top: SHELF_TOP * U }} />
        ))}
        {SHELF_BLOCKS.map((b, i) => (
          <View key={b.code} style={[styles.label, { left: b.x - 0.4 * U }]}>
            <Text style={styles.name}>{t(`cat.${b.code.replace('.', '__')}`)}</Text>
            <Animated.View style={[styles.add, i === 0 && { opacity: v.before }]}><Text style={styles.addText}>{t('guideArt.add')}</Text></Animated.View>
            {i === 0 ? <Animated.View style={[styles.inBox, { opacity: v.after }]}><Text style={styles.inBoxText}>{t('guideArt.inBox')}</Text></Animated.View> : null}
          </View>
        ))}
      </Shelf>
      <Tap p={p} style={{ left: 46, top: 184 }} />
    </Frame>
  );
}

const DRAG_COMBO: BenchCombo = { main: [{ code: 'rain.rain', duration: 180 }, { code: 'crinkle.leaf', duration: 120 }], mix: [] };
const DRAG_FROM = { x: -2.9 * U, y: 3.35 * U };

/** 블록함의 블록을 꾹 눌러 나무판으로: 돌기에 딸깍 */
function DragArt({ width }: { width: number }) {
  const { t } = useTranslation();
  const p = useTurn();
  const [v] = useState(() => ({
    lit: litAt(p),
    opacity: at(p, [0, 0.06, 0.92, 1], [0, 1, 1, 0]),
    x: at(p, [0, 0.22, 0.42, 1], [DRAG_FROM.x, DRAG_FROM.x, 0, 0]),
    y: at(p, [0, 0.18, 0.22, 0.42, 0.47, 0.51, 1], [DRAG_FROM.y, DRAG_FROM.y, DRAG_FROM.y - 6, -12, 2, 0, 0]),
    hold: at(p, [0, 0.06, 0.16, 0.46, 0.54, 1], [0, 0, 1, 1, 0, 0]),
    holdSize: at(p, [0, 0.06, 0.16, 0.46, 0.54, 1], [1.5, 1.5, 1, 1, 1.4, 1.4]),
  }));
  return (
    <Frame testID="guide-art-drag">
      <Bench combo={DRAG_COMBO} u={U} s={1.25} h={4.7} width={width} on={REST} fade={false} melt={false} />
      <FadeEdge side="top" size={1.8 * U} color={colors.plate} />
      {/* 블록함의 블록은 몇 번이고 다시 쓸 수 있어서 끌고 나도 그 자리에 남음 */}
      <GlassBlock category={{ code: 'tap.tapping' }} n={3} u={U} style={{ position: 'absolute', left: 6.25 * U + DRAG_FROM.x, top: 1.119 * U + DRAG_FROM.y, opacity: 0.45 }} />
      <Text style={styles.boxName}>{t('guideArt.myBlocks')}</Text>
      {/* 끌리는 블록: 놓일 자리(셋째)에 그려 두고, 블록함 자리에서 옮겨 옴 */}
      <Animated.View style={{ position: 'absolute', left: 6.25 * U, top: 1.119 * U, opacity: v.opacity, transform: [{ translateX: v.x }, { translateY: v.y }] }}>
        <GlassBlock category={{ code: 'tap.tapping' }} n={3} u={U} on={v.lit} />
        <Animated.View style={[styles.finger, { left: 34, top: 20, opacity: v.hold, transform: [{ scale: v.holdSize }] }]} />
      </Animated.View>
    </Frame>
  );
}

const TIMES = ['m30', 'h1', 'h3', 'h8'];
const FIRST = 0;
const PICK = TIMES.length - 1;

/** 얼마나 들을까요? 고르기 → 저장 → 완성본 만드는 중 */
function TimeArt() {
  const { t } = useTranslation();
  const p = useTurn();
  const [v] = useState(() => ({
    picked: at(p, [0, 0.26, 0.34, 0.92, 1], [0, 0, 1, 1, 0]),
    press: at(p, [0, 0.42, 0.47, 0.53, 1], [1, 1, 0.94, 1, 1]),
    fill: at(p, [0, 0.5, 0.9, 1], [0, 0, 1, 1]),
    fillOpacity: at(p, [0, 0.97, 1], [1, 1, 0]),
    late: lateAt(p),
  }));
  // 불빛 점이 "30분" 아래에서 "8시간" 아래로 (글자 폭은 언어마다 달라서 재서 씀)
  const [centers, setCenters] = useState<Record<number, number>>({});
  const from = centers[FIRST];
  const to = centers[PICK];
  return (
    <Frame style={styles.time} testID="guide-art-time">
      <Text style={styles.howLong}>{t('guideArt.howLong')}</Text>
      <View style={styles.times}>
        {TIMES.map((k, i) => (
          <View key={k} onLayout={(e) => { const { x, width } = e.nativeEvent.layout; setCenters((c) => ({ ...c, [i]: x + width / 2 })); }}>
            <Text style={styles.timeWord}>{t(`guideArt.${k}`)}</Text>
            {i === PICK ? <Animated.View style={[StyleSheet.absoluteFill, { opacity: v.picked }]}><Text style={[styles.timeWord, { color: colors.text }]}>{t(`guideArt.${k}`)}</Text></Animated.View> : null}
          </View>
        ))}
        {from !== undefined && to !== undefined ? (
          <Animated.View key={`${from}-${to}`} style={[styles.timeDot, { transform: [{ translateX: at(p, [0, 0.2, 0.34, 0.92, 1], [from, from, to, to, from]) }] }]}><LitDot /></Animated.View>
        ) : null}
      </View>
      <View style={styles.saveRow}>
        <Animated.View style={[styles.save, { transform: [{ scale: v.press }] }]}><Text style={styles.saveText}>{t('guideArt.save')}</Text></Animated.View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={styles.bar}><Animated.View style={[styles.barOn, { opacity: v.fillOpacity, transform: [{ scaleX: v.fill }] }]} /></View>
          <Animated.View style={{ opacity: v.late, marginTop: 8 }}><Text style={styles.building}>{t('guideArt.building')}</Text></Animated.View>
        </View>
      </View>
    </Frame>
  );
}

/** 불을 끄면 블록이 켜지고, 정한 시간이 되면 스르르 꺼짐 */
function SleepArt() {
  const { t } = useTranslation();
  const p = useTurn();
  const [v] = useState(() => ({
    lamp: at(p, [0, 0.18, 0.26, 0.94, 1], [1, 1, 0, 0, 1]),
    dark: at(p, [0, 0.46, 0.84, 0.94, 1], [0, 0, 0.88, 0.88, 0]),
    late: lateAt(p),
  }));
  return (
    <Frame testID="guide-art-sleep">
      <Image source={roomNightImage} resizeMode="cover" fadeDuration={0} style={styles.photo} />
      <Animated.Image source={roomLampImage} resizeMode="cover" fadeDuration={0} style={[styles.photo, { opacity: v.lamp }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, opacity: v.dark }]} />
      <Animated.View style={[styles.fades, { opacity: v.late }]}><Text style={styles.word}>{t('guideArt.fades')}</Text></Animated.View>
    </Frame>
  );
}

const EDIT_COMBO: BenchCombo = { main: [{ code: 'tap.tapping', duration: 180 }, { code: 'crinkle.leaf', duration: 180 }, { code: 'whisper.whisper', duration: 240 }], mix: [] };

/** 쌓은 블록을 누르면 복제·빼기, 위에 얹으면 레이어드(둘째 줄) */
function EditArt({ width }: { width: number }) {
  const { t } = useTranslation();
  const p = useTurn();
  const [v] = useState(() => {
    const lit = litAt(p);
    return {
      on: (_row: 0 | 1, i: number) => (i === 1 ? lit : REST),
      bubble: at(p, [0, 0.38, 0.44, 0.58, 0.64, 1], [0, 0, 1, 1, 0, 0]),
      bubbleY: at(p, [0, 0.38, 0.44, 1], [6, 6, 0, 0]),
      layer: at(p, [0, 0.58, 0.7, 0.92, 1], [0, 0, 1, 1, 0]),
      layerX: at(p, [0, 0.58, 0.7, 1], [26, 26, 0, 0]),
      layerY: at(p, [0, 0.58, 0.7, 0.74, 1], [-26, -26, -8, 0, 0]),
      word: at(p, [0, 0.68, 0.76, 0.92, 1], [0, 0, 1, 1, 0]),
    };
  });
  return (
    <Frame testID="guide-art-edit">
      <Bench combo={EDIT_COMBO} u={U} s={1.25} h={7.3} width={width} on={v.on} fade={false} melt={false} />
      <FadeEdge side="top" size={1.8 * U} color={colors.plate} />
      <Animated.View style={{ position: 'absolute', left: 6.25 * U, top: (7.3 - ROW_BOTTOM[1] - 1.851) * U, opacity: v.layer, transform: [{ translateX: v.layerX }, { translateY: v.layerY }] }}>
        <GlassBlock category={{ code: 'rain.rain' }} n={3} u={U} on={0.85} />
      </Animated.View>
      <Tap p={p} style={{ left: 5.75 * U - 14, top: 136 }} />
      <Animated.View style={[styles.bubble, { opacity: v.bubble, transform: [{ translateY: v.bubbleY }] }]}><Text style={styles.word}>{t('guideArt.copyRemove')}</Text></Animated.View>
      <Animated.View style={[styles.layered, { opacity: v.word }]}><Text style={[styles.word, { textAlign: 'right' }]}>{t('guideArt.layered')}</Text></Animated.View>
    </Frame>
  );
}

const ARTS: Record<GuideArtKind, (props: { width: number }) => ReactNode> = { collect: CollectArt, drag: DragArt, time: TimeArt, sleep: SleepArt, edit: EditArt };

export function GuideArt({ kind, width }: { kind: GuideArtKind; width: number }) {
  const Art = ARTS[kind];
  return Art ? <Art width={width} /> : null;
}

const styles = StyleSheet.create({
  art: { height: ART_H, overflow: 'hidden', backgroundColor: colors.plate },
  finger: {
    position: 'absolute', width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: colors.knobOn, backgroundColor: colors.litLine, boxShadow: glow.grip,
  },
  label: { position: 'absolute', top: (SHELF_TOP + 1.851 + SHELF_LABEL) * U, width: 156 },
  name: { color: colors.text, fontSize: 15, lineHeight: 21 },
  add: { alignSelf: 'flex-start', marginTop: 4, borderBottomWidth: 1, borderBottomColor: colors.underline },
  addText: { color: colors.primaryText, fontSize: 14, lineHeight: 20 },
  inBox: { position: 'absolute', left: 0, top: 25 },
  inBoxText: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  boxName: { position: 'absolute', left: 1.25 * U, bottom: 12, color: colors.faint, fontSize: 13, lineHeight: 18 },
  time: { justifyContent: 'center', paddingHorizontal: 30 },
  howLong: display(22),
  times: { flexDirection: 'row', alignSelf: 'flex-start', gap: 26, marginTop: 10, paddingBottom: 18 },
  timeWord: { color: colors.muted, fontSize: 16, lineHeight: 22 },
  timeDot: { position: 'absolute', left: -3, bottom: 6 },
  saveRow: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 18 },
  save: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 17, borderRadius: 9, backgroundColor: colors.opalTop, boxShadow: glow.button },
  saveText: { color: colors.opalInk, fontSize: 15, lineHeight: 20, fontWeight: '600' },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.track, overflow: 'hidden' },
  barOn: { height: 4, borderRadius: 2, backgroundColor: colors.primary, transformOrigin: 'left' },
  building: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  photo: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  fades: { position: 'absolute', left: 30, bottom: 16 },
  word: { color: colors.text, fontSize: 14, lineHeight: 20 },
  bubble: {
    position: 'absolute', left: 4.3 * U, top: 66, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: colors.hairStrong,
    backgroundColor: colors.cardActive,
  },
  layered: { position: 'absolute', left: 0, width: 5.4 * U, top: 62 },
});
