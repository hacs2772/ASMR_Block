import { useNavigation, useScrollToTop } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/AppText';
import { NATIVE } from '@/components/brand/light';
import { BrandTitle } from '@/components/Brand';
import { Frost } from '@/components/Frost';
import { HeaderActions } from '@/components/HeaderActions';
import { useBars } from '@/store/bars';
import { colors, display, space } from '@/theme';

/** 머리글 한 줄의 높이 (상태 표시줄 빼고) */
const BAR = 48;
/** 이만큼 내리면 큰 제목이 머리글 뒤로 들어감 */
const TUCKED = 34;

/**
 * 탭 화면의 스크롤에 펼쳐 넣는 값: 비치는 머리글·탭 바 뒤로 내용이 지나가게 위아래를 비우고, 내린 만큼을 머리글에 알려 줌.
 * 고른 탭을 한 번 더 누르면 맨 위로 (아이폰처럼)
 */
export function useTabScroll<T = ComponentRef<typeof ScrollView>>(name: string) {
  const insets = useSafeAreaInsets();
  const bar = useBars((s) => s.bottom);
  const ref = useRef<T>(null);
  useScrollToTop(ref as never);
  const top = insets.top + BAR;
  const bottom = bar || insets.bottom + 60;
  useEffect(() => () => useBars.setState((s) => ({ under: { ...s.under, [name]: false } })), [name]);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const under = e.nativeEvent.contentOffset.y > TUCKED;
    if (under !== !!useBars.getState().under[name]) useBars.setState((s) => ({ under: { ...s.under, [name]: under } }));
  };
  return {
    ref, top,
    scroll: { onScroll, scrollEventThrottle: 32, contentContainerStyle: { paddingTop: top + (name === 'index' ? 12 : 0), paddingBottom: bottom + 36 }, scrollIndicatorInsets: { top: BAR, bottom: bottom - insets.bottom } },
    /** 스크롤이 없는 화면 */
    still: { paddingTop: top, paddingBottom: bottom },
  };
}

/** 탭 화면 맨 위의 큰 제목 */
export function LargeTitle({ children }: { children: string }) {
  return <Text style={styles.large} accessibilityRole="header">{children}</Text>;
}

/** 탭 화면의 머리글: 처음에는 아이콘만, 내리면 바탕이 흐려지며 가운데에 작은 제목. 홈은 왼쪽에 로고 */
export function TabHeader({ name, title }: { name: string; title: string }) {
  const insets = useSafeAreaInsets();
  const under = useBars((s) => !!s.under[name]);
  const focused = useNavigation().isFocused();
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(shown, { toValue: under ? 1 : 0, duration: 180, useNativeDriver: NATIVE }).start();
  }, [shown, under]);
  return (
    <View style={{ height: insets.top + BAR, paddingTop: insets.top }} testID="tab-header">
      <Animated.View style={[StyleSheet.absoluteFill, styles.back, { opacity: shown }]}><Frost /></Animated.View>
      <View style={styles.bar}>
        {name === 'index' ? <View style={styles.brand}><BrandTitle /></View> : (
          // 위에 큰 제목이 보이는 동안은 화면을 읽어 줄 때 두 번 읽지 않게
          <Animated.View style={[styles.middle, { opacity: shown }]} aria-hidden={!under || !focused}>
            <Text style={styles.small} numberOfLines={1}>{title}</Text>
          </Animated.View>
        )}
        <HeaderActions />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  large: { ...display(32, 1.25), marginHorizontal: space.page, marginTop: 2, marginBottom: 14 },
  back: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hair },
  bar: { height: BAR, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  brand: { flex: 1, paddingLeft: space.page },
  // 오른쪽 아이콘 셋과 겹치지 않는 가운데
  middle: { position: 'absolute', left: 128, right: 128, alignItems: 'center', pointerEvents: 'none' },
  small: { ...display(18, 1.3) },
});
