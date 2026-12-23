import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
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
 * 아래에서 올라오는 창 하나 (신고 · 영상 · 사용법). 바깥이나 ×를 누르거나 뒤로 가기로 닫힘.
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
        <Rise>
          <View style={[styles.sheet, { paddingBottom: insets.bottom }]} accessibilityViewIsModal testID={testID}>
            <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={bare ? null : styles.inside}>
              {over ? <Text style={[styles.over, styles.clearClose]} numberOfLines={1}>{over}</Text> : null}
              {title ? <Text style={[styles.title, styles.clearClose]} accessibilityRole="header">{title}</Text> : null}
              {children}
            </ScrollView>
            <IconButton icon="close" size={26} color={bare ? colors.text : colors.muted} label={t('common.close')} onPress={onClose} style={[styles.close, bare && styles.closeBare]} />
          </View>
        </Rise>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** 열릴 때 살짝 떠오름 ("동작 줄이기"면 그대로) */
function Rise({ children }: { children: ReactNode }) {
  const calm = useReduceMotion();
  const [y] = useState(() => new Animated.Value(calm ? 0 : 36));
  useEffect(() => {
    Animated.timing(y, { toValue: 0, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [y]);
  return <Animated.View style={[styles.rise, { transform: [{ translateY: y }] }]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  back: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: colors.backdrop },
  rise: { width: '100%', maxWidth: SHEET_MAX, maxHeight: '92%', flexShrink: 1 },
  sheet: {
    flexShrink: 1, borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: 'hidden', backgroundColor: colors.card,
    borderTopWidth: 1, borderColor: colors.hair, boxShadow: glow.shadow,
  },
  inside: { paddingHorizontal: space.page, paddingTop: 24, paddingBottom: 24 },
  clearClose: { marginRight: 44 },
  over: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  title: display(26, 1.3),
  close: { position: 'absolute', right: 8, top: 10 },
  closeBare: { borderRadius: 10, backgroundColor: colors.shade },
});
