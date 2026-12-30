import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/AppText';
import { NATIVE } from '@/components/brand/light';
import { IconButton } from '@/components/ui';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { colors, display, glow, space } from '@/theme';

/** 창의 가장 넓은 폭 (태블릿) */
export const SHEET_MAX = 520;

/**
 * 아래에서 올라오는 창 하나 (신고 · 영상 · 사용법). 위쪽 손잡이를 끌어내리거나 바깥·×를 누르거나 뒤로 가기로 닫힘.
 * bare = 안쪽 여백·제목 없이 (맨 위가 그림·영상). 웹 components/common/Dialog.jsx의 휴대폰 모양과 같음
 */
export function Sheet({ visible, onClose, title, over, bare, children, testID }: {
  visible: boolean; onClose: () => void; title?: string; over?: string; bare?: boolean; children: ReactNode; testID?: string;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.back}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')} />
        <Rise onClose={onClose} grip={(pan) => (
          <View {...pan} style={[styles.grip, title || over ? null : styles.gripLow]}><View style={[styles.handle, bare && { backgroundColor: colors.hairStrong }]} /></View>
        )}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom }]} accessibilityViewIsModal testID={testID}>
            <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={bare ? null : styles.inside}>
              {over ? <Text style={[styles.over, styles.clearClose]} numberOfLines={1}>{over}</Text> : null}
              {title ? <Text style={[styles.title, styles.clearClose]} accessibilityRole="header">{title}</Text> : null}
              {children}
            </ScrollView>
            <IconButton icon="close" size={19} color={bare ? colors.text : colors.muted} label={t('common.close')} onPress={onClose} style={[styles.close, bare && styles.closeBare]} />
          </View>
        </Rise>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** 열릴 때 아래에서 스르르 올라오고, 손잡이를 끌면 따라 내려감. 조금만 끌었다 놓으면 제자리로 ("동작 줄이기"면 바로 뜸) */
function Rise({ children, grip, onClose }: { children: ReactNode; grip: (pan: object) => ReactNode; onClose: () => void }) {
  const calm = useReduceMotion();
  const { height } = useWindowDimensions();
  const [y] = useState(() => new Animated.Value(calm ? 0 : height * 0.6));
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (gone) onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 다 내려갔을 때 한 번만
  }, [gone]);
  useEffect(() => {
    Animated.timing(y, { toValue: 0, duration: 380, easing: Easing.bezier(0.2, 0.9, 0.25, 1), useNativeDriver: NATIVE }).start();
  }, [y]);
  useEffect(() => { if (calm) y.setValue(0); }, [calm, y]);
  const [pan] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
    onPanResponderRelease: (_, g) => {
      const away = g.dy > 90 || g.vy > 0.6;
      Animated.timing(y, { toValue: away ? height : 0, duration: away ? 200 : 240, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start(() => { if (away) setGone(true); });
    },
    onPanResponderTerminate: () => { Animated.timing(y, { toValue: 0, duration: 200, useNativeDriver: NATIVE }).start(); },
  }));
  return <Animated.View style={[styles.rise, { transform: [{ translateY: y }] }]}>{children}{grip(pan.panHandlers)}</Animated.View>;
}

const styles = StyleSheet.create({
  back: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: colors.backdrop },
  rise: { width: '100%', maxWidth: SHEET_MAX, maxHeight: '92%', flexShrink: 1 },
  sheet: {
    flexShrink: 1, borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden', backgroundColor: colors.card,
    borderTopWidth: 1, borderColor: colors.hair, boxShadow: glow.shadow,
  },
  inside: { paddingHorizontal: space.page, paddingTop: 30, paddingBottom: 24 },
  clearClose: { marginRight: 44 },
  over: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  title: display(26, 1.3),
  close: { position: 'absolute', right: 14, top: 16, width: 32, height: 32, padding: 0, borderRadius: 16, backgroundColor: colors.fill },
  closeBare: { backgroundColor: colors.shade },
  // 손잡이: 창 위쪽 가운데. 닫기 단추 자리는 비움
  grip: { position: 'absolute', left: 64, right: 64, top: 0, height: 64, alignItems: 'center', paddingTop: 8 },
  gripLow: { height: 30 },
  handle: { width: 38, height: 5, borderRadius: 3, backgroundColor: colors.borderStrong },
});
