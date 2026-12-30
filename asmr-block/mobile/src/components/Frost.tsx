import { BlurView } from 'expo-blur';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '@/theme';

/**
 * 뒤가 비치는 바탕 (아래 탭 · 작은 플레이어 · 화면을 내렸을 때의 머리글): 아이폰처럼 뒤 화면이 흐릿하게 비침.
 * 안드로이드는 흐리게 하는 일이 느려서 거의 안 비치는 어둠으로
 */
export function Frost({ style }: { style?: StyleProp<ViewStyle> }) {
  if (Platform.OS === 'android') return <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.frostSolid }, style]} />;
  return (
    <BlurView tint="dark" intensity={55} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, style]}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.frost }]} />
    </BlurView>
  );
}
