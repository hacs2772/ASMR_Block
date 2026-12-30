import { createContext, use, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '@/components/AppText';
import { TextButton } from '@/components/ui';
import { colors, display, space } from '@/theme';

/** 이 묶음 하나만 여는 화면(app/settings/[part])인지: 제목은 머리글에 있으니 제목과 위쪽 선을 뺌 */
export const SettingAlone = createContext(false);

/** 내 정보의 한 묶음: 위쪽 얇은 선 + 제목 + 짧은 설명 + 내용 (웹 components/profile/Setting.jsx) */
export function Setting({ title, hint, right, children, style, testID }: {
  title: string; hint?: string | null; right?: ReactNode; children?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const alone = use(SettingAlone);
  return (
    <View style={[styles.box, alone && styles.alone, style]} testID={testID}>
      {alone ? null : (
        <View style={styles.head}>
          <Text style={styles.title} accessibilityRole="header">{title}</Text>
          {right}
        </View>
      )}
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {children ? <View style={{ marginTop: 20 }}>{children}</View> : null}
    </View>
  );
}

/** 크리에이터 한 줄: @닉네임(누르면 크리에이터 페이지) + 작은 말 + 글자 버튼 */
export function PersonRow({ nickname, note, onOpen, action, onAction, actionLabel, testID }: {
  nickname: string; note?: string; onOpen: () => void; action: string; onAction: () => void; actionLabel?: string; testID?: string;
}) {
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="link" onPress={onOpen} style={({ pressed }) => [styles.person, pressed && { opacity: 0.6 }]}>
        <Text style={styles.name} numberOfLines={1}>@{nickname}</Text>
        {note ? <Text style={styles.note}>{note}</Text> : null}
      </Pressable>
      <TextButton title={action} accessibilityLabel={actionLabel} onPress={onAction} testID={testID} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginHorizontal: space.page, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 30, paddingBottom: 36 },
  alone: { borderTopWidth: 0, paddingTop: 0 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  title: { ...display(22), flexShrink: 1 },
  hint: { color: colors.muted, fontSize: 15, lineHeight: 23, marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 18, borderTopWidth: 1, borderTopColor: colors.border, minHeight: 62 },
  person: { flex: 1, minWidth: 0, justifyContent: 'center', minHeight: 48 },
  name: { color: colors.text, fontSize: 16, lineHeight: 22 },
  note: { color: colors.faint, fontSize: 14, lineHeight: 20 },
});
