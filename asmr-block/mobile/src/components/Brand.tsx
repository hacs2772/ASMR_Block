import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { Text } from '@/components/AppText';
import { colors, display } from '@/theme';

/** 로고: 돌기 셋 달린 유리 블록 하나, 안에 불이 켜져 있음 (앱 아이콘·웹 components/brand/LogoMark.jsx와 같은 모양). size = 너비 */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={(size * 22) / 32} viewBox="0 0 32 22" fill="none">
      <Path stroke={colors.paper} strokeWidth={1.5}
        d="M5 4.6V2.4A1.4 1.4 0 0 1 6.4 1h3.2A1.4 1.4 0 0 1 11 2.4v2.2M13 4.6V2.4A1.4 1.4 0 0 1 14.4 1h3.2A1.4 1.4 0 0 1 19 2.4v2.2M21 4.6V2.4A1.4 1.4 0 0 1 22.4 1h3.2A1.4 1.4 0 0 1 27 2.4v2.2" />
      <Rect x={1} y={4.8} width={30} height={16.2} rx={2} stroke={colors.paper} strokeWidth={1.5} />
      <Rect x={4.4} y={8.2} width={23.2} height={9.4} fill={colors.primary} />
    </Svg>
  );
}

/** 앱 이름 표시: 불 켜진 블록 + ASMR Block */
export function BrandTitle() {
  return (
    <View style={styles.brand} accessibilityRole="header" accessibilityLabel="ASMR Block">
      <LogoMark />
      <Text style={styles.name}>ASMR Block</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { ...display(19) },
});
