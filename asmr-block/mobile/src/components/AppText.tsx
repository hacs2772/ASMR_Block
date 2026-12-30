import type { ComponentProps } from 'react';
import { Platform, Text as RNText, StyleSheet, type TextStyle } from 'react-native';

/**
 * 앱 화면 글자 (react-native Text 대신 이것을 씀).
 * 한글을 낱말 단위로 줄바꿈: 기본은 글자마다 끊겨서 "만들어보 / 세요"처럼 낱말 중간에서 줄이 바뀜.
 * 휴대폰 글자 크기를 아주 크게 해 둔 사람도 줄이 겹치거나 잘리지 않게 1.35배까지만 커짐.
 * 아이폰은 hangul-word, 웹 미리보기는 keep-all (웹사이트 global.css와 같음). 안드로이드는 바꿀 설정이 없어 그대로.
 */
export function Text({ style, ...props }: ComponentProps<typeof RNText>) {
  return <RNText lineBreakStrategyIOS="hangul-word" maxFontSizeMultiplier={1.35} {...props} style={Platform.OS === 'web' ? [s.keepAll, style] : style} />;
}

const s = StyleSheet.create({
  // react-native 글자 스타일 타입에는 없지만 웹 미리보기(react-native-web)는 CSS로 그대로 넘김
  keepAll: { wordBreak: 'keep-all' } as TextStyle,
});
