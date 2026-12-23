import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/AppText';
import { GlassBlock, snapUnit } from '@/components/brand/GlassBlock';
import { NATIVE } from '@/components/brand/light';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { colors, display } from '@/theme';

/** 앱 첫 화면·홈과 같은 소리 셋: 빗소리 · 타건 · 모닥불 */
const BLOCKS = [{ code: 'rain.rain', n: 3 }, { code: 'tap.keyboard', n: 2 }, { code: 'nature.fire', n: 3 }];
const STUDS = BLOCKS.reduce((sum, b) => sum + b.n, 0);

/** 1.8초 한 바퀴 중 언제 켜지는지: 어둠 → 환함 → 어둠. at만큼 늦게 시작 */
const STEPS = Array.from({ length: 13 }, (_, i) => i / 12);
const lampAt = (p: number) => {
  const t = ((p % 1) + 1) % 1;
  if (t < 0.35) return 0.08 + 0.92 * (t / 0.35);
  if (t < 0.6) return 1;
  return 0.08 + 0.92 * ((1 - t) / 0.4);
};

/** 로딩 표시: 이어 붙인 유리 블록 셋에 왼쪽부터 차례로 불이 켜짐 ("동작 줄이기"면 켜진 채로) */
export function BlockLoader({ size = 'large', label, style }: { size?: 'small' | 'large'; label?: string; style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  const calm = useReduceMotion();
  const [turn] = useState(() => new Animated.Value(0));
  const u = snapUnit(size === 'small' ? 10 : 18);

  useEffect(() => {
    if (calm) return undefined;
    const loop = Animated.loop(Animated.timing(turn, { toValue: 1, duration: 1800, easing: Easing.linear, useNativeDriver: NATIVE }));
    loop.start();
    return () => loop.stop();
  }, [turn, calm]);

  return (
    <View style={[styles.wrap, style]} accessibilityRole="progressbar" accessibilityLabel={label ?? t('common.loading')} testID="block-loader">
      <View style={{ width: STUDS * u, height: 2.75 * u, justifyContent: 'flex-end', marginLeft: 0.5 * u }}>
        <View style={styles.row}>
          {[...BLOCKS].reverse().map((b, k) => {
            const i = BLOCKS.length - 1 - k;
            const on = calm ? 0.8 : turn.interpolate({ inputRange: STEPS, outputRange: STEPS.map((p) => lampAt(p - i * 0.17)) });
            return <GlassBlock key={b.code} category={{ code: b.code }} n={b.n} u={u} on={on} />;
          })}
        </View>
      </View>
      {label ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  );
}

/** 앱을 켤 때: 첫 화면(정지 그림) 다음에 이어지는 시작 화면 */
export function StartupScreen() {
  const { t } = useTranslation();
  return (
    <View style={styles.startup} testID="startup">
      <BlockLoader size="large" />
      <Text style={styles.brand}>ASMR Block</Text>
      <Text style={styles.tagline}>{t('startup.tagline')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', gap: 16, paddingVertical: 12 },
  // 오른쪽 블록의 옆면이 왼쪽 블록에 가려지게: 오른쪽부터 그리고 뒤집어 놓음
  row: { flexDirection: 'row-reverse' },
  label: { color: colors.muted, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  startup: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  brand: { ...display(27), marginTop: 20 },
  tagline: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 4 },
});
